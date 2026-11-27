/**
 * 任务书锁定（B）：把任务书注册成该会话的临时 system 段落，每个模型步都重申一次。
 *
 * 为什么这样做：提示词作为一条用户消息，进了长对话会被压缩/稀释；
 * 而 systemPrompt 的段落是每步重新组装的，天然抗遗忘。
 *
 * 边界（用户已批准）：
 *   - 只注册到**该会话自己的 scoped context**，不影响其它会话；
 *   - 开关关闭即 dispose 撤销；
 *   - 会话销毁时兜底撤销（调用方负责）。
 */

const locks = new Map()

const SECTION_NAME = 'prompt-sculpt-brief'

/**
 * @param {{agents: any, sessionId: string, text: string}} request
 */
export function lockBrief({ agents, sessionId, text }) {
  if (!agents || typeof agents.get !== 'function') return { ok: false, error: '拿不到 agents 服务' }
  if (typeof sessionId !== 'string' || sessionId === '') return { ok: false, error: '缺少 sessionId' }
  const body = String(text ?? '').trim()
  if (body === '') return { ok: false, error: '任务书是空的' }

  const agent = agents.get(sessionId)
  const ctx = agent?.ctx
  if (!ctx || !ctx.systemPrompt || typeof ctx.systemPrompt.section !== 'function') {
    return { ok: false, error: '该会话拿不到 systemPrompt（可能已结束）' }
  }

  // 重复锁定时先撤旧的，避免同名段落重复注册抛错
  unlockBrief({ sessionId })

  const dispose = ctx.systemPrompt.section({
    name: SECTION_NAME,
    order: 900,
    text: () => `## 已锁定任务书（每个模型步都重申，不要忽略）\n\n${body}`,
  })
  locks.set(sessionId, dispose)
  return { ok: true, locked: true, chars: body.length }
}

export function unlockBrief({ sessionId }) {
  const dispose = locks.get(sessionId)
  if (!dispose) return { ok: true, locked: false }
  locks.delete(sessionId)
  try {
    dispose()
  } catch {
    // 会话已经销毁时 dispose 可能抛，忽略即可
  }
  return { ok: true, locked: false }
}

/** 会话结束时兜底清理 */
export function unlockAll() {
  for (const sessionId of [...locks.keys()]) unlockBrief({ sessionId })
  return { ok: true }
}

/** 当前锁了几个会话（诊断用） */
export function lockedSessions() {
  return [...locks.keys()]
}

/**
 * 把任务书另存一份到项目里（A）：便于人读、便于执行者随时重读。
 * 只写 `.prompt-sculpt/任务书.md` 这一个路径。
 */
export async function saveBrief({ cwd, text, writeFileImpl, mkdirImpl, joinImpl }) {
  const body = String(text ?? '').trim()
  if (body === '') return { ok: false, error: '任务书是空的' }
  if (typeof cwd !== 'string' || cwd === '') return { ok: false, error: '拿不到工作目录' }
  const write = writeFileImpl ?? (await import('node:fs/promises')).writeFile
  const mkdir = mkdirImpl ?? (await import('node:fs/promises')).mkdir
  const join = joinImpl ?? (await import('node:path')).join

  const dir = join(cwd, '.prompt-sculpt')
  const file = join(dir, '任务书.md')
  await mkdir(dir, { recursive: true })
  await write(file, `${body}\n`, 'utf8')
  return { ok: true, file: '.prompt-sculpt/任务书.md' }
}
