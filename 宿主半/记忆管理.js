/**
 * 记忆管理：解析 / 浏览 / 删除。
 *
 * 边界：
 *   - 浏览：只读，随便看；
 *   - 新增：复用 记忆写入.js（只追加）；
 *   - 删除：**改写整个文件**——超出 D15「只追加」的授权，所以必须显式传 allowRewrite: true，
 *     且界面上要二次确认。默认不提供这条路。
 */

import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

import { projectKeyCandidates } from './聚合.js'

/** 一条记录：`[日期] 内容`，条目之间用 § 分隔 */
export function parseEntries(text) {
  if (typeof text !== 'string' || text.trim() === '') return []
  return text
    .split(/^§\s*$/mu)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk !== '')
    .map((chunk, index) => {
      const match = chunk.match(/^\[(\d{4}-\d{2}-\d{2})\]\s*([\s\S]*)$/u)
      const date = match?.[1] ?? ''
      const body = (match?.[2] ?? chunk).trim()
      return {
        order: index,
        date,
        text: body,
        // 稳定 id：同一内容同一 id，删除时按它定位（不依赖行号，文件被改过也不怕）
        id: createHash('sha1').update(`${date}\n${body}`).digest('hex').slice(0, 10),
      }
    })
}

/** 把条目数组拼回文件格式（保留原顺序） */
export function serializeEntries(entries) {
  if (!entries.length) return ''
  return `${entries.map((entry) => `[${entry.date}] ${entry.text}`).join('\n§\n')}\n§\n`
}

async function readText(path) {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return ''
  }
}

/** 定位项目目录（只在已存在时返回，管理页不主动造目录） */
async function existingProjectDir(memoryDir, cwd) {
  for (const key of projectKeyCandidates(cwd)) {
    const dir = join(memoryDir, 'projects', key)
    const text = await readText(join(dir, 'KEY.md'))
    if (text !== '') return { dir, key }
  }
  return undefined
}

/**
 * 列出两个作用域的记忆。
 * @param {{memoryDir: string, cwd?: string, query?: string}} request
 */
export async function listMemories({ memoryDir, cwd, query }) {
  const keyword = typeof query === 'string' ? query.trim() : ''
  const keep = (entry) => keyword === '' || entry.text.includes(keyword) || entry.date.includes(keyword)

  const globalEntries = parseEntries(await readText(join(memoryDir, 'USER.md'))).filter(keep)

  let project = { key: null, entries: [] }
  const located = await existingProjectDir(memoryDir, cwd)
  if (located) {
    const text = await readText(join(located.dir, 'KEY.md'))
    project = { key: located.key, entries: parseEntries(text).filter(keep) }
  }

  return {
    global: globalEntries.slice(-200).reverse(), // 新的在前
    project: { key: project.key, entries: project.entries.slice(-200).reverse() },
    counts: { global: globalEntries.length, project: project.entries.length },
  }
}

/**
 * 删除一条。**会改写文件**，必须 allowRewrite 才执行。
 * @param {{memoryDir: string, cwd?: string, scope: 'global'|'project', id: string, allowRewrite: boolean}} request
 */
export async function deleteMemory({ memoryDir, cwd, scope, id, allowRewrite }) {
  if (allowRewrite !== true) return { ok: false, needsApproval: true, error: '删除会改写记忆文件，需要你明确同意' }
  if (scope !== 'global' && scope !== 'project') return { ok: false, error: 'scope 不合法' }
  if (typeof id !== 'string' || id === '') return { ok: false, error: '缺少 id' }

  let file
  if (scope === 'global') {
    file = join(memoryDir, 'USER.md')
  } else {
    const located = await existingProjectDir(memoryDir, cwd)
    if (!located) return { ok: false, error: '本项目还没有记忆文件' }
    file = join(located.dir, 'KEY.md')
  }

  const before = await readText(file)
  const entries = parseEntries(before)
  const kept = entries.filter((entry) => entry.id !== id)
  if (kept.length === entries.length) return { ok: false, error: '没找到这条（可能已被改动）' }

  await writeFile(file, serializeEntries(kept), 'utf8')
  return { ok: true, removed: entries.length - kept.length, remaining: kept.length }
}
