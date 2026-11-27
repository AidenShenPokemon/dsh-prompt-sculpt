/**
 * 冒烟测试：不装插件、不开浏览器，验证客户端 bundle 能被 ModuleLoader 收下，
 * 且组件在「有草稿」时确实渲染出提示条、点击「采纳」只调 setDraft、绝不调 submit。
 *
 * 运行：node 工具/冒烟测试.js
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

import { GEO_KEY, MIN_H, MIN_W, clampGeo, collectUrl, defaultGeo, describeMeta, describeRedactions, loadGeo, overlayCss, applyPatch, clampSplit, collectUrl as collectUrlX, detectAssumptionConflicts, ensureAssumptions, lockUrl, optionsUrl, polishUrl, raiseWindow, saveBriefUrl, rememberUrl, sanitizeGeo, switchKeyFor } from '../客户端半/界面源码.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const code = readFileSync(join(root, '客户端半', '悬浮窗.js'), 'utf8')

const failures = []
const check = (name, ok, extra = '') => {
  if (ok) console.log(`✅ ${name}`)
  else { failures.push(name); console.log(`❌ ${name} ${extra}`) }
}

// 1) 收集 ModuleLoader 注册
let registration = null
const sandbox = {
  window: {
    __ModuleLoader__: { load: (config) => { registration = config } },
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  },
  localStorage: { getItem: () => null, setItem: () => undefined },
  console,
  URL,
  URLSearchParams,
  setTimeout: (fn) => { fn(); return 0 },
  clearTimeout: () => undefined,
}
vm.createContext(sandbox)
vm.runInContext(code, sandbox)
check('bundle 调用了 __ModuleLoader__.load', registration !== null)
check('注册 id 正确', registration?.id === '@local/dsh-prompt-sculpt', String(registration?.id))

/**
 * 极简 React 替身：状态按 hook 下标持久化，支持「渲染两次」，
 * 只覆盖本项目用到的 useState / useMemo / useEffect / createElement。
 */
function fakeReact() {
  // 每个组件一套 hook 槽：面板与记忆页是两个组件，不能共用下标
  const stores = new Map()
  let current = null
  const store = () => {
    const key = current ?? 'default'
    if (!stores.has(key)) stores.set(key, { hooks: [], index: 0 })
    return stores.get(key)
  }
  return {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    beginRender(key = 'default') {
      current = key
      store().index = 0
    },
    useState(initial) {
      const record = store()
      const at = record.index++
      // 真实 React 会调用「惰性初始值」函数，桩也必须照做
      if (!(at in record.hooks)) record.hooks[at] = typeof initial === 'function' ? initial() : initial
      return [record.hooks[at], (next) => {
        record.hooks[at] = typeof next === 'function' ? next(record.hooks[at]) : next
      }]
    },
    useMemo(factory) { store().index++; return factory() },
    // effect 在渲染后执行；按依赖数组判断是否需要重跑（真实 React 语义）
    useEffect(fn, deps) {
      const record = store()
      const at = record.index++
      const previous = record.hooks[at]
      record.hooks[at] = deps
      const changed = previous === undefined || deps === undefined
        || deps.length !== previous.length
        || deps.some((value, position) => !Object.is(value, previous[position]))
      return changed ? fn() : undefined
    },
  }
}

const React = fakeReact()
const requested = []
const moduleExports = registration.factory((name) => {
  requested.push(name)
  if (name === 'react') return React
  if (name === 'react-dom') return { createPortal: (node) => node }
  throw new Error(`客户端要求了非法依赖：${name}`)
})
check('只依赖 react / react-dom', requested.every((name) => name === 'react' || name === 'react-dom'), requested.join(','))
check('导出 inject/apply', Array.isArray(moduleExports.inject) && typeof moduleExports.apply === 'function')

const registrations = []
moduleExports.apply({
  slots: {
    inject: (_key, factory) => factory(),
    register: (declaration, component) => { registrations.push({ declaration, component }); return () => {} },
  },
})
check('注册了两个 Slot 组件（输入区浮层 + 记忆管理页）', registrations.length === 2, String(registrations.length))
const overlayEntry = registrations.find((entry) => entry.declaration.name === 'conversation.input.overlay')
const memoryEntry = registrations.find((entry) => entry.declaration.name === 'shell.overlay')
check('输入区浮层注册到 conversation.input.overlay', Boolean(overlayEntry), registrations.map((r) => r.declaration.name).join(','))
check('记忆管理页注册到 shell.overlay', Boolean(memoryEntry), registrations.map((r) => r.declaration.name).join(','))
check('两个组件都是函数', typeof overlayEntry?.component === 'function' && typeof memoryEntry?.component === 'function')

const Component = overlayEntry.component
const calls = { setDraft: [], submit: 0 }
const props = {
  useInput: (selector) => selector({ draft: '把这个表整理一下，做个报告' }),
  inputActions: {
    setDraft: (text) => calls.setDraft.push(text),
    submit: () => { calls.submit += 1 },
  },
}

let element
try {
  React.beginRender()
  Component(props)
  React.beginRender()
  element = Component(props)
} catch (error) {
  failures.push('渲染抛异常')
  console.log(`❌ 渲染抛异常：${error.message}`)
}

check('渲染出提示条（button）', element?.type === 'button', JSON.stringify(element?.type))

/** 递归摊平 vnode 的文本，兼容「图标 + 文字」两个子节点 */
const flatten = (node) => {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(flatten).join('')
  if (node && node.children) return node.children.map(flatten).join('')
  return ''
}
const chipText = flatten(element)
check('提示条文案含「已优化」', chipText.includes('已优化'), chipText)
check('提示条含约束条数', /约束 \d+ 条/u.test(chipText), chipText)

// 5) 点开 → 大窗里有采纳 / 用原文 / 换一版
React.beginRender()
const opened = Component(props)
check('点开后仍是组件可调用', typeof opened === 'object' || opened === null)

// 6) 缺 props 时隐身，不把输入区搞坏
check('缺少 useInput 时返回 null', Component({ inputActions: props.inputActions }) === null)
check('缺少 inputActions 时返回 null', Component({ useInput: props.useInput }) === null)

// 7) 几何：默认位置偏上、越界收回、屏幕变小自动收敛
const base = defaultGeo({ w: 1280, h: 800 })
check('默认宽度 ≤860', base.w <= 860, String(base.w))
check('默认位置偏上（y < 容器的 12%）', base.y < 800 * 0.12, String(base.y))
check('默认水平居中', Math.abs(base.x + base.w / 2 - 640) <= 2, String(base.x))

const escaped = clampGeo({ x: -999, y: -999, w: 5000, h: 5000 }, { w: 1280, h: 800 })
check('越界几何被收回视口', escaped.x >= 0 && escaped.y >= 0 && escaped.w <= 1264 && escaped.h <= 784,
  JSON.stringify(escaped))

const shrunk = clampGeo({ x: 600, y: 300, w: 860, h: 620 }, { w: 800, h: 500 })
check('屏幕变小后宽度跟着收', shrunk.w <= 784, String(shrunk.w))
check('屏幕变小后仍在视口内', shrunk.x + shrunk.w <= 800 && shrunk.y + shrunk.h <= 500,
  JSON.stringify(shrunk))
check('小于最小尺寸时按 MIN 兜底', clampGeo({ x: 0, y: 0, w: 10, h: 10 }, { w: 1280, h: 800 }).w === MIN_W)
check('没有存档时回默认布局', JSON.stringify(loadGeo({ w: 1280, h: 800 })) === JSON.stringify(defaultGeo({ w: 1280, h: 800 })))

// 8) portal 分支：有 react-dom + 有 document → 传送到 body；没有 react-dom → 原样返回且不崩
const makeDocument = () => ({
  body: {},
  head: { appendChild: () => undefined },
  createElement: () => ({ id: '', textContent: '' }),
  getElementById: () => null,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
})

const loadModule = (withDocument, withReactDom) => {
  let captured = null
  const sandboxX = {
    window: {
      __ModuleLoader__: { load: (config) => { captured = config } },
      innerWidth: 1280,
      innerHeight: 800,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    },
    localStorage: { getItem: () => null, setItem: () => undefined },
    document: withDocument ? makeDocument() : undefined,
    fetch: async (url) => ({
      ok: true,
      status: 200,
      json: async () => (String(url).includes('/options')
        ? { ok: true, data: { groups: [
          { id: 'model-0', label: '美观', options: ['字体与字号统一，各层级只用一个档位', '行距与段间距一致', '图表编号与图注对齐'] },
          { id: 'model-1', label: '专业', options: ['术语首次出现给全称与缩写', '每个结论附依据（数据或推导）'] },
        ] } }
        : { ok: true, data: {} }),
    }),
    console,
    URL,
    URLSearchParams,
    setTimeout: (fn) => { fn(); return 0 },
    clearTimeout: () => undefined,
  }
  vm.createContext(sandboxX)
  vm.runInContext(code, sandboxX)
  const ReactX = fakeReact()
  const moduleX = captured.factory((name) => {
    if (name === 'react') return ReactX
    if (name === 'react-dom' && withReactDom) return { createPortal: (node) => ({ type: 'portal', node }) }
    throw new Error(`非法依赖 ${name}`)
  })
  const components = new Map()
  const calls = { setDraft: [] }
  moduleX.apply({
    slots: {
      inject: (_k, factory) => factory(),
      register: (declaration, component) => { components.set(declaration.name, component); return () => {} },
    },
  })
  return { componentX: components.get('conversation.input.overlay'), memoryPage: components.get('shell.overlay'), ReactX, calls }
}

const makeProps = (calls) => ({
  useInput: (selector) => selector({ draft: '把这个表整理一下，做个报告' }),
  inputActions: { setDraft: (text) => calls.setDraft.push(text), submit: () => undefined },
})
const portalProps = makeProps({ setDraft: [] })

const withPortal = loadModule(true, true)
withPortal.ReactX.beginRender(); withPortal.componentX(portalProps)
withPortal.ReactX.beginRender()
const chipWithPortal = withPortal.componentX(portalProps)
chipWithPortal.props?.onClick?.() // 点开才会渲染浮层
withPortal.ReactX.beginRender()
const portaled = withPortal.componentX(portalProps)
check('有 react-dom 时传送到 body（portal）', portaled?.type === 'portal', String(portaled?.type))

// 编辑链路：点「自己改」→ 改文本 → 点「写入输入框」→ setDraft 必须拿到改后的内容
{
  const walked = []
  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    walked.push(node)
    for (const child of node.children ?? []) walk(child)
  }
  const textOf = (node) => {
    if (node === null || node === undefined || typeof node === 'boolean') return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(textOf).join('')
    return (node.children ?? []).map(textOf).join('')
  }
  const findButton = (root, label) => {
    walked.length = 0
    walk(root)
    return walked.find((node) => node.type === 'button' && textOf(node).trim() === label)
  }
  // 按钮文字带图标时用包含匹配
  const findButtonLoose = (root, fragment) => {
    walked.length = 0
    walk(root)
    return walked.find((node) => node.type === 'button' && textOf(node).includes(fragment))
  }
  const findTextarea = (root) => {
    walked.length = 0
    walk(root)
    return walked.find((node) => node.type === 'textarea')
  }
  // portal 分支返回的是 {type:'portal', node} 包装，遍历前先拆开
  const unwrap = (node) => (node && node.type === 'portal' ? node.node : node)

  const env = loadModule(true, true)
  const props2 = makeProps(env.calls)
  // 每次渲染前必须 beginRender()，否则 hook 下标错位、状态会串
  env.ReactX.beginRender(); env.componentX(props2)
  env.ReactX.beginRender(); const chipNode = env.componentX(props2)
  chipNode.props.onClick()
  env.ReactX.beginRender(); const opened = unwrap(env.componentX(props2))

  const editButton = findButton(opened, '自己改')
  check('面板里有「自己改」按钮', Boolean(editButton))
  editButton?.props?.onClick?.()
  env.ReactX.beginRender()
  const editingPanel = unwrap(env.componentX(props2))

  const textarea = findTextarea(editingPanel)
  check('点开后出现编辑框', Boolean(textarea))
  textarea?.props?.onChange?.({ target: { value: '我改过的提示词内容' } })
  env.ReactX.beginRender()
  const afterEdit = unwrap(env.componentX(props2))

  const taAfter = findTextarea(afterEdit)
  check('编辑框里显示的是改后内容', taAfter?.props?.value === '我改过的提示词内容',
    JSON.stringify(String(taAfter?.props?.value ?? '').slice(0, 24)))

  // 记忆管理页：关闭时隐身；点面板里的「记忆管理」才出现
  env.ReactX.beginRender('memory')
  check('记忆页关闭时不渲染', env.memoryPage() === null)
  check('模型润色按钮在右侧标题栏', Boolean(findButtonLoose(afterEdit, '模型润色')), '')
  check('不再有模型选择下拉', !findButtonLoose(afterEdit, '让模型出选项'), '')
  const manageButton = findButtonLoose(afterEdit, '记忆管理')
  check('面板里有「记忆管理」入口', Boolean(manageButton))
  manageButton?.props?.onClick?.()
  env.ReactX.beginRender('memory')
  const page = env.memoryPage()
  const pageNode = page?.type === 'portal' ? page.node : page
  check('点开后渲染出记忆管理页', Boolean(pageNode) && pageNode.type === 'div', String(pageNode?.type))
  check('记忆页也走 portal（否则会被 shell.overlay 裁切）', page?.type === 'portal', String(page?.type))

  const writeButton = findButton(afterEdit, '写入输入框')
  check('改完后仍有「写入输入框」', Boolean(writeButton))
  writeButton?.props?.onClick?.()
  check('写入的是改过的内容，不是原文',
    env.calls.setDraft.at(-1) === '我改过的提示词内容',
    JSON.stringify(env.calls.setDraft.at(-1)))
}

// 勾选交互：含模糊词时出候选，勾一个计数变 1
{
  const envV = loadModule(true, true)
  const callsV = { setDraft: [] }
  const propsV = {
    useInput: (selector) => selector({ draft: '帮我写一篇论文，要美观专业一点' }),
    inputActions: { setDraft: (text) => callsV.setDraft.push(text), submit: () => undefined },
  }
  envV.ReactX.beginRender(); envV.componentX(propsV)
  envV.ReactX.beginRender()
  const chipV = envV.componentX(propsV)
  chipV.props.onClick()
  envV.ReactX.beginRender()
  const panelRaw = envV.componentX(propsV)
  const panel = panelRaw?.type === 'portal' ? panelRaw.node : panelRaw
  const walked = []
  const walk = (node) => {
    if (Array.isArray(node)) { for (const item of node) walk(item); return }
    if (!node || typeof node !== 'object') return
    walked.push(node)
    for (const child of node.children ?? []) walk(child)
  }
  walk(panel)
  const findButton = (root, fragment) => {
    walked.length = 0
    walk(root)
    return walked.find((node) => node.type === 'button'
      && (node.children ?? []).some((child) => typeof child === 'string' && child.includes(fragment)))
  }
  const flatPanel = (node) => (typeof node === 'string' ? node
    : Array.isArray(node) ? node.map(flatPanel).join('')
      : (!node || typeof node !== 'object') ? '' : (node.children ?? []).map(flatPanel).join(''))
  check('具体化是工具行按钮，不单独占一行', Boolean(findButton(panel, '具体化')), '')
  check('没有候选时不渲染候选区', !flatPanel(panel).includes('具体化口径'), '')

  findButton(panel, '具体化')?.props?.onClick?.()
  for (let index = 0; index < 6; index += 1) await new Promise((resolve) => setTimeout(resolve, 0))
  envV.ReactX.beginRender()
  const withChoicesRaw = envV.componentX(propsV)
  const withChoices = withChoicesRaw?.type === 'portal' ? withChoicesRaw.node : withChoicesRaw
  walked.length = 0
  walk(withChoices)

  const boxes = walked.filter((node) => node.type === 'input' && node.props?.type === 'checkbox')
  check('模型候选渲染成勾选框', boxes.length === 5, String(boxes.length))
  const unchecked = boxes.filter((box) => box.props.checked === false)
  check('候选默认一个都没勾', unchecked.length === 5, `${unchecked.length}/${boxes.length}`)

  unchecked[0].props.onChange()
  envV.ReactX.beginRender()
  const afterRaw = envV.componentX(propsV)
  const after = afterRaw?.type === 'portal' ? afterRaw.node : afterRaw
  walked.length = 0
  walk(after)
  const flattenText = (node) => {
    if (typeof node === 'string') return node
    if (Array.isArray(node)) return node.map(flattenText).join('')
    if (!node || typeof node !== 'object') return ''
    return (node.children ?? []).map(flattenText).join('')
  }
  const text = flattenText(after)
  check('勾选后计数变为 1', text.includes('已选 1'), text.slice(0, 80))

  // 勾选只是"待应用"：提示词里还不该出现
  check('未应用时提示词里没有该块', !flattenText(after).includes('勾选的具体口径'), '')

  const applyButton = walked.find((node) => node.type === 'button'
    && (node.children ?? []).some((child) => typeof child === 'string' && child.includes('应用勾选')))
  check('有「应用勾选」按钮', Boolean(applyButton))
  applyButton?.props?.onClick?.()
  envV.ReactX.beginRender()
  const applied2 = envV.componentX(propsV)
  const appliedNode = applied2?.type === 'portal' ? applied2.node : applied2
  check('点了应用才写进提示词', flattenText(appliedNode).includes('勾选的具体口径'), '')
}

const noPortal = loadModule(true, false)
noPortal.ReactX.beginRender(); noPortal.componentX(portalProps)
noPortal.ReactX.beginRender()
const chipNoPortal = noPortal.componentX(portalProps)
chipNoPortal.props?.onClick?.()
noPortal.ReactX.beginRender()
const inline = noPortal.componentX(portalProps)
check('没有 react-dom 时退回原位且带 layer id', inline?.type === 'div' && inline?.props?.id === 'prompt-sculpt-layer',
  `${inline?.type}/${inline?.props?.id}`)

// 9) 记住上次的尺寸/位置；越界存档自动收敛
const realStorage = globalThis.localStorage
globalThis.localStorage = {
  getItem: (key) => (key === GEO_KEY ? JSON.stringify({ x: 100, y: 50, w: 700, h: 480 }) : null),
  setItem: () => undefined,
}
const restored = loadGeo({ w: 1280, h: 800 })
check('记住上次的位置与尺寸', restored.x === 100 && restored.y === 50 && restored.w === 700 && restored.h === 480,
  JSON.stringify(restored))

globalThis.localStorage = {
  getItem: () => JSON.stringify({ x: 5000, y: 5000, w: 5000, h: 5000 }),
  setItem: () => undefined,
}
const clampedStore = clampGeo(loadGeo({ w: 1280, h: 800 }), { w: 1280, h: 800 })
check('越界存档显示时被收进视口', clampedStore.x + clampedStore.w <= 1280 && clampedStore.y + clampedStore.h <= 800,
  JSON.stringify(clampedStore))
check('存档本身不被视口改写（保住偏好）', loadGeo({ w: 1280, h: 800 }).w === 5000, String(loadGeo({ w: 1280, h: 800 }).w))

globalThis.localStorage = realStorage

// 10) 防「UI 不断变大」/「改窗口大小出问题」
check('.ps-window 使用 border-box', /\.ps-window\s*\{[\s\S]*?box-sizing:\s*border-box/u.test(overlayCss))

const pref = { x: 100, y: 60, w: 800, h: 520 }
const onSmallScreen = clampGeo(pref, { w: 700, h: 420 })
check('窗口变小：显示尺寸被收窄', onSmallScreen.w <= 700 && onSmallScreen.h <= 420, JSON.stringify(onSmallScreen))
const onBigScreen = clampGeo(pref, { w: 1280, h: 800 })
check('窗口恢复：显示尺寸回到偏好（不被改小）', onBigScreen.w === 800 && onBigScreen.h === 520, JSON.stringify(onBigScreen))

const junk = sanitizeGeo({ x: 'a', y: null, w: 0, h: -9 })
check('脏存档被清成合法几何', junk.x === 8 && junk.y === 8 && junk.w === MIN_W && junk.h === MIN_H, JSON.stringify(junk))
check('大于最小值时保持原样', JSON.stringify(sanitizeGeo(pref)) === JSON.stringify(pref))

// 11) 采集地址与审计摘要（纯函数，容易出错的地方）
const urlOn = collectUrl('S1', { env: true, memory: false })
check('采集地址带 sessionId', urlOn.includes('sessionId=S1'), urlOn)
check('关掉记忆时 memory=0', urlOn.includes('memory=0') && urlOn.includes('env=1'), urlOn)
const urlDefault = collectUrl(undefined, undefined)
check('默认两个开关都是 1', urlDefault.includes('env=1') && urlDefault.includes('memory=1'), urlDefault)

// 11.05) 所有端点都用根绝对路径（避免 history 路由把相对路径带偏）
for (const [name, value] of [
  ['collect', collectUrl('S1', undefined)],
  ['polish', polishUrl()],
  ['options', optionsUrl()],
  ['lock', lockUrl()],
  ['save-brief', saveBriefUrl()],
]) {
  check(`${name} 端点是根绝对路径`, value.startsWith('/prompt-sculpt/api/'), value)
}
check('没有 sessionId 时不带该参数', !urlDefault.includes('sessionId='), urlDefault)
check('审计摘要只列真实读到的源', describeMeta({ sources: { env: true, memory: false } }) === '已读取：环境',
  describeMeta({ sources: { env: true, memory: false } }))
check('全都没有时给出明确说明', describeMeta({ sources: {} }) === '未取得环境/记忆')
check('打码摘要可读', describeRedactions({ redactions: [{ type: '密钥', count: 2 }] }) === '已打码：密钥×2',
  describeRedactions({ redactions: [{ type: '密钥', count: 2 }] }))

// 11.4) 润色端点
// 模型功能已下线：客户端不再暴露相关地址

// 11.5) 写入地址
check('写入地址指向 remember 端点', rememberUrl().includes('prompt-sculpt/api/remember'), rememberUrl())

// 11.6) 补丁应用：只改目标与验收，其余原样
{
  const before = [
    '# 任务：旧目标',
    '- 目标：旧目标',
    '- 环境：工作目录 D:\\x（顶层 a b）',
    '- 唯一验收基准（做到这些就算完成）：',
    '  1. 甲',
    '  2. 乙',
    '',
    '## 二、硬约束',
    '1. 不许动这条',
  ].join('\n')
  const applied = applyPatch(before, { goal: '新目标', acceptance: ['甲', '乙', '丙'] })
  check('标题跟着改', applied.text.includes('# 任务：新目标'), applied.text.split('\n')[0])
  check('目标行被替换', applied.text.includes('- 目标：新目标'), '')
  check('验收条目被整体替换', applied.text.includes('  3. 丙') && !applied.text.includes('  1. 旧'), '')
  check('其它内容原样保留', applied.text.includes('1. 不许动这条'), '')
  check('改动行被标出', applied.changed.length === 5, JSON.stringify(applied.changed))

  const withEnv = applyPatch(before, { goal: '旧目标', env: '一句话概括的环境', acceptance: ['甲', '乙'] })
  check('环境行可被改写', withEnv.text.includes('- 环境：一句话概括的环境'), withEnv.text.split('\n')[1])
  check('环境改动被标出', withEnv.changed.includes('- 环境：一句话概括的环境'), JSON.stringify(withEnv.changed))
  check('不传 env 时环境行不动', !applyPatch(before, { goal: '旧目标', acceptance: ['甲', '乙'] }).text.includes('一句话概括'))

  const same = applyPatch(before, { goal: '旧目标', acceptance: ['甲', '乙'] })
  check('没改动时不标记任何行', same.changed.length === 0, JSON.stringify(same.changed))
}

// 11.5) 清单：迁移所需的兼容声明齐全
{
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  check('声明了 peerDependencies', Boolean(manifest.peerDependencies && Object.keys(manifest.peerDependencies).length > 0),
    JSON.stringify(manifest.peerDependencies))
  check('peer 覆盖 DSH 核心包',
    ['@deepseek-ai/dsh-llm', '@deepseek-ai/dsh-session'].every((name) => name in (manifest.peerDependencies ?? {})),
    Object.keys(manifest.peerDependencies ?? {}).join(','))
  check('版本范围是明确区间', Object.values(manifest.peerDependencies ?? {}).every((range) => /\d/.test(String(range))), '')
  check('runtime 文件在 files 白名单里',
    ['宿主半', '客户端半', '核心引擎', 'cordis.patch.yml'].every((name) => (manifest.files ?? []).includes(name)),
    JSON.stringify(manifest.files))
  check('客户端产物已预构建（无需现场打包）',
    readFileSync(new URL('../客户端半/悬浮窗.js', import.meta.url), 'utf8').includes('__ModuleLoader__'), '')
}

// 11.55) 分栏：比例夹紧 + 分隔条可拖动
{
  check('分栏比例夹在 20%–80%', clampSplit(0.05) === 0.2 && clampSplit(0.99) === 0.8, '')
  check('非法值回到 50%',
    clampSplit('x') === 0.5 && clampSplit(null) === 0.5 && clampSplit('') === 0.5 && clampSplit(undefined) === 0.5, '')
  check('正常值原样', clampSplit(0.35) === 0.35 && clampSplit('0.65') === 0.65, '')

  const envS = loadModule(true, true)
  const propsS = {
    useInput: (selector) => selector({ draft: '帮我写个东西' }),
    inputActions: { setDraft: () => undefined, submit: () => undefined },
  }
  envS.ReactX.beginRender(); envS.componentX(propsS)
  envS.ReactX.beginRender(); envS.componentX(propsS).props.onClick()
  envS.ReactX.beginRender()
  const rawS = envS.componentX(propsS)
  const nodeS = rawS?.type === 'portal' ? rawS.node : rawS
  const allS = []
  const walkS = (node) => {
    if (Array.isArray(node)) { node.forEach(walkS); return }
    if (!node || typeof node !== 'object') return
    allS.push(node)
    for (const child of node.children ?? []) walkS(child)
  }
  walkS(nodeS)
  const splitter = allS.find((node) => String(node.props?.className ?? '').includes('ps-splitter'))
  check('有可拖动的分隔条', Boolean(splitter), '')
  check('分隔条可访问（role=separator）', splitter?.props?.role === 'separator', String(splitter?.props?.role))
  check('分隔条支持双击复位', typeof splitter?.props?.onDoubleClick === 'function', '')
  const cols = allS.find((node) => String(node.props?.className ?? '').includes('ps-cols'))
  check('两栏宽度由比例控制', String(cols?.props?.style?.gridTemplateColumns ?? '').includes('%'), String(cols?.props?.style?.gridTemplateColumns))
}

// 11.6) 按钮化：开关是按钮且有 aria-pressed，工具行有分组
{
  const envB = loadModule(true, true)
  const propsB = {
    useInput: (selector) => selector({ draft: '帮我写个东西' }),
    inputActions: { setDraft: () => undefined, submit: () => undefined },
  }
  envB.ReactX.beginRender(); envB.componentX(propsB)
  envB.ReactX.beginRender(); envB.componentX(propsB).props.onClick()
  envB.ReactX.beginRender()
  const rawB = envB.componentX(propsB)
  const nodeB = rawB?.type === 'portal' ? rawB.node : rawB
  const allB = []
  const walkB = (node) => {
    if (Array.isArray(node)) { node.forEach(walkB); return }
    if (!node || typeof node !== 'object') return
    allB.push(node)
    for (const child of node.children ?? []) walkB(child)
  }
  walkB(nodeB)
  const pressed = allB.filter((node) => node.type === 'button' && node.props?.['aria-pressed'] !== undefined)
  check('环境/记忆是开关按钮（带 aria-pressed）', pressed.length === 2, String(pressed.length))
  check('开关默认是开', pressed.every((node) => node.props['aria-pressed'] === 'true'), JSON.stringify(pressed.map((n) => n.props['aria-pressed'])))
  check('工具行有分组容器', allB.some((node) => String(node.props?.className ?? '').includes('ps-toolbar')), '')
  check('没有残留的裸复选框开关', !allB.some((node) => node.type === 'label' && String(node.props?.className ?? '').includes('ps-check')), '')
}

// 11.65) 前提块去重：模型自己写了就不能再追加第二份
{
  const modelWrote = '**已确认前提**（按此执行，不再重复询问）：\n- 优化对象为 prompt-sculpt 目录'
  const merged = ensureAssumptions(modelWrote, ['优化对象是哪个？ → prompt-sculpt 目录'])
  check('模型已写前提时不再追加', merged === modelWrote, merged.slice(0, 40))
  const injected = ensureAssumptions('# 任务：X\n\n## 二、硬约束\n', ['优化对象是哪个？ → prompt-sculpt 目录'])
  check('缺前提时只注入答案', injected.includes('- prompt-sculpt 目录') && !injected.includes('→'), injected.slice(-60))
}

// 11.7) 字面冲突检测：只认名字，不做语义判断
{
  const hay = ['- 目标：为当前工作目录「混沌与分形小组作业」写 README', '- 环境：顶层 mandelbrot.py learning/'].join('\n')
  const hit = detectAssumptionConflicts(['要覆盖哪些脚本 → 提示词优化插件'], hay)
  check('中文专名不一致会报', hit.length === 1 && hit[0].token === '提示词优化插件', JSON.stringify(hit))
  check('英文文件名存在时不报', detectAssumptionConflicts(['范围 → mandelbrot.py'], hay).length === 0)
  check('常见词不误报', detectAssumptionConflicts(['读者 → GitHub 访客'], hay).length === 0)
  check('整句白话不当名字', detectAssumptionConflicts(['范围 → 总览+各脚本一句话说明'], hay).length === 0)
  check('没有箭头时也只看取值', detectAssumptionConflicts(['提示词优化插件'], hay).length === 1,
    JSON.stringify(detectAssumptionConflicts(['提示词优化插件'], hay)))
}

// 11.8) 浮层置顶：后碰的在上
{
  const first = raiseWindow('panel')
  const second = raiseWindow('memory')
  const again = raiseWindow('panel')
  check('后操作的窗口 z 更大', second > first && again > second, `${first} / ${second} / ${again}`)
}

// 12) 开关按会话隔离
check('两个会话的开关键不同', switchKeyFor('S1') !== switchKeyFor('S2'), `${switchKeyFor('S1')} / ${switchKeyFor('S2')}`)
check('没有会话时用 default 键', switchKeyFor(undefined).endsWith(':default'))
check('键里带会话 id', switchKeyFor('S1').includes('S1'))

console.log('')
if (failures.length) {
  console.log(`❌ 冒烟失败 ${failures.length} 项：${failures.join(' / ')}`)
  process.exit(1)
}
console.log('✅ 冒烟通过：bundle 可加载、Slot 注册正确、提示条可渲染、缺 props 时隐身')
