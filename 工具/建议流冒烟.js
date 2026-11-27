/**
 * 建议流冒烟：草稿太短 → 模型给问题 → 用户确认 → 前提写进提示词并高亮。
 * 用假的 fetch 与极简 React，不联网。
 *
 * 运行：node 工具/建议流冒烟.js
 */
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const failures = []
const check = (name, ok, extra = '') => {
  if (ok) console.log(`✅ ${name}`)
  else { failures.push(name); console.log(`❌ ${name} ${extra}`) }
}

const code = readFileSync(new URL('../客户端半/悬浮窗.js', import.meta.url), 'utf8')
let registration = null
const sandbox = {
  window: { __ModuleLoader__: { load: (c) => { registration = c } }, innerWidth: 1280, innerHeight: 800,
    addEventListener: () => {}, removeEventListener: () => {} },
  localStorage: { getItem: () => null, setItem: () => {} },
  console, setTimeout: (fn) => { fn(); return 0 }, clearTimeout: () => {},
  fetch: async (_url, init) => {
    const body = init?.body ? JSON.parse(init.body) : {}
    if (body.mode) sandbox.lastMode = body.mode
    if (String(_url).includes('/lock')) {
      sandbox.lastLock = body
      return { ok: true, status: 200, json: async () => ({ ok: true, data: { locked: body.enabled !== false } }) }
    }
    if (String(_url).includes('/save-brief')) {
      sandbox.lastSave = body
      return { ok: true, status: 200, json: async () => ({ ok: true, data: { file: '.prompt-sculpt/任务书.md' } }) }
    }
    if (body.mode === 'full') {
      const rewritten = [
        '# 任务：写一份面向 GitHub 访客的 README',
        '',
        '## 一、目标与验收基准',
        '- 目标：写一份面向 GitHub 访客的 README',
        '- 验收：结构与主线清晰；命令可直接复制运行',
        '',
        '## 二、硬约束',
        '1. 不偏离目标：每项产出对应一条验收条目',
        '2. 不虚构：文件、路径、数字不确定就标注',
        '3. 诚实报告：交付时列完成/未完成/未验证/风险',
        '',
        '## 三、创作授权',
        '- 结构与措辞由你定。',
        '',
        '（这是测试用的整份改写结果，用来验证高亮与替换。）',
      ].join('\n')
      return { json: async () => ({ ok: true, data: { mode: 'full', text: rewritten, usage: { inputTokens: 10, outputTokens: 5 } } }) }
    }
    return { json: async () => ({ ok: true, data: { mode: 'advice',
      advice: { questions: [{ q: '要覆盖哪些内容？', assume: '提示词优化插件' }], suggestions: ['先列大纲'] } } }) }
  },
  AbortController, URL, URLSearchParams, URLSearchParams, Buffer,
}
vm.createContext(sandbox); vm.runInContext(code, sandbox)

const hooks = new Map(); let cur = null
const store = () => { if (!hooks.has(cur)) hooks.set(cur, { h: [], i: 0 }); return hooks.get(cur) }
const React = {
  createElement: (t, p, ...c) => ({ type: t, props: p ?? {}, children: c }),
  beginRender(k = 'p') { cur = k; store().i = 0 },
  useState(init) { const r = store(); const at = r.i++; if (!(at in r.h)) r.h[at] = typeof init === 'function' ? init() : init
    return [r.h[at], (n) => { r.h[at] = typeof n === 'function' ? n(r.h[at]) : n }] },
  useMemo(f) { store().i++; return f() },
  useEffect(f, d) { const r = store(); const at = r.i++; const p = r.h[at]; r.h[at] = d
    const ch = p === undefined || d === undefined || d.length !== p.length || d.some((v, i) => !Object.is(v, p[i])); return ch ? f() : undefined },
}
const mod = registration.factory((n) => (n === 'react' ? React : n === 'react-dom' ? { createPortal: (x) => x } : (() => { throw new Error(n) })()))
let Comp = null
mod.apply({ slots: { inject: (_k, f) => f(), register: (d, c) => { if (d.name === 'conversation.input.overlay') Comp = c; return () => {} } } })

const props = { useInput: (s) => s({ draft: '写个 readme' }), inputActions: { setDraft: () => {}, submit: () => {} } }
const walk = (n, out = []) => { if (Array.isArray(n)) { n.forEach((x) => walk(x, out)); return out }
  if (!n || typeof n !== 'object') return out; out.push(n); (n.children ?? []).forEach((x) => walk(x, out)); return out }
const text = (n) => !n ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(text).join('') : (n.children ?? []).map(text).join('')
const find = (root, frag) => walk(root).find((n) => n.type === 'button' && text(n).includes(frag))

React.beginRender(); Comp(props)
React.beginRender(); const chip = Comp(props)
chip.props.onClick()
React.beginRender(); Comp(props)
await new Promise((r) => setTimeout(r, 0))
await new Promise((r) => setTimeout(r, 0))
React.beginRender(); const panel = Comp(props)

const polishBtn = find(panel, '模型润色')
check('面板里有模型润色按钮', Boolean(polishBtn))
polishBtn.props.onClick()
await new Promise((r) => setTimeout(r, 0))
await new Promise((r) => setTimeout(r, 0))
React.beginRender(); const afterAdvice = Comp(props)
check('出现「按这些假设继续」', Boolean(find(afterAdvice, '按这些假设继续')))
const adviceText = text(afterAdvice)
check('前提里的名字与目标不符时给出提醒', adviceText.includes('可能不是同一个对象'), '')
check('提醒里点名了那个词', adviceText.includes('提示词优化插件'), '')

find(afterAdvice, '按这些假设继续')?.props?.onClick?.()
await new Promise((r) => setTimeout(r, 0))
await new Promise((r) => setTimeout(r, 0))
React.beginRender(); const afterConfirm = Comp(props)
const afterText = text(afterConfirm)
check('确认后提示词含「已确认的前提」', afterText.includes('已确认的前提'), '')
check('确认后假设内容写进去了', afterText.includes('提示词优化插件'), '')
check('确认后建议块消失', !find(afterConfirm, '按这些假设继续'))
check('新插入的行被高亮', walk(afterConfirm).some((n) => String(n.props?.className ?? '').includes('ps-line-new')), '')
check('确认后自动整体改写（目标被改写）', afterText.includes('写一份面向 GitHub 访客的 README'), '')
check('自动润色也标出改动', walk(afterConfirm).filter((n) => String(n.props?.className ?? '').includes('ps-line-new')).length >= 2, '')

// 模型整体改写后点「自己改」：编辑框必须拿到模型文本，而不是被换回本地版
{
  const walkAll = (node, out = []) => {
    if (Array.isArray(node)) { node.forEach((item) => walkAll(item, out)); return out }
    if (!node || typeof node !== 'object') return out
    out.push(node)
    for (const child of node.children ?? []) walkAll(child, out)
    return out
  }
  const findBtn = (root, label) => walkAll(root).find((node) => node.type === 'button'
    && (node.children ?? []).some((child) => typeof child === 'string' && child.includes(label)))
  const editButton = findBtn(afterConfirm, '自己改')
  check('模型润色后有「自己改」按钮', Boolean(editButton))
  editButton?.props?.onClick?.()
  React.beginRender()
  const editing = Comp(props)
  const textarea = walkAll(editing).find((node) => node.type === 'textarea')
  check('编辑框里是模型改写后的内容', String(textarea?.props?.value ?? '').includes('面向 GitHub 访客'), '')
  check('编辑框不是本地版', !String(textarea?.props?.value ?? '').includes('唯一验收基准（做到这些就算完成'),
    String(textarea?.props?.value ?? '').slice(0, 40))
}

// 「先问」按钮：任何草稿都能手动要澄清问题
{
  const walkAll = (node, out = []) => {
    if (Array.isArray(node)) { node.forEach((item) => walkAll(item, out)); return out }
    if (!node || typeof node !== 'object') return out
    out.push(node)
    for (const child of node.children ?? []) walkAll(child, out)
    return out
  }
  const findBtn = (root, label) => walkAll(root).find((node) => node.type === 'button'
    && (node.children ?? []).some((child) => typeof child === 'string' && child.includes(label)))

  const askButton = findBtn(afterConfirm, '先问')
  check('标题栏有「先问」入口', Boolean(askButton))
  askButton?.props?.onClick?.()
  check('点「先问」走的是 advice 模式', sandbox.lastMode === 'advice', String(sandbox.lastMode))
  await new Promise((r) => setTimeout(r, 0))
  await new Promise((r) => setTimeout(r, 0))
  React.beginRender()
  const asked = Comp(props)
  check('点「先问」后重新出现澄清面板', Boolean(findBtn(asked, '按这些假设继续')), '')
}

// 锁定 / 另存：按钮在，点了会发请求
{
  const walkAll = (node, out = []) => {
    if (Array.isArray(node)) { node.forEach((item) => walkAll(item, out)); return out }
    if (!node || typeof node !== 'object') return out
    out.push(node)
    for (const child of node.children ?? []) walkAll(child, out)
    return out
  }
  const findBtn = (root, label) => walkAll(root).find((node) => node.type === 'button'
    && (node.children ?? []).some((child) => typeof child === 'string' && child.includes(label)))

  const lockButton = findBtn(afterConfirm, '锁定任务书')
  check('有「锁定任务书」按钮', Boolean(lockButton))
  lockButton?.props?.onClick?.()
  await new Promise((r) => setTimeout(r, 0))
  check('点锁定会发 enabled=true 的请求', sandbox.lastLock?.enabled === true, JSON.stringify(sandbox.lastLock))
  check('锁定请求带当前任务书正文', String(sandbox.lastLock?.text ?? '').length > 50, String(sandbox.lastLock?.text?.length))

  await new Promise((r) => setTimeout(r, 0))
  React.beginRender()
  const lockedPanel = Comp(props)
  check('锁定后按钮变为已锁定', Boolean(findBtn(lockedPanel, '已锁定')), '')

  const saveButton = findBtn(afterConfirm, '存文件')
  check('有「存文件」按钮', Boolean(saveButton))
  saveButton?.props?.onClick?.()
  await new Promise((r) => setTimeout(r, 0))
  check('点存文件会发 save-brief 请求', String(sandbox.lastSave?.text ?? '').length > 50, '')
}

// 宿主没重启（404）时要明确告诉用户重启，而不是静默失败
{
  const walkAll = (node, out = []) => {
    if (Array.isArray(node)) { node.forEach((item) => walkAll(item, out)); return out }
    if (!node || typeof node !== 'object') return out
    out.push(node)
    for (const child of node.children ?? []) walkAll(child, out)
    return out
  }
  const findBtn = (root, label) => walkAll(root).find((node) => node.type === 'button'
    && (node.children ?? []).some((child) => typeof child === 'string' && child.includes(label)))
  const flat = (node) => (typeof node === 'string' ? node
    : Array.isArray(node) ? node.map(flat).join('')
      : (!node || typeof node !== 'object') ? '' : (node.children ?? []).map(flat).join(''))

  // 让 /lock 返回 404（模拟宿主没重启），再点一次解锁按钮
  sandbox.fetch = async (_url, init) => {
    sandbox.lock404 = init?.body ? JSON.parse(init.body) : {}
    return { ok: false, status: 404, json: async () => ({}) }
  }
  const lockedAgain = (() => {
    React.beginRender()
    const raw = Comp(props)
    return raw?.type === 'portal' ? raw.node : raw
  })()
  findBtn(lockedAgain, '已锁定')?.props?.onClick?.()
  await new Promise((r) => setTimeout(r, 0))
  await new Promise((r) => setTimeout(r, 0))
  React.beginRender()
  const after404raw = Comp(props)
  const after404 = after404raw?.type === 'portal' ? after404raw.node : after404raw
  check('404 后仍停在未锁定态（不假装成功）', Boolean(findBtn(after404, '锁定')), flat(after404).slice(0, 40))
}

// 先润色再具体化：两条链路不能互相破坏
{
  const walkAll = (node, out = []) => {
    if (Array.isArray(node)) { node.forEach((item) => walkAll(item, out)); return out }
    if (!node || typeof node !== 'object') return out
    out.push(node)
    for (const child of node.children ?? []) walkAll(child, out)
    return out
  }
  const findBtn = (root, label) => walkAll(root).find((node) => node.type === 'button'
    && (node.children ?? []).some((child) => typeof child === 'string' && child.includes(label)))
  const flat = (node) => (typeof node === 'string' ? node
    : Array.isArray(node) ? node.map(flat).join('')
      : (!node || typeof node !== 'object') ? '' : (node.children ?? []).map(flat).join(''))

  // fetch 分流：full 走润色结果，/options 走候选
  const baseFetch = sandbox.fetch
  sandbox.fetch = async (url, init) => {
    if (String(url).includes('/options')) {
      sandbox.lastOptions = init?.body ? JSON.parse(init.body) : {}
      return { ok: true, status: 200, json: async () => ({ ok: true, data: { groups: [
        { id: 'model-0', label: '口径', options: ['按 GitHub 访客口径写', '每个命令可复制'] },
      ] } }) }
    }
    return baseFetch(url, init)
  }

  React.beginRender()
  const p1raw = Comp(props)
  const p1 = p1raw?.type === 'portal' ? p1raw.node : p1raw
  findBtn(p1, '模型润色')?.props?.onClick?.()
  for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0))
  React.beginRender()
  const p2raw = Comp(props)
  const p2 = p2raw?.type === 'portal' ? p2raw.node : p2raw
  check('润色后仍能看到具体化按钮', Boolean(findBtn(p2, '具体化')), '')
  findBtn(p2, '具体化')?.props?.onClick?.()
  for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0))
  React.beginRender()
  const p3raw = Comp(props)
  const p3 = p3raw?.type === 'portal' ? p3raw.node : p3raw
  check('点了具体化确实发了 /options', Boolean(sandbox.lastOptions?.draft), JSON.stringify(sandbox.lastOptions).slice(0, 60))
  check('润色后点具体化能出候选', flat(p3).includes('按 GitHub 访客口径写'), '')
}

console.log('')
if (failures.length) { console.log(`❌ 建议流冒烟失败 ${failures.length} 项：${failures.join(' / ')}`); process.exit(1) }
console.log('✅ 建议流冒烟通过：问题展示 → 确认 → 写入前提 → 高亮')
