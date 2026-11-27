/**
 * 聚合层：只读采集「环境 / 记忆」，脱敏后交给组装器。
 *
 * 三条硬边界（对应任务书 S1–S4）：
 *   1. 只读：只用 readFile / readdir / stat，不写、不删、不改；
 *   2. 不落盘：返回值是内存对象，调用方用完即弃；
 *   3. 失败即降级：任一源取不到就给空串并记进 meta.sources，绝不抛给上层。
 *
 * 会话上下文（最近几条消息）不在这里：那是客户端已有的数据，不需要 IO。
 */

import { createHash } from 'node:crypto'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

/** 各源的字数与条目上限：宁可少读，不可读爆 */
export const LIMITS = {
  topLevelEntries: 40,
  stackDeps: 20,
  stackScripts: 10,
  userChars: 1500,
  memoryChars: 2500,
  projectChars: 1500,
  timeoutMs: 200,
}

/** 脱敏规则：命中即打码，并计入 meta.redactions */
export const REDACTION_RULES = [
  { type: '密钥', re: /sk-[A-Za-z0-9_-]{16,}/gu },
  { type: '密钥', re: /ghp_[A-Za-z0-9]{20,}/gu },
  { type: '密钥', re: /AKIA[0-9A-Z]{16}/gu },
  { type: '令牌', re: /Bearer\s+[A-Za-z0-9._-]{16,}/gu },
  { type: '键值对', re: /(?:api[_-]?key|token|secret|password)\s*[：:=]\s*[^\s"']{6,}/giu },
  // 主目录换成 ~：既要藏住用户名，也别把后半段路径涂掉（否则读不懂）
  { type: '主目录', re: /[A-Za-z]:\\Users\\[^\\\s]+/gu, to: '~' },
  { type: '主目录', re: /\/(?:home|Users)\/[^/\s]+/gu, to: '~' },
  { type: '内网地址', re: /\b(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){1,3}\b/gu },
  {
    type: '长串',
    re: /\b[A-Za-z0-9]{32,}\b/gu,
    // 只打"像密钥"的：同时含大小写字母与数字；纯十六进制（git commit / 内容哈希）放行
    accept: (match) => !/^[0-9a-fA-F]+$/u.test(match)
      && /[a-z]/u.test(match) && /[A-Z]/u.test(match) && /\d/u.test(match),
  },
]

/** 打码：返回替换后的文本与命中统计 */
export function redact(input) {
  let text = typeof input === 'string' ? input : ''
  const counts = new Map()
  for (const { type, re, to, accept } of REDACTION_RULES) {
    text = text.replace(re, (match) => {
      if (match.includes('‹已隐藏:')) return match // 别把上一轮的打码标记再包一层
      if (typeof accept === 'function' && !accept(match)) return match // 形态像、但判定不是秘密
      counts.set(type, (counts.get(type) ?? 0) + 1)
      return to ?? `‹已隐藏:${type}›`
    })
  }
  const redactions = [...counts].map(([type, count]) => ({ type, count }))
  return { text, redactions }
}

/** 截断并标记 */
export function clip(text, max) {
  const value = typeof text === 'string' ? text.trim() : ''
  if (value.length <= max) return { text: value, truncated: false }
  return { text: `${value.slice(0, max)}…（已截断）`, truncated: true }
}

/**
 * 记忆插件的项目目录名：`sha1(cwd)` 前 12 位，且**不做路径归一化**
 * （见 dsh-memory-evolve 的 projectHash）。所以两种分隔符都当候选试。
 */
export function projectKeyCandidates(cwd) {
  if (typeof cwd !== 'string' || cwd === '') return []
  const variants = new Set([cwd, cwd.replace(/\\/gu, '/'), cwd.replace(/\//gu, '\\')])
  return [...variants].map((path) => createHash('sha1').update(path).digest('hex').slice(0, 12))
}

/** 带超时的异步调用；超时返回 undefined，绝不抛 */
async function withTimeout(promise, ms = LIMITS.timeoutMs) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((resolve) => { timer = setTimeout(() => resolve(undefined), ms) }),
    ])
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

async function isDirectory(path) {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

async function readText(path, max) {
  const raw = await withTimeout(readFile(path, 'utf8'))
  if (typeof raw !== 'string') return undefined
  return clip(raw, max)
}

/** 目标目录的一层名字 + package.json 里的栈信息（不读版本、不读源码） */
export async function collectEnvironment(cwd) {
  const env = { cwd: cwd ?? '', topLevel: [], stack: null, readable: false }
  if (!cwd) return env

  const entries = await withTimeout(readdir(cwd, { withFileTypes: true }))
  env.readable = Array.isArray(entries)
  if (Array.isArray(entries)) {
    // 构建/缓存垃圾不进提示词：它们只会挤掉真正相关的东西
    const JUNK = /^(pip-|__pycache__$|node_modules$|\.venv$|venv$|dist$|build$|tmp$|temp$|\.cache$|.*\.egg-info$)/iu
    const visible = entries.filter((entry) => !entry.name.startsWith('.') && !JUNK.test(entry.name))
    const dirs = visible.filter((entry) => entry.isDirectory()).map((entry) => `${entry.name}/`)
    const files = visible.filter((entry) => !entry.isDirectory()).map((entry) => entry.name)
    // 目录优先：目录通常更能说明"这个仓库是什么"
    env.topLevel = [...dirs, ...files].slice(0, LIMITS.topLevelEntries)
  }

  const pkg = await readText(join(cwd, 'package.json'), 20000)
  if (pkg?.text) {
    try {
      const parsed = JSON.parse(pkg.text.replace(/…（已截断）$/u, ''))
      env.stack = {
        name: typeof parsed.name === 'string' ? parsed.name : undefined,
        scripts: Object.keys(parsed.scripts ?? {}).slice(0, LIMITS.stackScripts),
        deps: Object.keys(parsed.dependencies ?? {}).slice(0, LIMITS.stackDeps),
      }
      env.readable = true
    } catch {
      env.stack = null // package.json 坏了就当没有，不影响其它源
    }
  }
  return env
}

/** 定位本项目在 projects/ 下的目录：候选哈希逐个试，找不到就返回 undefined */
export async function resolveProjectDir(memoryDir, cwd) {
  for (const key of projectKeyCandidates(cwd)) {
    const dir = join(memoryDir, 'projects', key)
    if (await isDirectory(dir)) return { dir, key }
  }
  return undefined
}

/** 记忆：USER.md / MEMORY.md / projects/<hash>/KEY.md，各取首部 */
export async function collectMemory(memoryDir, cwd) {
  const memory = { user: '', longTerm: '', project: '', projectKey: null }
  if (!memoryDir) return memory

  const user = await readText(join(memoryDir, 'USER.md'), LIMITS.userChars)
  if (user) memory.user = user.text

  const longTerm = await readText(join(memoryDir, 'MEMORY.md'), LIMITS.memoryChars)
  if (longTerm) memory.longTerm = longTerm.text

  const located = await resolveProjectDir(memoryDir, cwd)
  if (located) {
    const project = await readText(join(located.dir, 'KEY.md'), LIMITS.projectChars)
    if (project) memory.project = project.text
    memory.projectKey = located.key
  }
  return memory
}

/**
 * 总入口：按开关采集，脱敏，返回内存对象。
 * @param {{cwd?: string, memoryDir?: string, include?: {env?: boolean, memory?: boolean}}} options
 */
export async function collectAll(options = {}) {
  const started = Date.now()
  const include = { env: true, memory: true, ...(options.include ?? {}) }
  const { cwd, memoryDir } = options

  const env = include.env ? await collectEnvironment(cwd) : { cwd: '', topLevel: [], stack: null }
  const memory = include.memory ? await collectMemory(memoryDir, cwd) : { user: '', longTerm: '', project: '', projectKey: null }

  // 打码：主目录路径最容易混在环境信息里
  const redactionTotals = new Map()
  const absorb = (result) => {
    for (const { type, count } of result.redactions) {
      redactionTotals.set(type, (redactionTotals.get(type) ?? 0) + count)
    }
    return result.text
  }

  const safeEnv = {
    cwd: absorb(redact(env.cwd)),
    topLevel: env.topLevel.map((name) => absorb(redact(name))),
    stack: env.stack,
  }
  const safeMemory = {
    user: absorb(redact(memory.user)),
    longTerm: absorb(redact(memory.longTerm)),
    project: absorb(redact(memory.project)),
    projectKey: memory.projectKey,
  }

  const chars = safeEnv.cwd.length + safeEnv.topLevel.join('').length
    + (env.stack ? JSON.stringify(env.stack).length : 0)
    + safeMemory.user.length + safeMemory.longTerm.length + safeMemory.project.length

  return {
    env: safeEnv,
    memory: safeMemory,
    meta: {
      sources: {
        env: include.env && env.readable === true,
        memory: include.memory && (safeMemory.user !== '' || safeMemory.longTerm !== ''),
        project: include.memory && safeMemory.project !== '',
      },
      redactions: [...redactionTotals].map(([type, count]) => ({ type, count })),
      chars,
      elapsedMs: Date.now() - started,
    },
  }
}
