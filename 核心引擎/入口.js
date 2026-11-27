/**
 * L1 优化器入口：纯函数、零副作用、零网络。
 * 悬浮窗只需调用 optimize(draft, { level, context })，拿到结果后自己渲染。
 */

import { compose } from './骨架组装.js'

/**
 * @param {string} draft - 输入框里的原文
 * @param {{level?: 'light'|'medium'|'heavy', context?: {cwd?: string, stack?: string}}} [options]
 */
export function optimize(draft, options = {}) {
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

export { compose } from './骨架组装.js'
export { extract } from './草稿抽取.js'
export { renderReport, renderHint } from './结果渲染.js'
export { TYPE_LABELS } from './条款模板.js'
