/**
 * 把组装结果渲染成固定的五块（O9）：提示词 / 改动说明 / 约束清单 / 待确认 / 增强建议。
 * 悬浮窗与 CLI 共用这一份渲染，保证「窗里看到的」和「命令行验证的」是同一个东西。
 */

import { TYPE_LABELS } from './条款模板.js'

/** 五块全文（Markdown），适合存成 .md 或整段贴进对话 */
export function renderReport(result) {
  if (!result.ok) return `优化失败：${result.reason ?? '未知原因'}`
  if (result.skipped) {
    return [
      '## ① 优化后提示词', '', result.optimized.trim(), '',
      '## ② 改动说明', ...result.changes.map((c) => `- **${c.title}**：${c.detail}`), '',
      '## ④ 仍需确认的点', ...(result.questions.length ? result.questions.map((q) => `- ${q.q}\n  - 默认假设：${q.assumption}`) : ['- 无']),
    ].join('\n')
  }
  const lines = []
  lines.push(`> ${TYPE_LABELS[result.slots.type]} · ${result.level === 'light' ? '轻' : result.level === 'heavy' ? '重' : '中'}档 · 已注入约束 ${result.stats.hard} 条 · 授权 ${result.stats.auth} 条`)
  lines.push('', '## ① 优化后提示词', '', result.optimized.trim(), '')

  lines.push('## ② 改动说明')
  for (const change of result.changes) lines.push(`- **${change.title}**：${change.detail}`)
  lines.push('')

  lines.push(`## ③ 注入的约束清单（${result.constraints.length} 条，每条可单独删）`)
  for (const item of result.constraints) lines.push(`- [${item.id}] ${item.text}`)
  lines.push('')

  lines.push('## ④ 仍需你确认的点')
  if (result.questions.length === 0) lines.push('- 暂无；可以直接采纳。')
  for (const question of result.questions) {
    lines.push(`- ${question.q}`)
    lines.push(`  - 默认假设：${question.assumption}`)
  }
  lines.push('')

  lines.push('## ⑤ 可选增强建议（勾选后才做，不勾选不影响采纳）')
  for (const item of result.enhancements) lines.push(`- [ ] ${item}`)
  return lines.join('\n')
}

/** 一行摘要，给「停顿后的小提示」用 */
export function renderHint(result) {
  if (!result.ok) return '优化失败，原文已保留'
  if (result.skipped) return '已是任务书，无需再套'
  return `已优化 · ${TYPE_LABELS[result.slots.type]} · 约束 ${result.stats.hard} 条`
}
