// 本文件由 工具/打包客户端.js 生成，请勿手改；改 客户端半/界面源码.js 或 核心引擎/ 后重新打包。
window.__ModuleLoader__.load({
  id: '@local/dsh-prompt-sculpt',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    // react-dom 不一定在这个加载器里；拿不到就由组件退回「手动搬节点」方案
    let createPortal
    try { createPortal = require('react-dom').createPortal } catch { createPortal = undefined }

    // ======== 核心引擎（自动生成） ========
// ---- 条款模板.js ----
/**
 * 五类任务的骨架素材：纯数据 + 纯函数，方便以后做「模板导出 / 导入」（对应 P5）。
 * 这里只放措辞与验收种子，组装逻辑在 skeleton.js。
 */

/** 任务类型标签 */
const TYPE_LABELS = {
  dev: '代码开发',
  data: '数据分析',
  writing: '写作表达',
  research: '调研对比',
  review: '评审复核',
  plan: '方案规划',
  teach: '讲解科普',
  translate: '翻译改写',
  slides: '演示材料',
  organize: '整理归档',
  digest: '资料成文',
  debug: '排查定位',
  migrate: '迁移升级',
  automate: '脚本自动化',
  ops: '运维部署',
  minutes: '纪要复盘',
  testcase: '用例设计',
  spec: '需求文档',
  sop: '流程规范',
  learn: '学习规划',
  prompt: '提示词工程',
  finance: '预算费用',
  travel: '行程规划',
  general: '通用任务',
}

/** 类型判定关键词（先抓数据/开发这类强特征，再落到写作/调研/通用） */
const TYPE_KEYWORDS = {
  dev: ['代码', '函数', 'bug', '报错', '修复', '重构', '组件', '接口', '插件', '部署', '测试', 'tsx', 'ts ', 'typescript', 'python', '脚本', '登录', '性能'],
  data: ['数据', '表格', 'excel', 'csv', 'xlsx', '统计', '指标', '图表', '样本', '报表', '透视', '汇总'],
  writing: ['文章', '文案', '公众号', '小说', '改写', '润色', '摘要', '总结', '讲稿', '邮件', '报告', '稿子', '标题', '论文', '作文', '读后感', 'essay'],
  research: ['调研', '对比', '资料', '文献', '检索', '综述', '竞品', '查一下', '比较', '选型'],
  review: ['审查', '评审', '复核', 'review', '挑错', '找问题', '代码审查', '检查一遍', '风险点'],
  plan: ['方案', '规划', '计划', '路线图', '拆解', '排期', '里程碑', '怎么落地', '步骤设计'],
  teach: ['讲解', '解释一下', '科普', '入门', '原理', '为什么', '教会', '通俗讲'],
  translate: ['翻译', '译成', '中译英', '英译中', '润色英文', 'localization', '本地化'],
  slides: ['ppt', '幻灯片', '演示', '汇报材料', '路演', '宣讲'],
  digest: ['整理成文档', '汇总成', '收集并整理', '资料整理', '提炼成', '笔记整理', '合成一份', '汇编', '综述成文'],
  organize: ['整理一下', '整理工作区', '归档', '归类', '清理文件', '重命名', '收拾', '收纳', '目录结构'],
  debug: ['排查', '报错', '定位问题', '为什么不行', '复现', 'crash', '不工作', '挂了', '异常退出', '排查一下'],
  migrate: ['迁移', '升级版本', '换框架', '替换掉', '从 .* 换到', '切到新', '升上去'],
  automate: ['脚本', '批量处理', '自动化', '定时任务', '一键', '批处理'],
  ops: ['部署', '上线', '监控', '告警', '运维', '发布', '灰度', '回滚'],
  minutes: ['会议纪要', '纪要', '复盘', '周报', '月报', '总结会', '同步会'],
  testcase: ['测试用例', '用例设计', '验收清单', '覆盖边界', '测试方案'],
  spec: ['需求文档', 'prd', '设计文档', '接口文档', '需求说明', '技术方案文档', 'spec'],
  sop: ['sop', '操作流程', '流程规范', '工作流', '检查清单', 'checklist', '规范文档'],
  learn: ['学习计划', '学习路线', '备考', '复习计划', '入门路线', '怎么学', '从零开始学'],
  prompt: ['提示词', 'prompt', '系统提示', '让模型', '提示模板'],
  finance: ['预算', '记账', '费用', '报销', '成本核算', '账单'],
  travel: ['行程', '旅行', '路线安排', '出差安排', '几天怎么玩'],
}

/**
 * 正则补充：中文里「这个表」「那张表」远比「表格」常见，
 * 但裸「表」会误伤「表示/表现/发表」，所以用负向前瞻挡掉。
 */
const TYPE_PATTERNS = {
  data: /表(?![示现达扬情白面明])|excel|csv|xlsx|透视|数据/iu,
}

/** 每类任务的额外验收种子（会被组装成可勾选条目） */
const ACCEPTANCE = {
  data: [
    '有口径说明：数据来源、时间范围、统计方式各一行。',
    '每个结论都能指回表中具体行或列，不出现「应该」「大概」。',
    '异常值、缺失值单独列出并说明处理方式。',
    '给出可复现的处理步骤（脚本或命令），换台机器也能跑出同样结果。',
  ],
  dev: [
    '改动可运行：给出运行/验证命令，或有可执行的测试用例。',
    '不破坏现有接口与约定：若必须改，先说明影响面。',
    '类型/错误处理不糊弄：不留 any、不留空 catch 吞异常。',
    '改动超过 3 个文件时，先给一句影响面说明再动手。',
  ],
  writing: [
    '结构有小标题或分段，读者能一眼看出主线。',
    '事实与观点分开：引用/数据标来源，观点标明是你判断。',
    '篇幅符合要求，不靠注水凑字数。',
    '每个论点至少一个证据（数据、案例或引文），没有证据的论点删掉或标明为推测。',
  ],
  research: [
    '每个结论后面有可点开的来源，不写「据说」。',
    '对比用同维度表格呈现，维度先写清再填。',
    '承认信息缺口：查不到的地方明确写「未找到」，不推测。',
    '标明信息时效（检索日期）与来源等级（官方/媒体/个人）。',
  ],
  review: [
    '每个问题都写清「在哪 / 是什么 / 为什么是问题 / 怎么改」四段。',
    '按严重度分级（阻断 / 严重 / 一般 / 建议），不混在一起。',
    '不确定是否算问题的，单独列「待确认」，不硬判。',
  ],
  plan: [
    '目标、里程碑、依赖、风险各写一段，缺一项要说明原因。',
    '每个步骤都有可验收的完成标志（产出物或可观察状态）。',
    '标注并行与串行关系，说明关键路径。',
  ],
  teach: [
    '先用一句大白话说结论，再展开机制。',
    '每个术语首次出现给定义或类比，不假设读者已懂。',
    '至少一个可自查的小例子或反例。',
  ],
  translate: [
    '译文与原文逐句对应，不增删信息。',
    '专有名词、术语首次出现保留原文或加注。',
    '给出「直译偏保守 / 通顺偏表达」的取舍说明。',
  ],
  slides: [
    '一页一个观点，标题即结论。',
    '每页字数控制在 40 字以内，细节放备注或口头。',
    '给出演讲顺序与每页停留时长建议。',
  ],
  organize: [
    '先给出现状盘点（有哪些东西、各是什么），再给整理方案。',
    '给出新目录结构与命名规则，规则要能套用到新文件。',
    '默认只移动/改名，不删除；确需删除的单独列出，等我确认。',
    '整理后给出一份「改前 → 改后」对照清单，便于回滚。',
  ],
  digest: [
    '每条材料标明出处（文件/链接/时间），观点与事实分开写。',
    '先给提纲再成文，相同内容合并去重，不重复堆砌。',
    '结尾给出「已知缺口」：哪些材料没找到、哪些结论还缺证据。',
    '成文可直接使用，不需要我再排版。',
  ],
  debug: [
    '先给出最小复现步骤与错误原文（含版本与环境）。',
    '根因要有证据支撑（日志/代码位置/对照实验），不能只是猜测。',
    '给出验证方式：怎么确认已经修好。',
    '无法确认时列出候选原因并标注各自的验证方法。',
  ],
  migrate: [
    '给出「迁移前 / 迁移后」对照表，逐项说明差异。',
    '分步实施，每步都有可回滚点与验证方式。',
    '列出兼容性风险点与需要回归的地方。',
    '不提供一次性不可逆的大改操作。',
  ],
  automate: [
    '脚本要幂等：重复执行结果一致，不重复追加或重复处理。',
    '提供 dry-run 或预览模式，先看会影响什么再执行。',
    '失败要可诊断：日志写清哪一步、哪个文件、什么原因。',
    '默认不删除、不覆盖原文件；覆盖必须显式开关。',
  ],
  ops: [
    '给出变更步骤、执行人、变更窗口与回滚方案。',
    '每步有健康检查或可观察信号（日志/指标/探针）。',
    '权限最小化：用能完成这件事的最小权限执行。',
    '先给灰度与验证顺序，再全量。',
  ],
  minutes: [
    '分「事实 / 决议 / 待办 / 分歧」四块，不混写。',
    '每条待办有责任人与截止时间，没有就标「待认领」。',
    '区分「会上确认」与「我的判断」，后者单独标注。',
  ],
  testcase: [
    '覆盖正常、边界、异常三类路径，缺哪类要说明原因。',
    '每条用例写清前置条件、步骤、预期结果，可直接执行。',
    '标出优先级与最小回归集。',
  ],
  spec: [
    '按「背景 → 目标 → 范围（做什么/不做什么）→ 需求项 → 验收口径」组织。',
    '每条需求可验收：写清输入、输出、异常与边界。',
    '标注未决问题与依赖方，不把猜测写成结论。',
  ],
  sop: [
    '步骤可照着做：每步写清谁做、做什么、用什么、产出什么。',
    '标注常见错误与出错后的处理方式。',
    '给出检查点：做到哪一步可以判定完成。',
  ],
  learn: [
    '先给能力地图（要学会什么），再给阶段划分与每阶段产出物。',
    '每阶段有可自测的检查项，通过再进入下一阶段。',
    '给出时间估算与最小可行路径（时间不够时砍哪些）。',
  ],
  prompt: [
    '先说明用途与目标模型，再给提示词正文。',
    '约束与背景分开写；不把示例写成硬性规则。',
    '给出可直接复制的版本，并说明哪些部分需要用户替换。',
  ],
  finance: [
    '口径先定：时间范围、分类方式、是否含税。',
    '给出明细表结构（项目/金额/日期/类别/备注）。',
    '结论标注为估算还是实测，两者不混算。',
  ],
  travel: [
    '按天给出可执行行程：地点、时间、交通、备选方案。',
    '标注预算范围与不可控因素（天气/预约/车次）。',
    '给出取消或临时变更时的替代路线。',
  ],
  general: [
    '原请求里的每一条要点都有对应产出，一条不漏。',
    '格式符合要求，能直接复制使用，不需要我再排版。',
  ],
}

/** 每类任务的额外硬约束（在通用 7 条之外追加，总数仍受 5–7 控制） */
const TYPE_CONSTRAINTS = {
  data: { id: 'H-data', kind: 'hard', text: '数字只能来自给定数据：任何推算都要写出算式，推测值必须标注。' },
  dev: { id: 'H-dev', kind: 'hard', text: '先读现有代码再动手：不臆造函数名、文件名、配置项。' },
  writing: { id: 'H-write', kind: 'hard', text: '不堆形容词：每段至少有一句能被核对的具体内容，删掉也不影响信息量的句子直接不写。' },
  research: { id: 'H-research', kind: 'hard', text: '来源不可追溯的信息一律不用，宁可留空并标注缺口。' },
  review: { id: 'H-review', kind: 'hard', text: '只报能指到具体位置的问题：给不出位置的感受不要写进结论。' },
  plan: { id: 'H-plan', kind: 'hard', text: '不排没有资源与时间依据的期：每个里程碑要么给依据，要么标「待确认」。' },
  teach: { id: 'H-teach', kind: 'hard', text: '不用未解释的术语解释另一个术语；需要时必须先给定义或类比。' },
  translate: { id: 'H-trans', kind: 'hard', text: '不增译、不省译：原文没有的信息不加，原文有的信息不丢。' },
  slides: { id: 'H-slides', kind: 'hard', text: '每页只讲一个观点；一页塞两件事必须拆开。' },
  organize: { id: 'H-organize', kind: 'hard', text: '默认不动内容只动位置：移动/改名可以，删除与改写必须逐条列出等我确认。' },
  digest: { id: 'H-digest', kind: 'hard', text: '每条结论都能指回具体材料；没有材料支撑的句子删掉或标「推断」。' },
  debug: { id: 'H-debug', kind: 'hard', text: '不给没有证据的根因：说不清就列候选原因与各自的验证方法。' },
  migrate: { id: 'H-migrate', kind: 'hard', text: '每一步都要可回滚；不提供无法撤回的操作。' },
  automate: { id: 'H-automate', kind: 'hard', text: '默认不删不覆盖：写操作必须有 dry-run 或显式确认开关。' },
  ops: { id: 'H-ops', kind: 'hard', text: '不跳步上线：先灰度、再验证、最后全量，每步都有回滚点。' },
  minutes: { id: 'H-minutes', kind: 'hard', text: '不替人表态：会上没明确说的，标「未明确」，不要自行归纳成决议。' },
  testcase: { id: 'H-testcase', kind: 'hard', text: '每条用例都要可执行：缺前置条件或预期结果的用例不算数。' },
  spec: { id: 'H-spec', kind: 'hard', text: '需求只写能做能验收的：写不清验收口径的需求，标「待确认」而不是编一个。' },
  sop: { id: 'H-sop', kind: 'hard', text: '不写无法执行的步骤：没有责任人、产出物或判定标准的步骤不算完成。' },
  learn: { id: 'H-learn', kind: 'hard', text: '不排没有依据的进度：每阶段给依据（课时/练习量），否则标「待确认」。' },
  prompt: { id: 'H-prompt', kind: 'hard', text: '提示词里不塞与任务无关的规则：每条约束都要能对应到具体行为。' },
  finance: { id: 'H-finance', kind: 'hard', text: '不混算口径：估算值与实测值分开列，单位与时间范围写清。' },
  travel: { id: 'H-travel', kind: 'hard', text: '不排不可执行的行程：每段交通与预约要留缓冲，并给替代方案。' },
  general: null,
}

/** 每类任务的额外授权（鼓励发挥，但不出边界） */
const TYPE_AUTHORIZATIONS = {
  data: '本任务额外授权：分析视角、图表形式、段落顺序、详略与结论排序由你定。',
  dev: '本任务额外授权：模块划分、命名、错误处理风格、实现路径与取舍由你定。',
  writing: '本任务额外授权：结构、语气、开头方式、例子选取与详略由你定。',
  research: '本任务额外授权：检索路径、对比维度、呈现形式与结论组织方式由你定。',
  review: '本任务额外授权：审查顺序、分级口径、呈现形式（清单/表格）由你定。',
  plan: '本任务额外授权：拆解粒度、排序方式、里程碑命名由你定。',
  teach: '本任务额外授权：切入角度、例子选取、深浅程度由你定。',
  translate: '本任务额外授权：句式重组、语域选择（书面/口语）由你定。',
  slides: '本任务额外授权：版式、页数与节奏、图表形式由你定。',
  organize: '本任务额外授权：分类维度、目录层级、命名风格由你定（需先给规则再执行）。',
  digest: '本任务额外授权：提纲组织、取舍标准、行文风格由你定。',
  debug: '本任务额外授权：排查顺序、实验设计、工具选择由你定。',
  migrate: '本任务额外授权：实施顺序、分批策略、验证手段由你定。',
  automate: '本任务额外授权：实现语言、参数设计、日志格式由你定。',
  ops: '本任务额外授权：工具链、检查项、灰度比例由你定。',
  minutes: '本任务额外授权：结构、条目粒度、呈现格式由你定。',
  testcase: '本任务额外授权：分层方式、命名规范、用例组织由你定。',
  spec: '本任务额外授权：文档结构、术语口径、详略与图示形式由你定。',
  sop: '本任务额外授权：流程图、岗位划分、工具选择由你定。',
  learn: '本任务额外授权：学习顺序、资源选择、练习形式由你定。',
  prompt: '本任务额外授权：措辞、结构、示例选取由你定。',
  finance: '本任务额外授权：分类维度、表格形式、呈现方式由你定。',
  travel: '本任务额外授权：路线组合、住宿区域、节奏松紧由你定。',
  general: '本任务额外授权：组织顺序、表达方式、详略取舍由你定。',
}

/** 每类任务的可选增强建议（默认不执行，勾选后才做） */
const ENHANCEMENTS = {
  data: ['给出一页「结论先行」的摘要，方便直接汇报。', '附上口径与处理步骤的复现清单。'],
  dev: ['补一条最可能失败的回滚/降级路径说明。', '给出改动前后对比的关键代码片段。'],
  writing: ['提供两个可选标题和一句导语。', '附一段 100 字以内的摘要，便于转发。'],
  research: ['用一张表把「已验证 / 存疑 / 未知」三类信息分开。', '给出若资料不足时的替代调查路径。'],
  review: ['补一份「最容易漏看的三处」清单。', '给一条最小修复路径（先改哪个最能降压）。'],
  plan: ['给一版「只有三步」的最小可行路径。', '标出如果时间减半，砍哪一步最不伤目标。'],
  teach: ['附三个自测问题，检验是否真的懂了。', '给一个常见误解与纠正。'],
  translate: ['附一份术语对照表。', '标出无法确认的原文歧义点。'],
  slides: ['附一段 100 字的口头讲稿。', '标出最可能被追问的一页并给备用页。'],
  organize: ['给一份「一个月后回看也不会乱」的最小维护约定。'],
  digest: ['附一份 5 行摘要，便于快速判断要不要读全文。'],
  debug: ['给一个能在本地跑的最小复现脚本。'],
  migrate: ['给一份「如果中途放弃怎么退回」的 checklist。'],
  automate: ['给一条「怎么验证它没干坏事」的自检命令。'],
  ops: ['给一份上线前 5 分钟 checklist。'],
  minutes: ['把待办整理成可直接粘贴的清单格式。'],
  testcase: ['给一条最可能先崩的用例，标为必测。'],
  spec: ['给一页「需求速览」，便于快速对齐。'],
  sop: ['给一版可打印的单页流程图。'],
  learn: ['给一份 7 天冲刺版计划。'],
  prompt: ['给一个「少一句会怎样」的对照版本，便于理解每条约束的作用。'],
  finance: ['给一张按类别汇总的表。'],
  travel: ['给一版「下雨/临时闭馆」的备用方案。'],
  general: ['给出一版更短的版本，便于快速阅读。'],
}

/** 通用硬约束池：id、类型、措辞、以及「为什么需要它」的说明（改动说明里会用到） */
const HARD = {
  goal: {
    id: 'H1', kind: 'hard',
    text: '不偏离目标：每项产出都要能对应到上面某一条验收基准（交付时写出对应编号）；对不上任何一条的工作不要做；不确定是否相关时先问，不要自作主张扩展。',
    why: '把「做什么」和「怎样算做完」绑定，防止跑题式发挥。',
  },
  strict: {
    id: 'H2', kind: 'hard',
    text: '严格按要求、不降级交付：不删、不改、不弱化任何一条要求；不把「必须」降级成「可选」、不把「完整」降级成「占位」，不以简化、示例代替或后续再补为由跳过关键项；未完成的部分必须显式标注。',
    why: '「按要求」和「不打折」本是同一件事，合并成一条可判定的条款，也不浪费 7 条额度。',
  },
  /** 只在任务会产出文件时注入：分门别类 + 中文文件夹 + README 逐目录说明 + 收尾清理 */
  output: {
    id: 'H-output', kind: 'hard',
    text: '产出组织与收尾（如果有产出）：文件分门别类进文件夹，不堆在根目录；文件夹一律中文命名且名字能自解释；README 逐个写明每个文件夹是干什么的、放什么、能不能删；任务完成后清掉临时脚本、缓存、中间产物与调试代码，确实要保留的必须写明理由。',
    why: '交付物的结构决定可读性，残留物决定别人敢不敢动——两件事都是「交付卫生」，合并成一条，也不占额外额度。',
  },
  noFabricate: {
    id: 'H4', kind: 'hard',
    text: '不虚构：事实、数字、引用、API、路径无法确认时，标「待确认」或先查证，禁止编造与脑补。',
    why: '幻觉是最难被发现的错，必须前置禁止。',
  },
  conflict: {
    id: 'H5', kind: 'hard',
    text: '冲突与不确定：要求之间或与事实冲突时立即停下，说明冲突点并给 2 个选项由我裁决；关键问题无法确认（版本、口径、范围边界、验收标准）时先问我，不许自己假设一个就往下做。',
    why: '把「拿不准就问」写成硬约束，否则执行者默认「先编一个能跑的」。',
  },
  rhythm: {
    id: 'H6', kind: 'hard',
    text: '节奏：先给方案/大纲 → 我确认 → 再展开 → 自检 → 交付。不要一上来就大规模产出。',
    why: '避免方向错了才发现，浪费你的审阅时间。',
  },
  honest: {
    id: 'H7', kind: 'hard',
    text: '诚实报告：交付时列「完成 / 未完成 / 未验证 / 已知风险」四项。',
    why: '让「没做完」也能被看见。',
  },
}

/**
 * 「记忆与上下文」整段：让执行者主动查/主动提议记，但写入必须经我同意。
 * 放在独立小节，不占用 7 条硬约束额度。
 */
const MEMORY_GUIDE = [
  '- **开工前先查记忆（只读）**：看 `~/.dsh/memories/USER.md`、`MEMORY.md` 与 `projects/<本项目>/KEY.md` 里有没有与本任务相关的偏好或事实；找到就列进上面的验收基准，找不到就直说「没有相关记忆」。',
  '- **冲突以我为准**：记忆与本次要求冲突时，按本次要求做，并在交付里写明「记忆里有一条与之冲突，已按本次执行」。',
  '- **过程中可主动提议记录**：遇到稳定、可复用的结论（口径、约定、踩过的坑、我明确表达过的偏好），先说明「想记什么、为什么值得记」，我说同意再写。',
  '- **写入格式固定**：追加到项目记忆 `KEY.md`（或经我同意写 `USER.md`），一条一行形如 `[YYYY-MM-DD] 内容`，条目之间用一行 `§` 分隔；只追加，不改已有内容。',
  '- **不许记的东西**：密钥、账号、token、内网地址、一次性临时状态、未经我确认的推测。',
  '- **收尾交代**：交付时列出「本次新增/更新了哪些记忆」，没有就写「无」。',
]

/**
 * 专业级（工程/项目/科研）条款池。
 * 只有命中专业语境时才启用，且要顶替一条通用条款，不突破 7 条上限。
 */
const RIGOR = {
  repro: {
    id: 'H-repro', kind: 'hard',
    text: '可复现：给出环境与版本（语言/依赖/工具）、完整命令、数据或输入来源、随机种子与超参；别人按这些步骤能得到同一结果。',
    why: '不可复现的结论在工程与科研里等于没有结论。',
  },
  evidence: {
    id: 'H-evidence', kind: 'hard',
    text: '证据分级：每个结论标注来源等级（官方文档 / 实测 / 论文 / 二手转述），把事实、推断、猜测分开写；无来源的断言标「未验证」。',
    why: '把"我知道"和"我猜的"分开，是专业交付的底线。',
  },
  metric: {
    id: 'H-metric', kind: 'hard',
    text: '指标钉死：每个指标写清定义、计算口径、样本量与测法；换口径必须重算并说明，不混用不同口径的数字。',
    why: '同一名字的指标，口径不同结论就反了。',
  },
  change: {
    id: 'H-change', kind: 'hard',
    text: '变更可控：改动前给出影响面与回滚方案，改动后给出验证方式；不提供无法回滚的高风险操作。',
    why: '工程交付必须能退回。',
  },
}

/** 各类型的"专业级验收"：命中专业语境时优先插入，替换掉最泛的一条 */
const ACCEPTANCE_PRO = {
  dev: '关键路径有测试或可执行验证脚本，并写明如何回滚。',
  data: '给出数据版本、样本量与清洗规则；换一批数据能按同样步骤复算。',
  research: '方法与数据可复现：写明版本、参数、样本量与统计检验方式。',
  review: '每个问题给出严重度、定位、修复成本与建议优先级。',
  plan: '每个里程碑有验收物与依赖；标注关键路径与最可能卡点。',
  writing: '关键论断有出处；无法证实的部分明确标注为推断。',
  teach: '给出可自测的问题与答案，检验读者是否真的掌握。',
  translate: '术语表固定；同一术语全文译法一致。',
  slides: '每页结论与支撑数据对应，数据口径可追溯到来源。',
  organize: '给出「改前 → 改后」对照清单，且没有未经确认的删除。',
  digest: '每条结论可追溯到具体材料；缺口单独列出。',
  debug: '根因有复现步骤与证据支撑，并给出验证方式。',
  migrate: '每步可回滚，且有兼容性回归清单。',
  automate: '脚本幂等，且有 dry-run 与被影响清单。',
  ops: '每步有健康检查与回滚点，先灰度后全量。',
  minutes: '事实/决议/待办分开，待办有责任人与时间。',
  testcase: '覆盖正常/边界/异常，用例可直接执行。',
  spec: '每条需求都有验收口径；未决问题单列。',
  sop: '每步有责任人、产出物与判定标准。',
  learn: '每阶段有可自测的检查项与依据。',
  prompt: '每条约束对应具体行为，且有可复制的成品。',
  finance: '口径统一、估算与实测分开。',
  travel: '按天可执行，且有替代方案。',
  general: '结论可核对：每条结论都能指到具体产出或数据。',
}

/** 专业语境的判定词（工程/项目/科研） */
const RIGOR_HINTS = /(实验|基准|benchmark|复现|可复现|投稿|论文|统计|显著性|效应量|置信区间|架构|迁移|重构|上线|部署|灰度|SLA|吞吐|延迟|准确率|召回|指标|口径|审计|合规|安全评估|性能|压测|回归)/iu

/** 通用授权池 */
const AUTH = {
  decide: {
    id: 'A1', kind: 'auth',
    text: '你被授权自主决定：实现方式、结构与顺序、技术细节选型、表达风格、详略取舍、简化与归并手法；也可以主动提出更优路径（先说明收益与代价，我同意后再做，不擅自执行）。',
    why: '只给禁止不给授权会僵化，这一条是「不死板」的地基。',
  },
  goal: {
    id: 'A2', kind: 'auth',
    text: '鼓励做得更好：若发现比字面要求更好的做法，先提【替换提案】（收益 / 风险 / 影响面），我同意即换。',
    why: '让更好的想法有正规出口，而不是偷偷改需求。',
  },
  noBlind: {
    id: 'A3', kind: 'auth',
    text: '反对机械照做：若你认为某条要求本身有缺陷，必须指出并给替代方案；沉默照做和沉默改掉都算失职。',
    why: '防止「你说什么我就做什么」的假服从。',
  },
  noScope: {
    id: 'A4', kind: 'auth',
    text: '创造力三不：不引入新依赖、不新增权限或联网、不增加我的操作成本（步骤只减不增）。',
    why: '创造力用在质量上，不是用在给你添活上。',
  },
  quality: {
    id: 'A5', kind: 'auth',
    text: '把创造力优先用在质量上：边界处理、健壮性、可读性、可维护性，而不是加功能。',
    why: '把发挥空间导向真正有价值的地方。',
  },
}

/**
 * 模糊词 → 可勾选的具体化口径。
 *
 * 原则：只提供候选，**不自动生效**；勾了才算进提示词（O14 的落地方式）。
 * 每组最多 6 条，宁少勿滥，避免把"美观"变成一张长清单。
 */
const VAGUE_TERMS = [
  {
    id: 'aesthetics',
    label: '美观',
    match: /美观|好看|漂亮|大气|高级感|颜值/u,
    options: [
      '字体与字号统一：正文/图注/标题各一档，全文不混用',
      '行距与段间距一致，标题与正文留白分明',
      '图表编号、图注、表头对齐且格式统一',
      '主色不超过 3 种，避免高饱和撞色',
      '页面留白充足，正文单行不超过 60 字',
      '关键信息用加粗或小标题分层，不靠颜色区分',
    ],
  },
  {
    id: 'professional',
    label: '专业',
    match: /专业|严谨|学术|规范/u,
    options: [
      '术语首次出现给全称与缩写，之后统一用法',
      '每个结论附依据（数据、引用或推导），不裸结论',
      '引用格式统一，参考文献可追溯',
      '避免口语化表达与感叹号',
      '数字保留统一的小数位，单位写全',
    ],
  },
  {
    id: 'concise',
    label: '简洁',
    match: /简洁|精炼|不啰嗦|精简/u,
    options: [
      '删掉不影响信息量的句子与修饰词',
      '每段只讲一个意思，段落不超过 5 行',
      '用列表代替长句罗列',
      '结论先行，背景放后',
    ],
  },
  {
    id: 'readable',
    label: '通俗',
    match: /通俗|易懂|接地气|好懂/u,
    options: [
      '每个术语出现时用一句白话解释',
      '多用例子，少用抽象定义',
      '长句拆成短句，一句一个动作',
      '先说结论再说原因',
    ],
  },
]

/** 找出草稿里命中的模糊词组 */
function detectVagueGroups(text) {
  const source = String(text ?? '')
  return VAGUE_TERMS.filter((group) => group.match.test(source))
}

// ---- 草稿抽取.js ----
/**
 * 从原始草稿里抽取「目标 / 对象 / 形态 / 隐含约束 / 缺口」。
 * 原则（对应 O7、O8）：只搬运不发明；抽不到就记成缺口，交给骨架里的「待确认」段。
 */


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
function splitClauses(text) {
  return text.split(CLAUSE_SPLIT).map((s) => s.trim()).filter(Boolean)
}

/** 任务类型判定：强特征优先（表/数据类先手），同分按 dev → data → writing → research 兜底 */
function detectType(text) {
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
function extractGoal(text) {
  const clause = splitClauses(text).find((s) => ACTION.test(s)) ?? text.trim()
  return clause.length > 120 ? `${clause.slice(0, 118)}…` : clause
}

/** 对象：引号/书名号/反引号/文件名/@引用 里第一个看起来像对象的东西 */
function extractObject(text) {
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
function detectFormat(text) {
  for (const [pattern, label] of FORMAT_HINTS) if (pattern.test(text)) return label
  return null
}

/** 显式篇幅要求 */
function detectLength(text) {
  const hit = text.match(/(\d+)\s*(页|字|行|条|个|分钟)/u)
  return hit ? `${hit[1]}${hit[2]}` : null
}

/**
 * 禁止性要求（「别动别的功能」「不要改接口」）。
 * 这类话最容易被执行者当成客套话忽略，必须捞出来变成可判定的边界。
 * 按逗号也切一刀：一句话里常混着「做什么，但别做什么」。
 */
function detectNegations(text) {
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
function isStructured(text) {
  const marks = ['验收基准', '硬约束', '创作授权', '不偏离目标', '诚实报告']
  return marks.filter((mark) => text.includes(mark)).length >= 2
}

/**
 * 缺口 → 待确认问题（O8：≤3 个，按重要性排序，每个都带默认假设）。
 * @returns {{q: string, assumption: string}[]}
 */
function findQuestions(draft, slots) {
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
function detectDeliverable(text, type, format) {
  const fileHint = /(文件|文件夹|目录|脚本|项目|工程|仓库|源码|导出|打包|部署|生成|落地)/u
  if (fileHint.test(text)) return true
  if (type === 'writing') return false
  return type === 'dev' || type === 'data' || type === 'research' || format !== null
}

/**
 * 这条指令是不是"跟项目无关的短任务"（翻译一句、解释一个词、算个数）。
 * 判断只看字面：没有项目/文件/目录/代码这类锚点，且本身很短。
 */

function isStandaloneShort(text) {
  const body = String(text ?? '').trim()
  if (body.length > 40) return false
  const projectAnchor = /(项目|仓库|工作区|工程|文件|目录|脚本|插件|接口|代码|模块|仓库|readme|package\.json|@[\w./-]+|\.(?:py|js|ts|tsx|md|json|xlsx|csv)\b)/iu
  if (projectAnchor.test(body)) return false
  if (/这是|上面|刚才|之前那个|这个表|那个文件/u.test(body)) return false
  return true
}

/** 一次性抽取全部槽位 */
function extract(draft) {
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

// ---- 骨架组装.js ----
/**
 * 骨架组装：把抽取到的槽位 + 模板素材拼成「约束—创造双螺旋」任务书。
 * 输出严格按第五章结构；硬约束条数由 O4 守住 5–7 条（超了按优先级裁剪并记录理由）。
 */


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
function listPreferenceCandidates(memory) {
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
function pickPreferences(memory, draft = '', limit = 2) {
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
function pickProjectFacts(memory, limit = 2) {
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
function compose(draft, options = {}) {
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

// ---- 结果渲染.js ----
/**
 * 把组装结果渲染成固定的五块（O9）：提示词 / 改动说明 / 约束清单 / 待确认 / 增强建议。
 * 悬浮窗与 CLI 共用这一份渲染，保证「窗里看到的」和「命令行验证的」是同一个东西。
 */


/** 五块全文（Markdown），适合存成 .md 或整段贴进对话 */
function renderReport(result) {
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
function renderHint(result) {
  if (!result.ok) return '优化失败，原文已保留'
  if (result.skipped) return '已是任务书，无需再套'
  return `已优化 · ${TYPE_LABELS[result.slots.type]} · 约束 ${result.stats.hard} 条`
}

// ---- 入口.js ----
/**
 * L1 优化器入口：纯函数、零副作用、零网络。
 * 悬浮窗只需调用 optimize(draft, { level, context })，拿到结果后自己渲染。
 */


/**
 * @param {string} draft - 输入框里的原文
 * @param {{level?: 'light'|'medium'|'heavy', context?: {cwd?: string, stack?: string}}} [options]
 */
function optimize(draft, options = {}) {
  if (typeof draft !== 'string' || draft.trim() === '') {
    return { ok: false, reason: '草稿为空' }
  }
  try {
    return compose(draft, options)
  } catch (error) {
    // 失败兜底（S6）：调用方拿 ok:false 继续用原文，绝不阻断发送
    return { ok: false, reason: error instanceof Error ? error.message : String(error) }
  }
}

    const core = { optimize, compose, extract, renderReport, renderHint, TYPE_LABELS }

    // ======== 界面 ========
/**
 * 悬浮窗界面源码（构建输入，不要直接加载）。
 *
 * 为什么单独放一份：DSH 客户端模块是**单文件**加载的（参考 dsh-life-planner 的 client.js，
 * 它是 build-client.mjs 的产物，运行期只 require('react')）。所以引擎先打包进来。
 *
 * 交互：像窗口一样——拖动标题栏移动、右下角拖拽缩放、位置与尺寸记在 localStorage，
 * 下次打开回到原位；窗口变小或屏幕变小都会自动收敛，宽度 <640px 时叠成单列。
 */

const LEVEL_LABEL = { compact: '精简', light: '轻', medium: '中', heavy: '重' }

/** 几何默认值与钳制：纯函数，方便单测 */
const MIN_W = 420
const MIN_H = 280
const MARGIN = 8
// v2：v1 的尺寸可能被旧版的测量回路撑大，换键 = 一次性丢弃脏数据
const GEO_KEY = 'prompt-sculpt:geometry:v2'
const LEVEL_KEY = 'prompt-sculpt:level'

/** 视口尺寸（Node 里跑冒烟测试时给个兜底） */
function viewport() {
  if (typeof window === 'undefined') return { w: 1280, h: 800 }
  return {
    w: Math.max(window.innerWidth || 1280, MIN_W + MARGIN * 2),
    h: Math.max(window.innerHeight || 800, MIN_H + MARGIN * 2),
  }
}

/** 默认位置：水平居中、**偏上**（8% 处），不再垂直居中 */
function defaultGeo(vp = viewport()) {
  const w = Math.min(860, vp.w - 32)
  const h = Math.min(620, Math.round(vp.h * 0.78))
  return {
    x: Math.round((vp.w - w) / 2),
    y: Math.max(16, Math.round(vp.h * 0.08)),
    w,
    h,
  }
}

/** 把任意几何收敛进当前视口：缩放后不至于跑出屏幕 */
function clampGeo(geo, vp = viewport()) {
  const w = Math.min(Math.max(Math.round(geo.w) || MIN_W, MIN_W), vp.w - MARGIN * 2)
  const h = Math.min(Math.max(Math.round(geo.h) || MIN_H, MIN_H), vp.h - MARGIN * 2)
  const x = Math.min(Math.max(Math.round(geo.x) || 0, MARGIN), Math.max(MARGIN, vp.w - w - MARGIN))
  const y = Math.min(Math.max(Math.round(geo.y) || 0, MARGIN), Math.max(MARGIN, vp.h - h - MARGIN))
  return { x, y, w, h }
}

/** 读回上次的位置；坏数据一律丢弃 */
function loadGeo(vp = viewport()) {
  try {
    if (typeof localStorage === 'undefined') return defaultGeo(vp)
    const raw = localStorage.getItem(GEO_KEY)
    if (!raw) return defaultGeo(vp)
    const saved = JSON.parse(raw)
    if (typeof saved?.x !== 'number' || typeof saved?.y !== 'number'
      || typeof saved?.w !== 'number' || typeof saved?.h !== 'number') return defaultGeo(vp)
    return sanitizeGeo(saved)
  } catch {
    return defaultGeo(vp)
  }
}

function loadLevel() {
  try {
    if (typeof localStorage === 'undefined') return 'medium'
    const saved = localStorage.getItem(LEVEL_KEY)
    return saved === 'light' || saved === 'medium' || saved === 'heavy' ? saved : 'medium'
  } catch {
    return 'medium'
  }
}

/** 校验存档：只做形状与下限检查，**不按当前视口压缩**（压缩会毁掉用户偏好） */
function sanitizeGeo(raw) {
  const num = (value, fallback) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)
  return {
    x: Math.max(MARGIN, Math.round(num(raw?.x, MARGIN))),
    y: Math.max(MARGIN, Math.round(num(raw?.y, MARGIN))),
    w: Math.max(MIN_W, Math.round(num(raw?.w, MIN_W))),
    h: Math.max(MIN_H, Math.round(num(raw?.h, MIN_H))),
  }
}

const SWITCH_KEY = 'prompt-sculpt:switches'
const NOTICE_KEY = 'prompt-sculpt:notice:v1'
const SPLIT_KEY = 'prompt-sculpt:split:v1'

/** 读分栏比例（读不到就用 50%） */
function readSplit() {
  try {
    if (typeof localStorage === 'undefined') return 0.5
    return clampSplit(localStorage.getItem(SPLIT_KEY))
  } catch {
    return 0.5
  }
}

/** 开关的存储键：按会话隔离，互不影响 */
function switchKeyFor(sessionId) {
  return `${SWITCH_KEY}:${sessionId ?? 'default'}`
}

/** 读开关：按会话读，默认都开（与设计稿一致） */
function loadSwitches(sessionId) {
  try {
    if (typeof localStorage === 'undefined') return { env: true, memory: true }
    const raw = localStorage.getItem(switchKeyFor(sessionId))
    if (!raw) return { env: true, memory: true }
    const saved = JSON.parse(raw)
    return { env: saved?.env !== false, memory: saved?.memory !== false }
  } catch {
    return { env: true, memory: true }
  }
}

/** 首次说明看过没有 */
function loadNoticeSeen() {
  try {
    if (typeof localStorage === 'undefined') return true
    return localStorage.getItem(NOTICE_KEY) === '1'
  } catch {
    return true
  }
}

/** 采集地址：同源相对路径，开关直接映射成 env/memory 参数 */
function collectUrl(sessionId, switches) {
  const params = new URLSearchParams()
  if (sessionId) params.set('sessionId', String(sessionId))
  params.set('env', switches?.env === false ? '0' : '1')
  params.set('memory', switches?.memory === false ? '0' : '1')
  return `/prompt-sculpt/api/collect?${params.toString()}`
}

/** 写入地址（S2 例外：只在用户点「保存」时才调用） */
function rememberUrl() { return '/prompt-sculpt/api/remember' }

/** 让模型找含糊点、给候选（只在用户点击时调用） */
function optionsUrl() { return '/prompt-sculpt/api/options' }

/** 润色地址（只在用户点「模型润色」时 POST 一次，用设置里的默认模型） */
function polishUrl() { return '/prompt-sculpt/api/polish' }

/**
 * 把模型给的补丁应用到本地文本上，只改「目标行」与「验收基准块」。
 * 其余内容一律原样保留——这是 B 方案的核心：改动范围由代码圈死。
 * @returns {{text: string, changed: string[]}}
 */
function applyPatch(text, patch) {
  const lines = String(text ?? '').split('\n')
  const changed = new Set()

  const goal = String(patch?.goal ?? '').trim()
  const titleIndex = lines.findIndex((line) => line.startsWith('# 任务：'))
  if (titleIndex >= 0 && goal !== '') {
    const nextTitle = `# 任务：${goal.replace(/[。！？!?]\s*$/u, '')}`
    if (lines[titleIndex] !== nextTitle) { changed.add(nextTitle); lines[titleIndex] = nextTitle }
  }
  const goalIndex = lines.findIndex((line) => line.startsWith('- 目标：'))
  if (goalIndex >= 0 && goal !== '') {
    const next = `- 目标：${goal}`
    if (lines[goalIndex] !== next) { changed.add(next); lines[goalIndex] = next }
  }

  const envText = String(patch?.env ?? '').trim()
  const envIndex = lines.findIndex((line) => line.startsWith('- 环境：'))
  if (envIndex >= 0 && envText !== '') {
    const next = `- 环境：${envText}`
    if (lines[envIndex] !== next) { changed.add(next); lines[envIndex] = next }
  }

  const acceptance = (Array.isArray(patch?.acceptance) ? patch.acceptance : [])
    .map((item) => String(item ?? '').trim())
    .filter((item) => item !== '')
  const startIndex = lines.findIndex((line) => line.startsWith('- 唯一验收基准'))
  if (startIndex >= 0 && acceptance.length > 0) {
    let endIndex = startIndex + 1
    while (endIndex < lines.length && /^\s{2}\d+\.\s/u.test(lines[endIndex])) endIndex += 1
    const replacement = acceptance.map((item, index) => `  ${index + 1}. ${item}`)
    const before = lines.slice(startIndex + 1, endIndex)
    if (before.join('\n') !== replacement.join('\n')) {
      for (const line of replacement) changed.add(line)
      lines.splice(startIndex + 1, endIndex - startIndex - 1, ...replacement)
    }
  }

  return { text: lines.join('\n'), changed: [...changed] }
}

/**
 * 字面冲突检测：只看「前提里提到的名字」在目标/环境里有没有出现。
 * 不做语义判断，因此只作为「提醒」而不是拦截。
 *
 * 举例：前提写「覆盖 → 提示词优化插件」，但目标与环境里都找不到这个名字，
 * 就提示「可能不是同一个对象」。
 */
function detectAssumptionConflicts(assumptions, haystack) {
  const text = String(haystack ?? '').toLowerCase()
  // 常见词不算"名字"，否则满屏误报
  const STOP = new Set(['readme', 'md', 'github', 'markdown', 'api', 'json', 'todo', 'url', 'cli', 'html', 'css', 'ui', 'docs', 'doc'])
  const warnings = []
  const seen = new Set()

  for (const raw of Array.isArray(assumptions) ? assumptions : []) {
    const line = String(raw ?? '')
    // 只看箭头右侧的"取值"，左侧是问题本身
    const value = line.includes('→') ? line.split('→').slice(1).join('→') : line
    const tokens = []
    // 英文标识符（含扩展名/连字符）
    for (const match of value.matchAll(/[A-Za-z][A-Za-z0-9._-]{2,}/gu)) tokens.push(match[0])
    // 「」里明确点名的东西
    for (const match of value.matchAll(/「([^」]{2,30})」/gu)) tokens.push(match[1])
    // 中文专名：只认带这些后缀的名词，避免把整句白话当名字
    for (const match of value.matchAll(/[\u4e00-\u9fa5A-Za-z0-9._-]{2,20}?(?:插件|项目|脚本|仓库|模块|系统|工具|应用|工程|文件夹)/gu)) {
      const name = match[0]
        .replace(/^(?:覆盖|包含|包括|使用|面向|针对|处理|支持|新增|涉及|关于)/u, '')
        .replace(/^(?:各|该|本|这|那个|这个)/u, '')
      if (name.length >= 3) tokens.push(name)
    }
    for (const token of tokens) {
      const key = token.toLowerCase()
      if (STOP.has(key) || seen.has(key)) continue
      if (text.includes(key)) continue
      seen.add(key)
      warnings.push({ assumption: line, token })
    }
  }
  return warnings
}

/** 行级差异：返回「新版里有、旧版没有」的行，用于高亮 */
function diffChangedLines(oldText, newText) {
  const before = new Set(String(oldText ?? '').split('\n'))
  return String(newText ?? '')
    .split('\n')
    .filter((line) => line.trim() !== '' && !before.has(line))
}

/**
 * 模型整体改写后，确保「已确认的前提」还在。
 * 这一块是用户亲口确认的，不能靠模型自觉保留——缺了就由代码补回去。
 */
function ensureAssumptions(text, assumptions) {
  const lines = (Array.isArray(assumptions) ? assumptions : [])
    .map((item) => String(item ?? '').trim())
    .filter((item) => item !== '')
  const body = String(text ?? '')
  if (lines.length === 0 || /已确认\s*的?\s*前提/u.test(body)) return body

  const clean = lines.map((item) => {
    const right = item.includes('→') ? item.split('→').slice(1).join('→').trim() : item
    return right === '' ? item : right
  })
  const block = ['- 已确认的前提（按此执行，不必再问）：', ...clean.map((item) => `  - ${item}`)]
  const rows = body.split('\n')
  // 插到「二、硬约束」之前；找不到就追加到结尾
  const at = rows.findIndex((row) => row.startsWith('## 二'))
  if (at >= 0) {
    rows.splice(at, 0, ...block, '')
    return rows.join('\n')
  }
  return `${body.trimEnd()}\n\n${block.join('\n')}\n`
}

/** 握手端点：确认宿主版本是否支持锁定/存文件 */
function pingUrl() { return '/prompt-sculpt/api/ping' }

/** 锁定 / 另存 端点 */
function lockUrl() { return '/prompt-sculpt/api/lock' }

function saveBriefUrl() { return '/prompt-sculpt/api/save-brief' }

/** 左右分栏比例：夹在 20%–80% 之间，非法值回到 0.5 */
function clampSplit(value) {
  if (value === null || value === undefined || value === '') return 0.5
  const num = Number(value)
  if (!Number.isFinite(num)) return 0.5
  return Math.min(0.8, Math.max(0.2, num))
}

/** 审计摘要：给界面显示"用了哪些源" */
function describeMeta(meta) {
  if (!meta) return ''
  const parts = []
  if (meta.sources?.env) parts.push('环境')
  if (meta.sources?.memory) parts.push('记忆')
  if (meta.sources?.project) parts.push('项目记忆')
  if (!parts.length) return '未取得环境/记忆'
  return `已读取：${parts.join(' / ')}`
}

/** 打码摘要 */
function describeRedactions(meta) {
  const list = meta?.redactions ?? []
  if (!list.length) return '未发现敏感内容'
  return `已打码：${list.map((item) => `${item.type}×${item.count}`).join('、')}`
}

function persist(key, value) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value)
  } catch {
    /* 存储被禁用就算了，不打断使用 */
  }
}

const overlayCss = `
.ps-chip {
  position: absolute; inset-inline-end: 10px; bottom: 8px; z-index: 8;
  display: inline-flex; align-items: center; gap: 6px;
  max-width: min(62%, 340px); padding: 3px 10px; border-radius: 999px;
  border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
  background: color-mix(in srgb, CanvasText 6%, Canvas);
  color: CanvasText; font: inherit; font-size: 11.5px; line-height: 1.5;
  cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  box-shadow: 0 2px 10px rgba(0,0,0,.08);
  transition: opacity .15s ease, transform .15s ease, box-shadow .15s ease;
}
.ps-chip:hover { transform: translateY(-1px); box-shadow: 0 4px 14px rgba(0,0,0,.14); }
.ps-chip-dot { width: 6px; height: 6px; border-radius: 50%; background: #2563eb; flex: none;
  box-shadow: 0 0 0 3px color-mix(in srgb, #2563eb 18%, transparent); }

/* 非模态浮层：不挡页面，只有窗口本身可交互 */
.ps-layer { position: fixed; inset: 0; z-index: 60; pointer-events: none; }

.ps-layer, .ps-layer * { box-sizing: border-box; }

.ps-window {
  position: absolute; pointer-events: auto;
  box-sizing: border-box;
  display: flex; flex-direction: column; min-height: 0;
  overflow: hidden;
  min-width: min(420px, calc(100vw - 16px)); min-height: min(280px, calc(100vh - 16px));
  border-radius: 16px;
  background: Canvas; color: CanvasText;
  border: 1px solid color-mix(in srgb, CanvasText 16%, transparent);
  box-shadow: 0 24px 60px rgba(0,0,0,.26), 0 2px 8px rgba(0,0,0,.12);
  font: inherit; font-size: 13px;
  animation: ps-rise .16s ease-out;
}
.ps-window::before {
  content: ''; position: absolute; inset: 0 0 auto 0; height: 2px;
  background: linear-gradient(90deg, #2563eb, #7c3aed 60%, #db2777);
  opacity: .85;
}
@keyframes ps-rise { from { opacity: 0; transform: translateY(8px) scale(.99) } to { opacity: 1; transform: none } }
@media (prefers-reduced-motion: reduce) { .ps-window { animation: none } }

.ps-head {
  display: flex; align-items: center; gap: 8px; padding: 10px 12px 9px;
  cursor: move; user-select: none;
  background: linear-gradient(color-mix(in srgb, CanvasText 4%, Canvas), Canvas);
  border-bottom: 1px solid color-mix(in srgb, CanvasText 10%, transparent);
}
.ps-head:active { cursor: grabbing; }
.ps-grip { opacity: .35; font-size: 12px; letter-spacing: 1px; line-height: 1; }
.ps-title { font-size: 13px; font-weight: 650; letter-spacing: .01em;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ps-type { font-size: 11.5px; opacity: .58; padding: 1px 7px; border-radius: 999px;
  background: color-mix(in srgb, #2563eb 12%, transparent); color: #2563eb; }
@media (prefers-color-scheme: dark) { .ps-type { color: #93b4ff; background: color-mix(in srgb, #93b4ff 16%, transparent); } }
.ps-meta { display: inline-flex; gap: 10px; font-size: 11.5px; opacity: .58; }
.ps-meta b { font-weight: 600; opacity: .95; }
.ps-spacer { flex: 1 1 auto; }

.ps-cols { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: minmax(0, 1fr);
  gap: 1px; flex: 1 1 auto; min-height: 0;
  overflow: auto; background: color-mix(in srgb, CanvasText 12%, transparent); }
.ps-splitter { position: relative; cursor: col-resize; touch-action: none;
  background: linear-gradient(to right, transparent 3px, color-mix(in srgb, CanvasText 10%, transparent) 3px,
    color-mix(in srgb, CanvasText 10%, transparent) 5px, transparent 5px); }
.ps-splitter:hover { background: linear-gradient(to right, transparent 3px, color-mix(in srgb, #2563eb 45%, transparent) 3px,
    color-mix(in srgb, #2563eb 45%, transparent) 5px, transparent 5px); }
.ps-splitter::after { content: ''; position: absolute; inset-block: 40%; left: 50%; width: 4px; height: 20px;
  transform: translateX(-50%); border-radius: 2px; background: color-mix(in srgb, CanvasText 18%, transparent); }
.ps-splitter:hover::after { background: color-mix(in srgb, #2563eb 55%, transparent); }
.ps-cols-narrow { grid-template-columns: 1fr; grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); }
.ps-pane { background: Canvas; padding: 10px 13px; overflow: auto; min-height: 0;
  display: flex; flex-direction: column; scrollbar-width: thin; }
.ps-pane::-webkit-scrollbar { width: 10px; height: 10px; }
.ps-pane::-webkit-scrollbar-thumb { border-radius: 999px;
  background: color-mix(in srgb, CanvasText 18%, transparent); border: 3px solid transparent;
  background-clip: padding-box; }
.ps-pane::-webkit-scrollbar-thumb:hover { background: color-mix(in srgb, CanvasText 28%, transparent); background-clip: padding-box; }
.ps-pane::-webkit-scrollbar-track { background: transparent; }
.ps-pane-src { opacity: .82; background: color-mix(in srgb, CanvasText 2.5%, Canvas); }
.ps-pane-label-row { display: flex; align-items: center; gap: 8px; opacity: 1; }
.ps-pane-actions { display: inline-flex; align-items: center; gap: 6px; }
.ps-pane-label-text { font-size: 11px; letter-spacing: .05em; opacity: .55; }
.ps-pane-label-row .ps-btn { padding: 4px 11px; font-size: 11.5px; border-radius: 8px;
  border-color: color-mix(in srgb, #2563eb 45%, transparent); color: #2563eb; background: Canvas; }
.ps-pane-label-row .ps-btn:hover { background: color-mix(in srgb, #2563eb 10%, Canvas);
  border-color: #2563eb; }
.ps-pane-label-row .ps-btn:disabled { opacity: .5; }
@media (prefers-color-scheme: dark) {
  .ps-pane-label-row .ps-btn { color: #93b4ff; border-color: color-mix(in srgb, #93b4ff 45%, transparent); }
}
.ps-line { white-space: pre-wrap; }
.ps-line-new { background: color-mix(in srgb, #16a34a 16%, transparent);
  box-shadow: inset 2px 0 0 #16a34a; border-radius: 4px; padding-inline: 4px; margin-inline: -4px; }
.ps-head, .ps-tags, .ps-notice, .ps-advice, .ps-choices, .ps-tools, .ps-foot { flex: 0 0 auto; }

.ps-advice { margin: 10px 12px; border-radius: 12px; overflow: auto; max-height: 46%;
  border: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
  background: Canvas; box-shadow: 0 1px 3px rgba(0, 0, 0, .06); }
.ps-advice-head { display: flex; align-items: baseline; gap: 8px; padding: 9px 12px;
  border-bottom: 1px solid color-mix(in srgb, CanvasText 8%, transparent);
  background: color-mix(in srgb, CanvasText 3%, Canvas); }
.ps-advice-title { font-size: 12.5px; font-weight: 600; }
.ps-advice-hint { font-size: 11px; opacity: .5; }
.ps-advice-rows { display: flex; flex-direction: column; gap: 12px; padding: 10px 12px 4px; }
.ps-advice-item { display: flex; flex-direction: column; gap: 5px; }
.ps-advice-q { display: flex; align-items: baseline; gap: 6px; font-size: 12px;
  line-height: 1.55; opacity: .85; }
.ps-advice-idx { flex: none; width: 16px; height: 16px; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 10px; font-weight: 600; color: #2563eb;
  background: color-mix(in srgb, #2563eb 12%, transparent); }
.ps-advice-field { display: flex; align-items: center; gap: 6px; }
.ps-advice-field .ps-input { flex: 1 1 auto; padding: 7px 11px; font-size: 12.5px;
  border-radius: 9px; border-color: color-mix(in srgb, CanvasText 20%, transparent);
  background: color-mix(in srgb, CanvasText 2%, Canvas); }
.ps-advice-field .ps-input:hover { border-color: color-mix(in srgb, CanvasText 30%, transparent); }
.ps-icon-btn { flex: none; width: 28px; height: 28px; border-radius: 8px; cursor: pointer;
  font: inherit; font-size: 15px; line-height: 1; color: inherit; opacity: .45;
  border: 1px solid transparent; background: transparent;
  transition: opacity .12s ease, background .12s ease, border-color .12s ease; }
.ps-icon-btn:hover { opacity: 1; color: #dc2626;
  background: color-mix(in srgb, #dc2626 10%, transparent);
  border-color: color-mix(in srgb, #dc2626 35%, transparent); }
.ps-advice-sugs { margin: 6px 12px 0; padding: 8px 10px 8px 0; border-radius: 9px;
  background: color-mix(in srgb, CanvasText 3%, transparent); }
.ps-advice-sugs-title { font-size: 11px; opacity: .5; padding-inline-start: 10px; margin-bottom: 2px; }
.ps-advice-sugs ul { margin: 0; padding-inline-start: 26px; font-size: 11.5px;
  line-height: 1.7; opacity: .8; }
.ps-advice-foot { display: flex; gap: 8px; justify-content: flex-end; align-items: center;
  padding: 10px 12px; margin-top: 8px;
  border-top: 1px solid color-mix(in srgb, CanvasText 8%, transparent); }
.ps-advice-foot .ps-btn { min-height: 30px; padding-inline: 14px; }
@media (max-width: 640px) {
  .ps-advice-rows { gap: 10px; }
  .ps-advice-foot { flex-wrap: wrap; }
  .ps-advice-foot .ps-btn { flex: 1 1 auto; }
}
.ps-warn { display: flex; gap: 8px; align-items: flex-start; margin: 8px 12px;
  padding: 8px 10px; border-radius: 9px; font-size: 11.5px; line-height: 1.6;
  border: 1px solid color-mix(in srgb, #d97706 40%, transparent);
  background: color-mix(in srgb, #d97706 10%, Canvas); color: color-mix(in srgb, CanvasText 88%, #92400e); }
.ps-warn-icon { flex: none; line-height: 1.4; }
.ps-warn-text { flex: 1 1 auto; }
.ps-pane-note { margin-top: 8px; padding-top: 6px; font-size: 11px; opacity: .55;
  border-top: 1px dashed color-mix(in srgb, CanvasText 12%, transparent); }
.ps-pane-note-warn { color: #b45309; opacity: .9; }
.ps-pane-label { position: sticky; top: -10px; margin: -10px -13px 8px; padding: 7px 13px;
  font-size: 11px; letter-spacing: .05em;
  background: Canvas; border-bottom: 1px solid color-mix(in srgb, CanvasText 8%, transparent); }
.ps-text { white-space: pre-wrap; font-size: 12.5px; line-height: 1.62; word-break: break-word;
  flex: 1 1 auto; min-height: 0; overflow: auto; }

.ps-editor { width: 100%; flex: 1 1 auto; min-height: 120px; height: auto; box-sizing: border-box; font: inherit; font-size: 12.5px; line-height: 1.6;
  border: 1px solid color-mix(in srgb, CanvasText 16%, transparent); border-radius: 10px;
  padding: 8px 10px; background: color-mix(in srgb, CanvasText 3%, Canvas); color: inherit; resize: vertical; }
.ps-editor:focus { outline: 2px solid color-mix(in srgb, #2563eb 55%, transparent); outline-offset: 1px; }

.ps-tags { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 8px 12px;
  border-top: 1px solid color-mix(in srgb, CanvasText 10%, transparent); }
.ps-tags-label { font-size: 11px; opacity: .55; margin-inline-end: 2px; }
.ps-tag { font: inherit; font-size: 11px; padding: 1px 8px; border-radius: 999px; cursor: pointer;
  border: 1px solid color-mix(in srgb, CanvasText 18%, transparent); background: transparent; color: inherit;
  transition: background .12s ease, border-color .12s ease; }
.ps-tag:hover { background: color-mix(in srgb, CanvasText 7%, transparent); transform: translateY(-1px); }
.ps-tag { transition: background .12s ease, transform .1s ease, border-color .12s ease; }
.ps-tag-off { text-decoration: line-through; opacity: .38; }

.ps-foot { display: flex; gap: 8px; align-items: center; justify-content: flex-end; padding: 10px 12px;
  border-top: 1px solid color-mix(in srgb, CanvasText 10%, transparent); flex-wrap: wrap; }
.ps-foot .ps-btn { min-height: 30px; }
.ps-foot .ps-btn-primary { padding-inline: 16px; font-weight: 600; }
.ps-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  font: inherit; font-size: 12px; font-weight: 500; line-height: 1;
  min-height: 26px; padding: 0 10px; border-radius: 8px; cursor: pointer; white-space: nowrap;
  border: 1px solid color-mix(in srgb, CanvasText 20%, transparent); background: Canvas; color: inherit;
  transition: background .12s ease, border-color .12s ease, transform .06s ease, opacity .12s ease; }
.ps-btn:hover { background: color-mix(in srgb, CanvasText 6%, Canvas);
  border-color: color-mix(in srgb, CanvasText 32%, transparent); }
.ps-btn:active { transform: translateY(1px); }
.ps-btn:disabled { opacity: .45; cursor: default; transform: none;
  background: color-mix(in srgb, CanvasText 4%, Canvas); border-color: color-mix(in srgb, CanvasText 16%, transparent); }
.ps-btn[aria-pressed="true"] { border-color: color-mix(in srgb, #2563eb 55%, transparent);
  background: color-mix(in srgb, #2563eb 12%, Canvas); color: #1d4ed8; }
@media (prefers-color-scheme: dark) { .ps-btn[aria-pressed="true"] { color: #93b4ff; } }
.ps-btn-primary { background: linear-gradient(#3b82f6, #2563eb); border-color: #2563eb; color: #fff;
  box-shadow: 0 1px 2px rgba(0,0,0,.18); }
.ps-btn-primary:hover { background: linear-gradient(#4f8ef8, #1d4ed8); }
.ps-btn:focus-visible, .ps-tag:focus-visible, .ps-chip:focus-visible,
.ps-editor:focus-visible, .pm-input:focus-visible {
  outline: 2px solid color-mix(in srgb, #2563eb 60%, transparent); outline-offset: 2px; }
.ps-btn-quiet { border-color: transparent; background: transparent; opacity: .72; }
.ps-btn-quiet:hover { opacity: 1; background: color-mix(in srgb, CanvasText 6%, transparent); }

.ps-src { font-size: 11px; padding: 1px 7px; border-radius: 999px; opacity: .75;
  border: 1px solid color-mix(in srgb, CanvasText 16%, transparent); }
.ps-src-on { color: #1d7a4d; border-color: color-mix(in srgb, #1d7a4d 40%, transparent);
  background: color-mix(in srgb, #1d7a4d 10%, transparent); }
.ps-src-off { opacity: .55; }

.ps-notice { display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  padding: 8px 12px; font-size: 11.5px; line-height: 1.55;
  background: color-mix(in srgb, #2563eb 8%, Canvas);
  border-bottom: 1px solid color-mix(in srgb, CanvasText 10%, transparent); }
.ps-notice-text { flex: 1 1 260px; opacity: .85; }
.ps-notice .ps-btn { padding: 3px 10px; font-size: 11.5px; }

.ps-remember { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 8px 12px;
  border-top: 1px solid color-mix(in srgb, CanvasText 10%, transparent);
  background: color-mix(in srgb, #2563eb 6%, Canvas); }
.ps-input { flex: 1 1 240px; min-width: 0; font: inherit; font-size: 12px; padding: 5px 9px;
  border-radius: 8px; border: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
  background: Canvas; color: inherit; }
.ps-input:focus { outline: 2px solid color-mix(in srgb, #2563eb 45%, transparent); outline-offset: 1px; }
.ps-choices { border-top: 1px solid color-mix(in srgb, CanvasText 10%, transparent);
  padding: 7px 12px 9px; max-height: 34%; overflow: auto; scrollbar-width: thin; }
.ps-choices-head { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; flex-wrap: wrap; }
.ps-choices-actions { display: inline-flex; gap: 6px; align-items: center; }
.ps-choices-empty { font-size: 11.5px; opacity: .55; padding: 2px 0 4px; line-height: 1.6; }
.ps-choices-title { font-size: 11.5px; opacity: .7; }
.ps-choices-count { font-size: 11px; opacity: .5; }
.ps-choice-group { display: flex; gap: 8px; align-items: baseline; padding: 3px 0; }
.ps-choice-label { flex: none; font-size: 11px; padding: 1px 7px; border-radius: 999px;
  background: color-mix(in srgb, #2563eb 12%, transparent); color: #2563eb; }
@media (prefers-color-scheme: dark) { .ps-choice-label { color: #93b4ff; background: color-mix(in srgb, #93b4ff 16%, transparent); } }
.ps-choice-list { display: flex; flex-wrap: wrap; gap: 4px 12px; }
.ps-choice { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; opacity: .82; cursor: pointer; }
.ps-choice:hover { opacity: 1; }
.ps-choice input { margin: 0; cursor: pointer; }

.ps-banner { display: flex; align-items: center; gap: 8px; margin: 8px 12px 0;
  padding: 7px 10px; border-radius: 9px; font-size: 11.5px; line-height: 1.6;
  border: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
  background: color-mix(in srgb, CanvasText 3%, Canvas); }
.ps-banner-warn { border-color: color-mix(in srgb, #d97706 40%, transparent);
  background: color-mix(in srgb, #d97706 10%, Canvas); }
.ps-banner-ok { border-color: color-mix(in srgb, #16a34a 35%, transparent);
  background: color-mix(in srgb, #16a34a 10%, Canvas); }
.ps-banner-text { flex: 1 1 auto; }
.ps-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  padding: 8px 12px; font-size: 11.5px;
  border-top: 1px solid color-mix(in srgb, CanvasText 10%, transparent); }
.ps-toolbar { display: inline-flex; align-items: center; gap: 6px; }
.ps-tools .ps-btn { padding: 4px 10px; font-size: 11.5px; border-radius: 9px;
  border-color: color-mix(in srgb, CanvasText 22%, transparent); background: Canvas; }
.ps-tools .ps-btn:hover { background: color-mix(in srgb, CanvasText 7%, Canvas);
  border-color: color-mix(in srgb, CanvasText 30%, transparent); }
.ps-tools .ps-btn-primary { border-color: #2563eb; }
.ps-tools-sep { width: 1px; height: 14px; margin: 0 2px;
  background: color-mix(in srgb, CanvasText 14%, transparent); }
.ps-check { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; opacity: .8; }
.ps-check input { margin: 0; cursor: pointer; }
.ps-audit { flex: 1 1 100%; opacity: .6; font-size: 11px; line-height: 1.5; }

.ps-grip-resize { position: absolute; inset-inline-end: 0; bottom: 0; width: 18px; height: 18px;
  cursor: nwse-resize; opacity: .42; transition: opacity .12s ease; }
.ps-grip-resize:hover { opacity: .8; }
.ps-grip-resize::before {
  content: ''; position: absolute; inset-inline-end: 3px; bottom: 3px; width: 12px; height: 12px;
  background: linear-gradient(135deg, transparent 40%, currentColor 40%, currentColor 50%, transparent 50%),
              linear-gradient(135deg, transparent 68%, currentColor 68%, currentColor 78%, transparent 78%);
}

@media (max-width: 640px) {
  .ps-window { min-width: 300px; }
  .ps-foot { justify-content: stretch; }
  .ps-btn { flex: 1 1 auto; }
  .ps-chip { inset-inline-end: 6px; bottom: 6px; font-size: 11px; }
}
`

/**
 * 浮层置顶：谁被操作谁上浮。
 * 面板与记忆页各自记一个递增的 z，重叠时最后碰过的那个在上。
 */
const windowStack = { counter: 60, order: new Map() }

function raiseWindow(id) {
  windowStack.counter += 1
  windowStack.order.set(id, windowStack.counter)
  return windowStack.order.get(id)
}

/** 几何落盘的防抖计时器（模块级，跨渲染共享） */
let geoPersistTimer = null

function createOverlay(React, h, core, deps = {}) {
  const LEVELS = ['compact', 'light', 'medium', 'heavy']
  const STYLE_ID = 'prompt-sculpt-styles'

  /** 样式只注入一次；没有 document（如 Node 冒烟测试）就跳过 */
  function ensureStyles() {
    if (typeof document === 'undefined') return
    if (document.getElementById(STYLE_ID)) return
    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = overlayCss
    document.head.appendChild(style)
  }

  function SculptOverlay(props) {
    // 防御：宿主没注入这两个 prop 时直接隐身，不要把输入区搞坏
    if (typeof props?.useInput !== 'function' || !props.inputActions) return null
    ensureStyles()

    const draft = props.useInput((state) => state.draft)
    const actions = props.inputActions
    const [level, setLevel] = React.useState(loadLevel)
    // pref：用户偏好，会被记住；geo：当前显示尺寸，按视口收敛但不回写偏好
    const [z, setZ] = React.useState(() => raiseWindow('panel'))
    const [pref, setPref] = React.useState(() => loadGeo())
    const [vp, setVp] = React.useState(() => viewport())
    const geo = React.useMemo(() => clampGeo(pref, vp), [pref, vp])
    const [enabled, setEnabled] = React.useState(true)
    const [open, setOpen] = React.useState(false)
    const [editing, setEditing] = React.useState(false)
    // 编辑内容是真正的 state：之前存在每次渲染都新建的临时对象里，一重渲染就丢
    const [edited, setEdited] = React.useState(null)
    const [dropped, setDropped] = React.useState([])
    const [ready, setReady] = React.useState(null)
    const [switches, setSwitches] = React.useState(() => loadSwitches(props.sessionId))
    const [contexts, setContexts] = React.useState(null)
    const [ctxState, setCtxState] = React.useState('idle')
    const [noticeSeen, setNoticeSeen] = React.useState(loadNoticeSeen)
    const [showAudit, setShowAudit] = React.useState(false)
    const [rememberOpen, setRememberOpen] = React.useState(false)
    const [rememberText, setRememberText] = React.useState('')
    const [rememberScope, setRememberScope] = React.useState('project')
    const [rememberState, setRememberState] = React.useState('idle')
    const [rememberMessage, setRememberMessage] = React.useState('')
    const [chosenOptions, setChosenOptions] = React.useState([])
    const [pendingOptions, setPendingOptions] = React.useState([])
    const [polishState, setPolishState] = React.useState('idle')
    const [polishMessage, setPolishMessage] = React.useState('')
    const [patch, setPatch] = React.useState(null)
    const [fullText, setFullText] = React.useState(null)
    const [manualHighlight, setManualHighlight] = React.useState([])
    const [locked, setLocked] = React.useState(false)
    const [lockedText, setLockedText] = React.useState('')
    const [lockState, setLockState] = React.useState('idle')
    const [notice, setNotice] = React.useState(null)
    const [split, setSplit] = React.useState(() => readSplit())
    const [polishTick, setPolishTick] = React.useState(0)
    const [polishAbort, setPolishAbort] = React.useState(null)
    const [advice, setAdvice] = React.useState(null)
    const [assumptions, setAssumptions] = React.useState([])
    const [adviceItems, setAdviceItems] = React.useState([])
    const [choicesOpen, setChoicesOpen] = React.useState(true)
    const [modelChoices, setModelChoices] = React.useState([])
    const [choicesState, setChoicesState] = React.useState('idle')

    // 只在**打开面板**时拉一次环境/记忆；打字时不轮询（设计稿第 2 步）
    React.useEffect(() => {
      if (!open || contexts) return undefined
      if (typeof fetch !== 'function') { setCtxState('failed'); return undefined }
      let cancelled = false
      setCtxState('loading')
      fetch(collectUrl(props.sessionId, switches), { credentials: 'same-origin' })
        .then((response) => response.json())
        .then((json) => {
          if (cancelled) return
          if (json?.ok && json.data) {
            setContexts({ env: json.data.env, memory: json.data.memory, meta: json.data.meta })
            setCtxState('ready')
          } else {
            setCtxState('failed') // 降级：退回纯草稿模式
          }
        })
        .catch(() => { if (!cancelled) setCtxState('failed') })
      return () => { cancelled = true }
    }, [open, contexts, switches.env, switches.memory, props.sessionId])

    // 换会话：开关跟着换（每个会话各自的记忆/环境偏好互不干扰）
    React.useEffect(() => {
      setSwitches(loadSwitches(props.sessionId))
      setContexts(null)
    }, [props.sessionId])

    const updateSwitch = (key) => (event) => {
      const next = { ...switches, [key]: event.target.checked }
      setSwitches(next)
      persist(switchKeyFor(props.sessionId), JSON.stringify(next))
      setContexts(null) // 关掉就重拉：关了之后宿主根本不读
    }

    // 一次性握手：宿主若是旧版本（没有新路由），直接说清楚要重启
    React.useEffect(() => {
      if (typeof fetch !== 'function') return undefined
      fetch(pingUrl(), { credentials: 'same-origin' })
        .then((response) => (response?.ok ? response.json() : null))
        .then((json) => {
          if (!json?.ok) {
            setNotice({
              tone: 'warn',
              text: '宿主版本过旧：锁定 / 存文件 / 具体化 需要重启 DSH 后才会生效',
            })
            return
          }
          const actions = json.data?.actions ?? []
          const missing = ['lock', 'save-brief', 'options'].filter((name) => !actions.includes(name))
          if (missing.length) {
            setNotice({
              tone: 'warn',
              text: `宿主缺少接口：${missing.join('、')} —— 重启 DSH 后可用`,
            })
          }
        })
        .catch(() => setNotice({ tone: 'warn', text: '宿主接口不可达：请重启 DSH 后再试' }))
      return undefined
    }, [])

    // 停顿 800ms 才出提示：不打断打字
    React.useEffect(() => {
      if (!enabled) { setReady(null); return undefined }
      const text = typeof draft === 'string' ? draft.trim() : ''
      if (text.length < 4) { setReady(null); return undefined }
      const timer = setTimeout(() => setReady(text), 800)
      return () => clearTimeout(timer)
    }, [draft, enabled])

    const result = React.useMemo(() => {
      if (!ready) return null
      try {
        return core.optimize(ready, {
          level,
          dropConstraints: dropped,
          contexts: contexts ?? undefined,
          chosenOptions,
          assumptions,
          extraChoices: modelChoices,
        })
      } catch {
        return null // 兜底：优化失败就当这个插件不存在（S6）
      }
    }, [ready, level, dropped, contexts, chosenOptions, assumptions, modelChoices])

    // 存的是**偏好**：窗口小时只影响显示，不会把偏好改小，窗口变大能自动恢复
    React.useEffect(() => {
      if (geoPersistTimer !== null) clearTimeout(geoPersistTimer)
      geoPersistTimer = setTimeout(() => {
        geoPersistTimer = null
        persist(GEO_KEY, JSON.stringify(pref))
      }, 120)
      return undefined
    }, [pref])
    React.useEffect(() => { persist(LEVEL_KEY, level) }, [level])

    // 草稿或档位一变，手改内容作废（否则会把上一份的编辑带进新结果）
    React.useEffect(() => { setEdited(null) }, [ready, level])
    React.useEffect(() => { setPendingOptions(chosenOptions) }, [ready, level])

    // 视口变化：只更新视口尺寸，显示值自动重新收敛（偏好不动）
    React.useEffect(() => {
      if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined
      const onResize = () => setVp(viewport())
      window.addEventListener('resize', onResize)
      return () => window.removeEventListener('resize', onResize)
    }, [])

    // 兜底：环境不给 createPortal 时，把节点手动搬到 body，避免被输入框裁切
    React.useEffect(() => {
      if (!open || typeof document === 'undefined' || document.body === undefined) return undefined
      if (typeof deps.createPortal === 'function') return undefined
      const element = document.getElementById('prompt-sculpt-layer')
      if (!element || element.parentElement === document.body) return undefined
      try {
        document.body.appendChild(element)
      } catch {
        /* 搬不动就保持原样，至少不崩 */
      }
      return undefined
    }, [open])

    React.useEffect(() => {
      if (!open || typeof document === 'undefined') return undefined
      const onKey = (event) => { if (event.key === 'Escape') { setOpen(false); setEditing(false) } }
      document.addEventListener('keydown', onKey)
      return () => document.removeEventListener('keydown', onKey)
    }, [open])

    /** 保存一条记忆：用户点「保存」= 确认；写入成功后重新拉一次采集 */
    const saveMemory = () => {
      const text = rememberText.trim()
      if (text === '' || rememberState === 'saving') return
      if (typeof fetch !== 'function') { setRememberState('error'); setRememberMessage('没有网络通道'); return }
      setRememberState('saving')
      setRememberMessage('')
      fetch(rememberUrl(), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: props.sessionId, scope: rememberScope, text }),
      })
        .then((response) => response.json())
        .then((json) => {
          if (json?.ok) {
            setRememberState('ok')
            setRememberMessage(json.data?.deduped
              ? '这条已经记过了，没有重复写'
              : `已记入${rememberScope === 'project' ? '本项目' : '全局'}记忆（${json.data?.file ?? ''}）`)
            setRememberText('')
            setContexts(null) // 重新采集，下次打开就能看到
          } else {
            setRememberState('error')
            setRememberMessage(json?.error ?? '保存失败')
          }
        })
        .catch(() => { setRememberState('error'); setRememberMessage('保存失败：宿主接口没响应') })
    }

    /** 让模型依据草稿与环境找含糊点、给候选（本地不再预设） */
    const loadChoices = () => {
      if (!result) { setNotice({ tone: 'warn', text: '先生成提示词，再让模型找含糊点' }); return }
      if (typeof fetch !== 'function') { setNotice({ tone: 'warn', text: '当前环境不支持联网请求' }); return }
      setChoicesState('running')
      setNotice({ tone: 'info', text: '正在让模型找含糊点…' })
      fetch(optionsUrl(), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: props.sessionId, draft: ready }),
      })
        .then(async (response) => {
          if (!response?.ok) {
            setChoicesState('error')
            setNotice({
              tone: 'warn',
              text: response?.status === 404
                ? '宿主里还没有选项接口：请重启 DSH 后再试'
                : `取候选失败：接口返回 ${response?.status ?? '未知'}`,
            })
            return null
          }
          try { return await response.json() } catch {
            setChoicesState('error')
            setNotice({ tone: 'warn', text: '取候选失败：接口返回的不是 JSON（多半是宿主没重启）' })
            return null
          }
        })
        .then((json) => {
          if (!json) return
          setChoicesState('done')
          if (!json.ok) { setNotice({ tone: 'warn', text: json.error ?? '模型没给出候选' }); return }
          const groups = json.data?.groups ?? []
          setModelChoices(groups)
          setChoicesOpen(true)
          setNotice({
            tone: groups.length ? 'ok' : 'info',
            text: groups.length
              ? `模型给出 ${groups.length} 组候选，勾选后点「应用勾选」`
              : '模型认为这条指令没有需要具体化的含糊点',
          })
        })
        .catch((error) => {
          setChoicesState('error')
          setNotice({ tone: 'warn', text: `取候选没发出去：${error instanceof Error ? error.message : '网络错误'}` })
        })
    }

    const toggleOption = (text) => {
      setPendingOptions((prev) => (prev.includes(text) ? prev.filter((item) => item !== text) : [...prev, text]))
    }

    React.useEffect(() => {
      if (polishState !== 'running' || typeof setInterval !== 'function') return undefined
      const timer = setInterval(() => setPolishTick((value) => value + 1), 1000)
      return () => clearInterval(timer)
    }, [polishState])

    /** 模型润色：草稿够长就局部改写（只动目标+验收），太短就先问建议 */
    const runPolish = (forcedMode, overrides = {}) => {
      if (typeof fetch !== 'function' || !result) return
      const draftText = String(ready ?? '').trim()
      // 显式指定时一律照办（确认前提后要立刻整体改写，不能再走"先问"）
      const needsAdvice = draftText.length < 20
        || !result.slots?.format
        || (!result.slots?.object && draftText.length < 60)
      const mode = forcedMode === 'advice'
        ? 'advice'
        : (forcedMode ? 'full' : (needsAdvice ? 'advice' : 'full'))
      // 本地骨架里的目标句与验收条目：只把这两部分交给模型
      const lines = result.optimized.split('\n')
      const goalLine = lines.find((line) => line.startsWith('- 目标：')) ?? ''
      const envLine = lines.find((line) => line.startsWith('- 环境：')) ?? ''
      const acceptanceStart = lines.findIndex((line) => line.startsWith('- 唯一验收基准'))
      let acceptanceItems = []
      if (acceptanceStart >= 0) {
        for (let index = acceptanceStart + 1; index < lines.length; index += 1) {
          const match = lines[index].match(/^\s{2}\d+\.\s*(.+)$/u)
          if (!match) break
          acceptanceItems.push(match[1])
        }
      }

      setPolishState('running')
      setPolishMessage('')
      setPolishTick(0)
      setAdvice(null)
      const controller = typeof AbortController === 'function' ? new AbortController() : null
      setPolishAbort(controller)
      fetch(polishUrl(), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        signal: controller?.signal,
        body: JSON.stringify({
          sessionId: props.sessionId,
          mode,
          draft: draftText,
          goal: goalLine.replace(/^- 目标：/u, ''),
          envLine: envLine.replace(/^- 环境：/u, ''),
          acceptance: acceptanceItems,
          assumptions: overrides.assumptions ?? assumptions,
          skeleton: result.optimized,
        }),
      })
        .then((response) => response.json())
        .then((json) => {
          if (!json?.ok) {
            setPolishState('error')
            setPolishMessage(json?.error ?? '润色失败，已保留本地结果')
            return
          }
          if (json.data.mode === 'advice') {
            setAdvice(json.data.advice)
            setAdviceItems((json.data.advice.questions ?? []).map((item) => ({
              q: item.q, assume: item.assume ?? '', keep: true,
            })))
            setPolishState('done')
            setPolishMessage('草稿太短，先确认这几个问题')
            return
          }
          if (json.data.mode === 'full') {
            const next = ensureAssumptions(json.data.text, overrides.assumptions ?? assumptions)
            setFullText(next)
            setPatch(null)
            setEdited(null)
            setManualHighlight([])
            setPolishState('done')
            const changed = diffChangedLines(result.optimized, next).length
            const tokens2 = json.data.usage?.inputTokens !== undefined
              ? `（输入 ${json.data.usage.inputTokens} / 输出 ${json.data.usage.outputTokens ?? 0}）` : ''
            setPolishMessage(`已整体改写：${changed} 行有变化${tokens2}`)
            return
          }
          setPatch(json.data.patch)
          setManualHighlight([])
          setEdited(null)
          setPolishState('done')
          const usage = json.data.usage
          const tokens = usage?.inputTokens !== undefined ? `（输入 ${usage.inputTokens} / 输出 ${usage.outputTokens ?? 0}）` : ''
          setPolishMessage(`已按模型建议更新${tokens}`)
        })
        .catch((error) => {
          if (error?.name === 'AbortError') { setPolishState('idle'); setPolishMessage('已取消') }
          else { setPolishState('error'); setPolishMessage('润色失败：宿主接口没响应') }
        })
        .finally(() => setPolishAbort(null))
    }

    /** 锁定/解锁：把当前任务书注册成该会话的 system 段落（每步重申） */
    const toggleLock = () => {
      if (typeof fetch !== 'function') {
        setNotice({ tone: 'warn', text: '当前环境不支持联网请求，锁定不可用' })
        return
      }
      try {
      const next = !locked
      setLockState('saving')
      setNotice({ tone: 'info', text: next ? '正在锁定任务书…' : '正在解锁…' })
      fetch(lockUrl(), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sessionId: props.sessionId,
          enabled: next,
          text: next ? current : '',
        }),
      })
        .then(async (response) => {
          if (!response?.ok) {
            // 404 基本就是宿主没重启（新路由还没注册）
            setLockState('error')
            setNotice({
              tone: 'warn',
              text: response?.status === 404
                ? '宿主里还没有锁定接口：请重启 DSH 后再试（插件新版本需要重启才注册路由）'
                : `锁定失败：接口返回 ${response?.status ?? '未知'}，可重启 DSH 后重试`,
            })
            return null
          }
          try {
            return await response.json()
          } catch {
            setLockState('error')
            setNotice({ tone: 'warn', text: '锁定失败：接口返回的不是 JSON（多半是宿主没重启）' })
            return null
          }
        })
        .then((json) => {
          if (!json) return
          setLockState('idle')
          if (json.ok) {
            setLocked(next)
            setLockedText(next ? current : '')
            setNotice({
              tone: 'ok',
              text: next
                ? '已锁定：此后每个模型步都会重申这份任务书（只对本会话生效）'
                : '已解锁：不再自动重申任务书',
            })
          } else {
            setNotice({ tone: 'warn', text: json.error ?? '锁定失败（宿主没给原因）' })
          }
        })
        .catch((error) => {
          setLockState('error')
          setNotice({
            tone: 'warn',
            text: `锁定请求没发出去：${error instanceof Error ? error.message : '网络错误'}`,
          })
        })
      } catch (error) {
        setLockState('error')
        setNotice({ tone: 'warn', text: `锁定出错：${error instanceof Error ? error.message : '未知错误'}` })
      }
    }

    /** 另存到项目：<cwd>/.prompt-sculpt/任务书.md */
    const saveBriefFile = () => {
      if (typeof fetch !== 'function') { setNotice({ tone: 'warn', text: '当前环境不支持联网请求，存文件不可用' }); return }
      try {
      fetch(saveBriefUrl(), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: props.sessionId, text: current }),
      })
        .then((response) => response.json())
        .then((json) => {
          setNotice(json?.ok
            ? { tone: 'ok', text: `已保存到 ${json.data.file}（可让它每轮开工重读这个文件）` }
            : { tone: 'warn', text: json?.error ?? '保存失败' })
        })
        .catch((error) => setNotice({ tone: 'warn', text: `保存失败：${error instanceof Error ? error.message : '接口没响应'}` }))
      } catch (error) {
        setNotice({ tone: 'warn', text: `保存出错：${error instanceof Error ? error.message : '未知错误'}` })
      }
    }

    /** 拖动标题栏：像窗口一样移动，始终留在视口内 */
    const startDrag = (event) => {
      if (event.button !== 0 || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
      if (event.target?.closest?.('button')) return
      const startX = event.clientX
      const startY = event.clientY
      const base = { ...geo }
      const move = (moveEvent) => {
        setPref(clampGeo({ ...base, x: base.x + moveEvent.clientX - startX, y: base.y + moveEvent.clientY - startY }, vp))
      }
      const stop = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', stop)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', stop)
      event.preventDefault?.()
    }

    /** 拖右下角缩放：状态即尺寸，跟着指针走 */
    /** 拖动左右分栏：只改比例，不碰窗口大小 */
    const startSplit = (event) => {
      if (event.button !== 0 || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
      event.preventDefault?.()
      event.stopPropagation?.()
      const target = event.currentTarget
      const rect = target?.parentElement?.getBoundingClientRect?.()
      if (!rect || !rect.width) return
      const move = (moveEvent) => {
        const next = clampSplit((moveEvent.clientX - rect.left) / rect.width)
        setSplit(next)
      }
      const stop = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', stop)
        setSplit((value) => { persist(SPLIT_KEY, String(value)); return value })
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', stop)
    }

    const startResize = (event) => {
      if (event.button !== 0 || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
      event.preventDefault?.()
      event.stopPropagation?.()
      const startX = event.clientX
      const startY = event.clientY
      const base = { ...geo }
      const move = (moveEvent) => {
        // 只受最小值约束；视口收窄由显示层处理
        setPref(sanitizeGeo({ ...base, w: base.w + moveEvent.clientX - startX, h: base.h + moveEvent.clientY - startY }))
      }
      const stop = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', stop)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', stop)
    }

    // 只写草稿，绝不 submit()
    const adopt = (text) => {
      if (typeof actions.setDraft === 'function' && typeof text === 'string') actions.setDraft(text)
      setOpen(false)
      setEditing(false)
    }

    if (!enabled || !result || !result.ok) return null

    if (!open) {
      return h('button', {
        type: 'button',
        className: 'ps-chip',
        title: '点开看优化后的提示词',
        // 每次打开都重拉一次：刚加的记忆/改了目录，关掉再开就能看到
        onClick: () => { setVp(viewport()); setContexts(null); setOpen(true) },
      },
      h('span', { className: 'ps-chip-dot' }),
      h('span', null, `已优化 · ${result.stats.typeLabel} · 约束 ${result.stats.hard} 条`),
      )
    }

    // 补丁在渲染时套用：假设/档位变了，补丁也会落到最新文本上
    const applied = patch && typeof applyPatch === 'function' ? applyPatch(result.optimized, patch) : null
    // 手改 > 模型整体版 > 补丁版 > 本地版；编辑的就是这一份，不会再被换回本地
    const current = edited ?? fullText ?? applied?.text ?? result.optimized
    const displayed = current
    const changedLines = fullText
      ? [...diffChangedLines(result.optimized, fullText), ...manualHighlight]
      : [...(applied?.changed ?? []), ...manualHighlight]
    const goalEnvText = (result.optimized ?? '')
      .split('\n')
      .filter((line) => line.startsWith('- 目标：') || line.startsWith('- 环境：'))
      .join('\n')
    // 待确认的假设也要参与检查：冲突要在点「确认」之前就看见
    const pendingAssumptions = [
      ...assumptions,
      ...(advice ? adviceItems.map((item) => `${item.q} → ${item.assume}`) : []),
    ]
    const assumptionWarnings = pendingAssumptions.length
      ? detectAssumptionConflicts(pendingAssumptions, goalEnvText)
      : []
    const tags = result.constraints ?? []
    const narrow = geo.w < 640

    const content = h('div', { id: 'prompt-sculpt-layer', className: 'ps-layer', style: { zIndex: z } },
      h('div', {
        id: 'prompt-sculpt-window',
        className: 'ps-window',
        style: { left: `${geo.x}px`, top: `${geo.y}px`, width: `${geo.w}px`, height: `${geo.h}px` },
        onPointerDown: () => setZ(raiseWindow('panel')),
      },
      h('div', { className: 'ps-head', onPointerDown: startDrag, title: '拖动可移动窗口' },
        h('span', { className: 'ps-grip' }, '⠿'),
        h('span', { className: 'ps-title' }, '提示词优化'),
        h('span', { className: 'ps-type' }, result.stats.typeLabel),
        h('span', { className: 'ps-meta' },
          h('span', null, `${LEVEL_LABEL[level]}档`),
          h('span', null, '约束 ', h('b', null, String(result.stats.hard))),
          h('span', null, '授权 ', h('b', null, String(result.stats.auth))),
        ),
        h('span', {
          className: contexts && (result.stats.sources?.env || result.stats.sources?.memory)
            ? 'ps-src ps-src-on' : 'ps-src ps-src-off',
          title: `${describeMeta(contexts?.meta)}；${describeRedactions(contexts?.meta)}`,
        }, ctxState === 'loading' ? '读取中…'
          : ctxState === 'failed' ? '环境不可用'
            : contexts ? (result.stats.sources?.memory ? '环境+记忆' : result.stats.sources?.env ? '环境' : '仅草稿')
              : '仅草稿'),
        h('span', { className: 'ps-spacer' }),
        h('button', {
          type: 'button', className: 'ps-btn ps-btn-quiet', title: '本会话不再提示',
          onClick: () => { setEnabled(false); setOpen(false) },
        }, '本会话不再提示'),
        h('button', { type: 'button', className: 'ps-btn ps-btn-quiet', onClick: () => setOpen(false) }, '关闭'),
      ),
      h('div', {
        className: narrow ? 'ps-cols ps-cols-narrow' : 'ps-cols',
        style: narrow ? undefined : { gridTemplateColumns: `minmax(0, ${split * 100}%) 8px minmax(0, ${(1 - split) * 100}%)` },
      },
        h('div', { className: 'ps-pane ps-pane-src' },
          h('div', { className: 'ps-pane-label' }, '原文'),
          h('div', { className: 'ps-text' }, ready),
        ),
        narrow ? null : h('div', {
          className: 'ps-splitter',
          role: 'separator',
          'aria-orientation': 'vertical',
          'aria-valuenow': Math.round(split * 100),
          title: '拖动可调整左右两栏宽度',
          onPointerDown: startSplit,
          onDoubleClick: () => { setSplit(0.5); persist(SPLIT_KEY, 0.5) },
        }),
        h('div', { className: 'ps-pane' },
          h('div', { className: 'ps-pane-label ps-pane-label-row' },
            h('span', { className: 'ps-pane-label-text' },
              editing ? '修改中 · 直接改' : ((patch || fullText) ? '模型润色版' : '优化后')),
            h('span', { className: 'ps-spacer' }),
            h('span', { className: 'ps-pane-actions' },
              h('button', {
                type: 'button', className: 'ps-btn',
                disabled: polishState === 'running',
                title: '先让模型问几个关键问题（不直接改写）',
                onClick: () => runPolish('advice'),
              }, '先问'),
              polishState === 'running' ? h('button', {
                type: 'button', className: 'ps-btn',
                onClick: () => { try { polishAbort?.abort() } catch { /* ignore */ } },
              }, `取消（${polishTick}s）`) : null,
              (patch || fullText)
                ? h('button', {
                  type: 'button', className: 'ps-btn',
                  onClick: () => { setPatch(null); setFullText(null); setManualHighlight([]); setEdited(null); setPolishMessage('') },
                }, '回到本地版')
                : h('button', {
                  type: 'button', className: 'ps-btn',
                  disabled: polishState === 'running',
                  title: '用设置里的默认模型按任务整体改写（会把草稿 + 环境摘要发出去，不含记忆）',
                  onClick: () => runPolish(),
                }, polishState === 'running' ? '润色中…' : '✨ 模型润色'),
            ),
          ),
          editing
            ? h('textarea', {
              className: 'ps-editor',
              value: current,
              spellCheck: false,
              onChange: (event) => setEdited(event.target.value),
            })
            : h('div', { className: 'ps-text' },
              displayed.split('\n').map((line, index) => h('div', {
                key: `${index}-${line.length}`,
                className: changedLines.includes(line) ? 'ps-line ps-line-new' : 'ps-line',
              }, line === '' ? '\u00a0' : line))),
          polishMessage ? h('div', {
            className: polishState === 'error' || polishState === 'truncated' ? 'ps-pane-note ps-pane-note-warn' : 'ps-pane-note',
          }, polishMessage) : null,
        ),
      ),
      h('div', { className: 'ps-tags' },
        h('span', { className: 'ps-tags-label' }, '约束条款 · 点一下可删：'),
        tags.map((item) => h('button', {
          key: item.id,
          type: 'button',
          className: dropped.includes(item.id) ? 'ps-tag ps-tag-off' : 'ps-tag',
          title: item.text,
          onClick: () => setDropped((prev) => (prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id])),
        }, item.id)),
      ),
      !noticeSeen ? h('div', { className: 'ps-notice' },
        h('span', { className: 'ps-notice-text' },
          '只读说明：本插件读取工作目录结构、package.json 的依赖名，'
          + '以及 ~/.dsh/memories 里的 USER.md / MEMORY.md / 本项目 KEY.md（各取首部、自动打码）。'
          + '不写文件、不联网、不落盘。'),
        h('button', {
          type: 'button', className: 'ps-btn',
          onClick: () => { persist(NOTICE_KEY, '1'); setNoticeSeen(true) },
        }, '知道了'),
        h('button', {
          type: 'button', className: 'ps-btn ps-btn-quiet',
          onClick: () => {
            const off = { env: false, memory: false }
            setSwitches(off); persist(switchKeyFor(props.sessionId), JSON.stringify(off))
            persist(NOTICE_KEY, '1'); setNoticeSeen(true); setContexts(null)
          },
        }, '全部关掉'),
      ) : null,
      rememberOpen ? h('div', { className: 'ps-remember' },
        h('input', {
          className: 'ps-input',
          value: rememberText,
          placeholder: '一句话，≤200 字，例如「用户偏好：先给结论再给依据」',
          onChange: (event) => setRememberText(event.target.value),
          onKeyDown: (event) => { if (event.key === 'Enter') saveMemory() },
        }),
        h('button', {
          type: 'button', className: rememberScope === 'project' ? 'ps-btn ps-btn-primary' : 'ps-btn',
          onClick: () => setRememberScope('project'),
        }, '本项目'),
        h('button', {
          type: 'button', className: rememberScope === 'global' ? 'ps-btn ps-btn-primary' : 'ps-btn',
          onClick: () => setRememberScope('global'),
        }, '全局'),
        h('button', {
          type: 'button', className: 'ps-btn ps-btn-primary',
          disabled: rememberState === 'saving',
          onClick: saveMemory,
        }, rememberState === 'saving' ? '保存中…' : '保存'),
        h('button', {
          type: 'button', className: 'ps-btn',
          onClick: () => { setRememberOpen(false); setRememberMessage('') },
        }, '取消'),
        h('span', { className: 'ps-audit' },
          rememberMessage || '只有点「保存」才会写入 ~/.dsh/memories，且只追加到你选的这一份'),
      ) : null,
      assumptionWarnings.length ? h('div', { className: 'ps-warn' },
        h('span', { className: 'ps-warn-icon' }, '⚠'),
        h('span', { className: 'ps-warn-text' },
          '前提里提到的 ',
          assumptionWarnings.map((item) => `「${item.token}」`).join(''),
          ' 在目标与环境里都没出现，可能不是同一个对象——确认一下再用。'),
      ) : null,
      advice ? h('div', { className: 'ps-advice' },
        h('div', { className: 'ps-advice-head' },
          h('span', { className: 'ps-advice-title' }, '先确认这几件事'),
          h('span', { className: 'ps-advice-hint' }, '假设可改、可删；确认后才写进提示词'),
        ),
        h('div', { className: 'ps-advice-rows' },
          adviceItems.map((item, index) => h('div', { className: 'ps-advice-item', key: `${item.q}-${index}` },
            h('div', { className: 'ps-advice-q' },
              h('span', { className: 'ps-advice-idx' }, String(index + 1)),
              h('span', null, item.q),
            ),
            h('div', { className: 'ps-advice-field' },
              h('input', {
              className: 'ps-input',
              value: item.assume,
              placeholder: '我的理解…（可直接改）',
                onChange: (event) => setAdviceItems((prev) => prev.map((entry, position) => (
                  position === index ? { ...entry, assume: event.target.value } : entry
                ))),
              }),
              h('button', {
                type: 'button', className: 'ps-icon-btn',
                title: '这条不需要，删掉',
                'aria-label': '删除这条假设',
                onClick: () => setAdviceItems((prev) => prev.filter((_, position) => position !== index)),
              }, '×'),
            ),
          )),
        ),
        (advice.suggestions ?? []).length ? h('div', { className: 'ps-advice-sugs' },
          h('div', { className: 'ps-advice-sugs-title' }, '可以这样做'),
          h('ul', null, advice.suggestions.map((item) => h('li', { key: item }, item)))) : null,
        h('div', { className: 'ps-advice-foot' },
          h('button', {
            type: 'button', className: 'ps-btn ps-btn-quiet',
            onClick: () => { setAdvice(null); setAdviceItems([]); setPolishMessage('') },
          }, '忽略'),
          h('button', {
            type: 'button', className: 'ps-btn ps-btn-primary',
            onClick: () => {
              const lines = adviceItems
                .filter((item) => item.keep !== false)
                .map((item) => `${item.q} → ${(item.assume ?? '').trim() || '（未填，按你的理解）'}`)
              if (lines.length === 0) { setAdvice(null); setPolishMessage('没有采纳任何假设'); return }
              const merged = [...new Set([...assumptions, ...lines])].slice(0, 5)
              setAssumptions(merged)
              setPatch(null)
              setFullText(null)
              setManualHighlight(lines.map((line) => `  - ${line}`))
              setAdvice(null)
              setAdviceItems([])
              setPolishMessage(`已写入 ${lines.length} 条前提，正在让模型按这些前提下笔…`)
              // 显式把新前提传进去：不要依赖下一次渲染的 state
              runPolish('full', { assumptions: merged })
            },
          }, '按这些假设继续'),
        ),
      ) : null,
      (result.choices ?? []).length ? h('div', { className: 'ps-choices' },
        h('div', { className: 'ps-choices-head' },
          h('span', { className: 'ps-choices-title' }, '具体化口径'),
          h('span', { className: 'ps-choices-count' },
            `已选 ${pendingOptions.filter((item) => (result.choices ?? []).some((group) => group.options.includes(item))).length}`
            + ` · 已应用 ${chosenOptions.length}`),
          h('span', { className: 'ps-spacer' }),
          h('button', {
            type: 'button', className: 'ps-btn ps-btn-primary',
            disabled: pendingOptions.join('|') === chosenOptions.join('|'),
            onClick: () => {
              setChosenOptions(pendingOptions)
              setNotice({
                tone: 'ok',
                text: pendingOptions.length ? `已应用 ${pendingOptions.length} 条具体化口径` : '已清空具体化口径',
              })
            },
          }, '应用勾选'),
          h('button', {
            type: 'button', className: 'ps-btn ps-btn-quiet',
            onClick: () => setPendingOptions([]),
          }, '清空'),
          h('button', {
            type: 'button', className: 'ps-btn ps-btn-quiet',
            title: '收起候选（不删除已应用的）',
            onClick: () => setChoicesOpen(false),
          }, '×'),
        ),
        choicesOpen ? (result.choices ?? []).map((group) => h('div', { className: 'ps-choice-group', key: group.id },
          h('span', { className: 'ps-choice-label' }, group.label),
          h('div', { className: 'ps-choice-list' },
            group.options.map((option) => h('label', { className: 'ps-choice', key: option },
              h('input', {
                type: 'checkbox',
                checked: pendingOptions.includes(option),
                onChange: () => toggleOption(option),
              }),
              h('span', null, option),
            )),
          ),
        )) : null,
      ) : null,
      h('div', { className: 'ps-tools' },
        h('span', { className: 'ps-toolbar' },
          h('button', {
            type: 'button',
            className: 'ps-btn',
            'aria-pressed': switches.env !== false ? 'true' : 'false',
            title: '是否读取工作环境（仅对本会话生效）',
            onClick: () => updateSwitch('env')({ target: { checked: switches.env === false } }),
          }, switches.env !== false ? '环境 · 开' : '环境 · 关'),
          h('button', {
            type: 'button',
            className: 'ps-btn',
            'aria-pressed': switches.memory !== false ? 'true' : 'false',
            title: '是否读取记忆（仅对本会话生效）',
            onClick: () => updateSwitch('memory')({ target: { checked: switches.memory === false } }),
          }, switches.memory !== false ? '记忆 · 开' : '记忆 · 关'),
        ),
        h('span', { className: 'ps-tools-sep' }),
        h('button', {
          type: 'button', className: rememberOpen ? 'ps-btn ps-btn-primary' : 'ps-btn',
          onClick: () => { setRememberOpen((prev) => !prev); setPolishOpen(false); setRememberMessage('') },
        }, '✎ 记住一条'),
        h('button', {
          type: 'button', className: 'ps-btn',
          onClick: () => deps.memoryStore?.set({ open: true, sessionId: props.sessionId }),
        }, '☰ 记忆管理'),
        h('button', {
          type: 'button',
          className: choicesState === 'running' ? 'ps-btn ps-btn-primary' : (modelChoices.length ? 'ps-btn ps-btn-primary' : 'ps-btn'),
          disabled: choicesState === 'running',
          title: '让模型找出草稿里的含糊说法，给出可勾选的具体口径',
          onClick: loadChoices,
        }, choicesState === 'running'
          ? '具体化 · 生成中'
          : (modelChoices.length
            ? `具体化 · ${chosenOptions.length || '待选'}`
            : '✨ 具体化')),
        h('button', {
          type: 'button', className: locked ? 'ps-btn ps-btn-primary' : 'ps-btn',
          disabled: lockState === 'saving',
          title: locked
            ? '已锁定：每个模型步都会重申这份任务书。点一下解锁'
            : '锁定：把任务书注册为当前会话的 system 段落，长对话也不会丢',
          onClick: toggleLock,
        }, lockState === 'saving'
          ? '锁定中…'
          : (locked
            ? (lockedText !== current ? '🔄 更新锁定' : '🔒 已锁定')
            : '🔒 锁定任务书')),
        h('button', {
          type: 'button', className: 'ps-btn ps-btn-quiet',
          title: '另存到 .prompt-sculpt/任务书.md，便于随时重读',
          onClick: saveBriefFile,
        }, '存文件'),
        h('button', {
          type: 'button', className: 'ps-btn ps-btn-quiet',
          title: '查看这次读取了什么',
          onClick: () => setShowAudit((value) => !value),
        }, '?'),
        showAudit ? h('span', { className: 'ps-audit' },
          `${describeMeta(contexts?.meta)}；${describeRedactions(contexts?.meta)}`
          + `${contexts?.meta?.chars ? `；${contexts.meta.chars} 字` : ''}`
          + `${contexts?.meta?.elapsedMs !== undefined ? `；耗时 ${contexts.meta.elapsedMs}ms` : ''}`
          + `${result.stats.memoryScope?.global || result.stats.memoryScope?.project
            ? `；注入记忆 全局×${result.stats.memoryScope.global} 项目×${result.stats.memoryScope.project}`
            : '；本次未注入记忆'}`
          + `${contexts?.memory?.projectKey ? `；项目键 ${contexts.memory.projectKey}` : ''}`,
        ) : null,
      ),
      h('div', { className: 'ps-foot' },
        h('button', {
          type: 'button', className: 'ps-btn',
          onClick: () => setLevel(LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length]),
        }, `换一版 · ${LEVEL_LABEL[level]}档`),
        h('button', { type: 'button', className: 'ps-btn', onClick: () => setEditing((prev) => !prev) }, editing ? '改完了' : '自己改'),
        h('span', { className: 'ps-spacer' }),
        h('button', {
          type: 'button', className: 'ps-btn',
          onClick: () => { setEdited(null); setEditing(false); setOpen(false) },
        }, '保持原文'),
        h('button', {
          type: 'button', className: 'ps-btn ps-btn-primary',
          onClick: () => adopt(current),
        }, '写入输入框'),
      ),
      h('div', {
        className: 'ps-grip-resize',
        onPointerDown: startResize,
        title: '拖动可调整窗口大小',
        'aria-hidden': true,
      }),
      ),
    )

    // 关键：输入框卡片会裁掉 fixed 浮层，必须把它送到 body 下（DSH 自己的弹层都这么做）
    const canPortal = typeof deps.createPortal === 'function'
      && typeof document !== 'undefined' && document.body !== undefined
    return canPortal ? deps.createPortal(content, document.body) : content
  }

  return SculptOverlay
}

    // ======== 记忆管理页 ========
/**
 * 记忆管理页面（构建输入，不要直接加载）。
 *
 * 位置：挂在 slot `shell.overlay`（全屏浮层，root 作用域），由悬浮窗底部的「记忆管理」打开。
 * 视觉：与悬浮窗共用同一套 `.ps-*` 类，只补列表/搜索这几个局部样式。
 * 能力：浏览 / 搜索 / 新增（追加）；删除会改写文件，**必须二次确认**才发 allowRewrite。
 *
 * 为什么需要 store：悬浮窗是 session 作用域、这里是 root 作用域，跨 slot 只能靠模块级状态。
 */

/** 极简订阅式 store（避免引入依赖） */
function createStore(initial) {
  let state = initial
  const listeners = new Set()
  return {
    get: () => state,
    set(next) {
      state = typeof next === 'function' ? next(state) : next
      for (const listener of listeners) listener(state)
      return state
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** 全局单例：{ open, sessionId } */
const memoryPageStore = createStore({ open: false, sessionId: undefined })

/** 只补主窗没有的局部样式；其余全部复用 .ps-* */
const memoryCss = `
.pm-layer { position: fixed; inset: 0; z-index: 70; display: flex; align-items: center; justify-content: center;
  padding: clamp(8px, 2vw, 28px); background: rgba(10, 14, 22, .38); pointer-events: auto; }
.pm-window, .pm-window * { pointer-events: auto; }
.pm-window { position: relative; left: auto; top: auto; transform: none; animation: none;
  width: min(760px, 100%); height: min(620px, 84vh); }
.pm-head { cursor: default; }
.pm-tools { display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
  padding: 8px 12px; border-bottom: 1px solid color-mix(in srgb, CanvasText 10%, transparent); }
.pm-input { flex: 1 1 180px; min-width: 0; font: inherit; font-size: 12px; padding: 5px 9px;
  border-radius: 8px; border: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
  background: Canvas; color: inherit; }
.pm-input:focus { outline: 2px solid color-mix(in srgb, #2563eb 45%, transparent); outline-offset: 1px; }
.pm-list { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 4px 12px 10px; }
.pm-item { display: flex; gap: 10px; align-items: flex-start; padding: 8px 6px; border-radius: 8px;
  border-bottom: 1px dashed color-mix(in srgb, CanvasText 10%, transparent); transition: background .12s ease; }
.pm-item:hover { background: color-mix(in srgb, CanvasText 4%, transparent); }
.pm-item .ps-tag { opacity: 0; transition: opacity .12s ease; }
.pm-item:hover .ps-tag, .pm-item .ps-tag-off { opacity: 1; }
.pm-date { flex: none; font-size: 11px; opacity: .5; padding-top: 3px; font-variant-numeric: tabular-nums; }
.pm-text { flex: 1 1 auto; font-size: 12.5px; line-height: 1.6; word-break: break-word; }
.pm-empty { padding: 28px 0; text-align: center; font-size: 12px; opacity: .5; }
.pm-add { display: flex; gap: 8px; padding: 9px 12px;
  border-top: 1px solid color-mix(in srgb, CanvasText 10%, transparent);
  background: color-mix(in srgb, #2563eb 6%, Canvas); }
.pm-note { font-size: 11px; opacity: .55; padding: 0 12px 9px;
  background: color-mix(in srgb, #2563eb 6%, Canvas); }
`

function createMemoryPage(React, h, deps = {}) {
  const STYLE_ID = 'prompt-sculpt-memory-styles'
  const store = deps.store ?? memoryPageStore
  const raiseWindow = deps.raiseWindow ?? (() => 70)
  const createPortal = deps.createPortal

  function ensureStyles() {
    if (typeof document === 'undefined') return
    if (document.getElementById(STYLE_ID)) return
    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = memoryCss
    document.head.appendChild(style)
  }

  function endpoint(path) {
    // 相对路径即可：fetch 按当前页面解析；用根绝对路径避免路由前缀带偏
    return `/prompt-sculpt/api/${path}`
  }

  function MemoryPage() {
    ensureStyles()
    const [view, setView] = React.useState(() => store.get())
    const [z, setZ] = React.useState(() => raiseWindow('memory'))
    const [scope, setScope] = React.useState('project')
    const [query, setQuery] = React.useState('')
    const [data, setData] = React.useState(null)
    const [state, setState] = React.useState('idle')
    const [input, setInput] = React.useState('')
    const [message, setMessage] = React.useState('')
    const [pendingDelete, setPendingDelete] = React.useState(null)

    // 订阅跨 slot 的开关状态
    React.useEffect(() => {
      if (typeof store.subscribe !== 'function') return undefined
      return store.subscribe((next) => { setView(next); if (next.open) setZ(raiseWindow('memory')) })
    }, [])

    const close = () => { store.set({ ...store.get(), open: false }); setPendingDelete(null); setMessage('') }

    const load = () => {
      if (typeof fetch !== 'function') { setState('error'); return }
      setState('loading')
      const params = new URLSearchParams()
      if (view.sessionId) params.set('sessionId', String(view.sessionId))
      if (query.trim() !== '') params.set('q', query.trim())
      const qs = params.toString()
      fetch(qs ? `${endpoint('memory')}?${qs}` : endpoint('memory'), { credentials: 'same-origin' })
        .then((response) => response.json())
        .then((json) => {
          if (json?.ok) { setData(json.data); setState('ready'); setMessage('') }
          else { setState('error'); setMessage(`读取失败：${json?.error ?? '接口不可用'}（改过宿主代码需要重启 DSH）`) }
        })
        .catch(() => { setState('error'); setMessage('读取失败：宿主接口没响应（改过宿主代码需要重启 DSH）') })
    }

    React.useEffect(() => {
      if (!view.open) return undefined
      load()
      return undefined
    }, [view.open, query])

    React.useEffect(() => {
      if (!view.open || typeof document === 'undefined') return undefined
      const onKey = (event) => { if (event.key === 'Escape') close() }
      document.addEventListener('keydown', onKey)
      return () => document.removeEventListener('keydown', onKey)
    }, [view.open])

    const appendEntry = () => {
      const text = input.trim()
      if (text === '') return
      setState('saving')
      fetch(endpoint('remember'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: view.sessionId, scope, text }),
      })
        .then((response) => response.json())
        .then((json) => {
          if (json?.ok) {
            setInput('')
            setMessage(json.data?.deduped ? '这条已经记过了' : `已记入${scope === 'project' ? '本项目' : '全局'}`)
            load()
          } else { setState('error'); setMessage(json?.error ?? '保存失败') }
        })
        .catch(() => { setState('error'); setMessage('保存失败：宿主接口没响应') })
    }

    const removeEntry = (entry) => {
      if (pendingDelete !== entry.id) { setPendingDelete(entry.id); setMessage('再点一次确认删除（会改写记忆文件）'); return }
      setState('saving')
      fetch(endpoint('memory/delete'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        // allowRewrite 只在二次确认后为 true：这是改写文件的那一步
        body: JSON.stringify({ sessionId: view.sessionId, scope, id: entry.id, allowRewrite: true }),
      })
        .then((response) => response.json())
        .then((json) => {
          setPendingDelete(null)
          if (json?.ok) { setMessage('已删除'); load() } else { setState('error'); setMessage(json?.error ?? '删除失败') }
        })
        .catch(() => { setState('error'); setMessage('删除失败：宿主接口没响应') })
    }

    if (!view.open) return null

    const list = scope === 'project' ? (data?.project?.entries ?? []) : (data?.global ?? [])
    const counts = data?.counts ?? { global: 0, project: 0 }

    const layer = h('div', {
      className: 'pm-layer',
      style: { zIndex: z },
      onClick: (event) => { if (event.target === event.currentTarget) close() },
    },
      h('div', {
        className: 'ps-window pm-window',
        onPointerDown: () => setZ(raiseWindow('memory')),
      },
        h('div', { className: 'ps-head pm-head' },
          h('span', { className: 'ps-grip' }, '⠿'),
          h('span', { className: 'ps-title' }, '记忆管理'),
          h('span', { className: 'ps-type' }, scope === 'project' ? '本项目' : '全局'),
          h('span', { className: 'ps-meta' },
            h('span', null, '全局 ', h('b', null, String(counts.global))),
            h('span', null, '项目 ', h('b', null, String(counts.project))),
          ),
          h('span', { className: 'ps-spacer' }),
          h('button', { type: 'button', className: 'ps-btn ps-btn-quiet', onClick: close }, '关闭'),
        ),
        h('div', { className: 'pm-tools' },
          h('button', {
            type: 'button', className: scope === 'project' ? 'ps-btn ps-btn-primary' : 'ps-btn',
            onClick: () => { setScope('project'); setPendingDelete(null) },
          }, '本项目'),
          h('button', {
            type: 'button', className: scope === 'global' ? 'ps-btn ps-btn-primary' : 'ps-btn',
            onClick: () => { setScope('global'); setPendingDelete(null) },
          }, '全局'),
          h('input', {
            className: 'pm-input', value: query, placeholder: '搜索内容或日期…',
            onChange: (event) => setQuery(event.target.value),
          }),
          h('button', { type: 'button', className: 'ps-btn', onClick: load, disabled: state === 'loading' },
            state === 'loading' ? '刷新中…' : '刷新'),
        ),
        h('div', { className: 'pm-list' },
          list.length === 0
            ? h('div', { className: 'pm-empty' },
              scope === 'project' ? '本项目还没有记忆。下面输入一句就能加上。' : '全局记忆为空。')
            : list.map((entry) => h('div', { className: 'pm-item', key: entry.id },
              h('span', { className: 'pm-date' }, entry.date || '—'),
              h('span', { className: 'pm-text' }, entry.text),
              h('button', {
                type: 'button',
                className: pendingDelete === entry.id ? 'ps-tag ps-tag-off' : 'ps-tag',
                style: pendingDelete === entry.id ? { borderColor: '#dc2626', color: '#dc2626', opacity: 1 } : undefined,
                title: pendingDelete === entry.id ? '再点一次确认删除' : '删除这条（会改写记忆文件）',
                onClick: () => removeEntry(entry),
              }, pendingDelete === entry.id ? '确认删' : '删'),
            )),
        ),
        h('div', { className: 'pm-add' },
          h('input', {
            className: 'pm-input', value: input,
            placeholder: scope === 'project' ? '一句话记到本项目…' : '一句话记到全局…',
            onChange: (event) => setInput(event.target.value),
            onKeyDown: (event) => { if (event.key === 'Enter') appendEntry() },
          }),
          h('button', {
            type: 'button', className: 'ps-btn ps-btn-primary',
            onClick: appendEntry, disabled: state === 'saving',
          }, state === 'saving' ? '保存中…' : '新增'),
        ),
        h('div', { className: 'pm-note' },
          message || '新增只追加；删除会改写文件，需要点两次确认。所有操作都在本机完成。'),
      ),
    )

    // 关键：shell.overlay 容器会裁掉/偏移 fixed 浮层，必须送到 body 下
    const canPortal = typeof createPortal === 'function'
      && typeof document !== 'undefined' && document.body !== undefined
    return canPortal ? createPortal(layer, document.body) : layer
  }

  return MemoryPage
}

    const SculptOverlay = createOverlay(React, h, core, { createPortal, memoryStore: memoryPageStore })
    const MemoryPage = createMemoryPage(React, h, { store: memoryPageStore, raiseWindow, createPortal })

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.input.overlay', () => ctx.slots.register({
          name: 'conversation.input.overlay',
          id: 'prompt-sculpt',
          order: 20,
        }, SculptOverlay))
        // 记忆管理页在全屏浮层里，root 作用域
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'prompt-sculpt-memory',
          order: 40,
        }, MemoryPage))
      },
    }
  },
})
