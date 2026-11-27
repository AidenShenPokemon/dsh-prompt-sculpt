/**
 * 聚合层的 HTTP 接口：客户端同源 fetch 一个 JSON。
 *
 * 为什么不用 @Remote：本机插件（参照 dsh-life-planner）走的是
 * `ctx.webServer.register({kind:'prefix', ...})` + `connection.requestRejection()` 鉴权，
 * 客户端 `fetch('/prompt-sculpt/api/...')`。这条路已在本机验证可用，不依赖 typert 生成。
 *
 * 处理函数抽成纯函数 createHandler()，便于在 Node 里用假的 req/res 直接测。
 *
 * 两个端点：
 *   GET  /collect  —— 只读采集环境与记忆
 *   GET  /memory   —— 列出两个作用域的记忆（只读）
 *   POST /remember —— 追加一条记忆（S2 例外，需用户确认；只写 USER.md / KEY.md）
 *   POST /memory/delete —— 删除一条（会改写文件，需 allowRewrite，超出 D15 授权）
 *   POST /polish   —— 模型润色（S1 一次性例外：只在用户点击时调用，不发抖记忆）
 *   POST /options  —— 让模型给出「可勾选的具体化口径」
 *   POST /lock     —— 锁定/解锁：把任务书注册成该会话的临时 system 段落
 *   POST /save-brief —— 把任务书另存到 <cwd>/.prompt-sculpt/任务书.md
 */

import { collectAll } from './聚合.js'

export const API_PREFIX = '/prompt-sculpt/api'

/** 小工具：写 JSON */
export function writeJson(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(payload)
}

/** 读请求体：上限 8KB，防呆 */
async function readBody(req, limit = 8192) {
  if (!req || typeof req[Symbol.asyncIterator] !== 'function') return ''
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new Error('请求体过大')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * @param {object} deps
 * @param {{requestRejection?: (req: any) => unknown}} [deps.connection] 来源校验（宿主注入）
 * @param {(sessionId: string) => Promise<string | undefined>} deps.resolveCwd 由 sessionId 解析工作目录
 * @param {(options: any) => Promise<any>} [deps.collect] 采集实现（测试可替换）
 * @param {string} deps.memoryDir 记忆库根目录
 * @param {(request: {cwd?: string, scope: string, text: string}) => Promise<any>} [deps.append] 追加记忆（测试可替换）
 * @param {(request: any) => Promise<any>} [deps.listMemories] 列出记忆
 * @param {(request: any) => Promise<any>} [deps.deleteMemory] 删除一条（需 allowRewrite）
 * @param {(request: any) => Promise<any>} [deps.polish] 模型润色
 * @param {(request: any) => Promise<any>} [deps.generateOptions] 让模型给出具体化选项
 */
export function createHandler(deps) {
  const collect = deps.collect ?? collectAll

  return async function handler(req, res) {
    // 1) 来源校验：和本机插件一致，拒绝非授权连接
    try {
      if (deps.connection?.requestRejection?.(req) !== undefined) {
        writeJson(res, 403, { ok: false, error: 'forbidden' })
        return
      }
    } catch {
      writeJson(res, 403, { ok: false, error: 'forbidden' })
      return
    }

    // 2) 路由：目前只有一个采集端点
    let url
    try {
      url = new URL(req.url || '/', 'http://dsh.internal')
    } catch {
      writeJson(res, 400, { ok: false, error: 'bad-url' })
      return
    }
    const action = url.pathname.startsWith(`${API_PREFIX}/`) ? url.pathname.slice(API_PREFIX.length + 1) : ''

    // —— 写入端点（S2 例外）：必须 POST，且必须由用户确认后才调用
    if (action === 'remember') {
      if (req.method !== 'POST') { writeJson(res, 404, { ok: false, error: 'not-found' }); return }
      if (typeof deps.append !== 'function') { writeJson(res, 500, { ok: false, error: 'write-not-available' }); return }
      let payload
      try {
        payload = JSON.parse(await readBody(req))
      } catch (error) {
        writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : 'bad-body' })
        return
      }
      try {
        const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : undefined
        const cwd = sessionId ? await deps.resolveCwd(sessionId) : undefined
        const result = await deps.append({
          cwd: cwd ?? undefined,
          scope: payload?.scope,
          text: payload?.text,
        })
        if (!result?.ok) { writeJson(res, 400, { ok: false, error: result?.error ?? 'write-failed' }); return }
        writeJson(res, 200, {
          ok: true,
          data: {
            scope: payload.scope,
            file: String(result.file ?? '').split(/[\\/]/u).pop() ?? '',
            deduped: Boolean(result.deduped),
            entry: result.entry,
          },
        })
      } catch (error) {
        writeJson(res, 500, { ok: false, error: error instanceof Error ? error.message : 'write-failed' })
      }
      return
    }

    // —— 模型润色（S1 例外：只在用户点击后调用）
    //   mode=patch  → 只改写「目标 + 验收基准」，其余原样
    //   mode=advice → 草稿太短时先给 3 个问题 + 2 条建议
    if (action === 'polish') {
      if (req.method !== 'POST') { writeJson(res, 404, { ok: false, error: 'not-found' }); return }
      let payload
      try {
        payload = JSON.parse(await readBody(req, 65536))
      } catch (error) {
        writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : 'bad-body' })
        return
      }
      const mode = payload?.mode === 'advice'
        ? 'advice'
        : (payload?.mode === 'patch' ? 'patch' : 'full')
      const impl = mode === 'advice'
        ? deps.advise
        : (mode === 'patch' ? deps.polishPatch : deps.polishFull)
      if (typeof impl !== 'function') { writeJson(res, 500, { ok: false, error: 'polish-not-available' }); return }
      try {
        const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : undefined
        const cwd = sessionId ? await deps.resolveCwd(sessionId) : undefined
        // 只取环境摘要；记忆一律不发（用户选定）
        const bundle = await collect({ cwd: cwd ?? undefined, memoryDir: deps.memoryDir, include: { env: true, memory: false } })

        const controller = new AbortController()
        const abort = () => controller.abort(new Error('client-closed'))
        try { req.on?.('close', abort) } catch { /* ignore */ }
        let result
        try {
          result = await impl({
            draft: payload?.draft,
            goal: payload?.goal,
            acceptance: payload?.acceptance,
            envLine: payload?.envLine,
            assumptions: payload?.assumptions,
            skeleton: payload?.skeleton,
            provider: payload?.provider,
            model: payload?.model,
            env: bundle.env,
            signal: controller.signal,
          })
        } finally {
          try { req.off?.('close', abort) } catch { /* ignore */ }
        }

        if (!result?.ok) {
          writeJson(res, 200, {
            ok: false,
            error: result?.error ?? 'polish-failed',
            aborted: Boolean(result?.aborted),
            diagnostics: { counts: result?.counts, terminal: result?.terminal },
          })
          return
        }
        writeJson(res, 200, {
          ok: true,
          data: mode === 'advice'
            ? { mode, advice: result.advice, usage: result.usage ?? null }
            : (mode === 'patch'
              ? { mode, patch: result.patch, usage: result.usage ?? null }
              : { mode, text: result.text, usage: result.usage ?? null }),
        })
      } catch (error) {
        writeJson(res, 500, { ok: false, error: error instanceof Error ? error.message : 'polish-failed' })
      }
      return
    }

    // —— 让模型给出具体化选项（S1 例外：只在用户点击后调用）
    if (action === 'options') {
      if (req.method !== 'POST') { writeJson(res, 404, { ok: false, error: 'not-found' }); return }
      if (typeof deps.generateOptions !== 'function') { writeJson(res, 500, { ok: false, error: 'options-not-available' }); return }
      let payload
      try {
        payload = JSON.parse(await readBody(req, 65536))
      } catch (error) {
        writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : 'bad-body' })
        return
      }
      try {
        const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : undefined
        const cwd = sessionId ? await deps.resolveCwd(sessionId) : undefined
        const bundle = await collect({ cwd: cwd ?? undefined, memoryDir: deps.memoryDir, include: { env: true, memory: false } })
        const controller = new AbortController()
        const abort = () => controller.abort(new Error('client-closed'))
        try { req.on?.('close', abort) } catch { /* ignore */ }
        let result
        try {
          result = await deps.generateOptions({ draft: payload?.draft, env: bundle.env, signal: controller.signal })
        } finally {
          try { req.off?.('close', abort) } catch { /* ignore */ }
        }
        writeJson(res, 200, result?.ok
          ? { ok: true, data: { groups: result.groups, usage: result.usage ?? null } }
          : { ok: false, error: result?.error ?? 'options-failed', aborted: Boolean(result?.aborted) })
      } catch (error) {
        writeJson(res, 500, { ok: false, error: error instanceof Error ? error.message : 'options-failed' })
      }
      return
    }

    // —— 握手：告诉前端"我这个宿主版本支持哪些动作"
    if (action === 'ping') {
      if (req.method !== 'GET') { writeJson(res, 404, { ok: false, error: 'not-found' }); return }
      writeJson(res, 200, {
        ok: true,
        data: {
          version: '2.0',
          actions: ['collect', 'memory', 'remember', 'memory/delete', 'polish', 'options', 'lock', 'save-brief'],
          polishModes: ['full', 'patch', 'advice'],
        },
      })
      return
    }

    // —— 锁定任务书（注册到该会话的 systemPrompt 作用域）
    if (action === 'lock') {
      if (req.method !== 'POST') { writeJson(res, 404, { ok: false, error: 'not-found' }); return }
      let payload
      try { payload = JSON.parse(await readBody(req, 65536)) } catch (error) {
        writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : 'bad-body' }); return
      }
      try {
        const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : ''
        const result = payload?.enabled === false
          ? deps.unlockBrief({ sessionId })
          : deps.lockBrief({ sessionId, text: payload?.text })
        writeJson(res, result?.ok ? 200 : 400, result?.ok ? { ok: true, data: result } : { ok: false, error: result?.error ?? 'lock-failed' })
      } catch (error) {
        writeJson(res, 500, { ok: false, error: error instanceof Error ? error.message : 'lock-failed' })
      }
      return
    }

    // —— 另存任务书（只写 <cwd>/.prompt-sculpt/任务书.md）
    if (action === 'save-brief') {
      if (req.method !== 'POST') { writeJson(res, 404, { ok: false, error: 'not-found' }); return }
      let payload
      try { payload = JSON.parse(await readBody(req, 200000)) } catch (error) {
        writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : 'bad-body' }); return
      }
      try {
        const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : undefined
        const cwd = sessionId ? await deps.resolveCwd(sessionId) : undefined
        const result = await deps.saveBrief({ cwd: cwd ?? undefined, text: payload?.text })
        writeJson(res, result?.ok ? 200 : 400, result?.ok ? { ok: true, data: result } : { ok: false, error: result?.error ?? 'save-failed' })
      } catch (error) {
        writeJson(res, 500, { ok: false, error: error instanceof Error ? error.message : 'save-failed' })
      }
      return
    }

    // —— 列表（只读）
    if (action === 'memory' && req.method === 'GET') {
      if (typeof deps.listMemories !== 'function') { writeJson(res, 500, { ok: false, error: 'list-not-available' }); return }
      try {
        const sessionId = url.searchParams.get('sessionId') || undefined
        const cwd = sessionId ? await deps.resolveCwd(sessionId) : undefined
        const data = await deps.listMemories({ cwd: cwd ?? undefined, query: url.searchParams.get('q') ?? '' })
        writeJson(res, 200, { ok: true, data })
      } catch (error) {
        writeJson(res, 200, { ok: false, error: error instanceof Error ? error.message : 'list-failed' })
      }
      return
    }

    // —— 删除（改写文件；必须带 allowRewrite，且只由用户在界面上二次确认后才调用）
    if (action === 'memory/delete') {
      if (req.method !== 'POST') { writeJson(res, 404, { ok: false, error: 'not-found' }); return }
      if (typeof deps.deleteMemory !== 'function') { writeJson(res, 500, { ok: false, error: 'delete-not-available' }); return }
      let payload
      try {
        payload = JSON.parse(await readBody(req))
      } catch (error) {
        writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : 'bad-body' })
        return
      }
      try {
        const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : undefined
        const cwd = sessionId ? await deps.resolveCwd(sessionId) : undefined
        const result = await deps.deleteMemory({
          cwd: cwd ?? undefined,
          scope: payload?.scope,
          id: payload?.id,
          allowRewrite: payload?.allowRewrite === true,
        })
        if (!result?.ok) {
          writeJson(res, result?.needsApproval ? 409 : 400, { ok: false, error: result?.error ?? 'delete-failed', needsApproval: Boolean(result?.needsApproval) })
          return
        }
        writeJson(res, 200, { ok: true, data: { removed: result.removed, remaining: result.remaining } })
      } catch (error) {
        writeJson(res, 500, { ok: false, error: error instanceof Error ? error.message : 'delete-failed' })
      }
      return
    }

    if (req.method !== 'GET' || action !== 'collect') {
      writeJson(res, 404, { ok: false, error: 'not-found' })
      return
    }

    // 3) 开关：客户端传 0 就真的不读（不是读完丢弃）
    const include = {
      env: url.searchParams.get('env') !== '0',
      memory: url.searchParams.get('memory') !== '0',
    }
    const sessionId = url.searchParams.get('sessionId') || undefined

    try {
      const cwd = sessionId ? await deps.resolveCwd(sessionId) : undefined
      const bundle = await collect({ cwd: cwd ?? undefined, memoryDir: deps.memoryDir, include })
      writeJson(res, 200, {
        ok: true,
        data: {
          env: bundle.env,
          memory: bundle.memory,
          meta: { ...bundle.meta, cwd: cwd ?? null, include },
        },
      })
    } catch (error) {
      // 失败一律降级为空结果：调用方拿到 ok:false 就退回纯草稿模式
      writeJson(res, 200, {
        ok: false,
        error: error instanceof Error ? error.message : 'collect-failed',
        data: {
          env: { cwd: '', topLevel: [], stack: null },
          memory: { user: '', longTerm: '', project: '', projectKey: null },
          meta: { sources: { env: false, memory: false, project: false }, redactions: [], chars: 0, elapsedMs: 0, include },
        },
      })
    }
  }
}
