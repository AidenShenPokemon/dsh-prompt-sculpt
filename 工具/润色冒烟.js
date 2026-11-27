/**
 * 模型润色冒烟：用假的 llm 服务验证请求组装、流式收集、超时回退、清洗。
 * 不联网、不碰真实模型。
 *
 * 运行：node 工具/润色冒烟.js
 */
import { POLISH_SYSTEM, buildPolishRequest, cleanPolishText, polish, summarizeEnv } from '../宿主半/模型润色.js'
import { generateOptions, parseOptions } from '../宿主半/选项生成.js'
import { advise, buildPatchRequest, ensureMemorySection, parseAdvice, parsePatch, polishFull, polishPatch, validateFull } from '../宿主半/模型润色.js'

const failures = []
const check = (name, ok, extra = '') => {
  if (ok) console.log(`✅ ${name}`)
  else { failures.push(name); console.log(`❌ ${name} ${extra}`) }
}

/** 假 llm：按给定脚本吐 chunk */
function fakeLlm(chunks, { delayMs = 0, throws = null } = {}) {
  return {
    stream() {
      return (async function* gen() {
        for (const chunk of chunks) {
          if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs))
          if (throws) throw new Error(throws)
          yield chunk
        }
      })()
    },
    listProviders: () => [{ id: 'deepseek', name: 'DeepSeek' }],
    listModels: async () => [{ id: 'deepseek-chat', name: 'DeepSeek Chat' }],
  }
}

// 1) 请求组装
const request = buildPolishRequest({
  draft: '把这个表整理一下',
  env: { cwd: 'D:\\工作区', topLevel: ['文档/', 'package.json'], stack: { name: 'demo', deps: ['react'] } },
  skeleton: '# 任务：整理表格',
  provider: 'deepseek',
  model: 'deepseek-chat',
})
check('system 提示含「不得新增或删除」', request.system.includes('不得新增或删除'))
check('不带记忆条目（只发环境摘要）', !JSON.stringify(request).includes('用户偏好'), '')
check('用户消息里含草稿与骨架', JSON.stringify(request).includes('把这个表整理一下') && JSON.stringify(request).includes('整理表格'))
check('环境摘要含目录与依赖', summarizeEnv({ cwd: 'X', topLevel: ['a/'], stack: { name: 'p', deps: ['r'] } }).includes('依赖：r'))

// 2) 正常流式
{
  const llm = fakeLlm([
    { type: 'block-start', index: 0 },
    { type: 'text-delta', index: 0, text: '# 任务：整理表格\n\n' },
    { type: 'text-delta', index: 0, text: '- 目标：把表整理成报告' },
    { type: 'usage', usage: { inputTokens: 100, outputTokens: 20 } },
    { type: 'finish', reason: { kind: 'stop' } },
  ])
  const result = await polish({ llm, provider: 'deepseek', model: 'deepseek-chat', draft: 'd', skeleton: 's' })
  check('成功返回文本', result.ok === true && result.text.includes('整理表格'), JSON.stringify(result))
  check('记录了用量', result.usage?.inputTokens === 100, JSON.stringify(result.usage))
  check('记录了结束原因', result.finishReason === 'stop', String(result.finishReason))
}

// 3) 失败回退
{
  const llm = fakeLlm([{ type: 'text-delta', index: 0, text: 'x' }], { throws: 'provider 500' })
  const result = await polish({ llm, provider: 'deepseek', model: 'm', draft: 'd', skeleton: 's' })
  check('调用失败返回 ok:false', result.ok === false, JSON.stringify(result))
  check('失败信息可读', String(result.error).includes('provider 500') || String(result.error).includes('回退'), String(result.error))
}

// 4) 超时
{
  const llm = fakeLlm([{ type: 'text-delta', index: 0, text: '慢' }], { delayMs: 80 })
  const started = Date.now()
  const result = await polish({ llm, provider: 'p', model: 'm', draft: 'd', skeleton: 's', timeoutMs: 30 })
  check('超时返回 ok:false 且不卡住', result.ok === false && Date.now() - started < 1000, `${Date.now() - started}ms`)
  check('超时被标记', result.aborted === true, JSON.stringify(result))
}

// 5) 空输出与清洗
{
  const empty = await polish({ llm: fakeLlm([{ type: 'finish', reason: { kind: 'stop' } }]), provider: 'p', model: 'm', draft: 'd', skeleton: 's' })
  check('空输出算失败', empty.ok === false, JSON.stringify(empty))
  check('去掉代码围栏', cleanPolishText('```markdown\n# 标题\n```') === '# 标题', cleanPolishText('```markdown\n# 标题\n```'))
  check('普通文本原样', cleanPolishText('  # 标题  ') === '# 标题')
  check('缺少 provider 时直接拒绝', (await polish({ llm: fakeLlm([]), provider: '', model: '', draft: 'd', skeleton: 's' })).ok === false)
}

// 6) 选项解析（模型给候选）
{
  const fenced = parseOptions('```json\n[{"label":"美观","options":["字体与字号统一，各层级只用一个档位","行距与段间距一致","提升美观度"]}]\n```')
  check('能剥掉代码围栏', fenced.ok === true && fenced.groups.length === 1, JSON.stringify(fenced))
  check('空话条目被过滤', !fenced.groups[0].options.some((item) => item.includes('提升美观度')), JSON.stringify(fenced.groups[0].options))
  check('非 JSON 时报错', parseOptions('我觉得可以更好看一点').ok === false)
  check('空数组算失败', parseOptions('[]').ok === false)
  check('组数上限 3', parseOptions(JSON.stringify([1, 2, 3, 4].map((i) => ({ label: `组${i}`, options: ['甲甲甲甲', '乙乙乙乙'] })))).groups.length <= 3)
  const e2e = await generateOptions({
    llm: fakeLlm([{ type: 'text-delta', index: 0, text: '[{"label":"专业","options":["术语首次出现给全称与缩写","每个结论附依据"]}]' }, { type: 'finish', reason: { kind: 'stop' } }]),
    provider: 'p', model: 'm', draft: '写论文要专业',
  })
  check('端到端能出候选', e2e.ok === true && e2e.groups[0].options.length === 2, JSON.stringify(e2e))
}

// 10) 截断必须被识别（max-tokens）
{
  const llm = fakeLlm([
    { type: 'text-delta', index: 0, text: '# 任务：写论文\n\n## 三、创作授权\n- 你被授权自主决定：实现方式、结构与顺序、' },
    { type: 'finish', reason: { kind: 'max-tokens' } },
  ])
  const result = await polish({ llm, provider: 'p', model: 'm', draft: 'd', skeleton: 's' })
  check('max-tokens 被标成截断', result.ok === true && result.truncated === true, JSON.stringify({ ok: result.ok, truncated: result.truncated }))
  check('结束原因记为 max-tokens', result.finishReason === 'max-tokens', String(result.finishReason))

  const normal = await polish({
    llm: fakeLlm([{ type: 'text-delta', index: 0, text: '正常结尾。' }, { type: 'finish', reason: { kind: 'stop' } }]),
    provider: 'p', model: 'm', draft: 'd', skeleton: 's',
  })
  check('正常结束不算截断', normal.ok === true && !normal.truncated, JSON.stringify(normal.truncated))
}

// 11) 能关思考就关；取消立即生效
{
  let received
  const streamFactory = () => (async function* gen() {
    yield { type: 'text-delta', index: 0, text: '好' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  })()
  const llm = {
    resolveModelInfo: async () => ({ reasoning: { efforts: [{ id: 'off' }, { id: 'high' }] } }),
    prepareCall: async (config) => {
      received = config
      return { config: { ...config, provider: 'p', model: 'm' }, stream: streamFactory }
    },
    stream: streamFactory,
  }
  await polish({ llm, provider: 'p', model: 'm', draft: 'd', skeleton: 's' })
  check('支持时传 reasoningEffort=off（更快）', received?.reasoningEffort === 'off', JSON.stringify(received))

  let receivedNoOff
  const llm2 = {
    resolveModelInfo: async () => ({ reasoning: { efforts: [{ id: 'high' }] } }),
    prepareCall: async (config) => {
      receivedNoOff = config
      return { config: { ...config, provider: 'p', model: 'm' }, stream: streamFactory }
    },
    stream: streamFactory,
  }
  await polish({ llm: llm2, provider: 'p', model: 'm', draft: 'd', skeleton: 's' })
  check('不支持时不传（交给适配器默认）', receivedNoOff?.reasoningEffort === undefined, JSON.stringify(receivedNoOff))

  const controller = new AbortController()
  controller.abort()
  const cancelled = await polish({ llm: fakeLlm([]), provider: 'p', model: 'm', draft: 'd', skeleton: 's', signal: controller.signal })
  check('已取消时立即返回', cancelled.ok === false && cancelled.aborted === true, JSON.stringify(cancelled))
}

// 12) 局部改写（B）：只输出目标与验收
{
  const good = '{"goal":"把表整理成一份可复现的分析报告","acceptance":["口径说明一行","结论可指回数据","异常值单列"],"reason":"补全了交付物"}'
  const parsed = parsePatch(good)
  check('解析补丁成功', parsed.ok === true && parsed.patch.acceptance.length === 3, JSON.stringify(parsed))
  check('验收条目上限 8', parsePatch(JSON.stringify({ goal: 'x', acceptance: Array.from({ length: 12 }, (_, i) => `条目${i}号`).map((t) => t + '内容') })).ok === false)
  check('验收过少被拒', parsePatch('{"goal":"x","acceptance":["只有一条"]}').ok === false)
  check('非 JSON 被拒', parsePatch('好，我看下').ok === false)
  const withEnv = parsePatch('{"goal":"整理表","env":"这是一个混沌分形仓库，含 mandelbrot.py","acceptance":["口径说明一行","结论可指回数据"]}')
  check('解析出环境字段', withEnv.ok === true && withEnv.patch.env.includes('混沌分形'), JSON.stringify(withEnv.patch))
  check('env 过长被截断到 80 字', parsePatch(JSON.stringify({ goal: 'g', env: '环'.repeat(200), acceptance: ['口径说明一行', '结论可指回数据'] })).patch.env.length <= 80)

  const llm = fakeLlm([{ type: 'text-delta', index: 0, text: good }, { type: 'finish', reason: { kind: 'stop' } }])
  const result = await polishPatch({ llm, provider: 'p', model: 'm', draft: '整理表', goal: '整理表', acceptance: ['甲', '乙'] })
  check('端到端返回补丁', result.ok === true && result.patch.goal.includes('分析报告'), JSON.stringify(result))
}

// 13) 草稿太短（C）：先问后写
{
  const adviceJson = '{"questions":["对象是哪个表？（我的理解 outputs/ 下的）","口径与时间范围？","交付给谁看？"],"suggestions":["先给 5 行大纲","先确认表结构"]}'
  check('解析建议成功', parseAdvice(adviceJson).ok === true && parseAdvice(adviceJson).advice.questions.length === 3)

  const structured = parseAdvice('{"questions":[{"q":"README 面向谁？","assume":"课程助教与同学"}],"suggestions":["先列大纲"]}')
  check('问题带可编辑假设', structured.advice.questions[0].q === 'README 面向谁？' && structured.advice.questions[0].assume === '课程助教与同学',
    JSON.stringify(structured.advice.questions[0]))

  const legacy = parseAdvice('{"questions":["README 面向谁？我的理解是课程助教"],"suggestions":[]}')
  check('旧格式（字符串）也兼容', legacy.ok === true && legacy.advice.questions[0].assume.includes('课程助教'),
    JSON.stringify(legacy.advice))

  // 通用性：不写死任何插件名；指代靠"当前工作目录对应项目"来锚定
  const req = buildPatchRequest({
    draft: '写这个项目的 readme',
    env: { cwd: 'D:\\work\\my-lib', topLevel: ['mandelbrot.py', 'src/'], stack: { name: 'my-lib' } },
    skeleton: 's', provider: 'p', model: 'm',
  })
  const reqText = JSON.stringify(req)
  check('请求不写死任何插件名', !reqText.includes('prompt-sculpt'), '')
  check('环境里给出目录名做指代锚点', reqText.includes('目录名') && reqText.includes('my-lib'), '')
  check('system 里写明指代规则', req.system.includes('优先指') && req.system.includes('不要从文件列表里挑'), '')
  check('无法判断时保留原措辞', req.system.includes('按原措辞保留'), '')
  check('请求里不含无关脚本作为对象', !reqText.includes('对象是 mandelbrot'), '')
  check('问题最多 3 条', parseAdvice(JSON.stringify({ questions: ['一二三四', '一二三四', '一二三四', '一二三四'], suggestions: [] })).advice.questions.length <= 3)
  const llm = fakeLlm([{ type: 'text-delta', index: 0, text: adviceJson }, { type: 'finish', reason: { kind: 'stop' } }])
  const result = await advise({ llm, provider: 'p', model: 'm', draft: '写个东西' })
  check('端到端返回建议', result.ok === true && result.advice.suggestions.length === 2, JSON.stringify(result))
}

// 14) 充分润色（full）：整份可改，但底线不能丢
{
  const body = [
    '# 任务：写 README',
    '',
    '## 一、目标与验收基准',
    '- 目标：面向 GitHub 访客写 README',
    '',
    '## 二、硬约束',
    '1. 不偏离目标：按验收条目交付',
    '2. 不虚构：路径与数字不确定就标注',
    '3. 诚实报告：列完成/未完成/未验证/风险',
    '',
    '## 三、创作授权',
    '- 结构由你定。',
  ].join('\n') + '\n' + '补充说明'.repeat(60)
  check('齐备时通过校验', validateFull(body).ok === true, JSON.stringify(validateFull(body)).slice(0, 80))
  check('缺底线被拒', String(validateFull('#' + '字'.repeat(300)).error).includes('缺少底线条款'))
  check('超长被拒', validateFull('字'.repeat(13000)).ok === false)
  check('空话被拒', validateFull(body.replace('## 三、创作授权', '## 三、创作授权\n- 尽可能做到最好')).ok === false)

  const llm = fakeLlm([{ type: 'text-delta', index: 0, text: body }, { type: 'finish', reason: { kind: 'stop' } }])
  const result = await polishFull({ llm, provider: 'p', model: 'm', draft: '写 readme', skeleton: '本地骨架' })
  check('端到端返回整份文本', result.ok === true && result.text.includes('不偏离目标'), JSON.stringify({ ok: result.ok }))

  const bad = await polishFull({
    llm: fakeLlm([{ type: 'text-delta', index: 0, text: '#' + '字'.repeat(300) }, { type: 'finish', reason: { kind: 'stop' } }]),
    provider: 'p', model: 'm', draft: 'x', skeleton: 's',
  })
  check('模型漏掉底线时整份拒绝', bad.ok === false && String(bad.error).includes('底线'), JSON.stringify(bad.error))
}

// 15) 记忆小节兜底：模型裁掉时由代码补回
{
  const without = '# 任务：X\n\n## 二、硬约束\n1. 不偏离目标\n'
  const filled = ensureMemorySection(without)
  check('缺记忆小节时自动补回', filled.includes('记忆与上下文') && filled.includes('MEMORY.md'), filled.slice(0, 40))
  check('补回的内容含开工前查记忆', filled.includes('开工前只读查看'), '')
  check('已有则不动', ensureMemorySection('## 记忆与上下文\n- x').endsWith('- x'))

  const body = [
    '# 任务：写论文',
    '',
    '## 一、目标与验收基准',
    '- 目标：写 3000 字课程论文',
    '',
    '## 二、硬约束',
    '1. 不偏离目标：按验收条目交付',
    '2. 不虚构：案例无法确认就标注',
    '3. 诚实报告：列完成/未完成/未验证/风险',
  ].join('\n') + '\n' + '正文说明'.repeat(60)
  const llm = fakeLlm([{ type: 'text-delta', index: 0, text: body }, { type: 'finish', reason: { kind: 'stop' } }])
  const result = await polishFull({ llm, provider: 'p', model: 'm', draft: '写论文', skeleton: '本地骨架' })
  check('full 输出自动带上记忆小节', result.ok === true && result.text.includes('记忆与上下文'), JSON.stringify({ ok: result.ok }))
}

console.log('')
if (failures.length) { console.log(`❌ 润色冒烟失败 ${failures.length} 项：${failures.join(' / ')}`); process.exit(1) }
console.log('✅ 润色冒烟通过：请求组装、流式收集、失败/超时回退、输出清洗')
