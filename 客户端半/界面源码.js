/**
 * 悬浮窗界面源码（构建输入，不要直接加载）。
 *
 * 为什么单独放一份：DSH 客户端模块是**单文件**加载的（参考 dsh-life-planner 的 client.js，
 * 它是 build-client.mjs 的产物，运行期只 require('react')）。所以引擎先打包进来。
 *
 * 交互：像窗口一样——拖动标题栏移动、右下角拖拽缩放、位置与尺寸记在 localStorage，
 * 下次打开回到原位；窗口变小或屏幕变小都会自动收敛，宽度 <640px 时叠成单列。
 */

export const LEVEL_LABEL = { compact: '精简', light: '轻', medium: '中', heavy: '重' }

/** 几何默认值与钳制：纯函数，方便单测 */
export const MIN_W = 420
export const MIN_H = 280
export const MARGIN = 8
// v2：v1 的尺寸可能被旧版的测量回路撑大，换键 = 一次性丢弃脏数据
export const GEO_KEY = 'prompt-sculpt:geometry:v2'
export const LEVEL_KEY = 'prompt-sculpt:level'

/** 视口尺寸（Node 里跑冒烟测试时给个兜底） */
export function viewport() {
  if (typeof window === 'undefined') return { w: 1280, h: 800 }
  return {
    w: Math.max(window.innerWidth || 1280, MIN_W + MARGIN * 2),
    h: Math.max(window.innerHeight || 800, MIN_H + MARGIN * 2),
  }
}

/** 默认位置：水平居中、**偏上**（8% 处），不再垂直居中 */
export function defaultGeo(vp = viewport()) {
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
export function clampGeo(geo, vp = viewport()) {
  const w = Math.min(Math.max(Math.round(geo.w) || MIN_W, MIN_W), vp.w - MARGIN * 2)
  const h = Math.min(Math.max(Math.round(geo.h) || MIN_H, MIN_H), vp.h - MARGIN * 2)
  const x = Math.min(Math.max(Math.round(geo.x) || 0, MARGIN), Math.max(MARGIN, vp.w - w - MARGIN))
  const y = Math.min(Math.max(Math.round(geo.y) || 0, MARGIN), Math.max(MARGIN, vp.h - h - MARGIN))
  return { x, y, w, h }
}

/** 读回上次的位置；坏数据一律丢弃 */
export function loadGeo(vp = viewport()) {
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
export function sanitizeGeo(raw) {
  const num = (value, fallback) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)
  return {
    x: Math.max(MARGIN, Math.round(num(raw?.x, MARGIN))),
    y: Math.max(MARGIN, Math.round(num(raw?.y, MARGIN))),
    w: Math.max(MIN_W, Math.round(num(raw?.w, MIN_W))),
    h: Math.max(MIN_H, Math.round(num(raw?.h, MIN_H))),
  }
}

export const SWITCH_KEY = 'prompt-sculpt:switches'
export const NOTICE_KEY = 'prompt-sculpt:notice:v1'
export const SPLIT_KEY = 'prompt-sculpt:split:v1'

/** 读分栏比例（读不到就用 50%） */
export function readSplit() {
  try {
    if (typeof localStorage === 'undefined') return 0.5
    return clampSplit(localStorage.getItem(SPLIT_KEY))
  } catch {
    return 0.5
  }
}

/** 开关的存储键：按会话隔离，互不影响 */
export function switchKeyFor(sessionId) {
  return `${SWITCH_KEY}:${sessionId ?? 'default'}`
}

/** 读开关：按会话读，默认都开（与设计稿一致） */
export function loadSwitches(sessionId) {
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
export function loadNoticeSeen() {
  try {
    if (typeof localStorage === 'undefined') return true
    return localStorage.getItem(NOTICE_KEY) === '1'
  } catch {
    return true
  }
}

/** 采集地址：同源相对路径，开关直接映射成 env/memory 参数 */
export function collectUrl(sessionId, switches) {
  const params = new URLSearchParams()
  if (sessionId) params.set('sessionId', String(sessionId))
  params.set('env', switches?.env === false ? '0' : '1')
  params.set('memory', switches?.memory === false ? '0' : '1')
  return `/prompt-sculpt/api/collect?${params.toString()}`
}

/** 写入地址（S2 例外：只在用户点「保存」时才调用） */
export function rememberUrl() { return '/prompt-sculpt/api/remember' }

/** 让模型找含糊点、给候选（只在用户点击时调用） */
export function optionsUrl() { return '/prompt-sculpt/api/options' }

/** 润色地址（只在用户点「模型润色」时 POST 一次，用设置里的默认模型） */
export function polishUrl() { return '/prompt-sculpt/api/polish' }

/**
 * 把模型给的补丁应用到本地文本上，只改「目标行」与「验收基准块」。
 * 其余内容一律原样保留——这是 B 方案的核心：改动范围由代码圈死。
 * @returns {{text: string, changed: string[]}}
 */
export function applyPatch(text, patch) {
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
export function detectAssumptionConflicts(assumptions, haystack) {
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
export function diffChangedLines(oldText, newText) {
  const before = new Set(String(oldText ?? '').split('\n'))
  return String(newText ?? '')
    .split('\n')
    .filter((line) => line.trim() !== '' && !before.has(line))
}

/**
 * 模型整体改写后，确保「已确认的前提」还在。
 * 这一块是用户亲口确认的，不能靠模型自觉保留——缺了就由代码补回去。
 */
export function ensureAssumptions(text, assumptions) {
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
export function pingUrl() { return '/prompt-sculpt/api/ping' }

/** 锁定 / 另存 端点 */
export function lockUrl() { return '/prompt-sculpt/api/lock' }

export function saveBriefUrl() { return '/prompt-sculpt/api/save-brief' }

/** 左右分栏比例：夹在 20%–80% 之间，非法值回到 0.5 */
export function clampSplit(value) {
  if (value === null || value === undefined || value === '') return 0.5
  const num = Number(value)
  if (!Number.isFinite(num)) return 0.5
  return Math.min(0.8, Math.max(0.2, num))
}

/** 审计摘要：给界面显示"用了哪些源" */
export function describeMeta(meta) {
  if (!meta) return ''
  const parts = []
  if (meta.sources?.env) parts.push('环境')
  if (meta.sources?.memory) parts.push('记忆')
  if (meta.sources?.project) parts.push('项目记忆')
  if (!parts.length) return '未取得环境/记忆'
  return `已读取：${parts.join(' / ')}`
}

/** 打码摘要 */
export function describeRedactions(meta) {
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

export const overlayCss = `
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

export function raiseWindow(id) {
  windowStack.counter += 1
  windowStack.order.set(id, windowStack.counter)
  return windowStack.order.get(id)
}

/** 几何落盘的防抖计时器（模块级，跨渲染共享） */
let geoPersistTimer = null

export function createOverlay(React, h, core, deps = {}) {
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
