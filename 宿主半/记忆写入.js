/**
 * 记忆写入：向 USER.md（全局）或 projects/<hash>/KEY.md（本项目）**追加**一条。
 *
 * 这是全插件唯一会写文件的地方，边界严格（任务书 S2 例外条款 / D15）：
 *   - 只允许这两个文件名，其余路径一律拒绝；
 *   - 只追加，不改动已有内容（不做备份文件，避免多写第三个文件）；
 *   - 需要调用方先确认；这里只负责校验 + 写入；
 *   - 格式与 dsh-memory-evolve 完全兼容：`[YYYY-MM-DD] 内容` + 分隔行 `§`。
 */

import { appendFile, mkdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

import { projectKeyCandidates } from './聚合.js'

/** 允许写入的两个文件名（白名单） */
export const ALLOWED_FILES = ['USER.md', 'KEY.md']

export const LIMITS = {
  minChars: 4,
  maxChars: 200,
}

/** 今天日期（本地时区），格式与记忆插件一致 */
export function today(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/**
 * 清洗待写入内容：去换行、合并空白、去首尾。
 * 超长不截断而是报错——截断会悄悄改变你的意思，不如让你改短。
 */
export function normalizeEntry(text) {
  const value = String(text ?? '').replace(/\s+/gu, ' ').trim()
  if (value.length < LIMITS.minChars) return { ok: false, error: '太短了，至少写 4 个字' }
  if (value.length > LIMITS.maxChars) return { ok: false, error: `太长了，最多 ${LIMITS.maxChars} 字（现在 ${value.length}）` }
  if (value.includes('§')) return { ok: false, error: '内容里不能有分隔符 §' }
  return { ok: true, text: value }
}

/** 找一个已在用的项目目录；没有就用原始 cwd 的哈希新建 */
async function projectDirForWrite(memoryDir, cwd) {
  const candidates = projectKeyCandidates(cwd)
  if (candidates.length === 0) return undefined
  for (const key of candidates) {
    const dir = join(memoryDir, 'projects', key)
    try {
      if ((await stat(dir)).isDirectory()) return { dir, key, created: false }
    } catch {
      /* 不存在就继续试下一个 */
    }
  }
  const key = candidates[0]
  return { dir: join(memoryDir, 'projects', key), key, created: true }
}

/**
 * 追加一条记忆。
 * @param {{memoryDir: string, cwd?: string, scope: 'global'|'project', text: string, now?: Date}} request
 * @returns {Promise<{ok: boolean, error?: string, file?: string, deduped?: boolean, entry?: string, createdDir?: boolean}>}
 */
export async function appendMemory(request) {
  const { memoryDir, cwd, scope } = request
  if (!memoryDir) return { ok: false, error: '没有记忆目录' }
  if (scope !== 'global' && scope !== 'project') return { ok: false, error: 'scope 只能是 global 或 project' }

  const normalized = normalizeEntry(request.text)
  if (!normalized.ok) return { ok: false, error: normalized.error }
  const entry = `[${today(request.now)}] ${normalized.text}`

  let file
  let createdDir = false
  if (scope === 'global') {
    file = join(memoryDir, 'USER.md')
  } else {
    const located = await projectDirForWrite(memoryDir, cwd)
    if (!located) return { ok: false, error: '拿不到工作目录，无法定位项目记忆' }
    file = join(located.dir, 'KEY.md')
    createdDir = located.created
    if (createdDir) await mkdir(located.dir, { recursive: true })
  }

  // 白名单兜底：任何情况下都只允许这两个文件名
  if (!ALLOWED_FILES.some((name) => file.endsWith(name))) return { ok: false, error: '目标文件不在白名单内' }

  // 去重：同样内容已在文件里就不重复写
  let existing = ''
  try {
    existing = await readFile(file, 'utf8')
  } catch {
    existing = ''
  }
  if (existing.includes(normalized.text)) {
    return { ok: true, deduped: true, file, entry }
  }

  const needsBreak = existing !== '' && !existing.endsWith('\n')
  await appendFile(file, `${needsBreak ? '\n' : ''}${entry}\n§\n`, 'utf8')
  return { ok: true, deduped: false, file, entry, createdDir }
}
