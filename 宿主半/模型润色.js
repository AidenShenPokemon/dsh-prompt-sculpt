/**
 * 模型润色（L2）：把草稿 + 环境摘要 + 已组装好的骨架交给模型改写。
 *
 * 边界（用户已批准 S1 一次性例外 / D17）：
 *   - 只有用户在面板里点「润色」才调用，默认不联网；
 *   - 只发送：草稿、环境摘要（目录名/技术栈，已脱敏）、骨架；**不发送记忆条目**；
 *   - 模型不得增删约束、不得改目标——由 system 提示与事后校验双保险；
 *   - 失败/超时一律回退 L1 结果，不阻塞使用。
 */

/** 系统提示：把"不许做什么"写死 */
export const POLISH_SYSTEM = [
  '你是提示词改写助手。任务：把用户草稿与给定的任务书骨架合成一份更贴合当前工作环境的任务书。',
  '硬规则：',
  '1. 不得新增或删除骨架中的约束条款，不得改动验收基准的条目；',
  '2. 不得改变用户的目标，不得扩大或缩小任务范围；',
  '3. 不得编造事实、数字、文件路径、API 或引用；信息不足时保留原有措辞；',
  '4. 环境信息只用于消解指代（例如"这个表"具体指哪个文件）与补充上下文，不得据此改变任务；',
  '5. 只输出任务书正文（Markdown），不要任何解释、前言或代码围栏；',
  '6. 不要把说明性括注写进正文（例如「（草稿原文仅此一句，未指定主题）」「（以下不擅自预设）」）——',
  '   正文是给执行者看的指令，解释放不进正文；拿不准就把该要求原样保留。',
].join('\n')

/** 环境摘要：只有目录名、技术栈名字，没有源码、没有记忆 */
export function summarizeEnv(env) {
  if (!env) return ''
  const parts = []
  if (env.cwd) {
    parts.push(`工作目录：${env.cwd}`)
    const base = String(env.cwd).split(/[\\/]/u).filter(Boolean).pop()
    if (base) parts.push(`目录名：${base}`)
  }
  if (env.topLevel?.length) parts.push(`顶层：${env.topLevel.slice(0, 20).join(' ')}`)
  if (env.stack?.name) parts.push(`项目：${env.stack.name}`)
  if (env.stack?.deps?.length) parts.push(`依赖：${env.stack.deps.slice(0, 15).join('、')}`)
  return parts.join('\n')
}

/** 组装请求体（纯函数，便于单测） */
export function buildPolishRequest({ draft, env, skeleton, provider, model }) {
  const sections = [
    '## 我的草稿',
    String(draft ?? '').trim(),
    '',
    '## 当前工作环境',
    summarizeEnv(env) || '（无）',
    '',
    '## 本地规则已生成的骨架（结构不能改）',
    String(skeleton ?? '').trim(),
  ]
  return {
    provider,
    model,
    system: POLISH_SYSTEM,
    messages: [{ role: 'user', content: [{ type: 'text', text: sections.join('\n') }] }],
    temperature: 0.2,
    maxTokens: 3000,
  }
}

/** 收拾模型输出：去围栏、去前言、限长 */
export function cleanPolishText(text, fallbackLength = 8000) {
  let value = String(text ?? '').trim()
  const fenced = value.match(/^```(?:markdown|md)?\n([\s\S]*?)\n```$/u)
  if (fenced) value = fenced[1].trim()
  if (value.length > fallbackLength) value = value.slice(0, fallbackLength)
  return value
}

/**
 * 调用模型并收集流式输出。
 * @param {{llm: any, provider: string, model: string, draft: string, env?: any, skeleton: string, timeoutMs?: number, signal?: AbortSignal}} request
 */
/**
 * 通用的一次模型调用：prepareCall + 流式装配 + 自身超时。
 * 润色与"出选项"共用这一套，避免两处各写一份流处理。
 * @returns {Promise<{ok: boolean, text?: string, error?: string, aborted?: boolean, usage?: any, terminal?: any, counts?: any}>}
 */
export async function runModelText({
  llm, provider, model, system, messages, temperature = 0.2, maxTokens = 1600, timeoutMs = 90000, signal,
}) {
  if (!llm || typeof llm.stream !== 'function') return { ok: false, error: '模型服务不可用' }
  if (!provider || !model) return { ok: false, error: '没有可用的模型（跟随设置里的默认模型）' }
  if (signal?.aborted) return { ok: false, aborted: true, error: '已取消' }

  // 能关思考就关：这类改写任务不需要推理，开着会明显变慢
  let reasoningEffort
  try {
    if (typeof llm.resolveModelInfo === 'function') {
      const info = await llm.resolveModelInfo(provider, model)
      const efforts = info?.reasoning?.efforts ?? []
      if (efforts.some((effort) => effort?.id === 'off')) reasoningEffort = 'off'
    }
  } catch {
    /* 查不到能力就不传，交给适配器默认值 */
  }

  // 优先 prepareCall：补齐适配器默认值（与 DSH 翻译插件同一路径）
  let prepared
  try {
    if (typeof llm.prepareCall === 'function') {
      prepared = await llm.prepareCall({
        provider,
        model,
        temperature,
        maxTokens,
        ...(reasoningEffort ? { reasoningEffort } : {}),
      })
    }
  } catch (error) {
    return { ok: false, error: `准备模型调用失败：${error instanceof Error ? error.message : String(error)}` }
  }

  const factory = typeof prepared?.stream === 'function'
    ? (options) => prepared.stream(options)
    : (options) => llm.stream(options)

  const controller = new AbortController()
  const forward = () => controller.abort(signal?.reason)
  signal?.addEventListener?.('abort', forward)

  // 不指望上游响应 abort：自己竞速，卡住就放弃
  let timerId
  const timeout = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(Object.assign(new Error('timeout'), { __timeout: true })), timeoutMs)
  })

  const options = {
    ...(prepared ? { ...prepared.config } : {}),
    provider,
    model,
    system,
    messages,
    temperature,
    maxTokens,
    ...(reasoningEffort ? { reasoningEffort } : {}),
    signal: controller.signal,
  }

  // 文本装配：text-delta 累加；有的适配器只在 block-end 给整段文本
  const parts = new Map()
  const counts = {}
  let terminal
  let usage
  let iterator
  try {
    iterator = factory(options)[Symbol.asyncIterator]()
    for (;;) {
      const step = await Promise.race([iterator.next(), timeout])
      if (step.done) break
      const chunk = step.value
      if (chunk?.type) counts[chunk.type] = (counts[chunk.type] ?? 0) + 1
      if (chunk?.type === 'text-delta') {
        parts.set(chunk.index, `${parts.get(chunk.index) ?? ''}${chunk.text ?? ''}`)
      } else if (chunk?.type === 'block-end' && chunk.block?.type === 'text') {
        if (!parts.get(chunk.index)) parts.set(chunk.index, chunk.block.text ?? '')
      } else if (chunk?.type === 'usage') {
        usage = chunk.usage
      } else if (chunk?.type === 'finish') {
        terminal = chunk.reason
        break
      }
    }
  } catch (error) {
    const timedOut = error?.__timeout === true
    const aborted = timedOut || controller.signal.aborted
    return {
      ok: false,
      aborted,
      error: timedOut
        ? `超过 ${timeoutMs}ms 未返回`
        : (controller.signal.aborted ? '已取消' : (error instanceof Error ? error.message : '模型调用失败')),
      counts,
      terminal,
    }
  } finally {
    clearTimeout(timerId)
    controller.abort(new Error('done'))
    signal?.removeEventListener?.('abort', forward)
    try { await iterator?.return?.() } catch { /* 收尾失败不影响结果 */ }
  }

  const text = [...parts.entries()].sort((a, b) => a[0] - b[0]).map(([, value]) => value).join('\n')
  if (terminal?.kind === 'error') {
    return { ok: false, error: `模型报错：${terminal.failure?.message ?? '未知错误'}`, counts, terminal }
  }
  if (terminal?.kind === 'aborted') {
    return { ok: false, aborted: true, error: '模型调用被中断', counts, terminal }
  }
  return { ok: true, text, usage, terminal, counts }
}

/** 润色：骨架 + 草稿 + 环境 → 改写后的任务书 */
export async function polish({ llm, provider, model, draft, env, skeleton, timeoutMs = 90000, signal }) {
  const request = buildPolishRequest({ draft, env, skeleton, provider, model })
  const result = await runModelText({
    llm, provider, model,
    system: request.system,
    messages: request.messages,
    temperature: request.temperature,
    maxTokens: request.maxTokens,
    timeoutMs,
    signal,
  })
  if (!result.ok) return { ...result, diagnostics: { counts: result.counts, terminal: result.terminal } }

  const cleaned = cleanPolishText(result.text)
  if (cleaned === '') {
    const seen = Object.keys(result.counts ?? {}).join(', ') || '（没有任何 chunk）'
    return { ok: false, error: `模型没有返回文本（收到：${seen}），已回退本地结果`, counts: result.counts, terminal: result.terminal }
  }
  // 被输出上限截断：内容不完整，必须显式标出来（否则用户会拿半截当结论）
  const truncated = result.terminal?.kind === 'max-tokens'
  return {
    ok: true,
    text: cleaned,
    truncated,
    usage: result.usage,
    finishReason: result.terminal?.kind,
    provider,
    model,
  }
}

/** 可选的模型列表（带 5 分钟缓存，避免每次打开面板都问一遍） */
const modelCache = { at: 0, data: undefined }

export async function listModelChoices({ llm, ttlMs = 5 * 60 * 1000 }) {
  if (!llm || typeof llm.listProviders !== 'function') return { providers: [], choices: [] }
  if (modelCache.data && Date.now() - modelCache.at < ttlMs) return modelCache.data
  const providers = llm.listProviders() ?? []
  const choices = []
  for (const provider of providers) {
    try {
      const models = await llm.listModels(provider.id)
      for (const model of models ?? []) {
        choices.push({ provider: provider.id, providerName: provider.name ?? provider.id, model: model.id, name: model.name ?? model.id })
      }
    } catch {
      /* 单个 provider 挂了不影响其它 */
    }
  }
  const data = { providers: providers.map((item) => ({ id: item.id, name: item.name ?? item.id })), choices: choices.slice(0, 60) }
  modelCache.data = data
  modelCache.at = Date.now()
  return data
}

// ============ 局部改写（B）：只动「目标 + 验收基准」 ============

export const PATCH_SYSTEM = [
  '你是提示词改写助手。只改写两处：任务目标句、验收基准条目。',
  '硬规则：',
  '1. 只输出 JSON，形如 {"goal":"…","acceptance":["…","…"],"reason":"一句话说明改了什么"}；不要代码围栏、不要解释。',
  '2. goal 必须保持用户原意，只做具体化（把指代说清、把范围写准），不得加新任务；不超过 80 字。',
  '2b. env：把给定的工作目录/顶层条目/依赖概括成**一句人话**（例如"这是一个混沌分形课程作业仓库，含 mandelbrot.py、three_body.py 与 outputs/ 结果目录"），不超过 60 字；',
  '    只能复述给定信息，不得推断技术栈或编造文件；信息不足就省略该字段。',
  '3. acceptance 是**完整替换**的条目数组：保留原有条目优先，最多新增 3 条，总数 2–8 条；每条可核对、不超过 40 字。',
  '4. 不得编造事实、数字、路径；环境信息只用于消解指代。',
  '4a. 若给了「已确认的前提」，它们是用户亲口确认的，必须优先遵守，不得推翻或另作解释。',
  '4b. 指代规则：草稿里的「这个项目 / 这个插件 / 这个仓库 / 它」优先指**当前工作目录对应的项目**（看环境里的「项目」「目录名」），',
  '    不要从文件列表里挑一个不相干的脚本当对象；确实判断不了，就在 reason 里说明并按原措辞保留，不要替换成猜测的对象。',
  '5. 如果没什么可改，goal 与 acceptance 原样返回即可。',
].join('\n')

export function buildPatchRequest({ draft, env, envLine, goal, acceptance, assumptions, provider, model }) {
  const assumed = (Array.isArray(assumptions) ? assumptions : []).filter((item) => typeof item === 'string' && item.trim() !== '')
  const text = [
    '## 我的草稿', String(draft ?? '').trim(), '',
    ...(assumed.length ? ['## 已确认的前提（按此理解，不要推翻）', ...assumed.map((item) => `- ${item.trim()}`), ''] : []),
    '## 当前工作环境', summarizeEnv(env) || '（无）', '',
    '## 现有环境描述（可改写）', String(envLine ?? '（无）').trim(), '',
    '## 现有目标句', String(goal ?? '').trim(), '',
    '## 现有验收基准',
    ...(acceptance ?? []).map((item, index) => `${index + 1}. ${item}`),
  ].join('\n')
  return {
    provider, model,
    system: PATCH_SYSTEM,
    messages: [{ role: 'user', content: [{ type: 'text', text }] }],
    temperature: 0.2,
    maxTokens: 700,
  }
}

/** 解析局部改写结果：形状不对就整份拒绝，绝不部分采纳 */
export function parsePatch(text) {
  const raw = String(text ?? '').trim()
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return { ok: false, error: '模型输出不是 JSON 对象' }
  let parsed
  try { parsed = JSON.parse(raw.slice(start, end + 1)) } catch (error) {
    return { ok: false, error: `JSON 解析失败：${error instanceof Error ? error.message : '未知'}` }
  }
  const goal = typeof parsed?.goal === 'string' ? parsed.goal.replace(/\s+/gu, ' ').trim() : ''
  if (goal === '' || goal.length > 100) return { ok: false, error: 'goal 缺失或过长' }
  const acceptance = (Array.isArray(parsed?.acceptance) ? parsed.acceptance : [])
    .map((item) => String(item ?? '').replace(/\s+/gu, ' ').trim())
    .filter((item) => item.length >= 4 && item.length <= 60)
    .filter((item, index, list) => list.indexOf(item) === index)
  if (acceptance.length < 2) return { ok: false, error: '验收基准少于 2 条' }
  if (acceptance.length > 8) return { ok: false, error: '验收基准超过 8 条' }
  const reason = typeof parsed?.reason === 'string' ? parsed.reason.trim().slice(0, 80) : ''
  const env = typeof parsed?.env === 'string' ? parsed.env.replace(/\s+/gu, ' ').trim().slice(0, 80) : ''
  return { ok: true, patch: { goal, acceptance, ...(env ? { env } : {}), reason } }
}

export async function polishPatch({ llm, provider, model, draft, env, envLine, goal, acceptance, assumptions, timeoutMs = 60000, signal }) {
  const request = buildPatchRequest({ draft, env, envLine, goal, acceptance, assumptions, provider, model })
  const result = await runModelText({
    llm, provider, model,
    system: request.system,
    messages: request.messages,
    temperature: request.temperature,
    maxTokens: request.maxTokens,
    timeoutMs,
    signal,
  })
  if (!result.ok) return result
  const parsed = parsePatch(result.text)
  if (!parsed.ok) return { ok: false, error: parsed.error, counts: result.counts, terminal: result.terminal }
  return { ok: true, patch: parsed.patch, usage: result.usage, provider, model }
}

// ============ 先问后写（C）：草稿太短时给问题与建议 ============

export const ADVICE_SYSTEM = [
  '你是需求澄清助手。用户草稿信息很少，直接写成品多半是空壳。',
  '任务：给出 3 个最关键的澄清问题 + 2 条具体建议。',
  '只输出 JSON：{"questions":[{"q":"…","assume":"…"}],"suggestions":["…","…"]}，不要解释、不要代码围栏。',
  'q 是该问的问题（≤30 字）；assume 是你的默认假设（≤30 字），用户可直接改。',
  '问题要一针见血（对象是谁、覆盖范围、验收标准），不要泛泛而问。',
  '指代规则：草稿里的「这个项目 / 这个插件 / 它」优先指当前工作目录对应的项目（看环境的「项目」「目录名」），',
  '不要把环境里不相干的脚本当成对象；判断不了就把这一点做成问题去问。',
  '建议要可执行（例如"先给 5 行大纲"），不超过 30 字。',
].join('\n')

export function parseAdvice(text) {
  const raw = String(text ?? '').trim()
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return { ok: false, error: '模型输出不是 JSON 对象' }
  let parsed
  try { parsed = JSON.parse(raw.slice(start, end + 1)) } catch (error) {
    return { ok: false, error: `JSON 解析失败：${error instanceof Error ? error.message : '未知'}` }
  }
  const clean = (list, max) => (Array.isArray(list) ? list : [])
    .map((item) => String(item ?? '').replace(/\s+/gu, ' ').trim())
    .filter((item) => item.length >= 4 && item.length <= 60)
    .slice(0, max)
  const questions = (Array.isArray(parsed?.questions) ? parsed.questions : [])
    .map((item) => {
      if (typeof item === 'string') {
        const match = item.match(/^(.*?)[（(]?我的理解是[：:]?\s*(.*?)[）)]?$/u)
        return match ? { q: match[1].trim(), assume: match[2].trim() } : { q: item.trim(), assume: '' }
      }
      return {
        q: String(item?.q ?? '').replace(/\s+/gu, ' ').trim(),
        assume: String(item?.assume ?? '').replace(/\s+/gu, ' ').trim(),
      }
    })
    .filter((item) => item.q.length >= 3 && item.q.length <= 60)
    .slice(0, 3)
  const suggestions = clean(parsed?.suggestions, 2)
  if (questions.length === 0) return { ok: false, error: '模型没有给出可用问题' }
  return { ok: true, advice: { questions, suggestions } }
}

export async function advise({ llm, provider, model, draft, env, timeoutMs = 45000, signal }) {
  const text = [
    '## 我的草稿', String(draft ?? '').trim(), '',
    '## 当前工作环境', summarizeEnv(env) || '（无）',
  ].join('\n')
  const result = await runModelText({
    llm, provider, model,
    system: ADVICE_SYSTEM,
    messages: [{ role: 'user', content: [{ type: 'text', text }] }],
    temperature: 0.3,
    maxTokens: 500,
    timeoutMs,
    signal,
  })
  if (!result.ok) return result
  const parsed = parseAdvice(result.text)
  if (!parsed.ok) return { ok: false, error: parsed.error, counts: result.counts, terminal: result.terminal }
  return { ok: true, advice: parsed.advice, usage: result.usage, provider, model }
}

// ============ 充分润色（full）：整份任务书可改写，但底线不能动 ============

/** 三条底线：任何情况下都必须保留（语义锚点，用于程序校验） */
export const FLOOR = [
  { key: 'scope', label: '不偏离目标', pattern: /不偏离目标|不要偏离目标|不得偏离/u },
  { key: 'truth', label: '不虚构', pattern: /不虚构|不得编造|禁止编造|不得杜撰/u },
  { key: 'report', label: '诚实报告', pattern: /诚实报告|如实报告|完成 ?\/ ?未完成/u },
]

export const FULL_SYSTEM = [
  '你是任务书改写助手。下面给你：用户草稿、当前工作环境、已确认前提、以及一份本地生成的骨架。',
  '任务：**整体改写**这份任务书，让它贴合这个具体任务——可以合并、删减、改写条款，调整小节标题与顺序。',
  '硬规则：',
  '1. 结构仍要清晰：保留「目标与验收基准 / 硬约束 / 创作授权 / 边界 / 产出与验收」的骨架，可按任务增删小节。',
  '2. **三条底线条款必须保留且可核对**：① 不偏离目标 ② 不虚构（不得编造事实/路径/数字） ③ 诚实报告（列完成/未完成/未验证/风险）。',
  '3. 硬约束总数 3–7 条：与任务无关的条款可以删掉，但删了要让剩下的更贴题，不要为凑数保留无关条款。',
  '4. 授权与边界要成对：既写「不许做什么」，也写「哪些地方你可以自己定」。',
  '5. 不得扩大用户的任务范围；不得编造环境里没有的文件、数字、API。',
  '6. 不要写解释性括注（如「（草稿未说明…）」），正文只给执行者看。',
  '7. **必须保留「记忆与上下文」小节**：写明开工前只读查看 USER.md / MEMORY.md / 本项目 KEY.md、冲突以用户为准、收尾交代记忆变更。',
  '8. 只输出 Markdown 正文，不要前言、不要代码围栏。',
].join('\n')

export function buildFullRequest({ draft, env, envLine, goal, acceptance, assumptions, skeleton, provider, model }) {
  const assumed = (Array.isArray(assumptions) ? assumptions : []).filter((item) => typeof item === 'string' && item.trim() !== '')
  const text = [
    '## 我的草稿', String(draft ?? '').trim(), '',
    '## 当前工作环境', summarizeEnv(env) || '（无）', '',
    ...(envLine ? ['## 现有环境描述', String(envLine).trim(), ''] : []),
    ...(assumed.length ? ['## 已确认的前提（按此理解，不要推翻）', ...assumed.map((item) => `- ${item.trim()}`), ''] : []),
    '## 本地骨架（可改写，但三条底线必须保留）',
    String(skeleton ?? '').trim(),
  ].join('\n')
  return {
    provider, model,
    system: FULL_SYSTEM,
    messages: [{ role: 'user', content: [{ type: 'text', text }] }],
    temperature: 0.3,
    maxTokens: 2600,
  }
}

/** 校验模型给的整份任务书：结构在、底线在、不空话、不超长 */
export function validateFull(text) {
  const raw = String(text ?? '').trim()
  const body = raw.match(/^```(?:markdown|md)?\n([\s\S]*?)\n```$/u)?.[1]?.trim() ?? raw
  if (body.length < 200) return { ok: false, error: '输出太短，疑似没有真正改写' }
  if (body.length > 12000) return { ok: false, error: '输出过长（>12000 字）' }

  const missing = FLOOR.filter((item) => !item.pattern.test(body))
  if (missing.length) {
    return { ok: false, error: `缺少底线条款：${missing.map((item) => item.label).join('、')}` }
  }

  // 硬约束条数：数「二、硬约束」小节里的编号行
  const section = body.split(/^##\s/mu).find((part) => part.startsWith('二、')) ?? ''
  const count = (section.match(/^\s*\d+\.\s+/gmu) ?? []).length
  if (count > 0 && (count < 3 || count > 7)) {
    return { ok: false, error: `硬约束 ${count} 条，超出 3–7 的范围` }
  }
  for (const word of ['尽可能', '尽力', '务必完美', '高度重视']) {
    if (body.includes(word)) return { ok: false, error: `出现不可判定的空话「${word}」` }
  }
  return { ok: true, text: body }
}

export async function polishFull({ llm, provider, model, draft, env, envLine, goal, acceptance, assumptions, skeleton, timeoutMs = 90000, signal }) {
  const request = buildFullRequest({ draft, env, envLine, goal, acceptance, assumptions, skeleton, provider, model })
  const result = await runModelText({
    llm, provider, model,
    system: request.system,
    messages: request.messages,
    temperature: request.temperature,
    maxTokens: request.maxTokens,
    timeoutMs,
    signal,
  })
  if (!result.ok) return { ...result, diagnostics: { counts: result.counts, terminal: result.terminal } }
  const checked = validateFull(result.text)
  if (!checked.ok) return { ok: false, error: checked.error, counts: result.counts, terminal: result.terminal }
  return { ok: true, text: ensureMemorySection(checked.text), usage: result.usage, provider, model }
}

/** 记忆小节的固定文本：模型裁掉时由代码补回（不能靠它记性） */
export const MEMORY_SECTION = [
  '## 记忆与上下文',
  '- 开工前只读查看 `~/.dsh/memories/USER.md`、`MEMORY.md` 与 `projects/<本项目>/KEY.md` 中与本任务相关的偏好或事实，并入验收基准；找不到就说「没有相关记忆」。',
  '- 与本次要求冲突时以本次要求为准，并在交付中说明冲突条目。',
  '- 收尾列出「本次新增/更新了哪些记忆」，没有写「无」。',
].join('\n')

/**
 * 若模型把「记忆与上下文」裁掉了，按固定文本补回去。
 * 位置：优先插到「七、」之前，否则追加到结尾。
 */
export function ensureMemorySection(text) {
  const body = String(text ?? '')
  if (/记忆与上下文/u.test(body) || /MEMORY\.md/u.test(body) || /KEY\.md/u.test(body)) return body
  const rows = body.split('\n')
  const at = rows.findIndex((row) => /^##\s*七、/u.test(row))
  if (at >= 0) {
    rows.splice(at, 0, MEMORY_SECTION, '')
    return rows.join('\n')
  }
  return `${body.trimEnd()}\n\n${MEMORY_SECTION}\n`
}
