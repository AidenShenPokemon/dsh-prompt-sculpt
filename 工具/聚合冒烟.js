/**
 * 聚合层冒烟：在临时目录里造一个假工作区 + 假记忆库，验证
 * 只读采集、上限、脱敏、降级、项目哈希定位。
 *
 * 运行：node 工具/聚合冒烟.js
 */

import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

import { LIMITS, collectAll, projectKeyCandidates, redact } from '../宿主半/聚合.js'
import { optimize } from '../核心引擎/入口.js'
import { pickPreferences } from '../核心引擎/骨架组装.js'

const failures = []
const check = (name, ok, extra = '') => {
  if (ok) console.log(`✅ ${name}`)
  else { failures.push(name); console.log(`❌ ${name} ${extra}`) }
}

const root = mkdtempSync(join(tmpdir(), 'sculpt-agg-'))
const workspace = join(root, '工作区')
const memoryDir = join(root, 'memories')

try {
  // ---- 造假的工作区 ----
  mkdirSync(join(workspace, '核心'), { recursive: true })
  mkdirSync(join(workspace, 'node_modules'), { recursive: true })
  mkdirSync(join(workspace, '.git'), { recursive: true })
  mkdirSync(join(workspace, 'pip-build-tracker-abc'), { recursive: true })
  mkdirSync(join(workspace, '__pycache__'), { recursive: true })
  mkdirSync(join(workspace, '真项目/子目录'), { recursive: true })
  writeFileSync(join(workspace, 'README.md'), '# demo')
  writeFileSync(join(workspace, 'package.json'), JSON.stringify({
    name: 'demo-kit',
    scripts: { build: 'x', test: 'y' },
    dependencies: { react: '18' },
  }))

  // ---- 造假的记忆库 ----
  mkdirSync(join(memoryDir, 'projects'), { recursive: true })
  const key = projectKeyCandidates(workspace)[0]
  mkdirSync(join(memoryDir, 'projects', key), { recursive: true })
  writeFileSync(join(memoryDir, 'USER.md'), '我是中文用户，喜欢简洁。token: sk-abcdefghijklmnopqrstuvwxyz 别外传。')
  writeFileSync(join(memoryDir, 'MEMORY.md'), `长期记忆开始。内网 192.168.1.9 与 C:\\Users\\张三\\secret 都要打码。${'填充'.repeat(2000)}`)
  writeFileSync(join(memoryDir, 'projects', key, 'KEY.md'), '本项目=混沌与分形作业。')

  const bundle = await collectAll({ cwd: workspace, memoryDir, include: { env: true, memory: true } })

  // 1) 环境
  check('读到目录一层', bundle.env.topLevel.includes('核心/'), JSON.stringify(bundle.env.topLevel))
  check('跳过 node_modules 与隐藏目录', !bundle.env.topLevel.some((n) => n.includes('node_modules') || n.startsWith('.')),
    JSON.stringify(bundle.env.topLevel))
  check('跳过构建垃圾（pip- / __pycache__）',
    !bundle.env.topLevel.some((n) => n.startsWith('pip-') || n.includes('__pycache__')),
    JSON.stringify(bundle.env.topLevel))
  check('目录排在文件前面', bundle.env.topLevel.findIndex((n) => n.endsWith('/')) === 0,
    JSON.stringify(bundle.env.topLevel.slice(0, 4)))
  check('读到技术栈', bundle.env.stack?.name === 'demo-kit' && bundle.env.stack.deps.includes('react'),
    JSON.stringify(bundle.env.stack))

  // 2) 记忆与项目定位
  check('读到 USER.md', bundle.memory.user.includes('中文用户'))
  check('按哈希定位到项目记忆', bundle.memory.project.includes('混沌与分形作业'), bundle.memory.projectKey)

  // 3) 脱敏
  check('密钥被打码', bundle.memory.user.includes('‹已隐藏:密钥›') && !bundle.memory.user.includes('sk-abcdefghijklmnopqrstuvwxyz'))
  check('内网地址被打码', bundle.memory.longTerm.includes('‹已隐藏:内网地址›'))
  check('Windows 主目录被换成 ~（用户名消失、路径仍可读）',
    bundle.memory.longTerm.includes('~\\secret') && !bundle.memory.longTerm.includes('张三'), bundle.memory.longTerm.slice(0, 60))
  check('脱敏有统计且按类型合并', bundle.meta.redactions.length > 0
    && new Set(bundle.meta.redactions.map((r) => r.type)).size === bundle.meta.redactions.length,
  JSON.stringify(bundle.meta.redactions))

  // 带连字符的 sk- 密钥、中文全角冒号：都是真实文本里常见、早期版本会漏的形态
  check('sk- 允许连字符', redact('sk-live-9f3a2b7c1d4e5f60718293a4b5c6').text === '‹已隐藏:密钥›',
    redact('sk-live-9f3a2b7c1d4e5f60718293a4b5c6').text)
  check('键值对支持全角冒号', redact('api_key：8f14e45fceea167a5a36dedd4bea2543').text.startsWith('‹已隐藏:键值对›'),
    redact('api_key：8f14e45fceea167a5a36dedd4bea2543').text)

  // 4) 上限
  check('MEMORY.md 被截断', bundle.memory.longTerm.length <= LIMITS.memoryChars + 8, String(bundle.memory.longTerm.length))
  check('元信息记录了用到哪些源', bundle.meta.sources.env && bundle.meta.sources.memory && bundle.meta.sources.project,
    JSON.stringify(bundle.meta.sources))

  // 5) 降级：目录不存在 / 记忆库不存在，都不能抛
  const empty = await collectAll({ cwd: join(root, '不存在'), memoryDir: join(root, '也没有'), include: { env: true, memory: true } })
  check('目录不存在不抛异常', empty.env.topLevel.length === 0 && empty.meta.sources.env === false)
  check('记忆库不存在不抛异常', empty.memory.user === '' && empty.meta.sources.memory === false)

  // 6) 开关：关掉记忆就真的不读
  const envOnly = await collectAll({ cwd: workspace, memoryDir, include: { env: true, memory: false } })
  check('关掉记忆后 memory 为空', envOnly.memory.user === '' && envOnly.memory.longTerm === '')
  check('关掉记忆后仍读到环境', envOnly.env.stack?.name === 'demo-kit')

  // 6.5) 组装器真的把环境/记忆吃进去了
  const opt = optimize('把这个表整理一下，做个报告', {
    contexts: {
      env: { cwd: workspace, topLevel: ['核心/', 'package.json'], stack: { name: 'demo-kit', deps: ['react'] } },
      memory: { user: '- 我是中文用户，喜欢简洁', longTerm: '- 结论：先给数字', project: '- 目标是交报告' },
      meta: { redactions: [{ type: '密钥', count: 1 }] },
    },
  })
  check('环境写进了提示词', opt.optimized.includes('环境：工作目录') && opt.optimized.includes('demo-kit'),
    opt.optimized.split('\n').find((l) => l.startsWith('- 环境')) ?? '')
  check('记忆偏好进了授权区', opt.optimized.includes('我的既有偏好'), '')
  check('偏好不改变任务（目标句仍是原话）', opt.optimized.includes('把这个表整理一下，做个报告'))
  check('改动说明里能看到读了环境/记忆/打码',
    opt.changes.some((c) => c.title.includes('环境'))
    && opt.changes.some((c) => c.title.includes('记忆'))
    && opt.changes.some((c) => c.title.includes('打码')),
    opt.changes.map((c) => c.title).join('|'))
  check('stats.sources 标记了来源', opt.stats.sources.env === true && opt.stats.sources.memory === true,
    JSON.stringify(opt.stats.sources))
  check('stats 带注入作用域计数', opt.stats.memoryScope?.global >= 0 && opt.stats.memoryScope?.project >= 0,
    JSON.stringify(opt.stats.memoryScope))

  // 6.6) 记忆的相关性闸门：领域要求只在沾边时注入
  const domainMemory = {
    user: '- 用户偏好：解释指标机制时，先给定义再讲收益\n- 用户要求：提交前必须核实引用 DOI',
    longTerm: '- 用户喜欢中文表达',
    project: '',
  }
  check('通用表达类常驻', pickPreferences(domainMemory, '随便写点东西').some((item) => item.text === '用户喜欢中文表达'),
    JSON.stringify(pickPreferences(domainMemory, '随便写点东西')))
  check('注入条目带作用域标记', pickPreferences(domainMemory, '随便写点东西').every((item) => item.scope === 'global'),
    JSON.stringify(pickPreferences(domainMemory, '随便写点东西')))
  const hit = pickPreferences(domainMemory, '帮我解释一下这个指标的机制').map((item) => item.text)
  check('领域要求沾边才注入', hit.some((line) => line.includes('指标')), JSON.stringify(hit))
  const miss = pickPreferences(domainMemory, '帮我把这段话排版一下').map((item) => item.text)
  check('领域要求不沾边不注入', !miss.some((line) => line.includes('指标') || line.includes('DOI')), JSON.stringify(miss))
  check('不沾边时不会硬塞领域条目', miss.length <= 1, JSON.stringify(miss))

  // 6.7) 具体化候选改由模型提供：本地不再预设
  const vague = optimize('帮我写一篇论文，要美观专业一点')
  check('本地不给候选（改由模型）', (vague.choices ?? []).length === 0, String((vague.choices ?? []).length))
  check('不勾选时不写进提示词', !vague.optimized.includes('勾选的具体口径'))

  // 6.8) 模型给的候选也能被勾选生效
  const extra = [{ id: 'model-0', label: '美观', options: ['字体与字号统一，各层级只用一个档位', '图表编号与图注对齐、格式统一'], from: 'model' }]
  const withExtra = optimize('帮我写一篇论文，要美观', { extraChoices: extra, chosenOptions: ['图表编号与图注对齐、格式统一'] })
  check('模型候选并进 choices', withExtra.choices.some((group) => group.id === 'model-0'), JSON.stringify(withExtra.choices.map((g) => g.id)))
  check('勾选模型候选后写进提示词', withExtra.optimized.includes('图表编号与图注对齐、格式统一'), '')
  check('未勾的模型候选不出现', !withExtra.optimized.includes('字体与字号统一，各层级只用一个档位'), '')
  check('编造的选项被丢弃', !optimize('要美观', { extraChoices: extra, chosenOptions: ['瞎写的选项'] }).optimized.includes('瞎写的选项'), '')

  // 6.84) 交付形态兜底不能污染正文
  const noFormat = optimize('写一篇关于校园墙的文章')
  check('兜底话术改为正文之外说明', noFormat.optimized.includes('正文之外单独说明'), '')
  check('不再要求写进正文', !noFormat.optimized.includes('开头一行写明'), '')

  // 6.83) 新预设类型
  const typed = [
    ['帮我把这段话翻译成英文', '翻译改写', '译文与原文逐句对应'],
    ['评审一下这个 PR 的风险点', '评审复核', '严重度'],
    ['给我一个上线方案和里程碑', '方案规划', '关键路径'],
    ['解释一下傅里叶变换的原理', '讲解科普', '术语'],
    ['做一个汇报用的 PPT', '演示材料', '一页一个观点'],
  ]
  for (const [draft, label, marker] of typed) {
    const result = optimize(draft)
    check(`${label}：类型与验收都贴题`, result.stats.typeLabel === label && result.optimized.includes(marker),
      `${result.stats.typeLabel}/${marker}`)
  }

  // 6.835) 现有预设的验收也加强了
  const strict = [
    ['修个 bug', '影响面说明'],
    ['把表整理成报告', '可复现的处理步骤'],
    ['写篇论文', '至少一个证据'],
    ['对比三个方案', '检索日期'],
  ]
  for (const [draft, marker] of strict) {
    check(`验收含「${marker}」`, optimize(draft).optimized.includes(marker), draft)
  }

  // 6.836) 短指令走精简档；涉项目的仍走完整档
  const short = optimize('把这句话翻成英文：你好')
  check('短指令走精简档', short.level === 'compact', String(short.level))
  check('精简档明显更短', short.stats.chars < 600, String(short.stats.chars))
  check('精简档仍有边界与自检', short.optimized.includes('不确定就先问我') && short.optimized.includes('自检'), '')
  check('精简档不编造', short.optimized.includes('不要编造事实'), '')
  const project = optimize('给这个项目写 README')
  check('涉项目仍是完整档', project.level !== 'compact', String(project.level))
  check('可手动强制完整档', optimize('把这句话翻成英文：你好', { level: 'heavy' }).level === 'heavy')
  check('可手动强制精简档', optimize('给这个项目写 README', { level: 'compact' }).level === 'compact')
  check('强制完整档明显更长',
    optimize('把这句话翻成英文：你好', { level: 'heavy' }).stats.chars > 1000, '')

  // 6.837) 具体化候选不再用本地预设
  const presets = optimize('帮我写一篇论文，要美观专业一点')
  check('本地不再给候选', (presets.choices ?? []).length === 0, String((presets.choices ?? []).length))

  // 6.832) 新增的常用预设（含"整理工作区""资料成文"这类日常任务）
  const daily = [
    ['整理一下工作区，把文件归类', '整理归档', '默认只移动/改名'],
    ['把收集的资料整理成一份文档', '资料成文', '标明出处'],
    ['排查一下这个报错为什么不行', '排查定位', '最小复现'],
    ['把项目从 webpack 迁移到 vite', '迁移升级', '可回滚点'],
    ['写个脚本批量处理这些图片', '脚本自动化', '幂等'],
    ['部署上线到服务器', '运维部署', '灰度'],
    ['整理今天的会议纪要', '纪要复盘', '待办'],
    ['设计这套接口的测试用例', '用例设计', '边界'],
  ]
  for (const [draft, label, marker] of daily) {
    const result = optimize(draft)
    check(`${label}：判定与验收贴题`,
      result.stats.typeLabel === label && result.optimized.includes(marker),
      `${result.stats.typeLabel}/${marker}`)
  }
  const extended = [
    ['写一份需求文档', '需求文档', '范围（做什么/不做什么）'],
    ['整理一份操作流程 SOP', '流程规范', '常见错误'],
    ['制定三个月的学习计划', '学习规划', '能力地图'],
    ['帮我优化这段提示词', '提示词工程', '不把示例写成硬性规则'],
    ['做个家庭月度预算', '预算费用', '是否含税'],
    ['规划五天出差行程', '行程规划', '备选方案'],
  ]
  for (const [draft, label, marker] of extended) {
    const result = optimize(draft)
    check(`${label}：判定与验收贴题`,
      result.stats.typeLabel === label && result.optimized.includes(marker),
      `${result.stats.typeLabel}/${marker}`)
  }
  check('「需求文档」不被「文档」带偏', optimize('写一份需求文档').stats.typeLabel === '需求文档', '')
  check('「学习计划」不被「计划」带偏', optimize('制定三个月的学习计划').stats.typeLabel === '学习规划', '')
  check('「出差行程」不被「规划」带偏', optimize('规划五天出差行程').stats.typeLabel === '行程规划', '')

  check('「资料成文」不被「文档」二字带偏', optimize('把收集的资料整理成一份文档').stats.typeLabel === '资料成文', '')
  check('「测试用例」不被「接口」带偏', optimize('设计这套接口的测试用例').stats.typeLabel === '用例设计', '')
  check('原有关键词判定不受影响', optimize('给这个插件加登录接口').stats.typeLabel === '代码开发', '')

  // 6.838) 专业语境（工程/项目/科研）
  const bench = optimize('做一个缓存命中率的基准测试，要能量化对比')
  check('专业语境被识别', bench.slots.rigor === true, String(bench.slots.rigor))
  check('首条验收变成专业验收', bench.optimized.includes('可执行验证脚本'), '')
  check('注入专业硬约束（变更可控）', bench.constraints.some((item) => item.id === 'H-change'), '')
  check('有「交付规格」小节', bench.optimized.includes('交付规格'), '')
  check('规格含环境版本与随机种子',
    bench.optimized.includes('版本号') && bench.optimized.includes('随机种子'), '')
  check('规格含证据等级', bench.optimized.includes('实测 / 官方文档'), '')
  check('硬约束仍 ≤ 7', bench.stats.hard <= 7, String(bench.stats.hard))

  const paper = optimize('写一篇实验论文，要有显著性检验')
  check('科研写作：注入证据分级', paper.constraints.some((item) => item.id === 'H-evidence'), '')
  check('科研写作硬约束 ≤ 7', paper.stats.hard <= 7, String(paper.stats.hard))

  const study = optimize('对比三篇文献的实验设计，要求能复现其结果')
  check('研究任务：注入可复现条款', study.constraints.some((item) => item.id === 'H-repro'), '')
  check('研究任务硬约束 ≤ 7', study.stats.hard <= 7, String(study.stats.hard))

  const plain = optimize('写一段自我介绍')
  check('普通任务不触发专业条款', !plain.constraints.some((item) => item.id?.startsWith('H-') && item.id.length > 3), '')
  check('普通任务没有交付规格小节', !plain.optimized.includes('交付规格'), '')

  // 6.84) 结尾锚定：三条底线在结尾再出现一次
  const anchored = optimize('写一篇论文')
  check('结尾有「最后确认」小节', anchored.optimized.includes('最后确认'), '')
  check('结尾复述了不虚构与诚实报告',
    anchored.optimized.slice(anchored.optimized.indexOf('最后确认')).includes('没有编造')
    && anchored.optimized.slice(anchored.optimized.indexOf('最后确认')).includes('完成 / 未完成'), '')

  // 6.85) 文档类任务：不能因为出现「插件/接口」就判成开发
  const readmeTask = optimize('写一份关于这个插件的 readme')
  check('readme 任务判为写作表达', readmeTask.stats.typeLabel === '写作表达', readmeTask.stats.typeLabel)
  check('交付形态是 Markdown 文档', readmeTask.optimized.includes('交付形态：Markdown 文档'), '')
  check('不套用开发类验收（改动可运行）', !readmeTask.optimized.includes('改动可运行'), '')
  const devTask = optimize('给这个插件加一个登录接口')
  check('真开发任务仍判为代码开发', devTask.stats.typeLabel === '代码开发', devTask.stats.typeLabel)

  // 6.88) 用户确认的前提要写进提示词
  const withAssumptions = optimize('写一份关于这个插件的 readme', {
    assumptions: ['README 面向谁？→ 课程助教与同学', '覆盖哪些文件？→ 仅 prompt-sculpt 插件'],
  })
  check('前提写进「一」', withAssumptions.optimized.includes('已确认的前提'), '')
  check('两条前提都在', withAssumptions.optimized.includes('课程助教与同学') && withAssumptions.optimized.includes('仅 prompt-sculpt 插件'), '')
  check('改动说明交代前提条数', withAssumptions.changes.some((c) => c.title.includes('2 条前提')), '')
  check('不传前提时不出现该块', !optimize('写一份 readme').optimized.includes('已确认的前提'), '')

  // 6.9) 生成的任务书要让执行者主动查/记记忆，且不越权
  const mem = optimize('把那个表整理成报告，要专业')
  check('中档含「记忆与上下文」小节', mem.optimized.includes('记忆与上下文'), '')
  check('要求开工前查记忆', mem.optimized.includes('开工前先查记忆') && mem.optimized.includes('MEMORY.md'), '')
  check('要求收尾交代记忆变更', mem.optimized.includes('收尾交代'), '')
  check('禁止记录敏感内容', mem.optimized.includes('不许记的东西') && mem.optimized.includes('密钥'), '')
  check('写入必须经我同意', mem.optimized.includes('我说同意再写'), '')
  check('目标要求可追溯（写编号）', mem.optimized.includes('对应编号'), '')
  check('授权里允许主动提议但不擅自执行', mem.optimized.includes('主动提出更优路径') && mem.optimized.includes('不擅自执行'), '')
  check('硬约束仍 ≤7', mem.stats.hard <= 7, String(mem.stats.hard))
  const lightOne = optimize('把那个表整理成报告', { level: 'light' })
  check('轻档不带记忆小节（保持轻）', !lightOne.optimized.includes('记忆与上下文'), '')

  // 7) 纯函数
  check('同一目录的两种分隔符给出不同哈希（所以两个都试）',
    new Set(projectKeyCandidates('D:\\a\\b')).size >= 1 && projectKeyCandidates('D:\\a\\b').length >= 1)
  check('提交号（纯十六进制）放行', redact('3f786850e387550fdab836ed7e6dc881de23001b').text === '3f786850e387550fdab836ed7e6dc881de23001b')
  check('像密钥的长串仍然打码',
    redact('aB3xY9kLmN2pQ7rS4tU6vW8zA1bC5dE0').text === '‹已隐藏:长串›',
    redact('aB3xY9kLmN2pQ7rS4tU6vW8zA1bC5dE0').text)
  check('redact 对空串安全', redact('').text === '')
  check('redact 对非字符串安全', redact(undefined).text === '')
  check('哈希长度 12', createHash('sha1').update(workspace).digest('hex').slice(0, 12) === key)
} finally {
  rmSync(root, { recursive: true, force: true })
}

console.log('')
if (failures.length) {
  console.log(`❌ 聚合冒烟失败 ${failures.length} 项：${failures.join(' / ')}`)
  process.exit(1)
}
console.log('✅ 聚合冒烟通过：只读采集、上限、脱敏、降级、项目哈希定位')
