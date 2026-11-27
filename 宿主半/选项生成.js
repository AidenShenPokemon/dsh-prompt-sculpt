/**
 * 让模型依据上下文与常识给出「可勾选的具体化口径」。
 *
 * 边界与润色一致（S1 例外）：只在用户点按钮时调用一次；
 * 只发草稿 + 环境摘要，不发记忆；输出必须能被解析成结构化组，否则视为失败。
 */

import { runModelText } from './模型润色.js'
import { summarizeEnv } from './模型润色.js'

export const OPTIONS_SYSTEM = [
  '你是需求澄清助手。用户草稿里常有含糊要求（如「美观」「专业」「简洁」「高级」）。',
  '任务：找出这些含糊说法，并为每一个给出可勾选的具体口径。',
  '只输出 JSON 数组，不要解释、不要前言、不要代码围栏。格式：',
  '[{"label":"美观","options":["字体与字号统一，各层级只用一个档位","行距与段间距一致"]}]',
  '要求：最多 3 组；每组 4–8 条；每条不超过 30 字；',
  '每条必须是可核对的具体做法，不能是「提升美观度」「注意排版」这类空话；',
  '如果草稿里没有含糊说法，输出 []。',
].join('\n')

export function buildOptionsRequest({ draft, env, provider, model }) {
  const text = [
    '## 草稿',
    String(draft ?? '').trim(),
    '',
    '## 当前工作环境',
    summarizeEnv(env) || '（无）',
  ].join('\n')
  return {
    provider,
    model,
    system: OPTIONS_SYSTEM,
    messages: [{ role: 'user', content: [{ type: 'text', text }] }],
    temperature: 0.3,
    maxTokens: 900,
  }
}

/** 解析模型输出：容忍围栏与前后噪声，但形状不对就算失败 */
export function parseOptions(text) {
  const raw = String(text ?? '').trim()
  if (raw === '') return { ok: false, error: '模型没有返回内容' }
  const start = raw.indexOf('[')
  const end = raw.lastIndexOf(']')
  if (start < 0 || end <= start) return { ok: false, error: '模型输出不是 JSON 数组' }
  let parsed
  try {
    parsed = JSON.parse(raw.slice(start, end + 1))
  } catch (error) {
    return { ok: false, error: `JSON 解析失败：${error instanceof Error ? error.message : '未知'}` }
  }
  if (!Array.isArray(parsed)) return { ok: false, error: '模型输出不是数组' }

  const groups = []
  for (const [index, group] of parsed.entries()) {
    if (!group || typeof group !== 'object') continue
    const label = String(group.label ?? '').trim().slice(0, 12)
    const options = (Array.isArray(group.options) ? group.options : [])
      .map((item) => String(item ?? '').replace(/\s+/gu, ' ').trim())
      .filter((item) => item.length >= 4 && item.length <= 40)
      // 空话过滤：「提升美观度」「注意排版」这类没法核对，直接丢掉
      .filter((item) => !/(提升|加强|注意|尽量|更好地|力求|注重|优化一下|好一些)/u.test(item))
      .filter((item, position, list) => list.indexOf(item) === position)
      .slice(0, 8)
    if (label === '' || options.length < 2) continue
    groups.push({ id: `model-${index}`, label, options, from: 'model' })
    if (groups.length >= 3) break
  }
  if (groups.length === 0) return { ok: false, error: '模型没有给出可用的具体化选项' }
  return { ok: true, groups }
}

/**
 * @param {{llm: any, provider: string, model: string, draft: string, env?: any, timeoutMs?: number, signal?: AbortSignal}} request
 */
export async function generateOptions({ llm, provider, model, draft, env, timeoutMs = 60000, signal }) {
  const request = buildOptionsRequest({ draft, env, provider, model })
  const result = await runModelText({
    llm,
    provider,
    model,
    system: request.system,
    messages: request.messages,
    temperature: request.temperature,
    maxTokens: request.maxTokens,
    timeoutMs,
    signal,
  })
  if (!result.ok) return { ok: false, error: result.error, aborted: result.aborted }
  const parsed = parseOptions(result.text)
  if (!parsed.ok) return { ok: false, error: parsed.error, usage: result.usage }
  return { ok: true, groups: parsed.groups, usage: result.usage, provider, model }
}
