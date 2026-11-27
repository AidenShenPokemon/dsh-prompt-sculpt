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
export function createStore(initial) {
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
export const memoryPageStore = createStore({ open: false, sessionId: undefined })

/** 只补主窗没有的局部样式；其余全部复用 .ps-* */
export const memoryCss = `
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

export function createMemoryPage(React, h, deps = {}) {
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
