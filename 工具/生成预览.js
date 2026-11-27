/**
 * 生成 文档/预览.html：**用真实组件渲染**，不是另手写的仿制页。
 *
 * 做法：拿 客户端半/界面源码.js 里的 createOverlay，配一个极简 React 替身（按下标持久化状态），
 * 渲染两次 —— 第一次拿到提示条，点一下它的 onClick，第二次拿到展开后的面板 ——
 * 再把 vnode 序列化成 HTML，套上同一份 overlayCss。
 *
 * 运行：node 工具/生成预览.js
 */

import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createOverlay, overlayCss, raiseWindow } from '../客户端半/界面源码.js'
import { createMemoryPage, memoryCss, memoryPageStore } from '../客户端半/记忆页.js'
import { optimize } from '../核心引擎/入口.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** 极简 React 替身：只够跑通一次静态渲染 */
function fakeReact() {
  // 每个组件一套 hook 槽（面板与记忆页是两个组件）
  const stores = new Map()
  let current = null
  const store = () => {
    const key = current ?? 'default'
    if (!stores.has(key)) stores.set(key, { hooks: [], index: 0 })
    return stores.get(key)
  }
  return {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    beginRender(key = 'default') { current = key; store().index = 0 },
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

const escape = (text) => String(text).replace(/[&<>]/gu, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]))
const hyphen = (name) => name.replace(/[A-Z]/gu, (char) => `-${char.toLowerCase()}`)

/** vnode → HTML 字符串 */
function toHtml(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node) // 文本已是纯文本，不转义两次
  if (Array.isArray(node)) return node.map(toHtml).join('')
  const { type, props = {}, children = [] } = node
  const attrs = []
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || typeof value === 'function' || key === 'children' || key === 'key') continue
    if (key === 'className') attrs.push(`class="${escape(value)}"`)
    else if (key === 'style' && typeof value === 'object') {
      attrs.push(`style="${Object.entries(value).map(([prop, val]) => `${hyphen(prop)}:${val}`).join(';')}"`)
    } else if (key === 'defaultValue') attrs.push(`value="${escape(value)}"`)
    else attrs.push(`${key}="${escape(value)}"`)
  }
  const inner = children.map(toHtml).join('')
  const open = `<${type}${attrs.length ? ` ${attrs.join(' ')}` : ''}>`
  if (type === 'textarea') return `${open}${inner}</textarea>`
  return `${open}${inner}</${type}>`
}

const draft = '把这个表整理一下，做个报告'

// 预览不连服务器：喂一份假的采集结果，顺便展示「环境+记忆」的形态
const demoBundle = {
  env: {
    cwd: 'D:\\混沌与分形小组作业',
    topLevel: ['核心引擎/', '文档/', '示例输出/', 'package.json'],
    stack: { name: 'chaos-fractal-homework', scripts: ['build', 'report'], deps: ['react', 'chart.js'] },
  },
  memory: {
    user: '- 中文交流，喜欢先看结论\n- 讨厌大段寒暄',
    longTerm: '- 结论：先给数字，再给解释',
    project: '- 目标：小组作业，交一份报告 + 一页图',
    projectKey: '84fc551c8ba3',
  },
  meta: {
    sources: { env: true, memory: true, project: true },
    redactions: [{ type: '密钥', count: 2 }, { type: '内网地址', count: 1 }],
    chars: 486,
    elapsedMs: 9,
  },
}
const demoMemory = {
  global: [
    { id: 'a1', date: '2026-11-01', text: '用户要求结论必须先取证再断言，不接受推断式表述' },
    { id: 'a2', date: '2026-11-03', text: '用户偏好：解释指标机制时，先给定义与失效模式' },
  ],
  project: { key: '84fc551c8ba3', entries: [
    { id: 'b1', date: '2026-11-05', text: '本项目目标：交一份报告 + 一页图' },
    { id: 'b2', date: '2026-11-06', text: '报告口径：图先出，结论只写图能支撑的部分' },
  ] },
  counts: { global: 2, project: 2 },
}
const demoAdvice = {
  mode: 'advice',
  advice: {
    questions: [
      { q: 'README 面向谁：老师、组员还是 GitHub 访客？', assume: '面向课程老师与组员' },
      { q: '要覆盖哪些脚本与产物？', assume: '总览 + 各脚本一句话说明' },
      { q: '验收标准是能跑通复现，还是仅说明文档？', assume: '含运行步骤与依赖安装' },
    ],
    suggestions: ['先列 5 行大纲：简介/结构/运行/产物/分工', '从 common.py 与 run_variants.bat 提取真实命令'],
  },
  usage: { inputTokens: 420, outputTokens: 180 },
}
globalThis.fetch = async (url, init) => {
  const href = String(url)
  const body = init?.body ? JSON.parse(init.body) : {}
  if (href.includes('/polish')) return { json: async () => ({ ok: true, data: demoAdvice }) }
  if (href.includes('/memory')) return { json: async () => ({ ok: true, data: demoMemory }) }
  return { json: async () => ({ ok: true, data: demoBundle }) }
}

const React = fakeReact()
const core = { optimize }
const overrides = {}
const coreWithOverride = {
  optimize: (text, options) => ({ ...core.optimize(text, options), ...overrides }),
}
const SculptOverlay = createOverlay(
  React,
  (type, props, ...children) => React.createElement(type, props, ...children),
  coreWithOverride,
  { createPortal: (node) => node }, // 静态预览：不做真实传送
)

const props = {
  useInput: (selector) => selector({ draft }),
  inputActions: { setDraft: () => {}, submit: () => {} },
}

// 「停顿 800ms」在静态渲染里压成同步：临时替换定时器
const realSetTimeout = globalThis.setTimeout
// 用**替换前**的真定时器让微任务落地；上面的立即定时器只服务于组件的 800ms 停顿
const tick = () => new Promise((resolve) => realSetTimeout(resolve, 0))
globalThis.setTimeout = (fn) => { fn(); return 0 }

// 第一遍让 ready 落盘；之后每遍前清一次微任务队列，让「拉取采集结果」的 promise 落地
React.beginRender(); SculptOverlay(props)
await tick()
React.beginRender(); const chip = SculptOverlay(props)
chip.props.onClick()
React.beginRender(); SculptOverlay(props) // 打开后才开始拉数据
await tick()
React.beginRender(); const panel = SculptOverlay(props)

// 记忆管理页（root 作用域，靠 store 打开）
const MemoryPage = createMemoryPage(React, (type, props, ...children) => React.createElement(type, props, ...children), { store: memoryPageStore, raiseWindow, createPortal: (node) => node })
memoryPageStore.set({ open: true, sessionId: 'S1' })
React.beginRender('memory'); MemoryPage()
await tick()
React.beginRender('memory'); const memoryPage = MemoryPage()

// 再点一次「模型润色」，抓澄清面板的样子
const openPanel = (node) => node?.type === 'portal' ? node.node : node
let advicePanel = null
{
  const findButton = (root, label) => {
    const out = []
    const walk = (value) => {
      if (Array.isArray(value)) { value.forEach(walk); return }
      if (!value || typeof value !== 'object') return
      out.push(value)
      for (const child of value.children ?? []) walk(child)
    }
    walk(root)
    return out.find((entry) => entry.type === 'button'
      && (entry.children ?? []).some((child) => typeof child === 'string' && child.includes(label)))
  }
  const clicked = findButton(openPanel(panel), '模型润色')
  clicked?.props?.onClick?.()
  await tick(); await tick()
  React.beginRender(); advicePanel = openPanel(SculptOverlay(props))
}

globalThis.setTimeout = realSetTimeout

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>提示词优化 · 悬浮窗预览</title>
<style>
  ${overlayCss}
  ${memoryCss}
  /* 预览页专用：把固定浮层放进一个「舞台」里，方便静态查看 */
  body { margin: 0; padding: clamp(12px, 3vw, 32px); background: color-mix(in srgb, CanvasText 5%, Canvas); color: CanvasText;
         font: 13px/1.55 -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; }
  .preview-title { font-size: 12.5px; opacity: .6; margin: 0 0 8px; }
  .preview-block { margin-bottom: 28px; max-width: 860px; }
  .preview-composer { position: relative; border: 1px solid color-mix(in srgb, CanvasText 16%, transparent);
                      border-radius: 12px; padding: 12px 14px 34px; background: Canvas; }
  .preview-stage { position: relative; height: 620px; border-radius: 16px; overflow: hidden;
                   background: radial-gradient(120% 120% at 20% 0%, color-mix(in srgb, #2563eb 10%, transparent), transparent 55%),
                               color-mix(in srgb, CanvasText 4%, Canvas);
                   border: 1px solid color-mix(in srgb, CanvasText 10%, transparent); }
  .preview-stage .ps-layer { position: absolute; inset: 0; }
  .preview-stage .ps-window { left: 20px !important; top: 16px !important; width: 820px !important; height: 560px !important;
                              animation: none; }
  .ps-window { animation: none; }
  .preview-stage-tall { height: 560px; }
  .preview-stage-tall .pm-layer { position: absolute; inset: 0; background: none; padding: 0; }
  .preview-stage-tall .pm-card { width: 100%; height: 100%; border-radius: 12px; box-shadow: none; }
  .preview-note { font-size: 11.5px; opacity: .5; margin-top: 10px; }
</style>
</head>
<body>
  <div class="preview-block">
    <p class="preview-title">① 输入框里的提示条（停顿 800ms 后出现）</p>
    <div class="preview-composer">
      ${escape(draft)}
      ${toHtml(chip)}
    </div>
  </div>

  <div class="preview-block">
    <p class="preview-title">② 点开后的面板（左原文 / 右优化后，约束可逐条删）</p>
    <div class="preview-stage">${toHtml(panel)}</div>
    <p class="preview-note">真实组件渲染：同一份 createOverlay + 同一份 overlayCss。首次使用会显示只读说明；
    底部有「环境 / 记忆」两个开关与「?」审计；右上徽标显示本次是否用上了环境与记忆。
    窗口可拖动、可缩放，位置与尺寸记在本地；宽度 &lt;640px 时自动叠成单列。</p>
  </div>
  <div class="preview-block">
    <p class="preview-title">④ 点「模型润色」后的澄清面板（假设可改、可删）</p>
    <div class="preview-stage">${toHtml(advicePanel)}</div>
    <p class="preview-note">只有点「按这些假设继续」才会把前提写进提示词；黄条是字面冲突提醒（名字在目标/环境里找不到）。</p>
  </div>

  <div class="preview-block">
    <p class="preview-title">③ 记忆管理页（点面板底部「记忆管理」打开）</p>
    <div class="preview-stage preview-stage-tall">${toHtml(memoryPage)}</div>
    <p class="preview-note">本项目 / 全局两个作用域，可搜索；新增只追加；删除需点两次确认（会改写记忆文件）。</p>
  </div>
</body>
</html>
`

writeFileSync(join(root, '文档', '预览.html'), html, 'utf8')
console.log('文档/预览.html 已生成', html.length, 'bytes')
