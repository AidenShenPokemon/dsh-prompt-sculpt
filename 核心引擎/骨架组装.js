/**
 * 骨架组装：把抽取到的槽位 + 模板素材拼成「约束—创造双螺旋」任务书。
 * 输出严格按第五章结构；硬约束条数由 O4 守住 5–7 条（超了按优先级裁剪并记录理由）。
 */

import {
  ACCEPTANCE,
  ACCEPTANCE_PRO,
  RIGOR, AUTH, ENHANCEMENTS, HARD, MEMORY_GUIDE, TYPE_AUTHORIZATIONS, TYPE_CONSTRAINTS, TYPE_LABELS,
} from './条款模板.js'
import { extract } from './草稿抽取.js'

/**
 * 三档强度预算（见 O11）：核心 5 条（原「严格按要求」与「不降级交付」已合并成一条），
 * 类型专属条款、产出组织条款各占 1 位，总数最多 7 条。
 */
const LEVELS = {
  light: {
    hard: ['goal', 'noFabricate', 'honest'],
    auth: ['decide'],
    sections: ['goal', 'hard', 'output'],
    rhythm: false,
    allowType: false,
    allowOutput: false,
  },
  medium: {
    hard: ['goal', 'strict', 'noFabricate', 'conflict', 'honest'],
    auth: ['decide', 'goal', 'noBlind', 'noScope', 'quality'],
    sections: ['goal', 'hard', 'auth', 'edge', 'output', 'memory'],
    rhythm: true,
    allowType: true,
    allowOutput: true,
  },
  heavy: {
    hard: ['goal', 'strict', 'noFabricate', 'conflict', 'honest', 'rhythm'],
    auth: ['decide', 'goal', 'noBlind', 'noScope', 'quality'],
    sections: ['goal', 'hard', 'auth', 'edge', 'output', 'memory', 'selfcheck'],
    rhythm: true,
    allowType: false,
    allowOutput: true,
  },
}

/** 万一超 7 条，先砍最不普适的；「产出组织」是你明确要的，排在最后才砍 */
const DROP_ORDER = ['rigor2', 'rhythm', 'conflict', 'type']

/** 给用户看的条款名（notes 里不能暴露 H6 这种内部编号） */
const HUMAN_NAME = {
  rigor2: '补充的证据分级条款',
  type: '任务类型专属条款',
  rhythm: '节奏（先给方案 → 我确认 → 再展开）',
  conflict: '冲突与不确定',
  type: '类型专属条款',
  output: '产出组织与收尾',
}

/** 通用表达类关键词：命中就与任务无关也值得带上 */
const STYLE_WORDS = /(中文|英文|简洁|详细|结论|格式|风格|汇报|排版|语气)/u

/** 领域要求类关键词：必须和草稿沾边才注入 */
const DOMAIN_WORDS = /(用户(要求|偏好|希望)|不要|别用|先给)/u

/** 清洗成候选句：切条目 → 去日期 → 取首句 → 截断。带作用域：user/longTerm 都是全局 */
export function listPreferenceCandidates(memory) {
  const raw = [memory?.user, memory?.longTerm]
    .filter((text) => typeof text === 'string' && text !== '')
    .join('\n§\n')
  return [...new Set(raw
    .split(/§|\n/u)
    .map((line) => line.replace(/^\s*\[\d{4}-\d{2}-\d{2}\]\s*/u, '').replace(/^\s*[-*·]\s*/u, '').trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line) => line.split(/[。；;]/u)[0].trim())
    .map((line) => (line.length > 40 ? `${line.slice(0, 40)}…` : line))
    .filter((line) => line.length >= 6)
    .filter((line) => STYLE_WORDS.test(line) || DOMAIN_WORDS.test(line))
    // 环境事实不是偏好：带盘符路径、解释器、脚本参数的一律跳过
    .filter((line) => !/[A-Za-z]:[\\/]|\.exe|\.py\b|paramiko|解释器|pid/iu.test(line))
    .map((text) => ({ text, scope: 'global' })))]
}

/** 中文按 2 字切词、英文按 3 字以上切词，用来判断"这条记忆跟本次任务沾不沾边" */
function draftTerms(draft) {
  const terms = new Set()
  for (const chunk of String(draft).match(/[\u4e00-\u9fa5]+/gu) ?? []) {
    for (let index = 0; index + 2 <= chunk.length; index += 1) terms.add(chunk.slice(index, index + 2))
  }
  for (const word of String(draft).match(/[A-Za-z][A-Za-z0-9_-]{2,}/gu) ?? []) terms.add(word.toLowerCase())
  return terms
}

/**
 * 挑要注入的偏好：
 *   - 通用表达类（中文/简洁/结论优先…）常驻，最多 1 条；
 *   - 领域要求类只在草稿与它共享词的时候注入。
 * 记忆是追加式的，越靠后越新，所以从后往前挑。
 */
export function pickPreferences(memory, draft = '', limit = 2) {
  const terms = draftTerms(draft)
  const relevant = (line) => [...terms].some((term) => (term.length >= 2 ? line.toLowerCase().includes(term) : false))
  const candidates = listPreferenceCandidates(memory)
  const picked = []
  const taken = (entry) => picked.some((item) => item.text === entry.text)
  // 通用表达优先（最新一条）
  for (let index = candidates.length - 1; index >= 0 && picked.length < 1; index -= 1) {
    if (STYLE_WORDS.test(candidates[index].text)) picked.push(candidates[index])
  }
  // 领域要求：相关才带
  for (let index = candidates.length - 1; index >= 0 && picked.length < limit; index -= 1) {
    const entry = candidates[index]
    if (taken(entry) || !DOMAIN_WORDS.test(entry.text)) continue
    if (relevant(entry.text)) picked.push(entry)
  }
  return picked
}

/** 从项目记忆里挑背景事实 */
export function pickProjectFacts(memory, limit = 2) {
  if (typeof memory?.project !== 'string' || memory.project === '') return []
  const lines = memory.project.split('\n')
    .map((line) => line.replace(/^\s*[-*·]\s*/u, '').trim())
    .filter((line) => line.length >= 4 && line.length <= 80 && !line.startsWith('#'))
  return [...new Set(lines)].slice(0, limit)
}

/** 验收基准：类型种子优先（去重），再补显式禁止/形态/篇幅，最多 5 条 */
function acceptanceFor(slots, level) {
  const items = []
  // 专业语境（工程/项目/科研）：首条用可核对的专业验收
  if (slots.rigor && ACCEPTANCE_PRO[slots.type]) items.push(ACCEPTANCE_PRO[slots.type])
  const seeds = ACCEPTANCE[slots.type] ?? ACCEPTANCE.general
  for (const seed of seeds) {
    // 已经抽到明确篇幅时，不再重复「篇幅符合要求」这类泛泛条目
    if (slots.length && seed.includes('篇幅')) continue
    items.push(seed)
  }
  for (const negation of slots.negations ?? []) {
    items.push(`硬边界：${negation}——越线即算失败。`)
  }
  if (slots.object) items.push(`对象明确：只处理「${slots.object}」，不擅自扩大范围。`)
  if (slots.format) items.push(`交付形态为「${slots.format}」，可直接使用，不需要我再排版。`)
  if (slots.length) items.push(`篇幅按「${slots.length}」交付。`)
  if (!items.length) items.push(ACCEPTANCE.general[0])
  return level === 'light' ? items.slice(0, 2) : items.slice(0, 5)
}

/** 精简档适用的类型：这几类短指令不需要完整七段 */
const COMPACT_TYPES = new Set(['general', 'translate', 'teach'])

/** 精简档：短、准、仍然保留"不虚构 + 不确定就问" */
function composeCompact(draft, slots, options, started) {
  const items = []
  const seeds = ACCEPTANCE[slots.type] ?? ACCEPTANCE.general
  for (const seed of seeds) if (items.length < 3) items.push(seed)
  if (slots.length) items.push(`篇幅按「${slots.length}」。`)
  while (items.length < 2) items.push('结果可直接用，不需要我再加工。')

  const lines = [
    `# 任务：${slots.goal.replace(/[。！？!?]\s*$/u, '')}`,
    '',
    `- 目标：${slots.goal}`,
    '- 要满足：',
    ...items.slice(0, 3).map((item, index) => `  ${index + 1}. ${item}`),
    `- 交付：${slots.format ?? '直接给结果'}`,
    '- 边界：不要编造事实、数字、路径；不确定就先问我，最多 3 个问题，每个都带你的默认假设。',
    `- 自检：交付前对照上面 ${Math.min(items.length, 3)} 条打勾，有做不到的说明原因。`,
  ]
  if (slots.negations?.length) {
    lines.splice(4, 0, `- 硬边界：${slots.negations.join('；')}`)
  }
  const optimized = `${lines.join('\n')}\n`
  return {
    ok: true, level: 'compact', slots, optimized,
    changes: [
      { title: '用了精简档', detail: '这条指令与项目无关且很短，完整七段反而增加阅读负担；保留目标、三条要求、边界与自检。' },
    ],
    constraints: [
      { id: 'C1', kind: 'hard', text: '不虚构：不确定的事实/数字/路径先问，不编造。' },
      { id: 'C2', kind: 'hard', text: '不确定就问：最多 3 个问题，每个带默认假设。' },
    ],
    questions: slots.questions,
    enhancements: [],
    choices: options.extraChoices ?? [],
    stats: {
      hard: 2,
      auth: 0,
      chars: optimized.length,
      elapsedMs: Date.now() - started,
      typeLabel: TYPE_LABELS[slots.type],
      memoryScope: { global: 0, project: 0 },
      sources: { env: false, memory: false },
      compact: true,
    },
  }
}

/** 组装一份提示词 */
export function compose(draft, options = {}) {
  const started = Date.now()
  const slots = extract(draft)
  // 显式选精简档，或"与项目无关的短指令"自动走精简档
  if (options.level === 'compact'
    || (!options.level && slots.standalone && COMPACT_TYPES.has(slots.type))) {
    return composeCompact(draft, slots, options, started)
  }
  const level = LEVELS[options.level] ? options.level : 'medium'
  const plan = LEVELS[level]
  const notes = []

  // —— 已是任务书：不重复套壳（避免「骨架叠骨架」）
  if (slots.structured) {
    return {
      ok: true, skipped: true, level, slots,
      optimized: draft,
      changes: [{ title: '未改写', detail: '原文已包含验收基准/硬约束等结构，再套一层只会更难读；本次不注入。' }],
      constraints: [], questions: slots.questions, enhancements: [],
      stats: { hard: 0, auth: 0, chars: draft.length, elapsedMs: Date.now() - started },
    }
  }

  // —— 硬约束：核心条款 + 类型专属 + 产出组织，守住 ≤7
  let candidates = plan.hard.map((key) => ({ key, item: HARD[key] }))
  // 专业语境：用「可复现 / 证据分级 / 指标口径 / 变更可控」顶替通用类型条款
  const RIGOR_BY_TYPE = {
    dev: RIGOR.change,
    data: RIGOR.repro,
    research: RIGOR.repro,
    plan: RIGOR.change,
    review: RIGOR.metric,
    writing: RIGOR.evidence,
    slides: RIGOR.evidence,
    teach: RIGOR.evidence,
    translate: RIGOR.evidence,
    organize: RIGOR.change,
    digest: RIGOR.evidence,
    debug: RIGOR.repro,
    migrate: RIGOR.change,
    automate: RIGOR.repro,
    ops: RIGOR.change,
    minutes: RIGOR.evidence,
    testcase: RIGOR.repro,
    spec: RIGOR.change,
    sop: RIGOR.change,
    learn: RIGOR.metric,
    prompt: RIGOR.evidence,
    finance: RIGOR.metric,
    travel: RIGOR.evidence,
    general: RIGOR.evidence,
  }
  const typeItem = slots.rigor
    ? (RIGOR_BY_TYPE[slots.type] ?? RIGOR.evidence)
    : TYPE_CONSTRAINTS[slots.type]
  if (plan.allowType && typeItem) {
    candidates.push({ key: 'type', item: typeItem })
  }
  if (slots.rigor && slots.type === 'research') {
    candidates.push({ key: 'rigor2', item: RIGOR.evidence })
  }
  if (plan.allowOutput && slots.deliverable) {
    candidates.push({ key: 'output', item: HARD.output })
  }
  while (candidates.length > 7) {
    const victimKey = DROP_ORDER.find((key) => candidates.some((entry) => entry.key === key))
    if (!victimKey) break
    const victim = candidates.find((entry) => entry.key === victimKey)
    candidates = candidates.filter((entry) => entry.key !== victimKey)
    notes.push(`为守住「硬约束 ≤ 7 条」的上限，本任务没有注入「${HUMAN_NAME[victimKey]}」，因为它和当前任务关系最远；需要的话在发送前手动补一句即可。`)
  }
  // 用户手动删掉的条款（O10：逐条可删，删后仍自洽）
  const dropped = new Set(options.dropConstraints ?? [])
  const constraints = candidates
    .map((entry) => entry.item)
    .filter((item) => !dropped.has(item.id))

  const authorizations = plan.auth.map((key) => AUTH[key])
  const acceptance = acceptanceFor(slots, level)
  // 只认属于已命中模糊词组的选项；提到函数作用域，后面改动说明还要用
  // 具体化候选只来自模型（options.extraChoices）；本地预设不再出现在面板里
  const allGroups = [...(options.extraChoices ?? [])]
  const allowedOptions = new Set(allGroups.flatMap((group) => group.options))
  const chosen = [...new Set(options.chosenOptions ?? [])].filter((item) => allowedOptions.has(item))

  const sections = []
  const add = (title, lines) => sections.push({ title, lines })

  // 一、目标与验收基准
  const goalLines = [`- 目标：${slots.goal}`]
  if (slots.object) goalLines.push(`- 对象：${slots.object}`)
  const env = options.contexts?.env
  const envCwd = env?.cwd || options.context?.cwd
  if (envCwd) {
    const bits = []
    if (env?.stack?.name) bits.push(`项目 ${env.stack.name}`)
    if (env?.stack?.deps?.length) bits.push(`依赖 ${env.stack.deps.slice(0, 6).join('、')}`)
    if (env?.topLevel?.length) bits.push(`顶层 ${env.topLevel.slice(0, 8).join(' ')}`)
    goalLines.push(`- 环境：工作目录 ${envCwd}${bits.length ? `（${bits.join('；')}）` : ''}`)
  }
  const projectFacts = pickProjectFacts(options.contexts?.memory)
  const preferences = pickPreferences(options.contexts?.memory, slots.goal)
  if (projectFacts.length) goalLines.push(`- 项目背景：${projectFacts.join('；')}`)
  goalLines.push('- 唯一验收基准（做到这些就算完成，做不到要说明）：')
  acceptance.forEach((item, index) => goalLines.push(`  ${index + 1}. ${item}`))
  if (chosen.length) {
    goalLines.push('- 你勾选的具体口径（同样算验收的一部分，未勾的不算）：')
    for (const item of chosen) goalLines.push(`  - ${item}`)
  }
  const assumptions = (options.assumptions ?? [])
    .map((item) => String(item ?? '').replace(/\s+/gu, ' ').trim())
    .filter((item) => item.length >= 2)
    .slice(0, 5)
  if (assumptions.length) {
    goalLines.push('- 已确认的前提（按此执行，不必再问）：')
    for (const item of assumptions) goalLines.push(`  - ${item}`)
  }
  goalLines.push('- 目标之外的一切扩展，先记下问我，不要自己加进产出。')
  if (!plan.sections.includes('auth')) {
    // 轻档不重组结构，但仍要给一条授权，避免变成「只许这样写」的僵硬指令
    goalLines.push('- 措辞与表达方式你可以自行调整；拿不准的改动，先说一句再改。')
  }
  add('一、目标与验收基准', goalLines)

  // 二、硬约束
  add('二、硬约束（必须遵守，不得迂回）', constraints.map((item, index) => `${index + 1}. ${item.text}`))

  // 三、创作授权
  if (plan.sections.includes('auth')) {
    const authLines = authorizations.map((item) => `- ${item.text}`)
    authLines.push(`- ${TYPE_AUTHORIZATIONS[slots.type]}`)
    if (preferences.length) {
      authLines.push(`- 我的既有偏好（来自记忆，只调整表达方式，不改变任务）：${preferences.map((item) => item.text).join('；')}。`)
    }
    add('三、创作授权（约束之内，鼓励发挥）', authLines)
  }

  // 四、边界与判定
  if (plan.sections.includes('edge')) {
    const edgeLines = ['- 该停下提问：目标不清、验收标准缺失、事实无法确认、涉及不可逆或高代价操作。']
    if (plan.rhythm) edgeLines.push('- 节奏：先给方案或大纲，我确认后再展开；不要一上来就大规模产出。')
    edgeLines.push(
      '- 不必问、直接做：措辞、顺序、命名、排版、实现细节。',
      '- 一次最多问 3 个问题，每个都附你的默认假设，我回「按你的假设来」即可继续。',
    )
    add('四、边界与判定', edgeLines)
  }

  // 五、产出与验收
  const outputLines = [
    `- 交付形态：${slots.format ?? '先按你的理解给一版；若要确认理解，请在正文之外单独说明，不要写进正文。'}`,
    slots.length ? `- 篇幅：${slots.length}。` : '- 篇幅：以说清为准，不注水。',
  ]
  if (slots.deliverable) {
    outputLines.push('- 产出组织：根目录只放入口文件，生成物按职能进中文文件夹，README 逐目录说明。')
    outputLines.push('- 收尾：临时脚本、缓存、中间产物与调试代码清干净；确有保留价值的一并说明理由。')
  }
  outputLines.push('- 自检：交付前对照「一、目标与验收基准」逐条打勾，并写出判断依据；有 ⚠️ 必须说明原因。')
  add('五、产出与验收', outputLines)

  // 六、记忆与上下文（中/重档）
  if (plan.sections.includes('memory')) {
    add('六、记忆与上下文（开工前 / 任务中 / 收尾）', MEMORY_GUIDE)
  }

  // 七、防死板自检（仅重档）
  if (plan.sections.includes('selfcheck')) {
    add('六、防死板自检', [
      '- 硬约束 ≤ 7 条，条条能被验证；出现「尽可能」「尽力」这类不可判定的词就算不合格。',
      '- 禁止性条款与授权性条款数量相当，不能只有「不许」。',
      '- 临时脚本、缓存、中间产物清了吗？保留的有没有写理由？',
      '- 是否留出了「你判断更优时可以提替换提案」的口子？没有就补上。',
    ])
  }

  // 专业语境（工程/项目/科研）：补一节"交付规格"，把可复现要素钉死
  if (slots.rigor && plan.sections.includes('output')) {
    add('交付规格（工程/科研级）', [
      '- 环境与版本：语言/运行时/依赖/工具各写版本号；说不准的标「待确认」。',
      '- 运行步骤：给可直接复制的命令（含工作目录），不只写"运行脚本"。',
      '- 数据与随机性：数据来源与版本、样本量、随机种子与关键超参。',
      '- 指标口径：每个指标给出定义与计算式；换口径要重算并说明，不混用。',
      '- 证据等级：结论标注「实测 / 官方文档 / 论文 / 转述 / 未验证」。',
      '- 已知限制：写明适用范围、失效条件与最可能被挑战的一点。',
    ])
  }

  // 交付前最后确认：把三条底线在结尾再锚一次（长对话里最容易被忘掉的就是它们）
  if (plan.sections.includes('auth')) {
    add('最后确认（交付前把这四条复述一遍）', [
      '- 我做的每一项都能对应到「一」里的验收编号，我会写出编号。',
      '- 我没有编造任何无法确认的事实、路径、数字或引用。',
      '- 我如实列出了「完成 / 未完成 / 未验证 / 已知风险」。',
      '- 我没有扩大范围，也没有跳过任何一条要求。',
    ])
  }

  // 轻档会跳过三、四两段，统一重排序号，避免出现「一、二、五」的跳号
  const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八']
  sections.forEach((section, index) => {
    section.title = section.title.replace(/^[一二三四五六七]、/, `${NUMERALS[index]}、`)
  })

  const optimized = `# 任务：${slots.goal.replace(/[。！？!?]\s*$/u, '')}\n\n${sections.map((section) => `## ${section.title}\n${section.lines.join('\n')}`).join('\n\n')}\n`

  // —— 改动说明（O9②，逐处为什么改）
  const changes = [
    { title: '补「唯一验收基准」', detail: `原提示词只说了做什么，没说怎样算做完；现在有 ${acceptance.length} 条可核对条目，执行者无法靠「差不多了」交差。` },
    { title: `注入硬约束 ${constraints.length} 条`, detail: '覆盖不偏离目标、严格按要求并不降级、不虚构、冲突上报、诚实报告，堵住最常见的几种滑坡。' },
  ]
  if (slots.deliverable) {
    changes.push({ title: '加了「产出组织与收尾」条款', detail: '这次任务会产出文件：要求分门别类、文件夹中文命名、README 逐目录说明，并在收尾时清掉临时脚本与缓存——交付物的结构决定可读性，残留物决定别人敢不敢动。' })
  }
  if (plan.sections.includes('auth')) {
    changes.push({ title: `新增创作授权 ${authorizations.length + 1} 条`, detail: '只给禁止会让执行者只敢照抄；授权区明确「哪些地方你可以自己定」，并用「替换提案制」收住边界。' })
  }
  if (slots.format || slots.length) {
    changes.push({ title: '把隐含要求显性化', detail: [slots.format && `交付形态「${slots.format}」`, slots.length && `篇幅「${slots.length}」`].filter(Boolean).join('、') + ' 原来只是暗示，现在写成可验收的一行。' })
  }
  if (slots.negations?.length) {
    changes.push({ title: '把你的「禁止」变成硬边界', detail: `「${slots.negations.join('」「')}」这类话最容易被当成客套话忽略；现在它进了验收基准，碰到就算失败。` })
  }
  if (assumptions.length) {
    changes.push({
      title: `采用了你确认的 ${assumptions.length} 条前提`,
      detail: '这些先前的假设已写进「一」，执行时不再追问；改主意就取消勾选或改写它们。',
    })
  }
  if (chosen.length) {
    changes.push({
      title: `按你的勾选具体化了 ${chosen.length} 条`,
      detail: '模糊说法（如「美观」「专业」）被展开成可核对的口径；只包含你勾选的，没勾的原样保留。',
    })
  }
  if (envCwd) {
    changes.push({
      title: '读了工作环境',
      detail: `工作目录「${envCwd}」；顶层 ${env?.topLevel?.length ?? 0} 项、依赖 ${env?.stack?.deps?.length ?? 0} 个（只读名字，不读源码）。`,
    })
  }
  const memoryHits = preferences.length + projectFacts.length
  if (memoryHits > 0) {
    changes.push({
      title: `引入 ${memoryHits} 条记忆`,
      detail: `全局 ${preferences.length} 条、项目 ${projectFacts.length} 条；只用于表达方式与项目背景，与草稿冲突时以你本次说的为准。`,
    })
  }
  const skippedPreferences = (() => {
    if (!options.contexts?.memory) return 0
    const all = listPreferenceCandidates(options.contexts.memory).length
    return Math.max(0, all - preferences.length)
  })()
  if (memoryHits === 0 && skippedPreferences > 0) {
    changes.push({
      title: '记忆里没有与本次相关的内容',
      detail: `${skippedPreferences} 条记忆与这次任务不沾边，未注入（宁可不带，也不给你无关噪音）。`,
    })
  }
  const redactions = options.contexts?.meta?.redactions ?? []
  if (redactions.length) {
    changes.push({
      title: '打码了敏感内容',
      detail: redactions.map((item) => `${item.type}×${item.count}`).join('、') + ' 已在进入提示词前替换。',
    })
  }
  changes.push({ title: '保留你的原意', detail: `目标句沿用原话「${slots.goal}」，没有替你改业务判断、没有扩大范围。` })
  for (const note of notes) changes.push({ title: '一处取舍', detail: note })
  if (slots.questions.length) {
    changes.push({ title: `${slots.questions.length} 个问题没有猜`, detail: '信息不足的地方写进「待确认」，由你决定，而不是替你编一个答案。' })
  }

  return {
    ok: true, skipped: false, level, slots, optimized, sections, changes,
    constraints: constraints.map((item) => ({ id: item.id, kind: item.kind, text: item.text })),
    questions: slots.questions,
    choices: options.extraChoices ?? [],
    enhancements: ENHANCEMENTS[slots.type] ?? ENHANCEMENTS.general,
    stats: {
      hard: constraints.length,
      auth: plan.sections.includes('auth') ? authorizations.length + 1 : 1,
      chars: optimized.length,
      elapsedMs: Date.now() - started,
      typeLabel: TYPE_LABELS[slots.type],
      memoryScope: { global: preferences.length, project: projectFacts.length },
      vagueChosen: chosen.length,
      assumptions: assumptions.length,
      sources: {
        env: Boolean(envCwd),
        memory: Boolean(preferences.length || projectFacts.length),
      },
    },
  }
}
