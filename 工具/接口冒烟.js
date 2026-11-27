/**
 * 接口冒烟：用假的 req/res 直接打 createHandler，不需要起 Web 服务。
 * 覆盖：鉴权拒绝、路由 404、方法限制、开关透传、sessionId → cwd、失败降级。
 *
 * 运行：node 工具/接口冒烟.js
 */

import { API_PREFIX, createHandler } from '../宿主半/接口.js'

const failures = []
const check = (name, ok, extra = '') => {
  if (ok) console.log(`✅ ${name}`)
  else { failures.push(name); console.log(`❌ ${name} ${extra}`) }
}

/** 造一个最小的 res 对象，收集 status 与 body */
function fakeRes() {
  const state = { status: 0, headers: null, body: '' }
  return {
    state,
    writeHead(status, headers) { state.status = status; state.headers = headers },
    end(payload) { state.body = payload ?? '' },
  }
}

const call = async (handler, { url = `${API_PREFIX}/collect`, method = 'GET' } = {}) => {
  const res = fakeRes()
  await handler({ url, method }, res)
  let json
  try { json = JSON.parse(res.state.body) } catch { json = undefined }
  return { status: res.state.status, headers: res.state.headers, json }
}

// ---- 1) 鉴权拒绝 ----
{
  const handler = createHandler({
    connection: { requestRejection: () => ({ reason: 'untrusted' }) },
    memoryDir: '/nowhere',
    collect: async () => { throw new Error('不该被调用') },
  })
  const result = await call(handler)
  check('未授权连接被 403 拒绝', result.status === 403 && result.json?.ok === false, JSON.stringify(result.json))
}

// ---- 2) 路由与方法 ----
{
  const handler = createHandler({
    connection: { requestRejection: () => undefined },
    memoryDir: '/nowhere',
    collect: async () => ({ env: {}, memory: {}, meta: {} }),
  })
  check('未知路径 404', (await call(handler, { url: `${API_PREFIX}/nope` })).status === 404)
  check('POST 被拒 404', (await call(handler, { method: 'POST' })).status === 404)
}

// ---- 3) 正常采集 + 开关透传 ----
{
  const seen = []
  const handler = createHandler({
    connection: { requestRejection: () => undefined },
    memoryDir: '/mem',
    collect: async (options) => {
      seen.push(options)
      return {
        env: { cwd: options.cwd, topLevel: ['文档/'], stack: { name: 'demo', scripts: [], deps: [] } },
        memory: { user: 'u', longTerm: 'm', project: 'p', projectKey: 'abcdef123456' },
        meta: { sources: { env: true, memory: true, project: true }, redactions: [{ type: '密钥', count: 1 }], chars: 3, elapsedMs: 1 },
      }
    },
    resolveCwd: async (sessionId) => (sessionId === 'S1' ? 'D:\\工作区' : undefined),
  })

  const ok = await call(handler, { url: `${API_PREFIX}/collect?sessionId=S1` })
  check('正常采集返回 200', ok.status === 200 && ok.json?.ok === true)
  check('sessionId 被解析成 cwd', seen[0]?.cwd === 'D:\\工作区', JSON.stringify(seen[0]?.cwd))
  check('默认两个开关都开', seen[0]?.include.env === true && seen[0]?.include.memory === true)
  check('响应里带 meta.sources', ok.json?.data?.meta?.sources?.env === true)
  check('响应不缓存', ok.headers?.['cache-control'] === 'no-store', JSON.stringify(ok.headers))

  const off = await call(handler, { url: `${API_PREFIX}/collect?env=0&memory=0` })
  check('开关 0 真的传下去', seen[1]?.include.env === false && seen[1]?.include.memory === false, JSON.stringify(seen[1]?.include))
  check('关掉后仍返回 200（空内容）', off.status === 200 && off.json?.ok === true)
}

// ---- 4) 采集失败降级 ----
{
  const handler = createHandler({
    connection: { requestRejection: () => undefined },
    memoryDir: '/mem',
    collect: async () => { throw new Error('磁盘不可读') },
    resolveCwd: async () => undefined,
  })
  const failed = await call(handler)
  check('采集抛异常也返回 200 + ok:false', failed.status === 200 && failed.json?.ok === false, JSON.stringify(failed.json))
  check('降级结果为空且结构完整',
    failed.json?.data?.env?.cwd === '' && failed.json?.data?.memory?.user === ''
    && failed.json?.data?.meta?.sources?.env === false,
    JSON.stringify(failed.json?.data?.meta))
  check('降级时错误信息可见', failed.json?.error === '磁盘不可读', String(failed.json?.error))
}

// ---- 5) 写入端点 /remember ----
{
  const seen = []
  const handler = createHandler({
    connection: { requestRejection: () => undefined },
    memoryDir: '/mem',
    collect: async () => ({ env: {}, memory: {}, meta: {} }),
    append: async (request) => { seen.push(request); return { ok: true, file: '/mem/projects/abc/KEY.md', deduped: false, entry: '[2026-01-01] x' } },
    resolveCwd: async () => 'D:\\工作区',
  })
  const body = JSON.stringify({ sessionId: 'S1', scope: 'project', text: '用户偏好：先给结论' })
  const post = async (payload, method = 'POST') => {
    const res = fakeRes()
    const req = {
      url: `${API_PREFIX}/remember`,
      method,
      async *[Symbol.asyncIterator]() { yield Buffer.from(payload) },
    }
    await handler(req, res)
    return { status: res.state.status, json: JSON.parse(res.state.body) }
  }

  const ok = await post(body)
  check('写入返回 200', ok.status === 200 && ok.json?.ok === true, JSON.stringify(ok.json))
  check('scope/text/cwd 传给了写入层', seen[0]?.scope === 'project' && seen[0]?.text === '用户偏好：先给结论' && seen[0]?.cwd === 'D:\\工作区',
    JSON.stringify(seen[0]))
  check('只回文件名不回完整路径', ok.json?.data?.file === 'KEY.md', String(ok.json?.data?.file))

  check('GET 打写入端点返回 404', (await post('', 'GET')).status === 404)
  const bad = await post('{不是 json')
  check('坏请求体返回 400', bad.status === 400 && bad.json?.ok === false, JSON.stringify(bad.json))

  const rejected = await (async () => {
    const rejecting = createHandler({
      connection: { requestRejection: () => ({}) },
      memoryDir: '/mem',
      append: async () => ({ ok: true }),
    })
    const res = fakeRes()
    const req = { url: `${API_PREFIX}/remember`, method: 'POST', async *[Symbol.asyncIterator]() { yield Buffer.from(body) } }
    await rejecting(req, res)
    return { status: res.state.status, json: JSON.parse(res.state.body) }
  })()
  check('未授权连接不能写', rejected.status === 403, JSON.stringify(rejected.json))
}

// ---- 6) 润色端点 ----
{
  const seen = []
  const handler = createHandler({
    connection: { requestRejection: () => undefined },
    memoryDir: '/mem',
    collect: async (options) => ({ env: { cwd: options.cwd, topLevel: ['文档/'], stack: null }, memory: {}, meta: {} }),
    polishPatch: async (request) => { seen.push(request); return { ok: true, patch: { goal: '新目标', acceptance: ['甲甲', '乙乙'] }, usage: { inputTokens: 10, outputTokens: 5 } } },
    advise: async (request) => { seen.push(request); return { ok: true, advice: { questions: ['一二三', '四五六'], suggestions: ['七八九'] } } },
    polishFull: async (request) => { seen.push(request); return { ok: true, text: '# 整体改写版', usage: { inputTokens: 11, outputTokens: 6 } } },
    generateOptions: async () => ({ ok: true, groups: [{ id: 'model-0', label: '美观', options: ['甲甲甲甲', '乙乙乙乙'], from: 'model' }] }),
    resolveCwd: async () => 'D:\\工作区',
  })

  const optionsRes = fakeRes()
  const optionsReq = { url: `${API_PREFIX}/options`, method: 'POST', async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify({ sessionId: 'S1', draft: '写论文要美观' })) } }
  await handler(optionsReq, optionsRes)
  const optionsBody = JSON.parse(optionsRes.state.body)
  check('模型出选项返回 200 与候选组', optionsBody.ok === true && optionsBody.data?.groups?.length === 1, JSON.stringify(optionsBody))
  check('已移除 /polish/models', (await call(handler, { url: `${API_PREFIX}/polish/models` })).status === 404)

  const res = fakeRes()
  const req = {
    url: `${API_PREFIX}/polish`,
    method: 'POST',
    async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify({ sessionId: 'S1', mode: 'patch', draft: 'd', goal: 'g', acceptance: ['甲甲', '乙乙'], provider: 'p', model: 'm' })) },
  }
  await handler(req, res)
  const body = JSON.parse(res.state.body)
  check('润色收到草稿与现有目标/验收', seen[0]?.draft === 'd' && seen[0]?.goal === 'g' && Array.isArray(seen[0]?.acceptance), JSON.stringify(seen[0]))
  check('润色不携带记忆', seen[0]?.memory === undefined, JSON.stringify(Object.keys(seen[0] ?? {})))
  check('润色返回补丁与用量', body.ok === true && body.data?.patch?.goal === '新目标' && body.data?.usage?.inputTokens === 10, JSON.stringify(body))
  check('补丁只含 goal/acceptance', Object.keys(body.data.patch).sort().join(',') === 'acceptance,goal', JSON.stringify(body.data.patch))

  const fullRes = fakeRes()
  const fullReq = { url: `${API_PREFIX}/polish`, method: 'POST', async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify({ sessionId: 'S1', draft: 'd', skeleton: 's' })) } }
  await handler(fullReq, fullRes)
  const fullBody = JSON.parse(fullRes.state.body)
  check('默认模式走 full（返回整份文本）', fullBody.ok === true && fullBody.data?.mode === 'full' && fullBody.data?.text === '# 整体改写版', JSON.stringify(fullBody))
  check('full 收到本地骨架', seen.at(-1)?.skeleton === 's', JSON.stringify(seen.at(-1)?.skeleton))

  const failing = createHandler({
    connection: { requestRejection: () => undefined },
    memoryDir: '/mem',
    collect: async () => ({ env: {}, memory: {}, meta: {} }),
    polishPatch: async () => ({ ok: false, error: '超过 60000ms 未返回', aborted: true }),
    polishFull: async () => ({ ok: false, error: '超过 90000ms 未返回', aborted: true }),
    resolveCwd: async () => undefined,
  })
  const res2 = fakeRes()
  const req2 = { url: `${API_PREFIX}/polish`, method: 'POST', async *[Symbol.asyncIterator]() { yield Buffer.from('{"mode":"full","draft":"d","skeleton":"s"}') } }
  await failing(req2, res2)
  const body2 = JSON.parse(res2.state.body)
  check('润色失败时 ok:false 且带 aborted', body2.ok === false && body2.aborted === true, JSON.stringify(body2))

  // 握手：报告版本与支持的动作
  const pingRes = fakeRes()
  await handler({ url: `${API_PREFIX}/ping`, method: 'GET' }, pingRes)
  const pingBody = JSON.parse(pingRes.state.body)
  check('ping 返回支持的动作清单', pingBody.ok === true && Array.isArray(pingBody.data?.actions), JSON.stringify(pingBody).slice(0, 80))
  check('ping 里含 lock / save-brief / options',
    ['lock', 'save-brief', 'options'].every((name) => pingBody.data.actions.includes(name)), JSON.stringify(pingBody.data?.actions))

  const adviceRes = fakeRes()
  const adviceReq = { url: `${API_PREFIX}/polish`, method: 'POST', async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify({ mode: 'advice', draft: '写个东西' })) } }
  await handler(adviceReq, adviceRes)
  const adviceBody = JSON.parse(adviceRes.state.body)
  check('mode=advice 返回问题与建议', adviceBody.ok === true && adviceBody.data?.mode === 'advice' && adviceBody.data?.advice?.questions?.length > 0, JSON.stringify(adviceBody))
}

// ---- 7) 回归：不传 deps.collect 时，润色不能炸（曾报 deps.collect is not a function）
{
  const handler = createHandler({
    connection: { requestRejection: () => undefined },
    memoryDir: '/nowhere',
    polishPatch: async () => ({ ok: true, patch: { goal: 'g', acceptance: ['甲甲', '乙乙'] } }),
    polishFull: async (request) => ({ ok: true, text: `# 改写\n${request.skeleton}` }),
    resolveCwd: async () => undefined,
  })
  const res = fakeRes()
  const req = {
    url: `${API_PREFIX}/polish`,
    method: 'POST',
    async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify({ mode: 'full', draft: 'd', goal: 'g', skeleton: 's' })) },
  }
  await handler(req, res)
  const body = JSON.parse(res.state.body)
  check('没传 collect 时润色仍可用（默认采集）', res.state.status === 200 && body.ok === true, JSON.stringify(body))
}

console.log('')
if (failures.length) {
  console.log(`❌ 接口冒烟失败 ${failures.length} 项：${failures.join(' / ')}`)
  process.exit(1)
}
console.log('✅ 接口冒烟通过：鉴权、路由、开关、cwd 解析、失败降级')
