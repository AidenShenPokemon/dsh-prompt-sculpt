/**
 * L1 原型演示：三组真实模糊提示词 → 五块输出，并做自检（不联网、不装插件）。
 * 运行：node demo.js
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { optimize, renderHint, renderReport } from '../核心引擎/入口.js'

const here = dirname(fileURLToPath(import.meta.url))

const CASES = [
  {
    file: '01-数据分析.md',
    title: '数据：把这个表整理一下，做个报告',
    draft: '把这个表整理一下，做个报告',
  },
  {
    file: '02-代码开发.md',
    title: '开发：改登录那个 bug',
    draft: '帮我改下登录那个 bug，快点，别动别的功能',
    level: 'medium',
  },
  {
    file: '03-写作表达.md',
    title: '写作：AI 对教育影响的公众号文章',
    draft: '写一篇 AI 对教育影响的公众号文章，800 字，别太学术',
    level: 'heavy',
  },
]

mkdirSync(join(here, '..', '示例输出'), { recursive: true })

const rows = []
const failures = []

for (const testCase of CASES) {
  const result = optimize(testCase.draft, { level: testCase.level ?? 'medium', context: { cwd: 'D:\\混沌与分形小组作业' } })
  const report = renderReport(result)
  writeFileSync(join(here, '..', '示例输出', testCase.file), `${report}\n`, 'utf8')
  rows.push({
    case: testCase.title,
    type: result.ok && !result.skipped ? result.stats.typeLabel : '—',
    hard: result.ok ? result.stats.hard : '—',
    auth: result.ok ? result.stats.auth : '—',
    questions: result.ok ? result.questions.length : '—',
    chars: result.ok ? result.stats.chars : '—',
    ms: result.ok ? result.stats.elapsedMs : '—',
  })
  // 自检（A2）：硬约束 5–7 条、禁止与授权成对、无空话
  if (result.ok && !result.skipped) {
    const { hard, auth } = result.stats
    if (hard < 5) failures.push(`${testCase.file}: 硬约束只有 ${hard} 条（应 ≥5）`)
    if (hard > 7) failures.push(`${testCase.file}: 硬约束 ${hard} 条（应 ≤7）`)
    if (auth < 3) failures.push(`${testCase.file}: 授权只有 ${auth} 条，禁止与授权不成对`)
    // 只查正文：自检段里本身就要举这些词作反例，不能算违规
    for (const line of result.optimized.split('\n')) {
      if (line.includes('不可判定的词')) continue
      for (const word of ['尽可能', '尽力', '务必完美', '高度重视']) {
        if (line.includes(word)) failures.push(`${testCase.file}: 出现不可判定的空话「${word}」→ ${line.trim().slice(0, 40)}`)
      }
    }
  }
}

/** 中文按 2 列宽计算，否则表格会错位 */
const width = (text) => [...String(text)].reduce((sum, char) => sum + (/[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/u.test(char) ? 2 : 1), 0)
const pad = (text, columns) => String(text) + ' '.repeat(Math.max(0, columns - width(text)))

console.log('L1 原型自检结果')
console.log('-'.repeat(96))
console.log(pad('用例', 36) + pad('类型', 12) + pad('约束', 6) + pad('授权', 6) + pad('待确认', 8) + pad('字符', 8) + '用时')
for (const row of rows) {
  console.log(pad(row.case, 36) + pad(row.type, 12) + pad(row.hard, 6) + pad(row.auth, 6) + pad(row.questions, 8) + pad(row.chars, 8) + `${row.ms}ms`)
}
console.log('-'.repeat(96))
console.log(failures.length === 0 ? '✅ 全部通过（5≤硬约束≤7、授权≥3、无空话）' : `❌ 失败：\n${failures.join('\n')}`)
console.log('')

// 把第一组完整打出来，便于人工看效果
const first = optimize(CASES[0].draft, { context: { cwd: 'D:\\混沌与分形小组作业' } })
console.log(`停顿提示条文案：${renderHint(first)}`)
console.log('')
console.log(renderReport(first))
