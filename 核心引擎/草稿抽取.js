/**
 * 从原始草稿里抽取「目标 / 对象 / 形态 / 隐含约束 / 缺口」。
 * 原则（对应 O7、O8）：只搬运不发明；抽不到就记成缺口，交给骨架里的「待确认」段。
 */

import { TYPE_KEYWORDS, TYPE_PATTERNS, detectVagueGroups } from './条款模板.js'

const CLAUSE_SPLIT = /(?<=[。！？；!?;\n])/u
const ACTION = /(帮|请|做|写|改|实现|整理|分析|生成|设计|开发|翻译|总结|检查|优化|修复|给|出|构建|搭|拆|润色|审查|对比|调研|列|算|画)/u
const VAGUE = /(这个|那个|上面|刚才|之前那个|它)/u

const FORMAT_HINTS = [
  [/readme|说明文档|使用说明|使用手册|文档|说明书|指南/i, 'Markdown 文档'],
  [/ppt|幻灯片|课件|presentation/i, 'PPT 幻灯片'],
  [/表格|excel|csv|xlsx|数据表|透视表/i, '表格 / 电子表格'],
  [/报告|文档|word|docx|方案书/i, '文档 / 报告'],
  [/代码|脚本|函数|组件|实现/i, '代码'],
  [/json/i, 'JSON'],
  [/提纲|大纲|markdown|md\b/i, 'Markdown 提纲'],
]

/** 按句切分，保留标点，便于把原句原样当「目标」 */
export function splitClauses(text) {
  return text.split(CLAUSE_SPLIT).map((s) => s.trim()).filter(Boolean)
}

/** 任务类型判定：强特征优先（表/数据类先手），同分按 dev → data → writing → research 兜底 */
export function detectType(text) {
  const lower = text.toLowerCase()
  // 高具体度类型优先：「整理成文档」「测试用例」这类字面明确，不要被"文档/接口"带偏
  const PRIORITY = [
    ['digest', /(整理成文档|整理成一份|汇总成|收集并整理|资料整理|提炼成|笔记整理|合成一份|汇编)/u],
    ['organize', /(整理一下|整理工作区|归档|归类|清理文件|重命名|收拾|收纳|目录结构)/u],
    ['spec', /(需求文档|需求说明|prd|设计文档|接口文档|技术方案文档)/iu],
    ['sop', /(sop|操作流程|流程规范|工作流|检查清单)/iu],
    ['learn', /(学习计划|学习路线|备考|复习计划|入门路线|怎么学|从零开始学)/u],
    ['prompt', /(提示词|prompt)/iu],
    ['travel', /(行程|旅行|路线安排|出差安排|几天怎么玩)/u],
    ['finance', /(预算|记账|费用|报销|成本核算|账单)/u],
    ['testcase', /(测试用例|用例设计|验收清单|覆盖边界|测试方案)/u],
    ['debug', /(排查|报错|定位问题|为什么不行|复现|crash|不工作|挂了|异常退出)/u],
    ['migrate', /(迁移|升级版本|换框架|替换掉)/u],
    // 注意：只写「上线方案」是规划，不是运维；要更具体的运维语境才算
    ['ops', /(部署|上线到|发布到|灰度发布|监控告警|告警规则|回滚预案|运维|健康检查)/u],
    ['minutes', /(会议纪要|纪要|复盘|周报|月报)/u],
    ['automate', /(批量处理|自动化|定时任务|一键|批处理)/u],
  ]
  for (const [type, pattern] of PRIORITY) {
    if (pattern.test(text)) return type
  }

  // 强特征优先：明确在写文档时，即使出现「插件/接口」也不该判成开发任务
  if (/(readme|说明文档|使用说明|使用手册|操作手册|文档|说明书|指南|教程)/iu.test(text)) return 'writing'
  const scores = Object.entries(TYPE_KEYWORDS).map(([type, words]) => {
    let score = 0
    for (const word of words) if (lower.includes(word.toLowerCase())) score += 1
    return { type, score }
  })
  // 正则补充命中加权 2：它更精准（「这个表」这类），应该压过「报告」这种两栖词
  for (const [type, pattern] of Object.entries(TYPE_PATTERNS)) {
    const entry = scores.find((item) => item.type === type)
    if (entry && pattern.test(text)) entry.score += 2
  }
  const best = scores.sort((a, b) => b.score - a.score)[0]
  if (best.score === 0) return 'general'
  // 报告/总结两栖：只要数据特征压过写作，就判数据
  const data = scores.find((item) => item.type === 'data')
  const writing = scores.find((item) => item.type === 'writing')
  if (best.type === 'writing' && data && data.score >= writing.score) return 'data'
  return best.type
}

/** 目标句：第一条带动作词的句子；都没有则整段截断 */
export function extractGoal(text) {
  const clause = splitClauses(text).find((s) => ACTION.test(s)) ?? text.trim()
  return clause.length > 120 ? `${clause.slice(0, 118)}…` : clause
}

/** 对象：引号/书名号/反引号/文件名/@引用 里第一个看起来像对象的东西 */
export function extractObject(text) {
  const patterns = [
    /「([^」]{1,60})」/u,
    /“([^”]{1,60})”/u,
    /《([^》]{1,60})》/u,
    /`([^`]{1,60})`/u,
    /(@?[\w\u4e00-\u9fa5./\\-]{1,80}\.(?:xlsx|docx|pptx|csv|md|pdf|ts|js|tsx|py|json))/i,
    /@([\w\u4e00-\u9fa5./\\-]{1,80})/u,
  ]
  for (const pattern of patterns) {
    const hit = text.match(pattern)
    if (hit?.[1]) return hit[1].trim()
  }
  return null
}

/** 交付形态 */
export function detectFormat(text) {
  for (const [pattern, label] of FORMAT_HINTS) if (pattern.test(text)) return label
  return null
}

/** 显式篇幅要求 */
export function detectLength(text) {
  const hit = text.match(/(\d+)\s*(页|字|行|条|个|分钟)/u)
  return hit ? `${hit[1]}${hit[2]}` : null
}

/**
 * 禁止性要求（「别动别的功能」「不要改接口」）。
 * 这类话最容易被执行者当成客套话忽略，必须捞出来变成可判定的边界。
 * 按逗号也切一刀：一句话里常混着「做什么，但别做什么」。
 */
export function detectNegations(text) {
  return text
    .split(/[，,。！？；!?;\n]/u)
    .map((clause) => clause.trim())
    .filter((clause) => /(别|不要|不许|禁止|不能|无需|不用|不准)/u.test(clause))
    .map((clause) => clause.replace(/[。！？；!?;\s]+$/u, '').trim())
    .filter((clause) => clause.length >= 2 && clause.length <= 40)
    .map((clause) => clause.replace(/^别/u, '不要').replace(/^不许|^不准/u, '不得'))
    .slice(0, 2)
}

/** 是否已经是任务书（避免二次套壳，对应「不重复注入」） */
export function isStructured(text) {
  const marks = ['验收基准', '硬约束', '创作授权', '不偏离目标', '诚实报告']
  return marks.filter((mark) => text.includes(mark)).length >= 2
}

/**
 * 缺口 → 待确认问题（O8：≤3 个，按重要性排序，每个都带默认假设）。
 * @returns {{q: string, assumption: string}[]}
 */
export function findQuestions(draft, slots) {
  const pool = []
  if (!slots.object && VAGUE.test(draft)) {
    pool.push({
      q: '你说的「这个 / 那个」具体指哪个文件或哪段范围？',
      assumption: '默认按当前会话里最近提到的对象处理。',
    })
  }
  if (!/(验收|标准|算完成|检查点|够用)/u.test(draft)) {
    pool.push({
      q: '怎样算做完？给 1–3 条你能核对的验收标准最省事。',
      assumption: '默认采用本骨架「一、唯一验收基准」里的条目。',
    })
  }
  if (!slots.format) {
    pool.push({
      q: '最终交付形态是什么：对话里直接给成品，还是要写文件？',
      assumption: '默认直接在对话里给成品，不额外生成文件。',
    })
  }
  if (slots.type === 'data' && !/(口径|时间范围|统计方式|截止)/u.test(draft)) {
    pool.push({
      q: '数据口径与时间范围是什么？',
      assumption: '默认使用给定数据的全部行，不做时间过滤，口径在报告里写明。',
    })
  }
  if (slots.type === 'dev' && !/(node|python|typescript|react|vue|java|go|rust|版本)/i.test(draft)) {
    pool.push({
      q: '技术栈与运行环境是什么？',
      assumption: '默认沿用当前仓库已有的栈与版本。',
    })
  }
  return pool.slice(0, 3)
}

/**
 * 这次任务会不会产出文件（决定要不要注入「产出组织」条款）。
 * 写作类默认不产出文件，除非草稿里明确提到文件/目录/导出；开发、数据、调研默认会。
 */
export function detectDeliverable(text, type, format) {
  const fileHint = /(文件|文件夹|目录|脚本|项目|工程|仓库|源码|导出|打包|部署|生成|落地)/u
  if (fileHint.test(text)) return true
  if (type === 'writing') return false
  return type === 'dev' || type === 'data' || type === 'research' || format !== null
}

/**
 * 这条指令是不是"跟项目无关的短任务"（翻译一句、解释一个词、算个数）。
 * 判断只看字面：没有项目/文件/目录/代码这类锚点，且本身很短。
 */
import { RIGOR_HINTS } from './条款模板.js'

export function isStandaloneShort(text) {
  const body = String(text ?? '').trim()
  if (body.length > 40) return false
  const projectAnchor = /(项目|仓库|工作区|工程|文件|目录|脚本|插件|接口|代码|模块|仓库|readme|package\.json|@[\w./-]+|\.(?:py|js|ts|tsx|md|json|xlsx|csv)\b)/iu
  if (projectAnchor.test(body)) return false
  if (/这是|上面|刚才|之前那个|这个表|那个文件/u.test(body)) return false
  return true
}

/** 一次性抽取全部槽位 */
export function extract(draft) {
  const text = draft.trim()
  const type = detectType(text)
  const slots = {
    type,
    goal: extractGoal(text),
    object: extractObject(text),
    format: detectFormat(text),
    length: detectLength(text),
    negations: detectNegations(text),
    structured: isStructured(text),
  }
  slots.deliverable = detectDeliverable(text, type, slots.format)
  // 模糊词：只给候选，不自动生效（界面里勾选后才进提示词）
  slots.standalone = isStandaloneShort(text)
  slots.rigor = RIGOR_HINTS.test(text)
  slots.vagueGroups = detectVagueGroups(text).map((group) => ({
    id: group.id,
    label: group.label,
    options: group.options,
  }))
  slots.questions = findQuestions(text, slots)
  return slots
}
