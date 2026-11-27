/**
 * 把 核心引擎 + 界面源码 打成一个单文件客户端，产出 客户端半/悬浮窗.js。
 *
 * 为什么需要：DSH 客户端模块是单文件加载的（运行期只有 require('react')），
 * 引擎不能靠 require 自己的子路径拿进来。
 *
 * 运行：node 工具/打包客户端.js
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

/**
 * 剥掉 ESM 的 import / export 语法，让模块体可以直接拼进同一个函数作用域。
 * 只处理本项目使用的几种形态（具名导入、单行导出列表、export 声明）。
 */
function stripModule(text) {
  const lines = text.split('\n')
  const kept = []
  let skippingImport = false
  for (const line of lines) {
    if (skippingImport) {
      if (/from\s+['"][^'"]+['"]\s*;?\s*$/u.test(line)) skippingImport = false
      continue
    }
    if (/^\s*import\s/u.test(line)) {
      if (!/from\s+['"][^'"]+['"]\s*;?\s*$/u.test(line)) skippingImport = true
      continue
    }
    if (/^\s*export\s*\{[^}]*\}\s*(from\s+['"][^'"]+['"])?\s*;?\s*$/u.test(line)) continue
    kept.push(line.replace(/^(\s*)export\s+(?=(?:async\s+)?(?:function|const|let|class)\b)/u, '$1'))
  }
  return kept.join('\n').trim()
}

const engineParts = [
  ['核心引擎/条款模板.js', '条款模板'],
  ['核心引擎/草稿抽取.js', '草稿抽取'],
  ['核心引擎/骨架组装.js', '骨架组装'],
  ['核心引擎/结果渲染.js', '结果渲染'],
  ['核心引擎/入口.js', '入口'],
].map(([path, name]) => `// ---- ${name}.js ----\n${stripModule(read(path))}`)

const ui = stripModule(read('客户端半/界面源码.js'))
const memoryPage = stripModule(read('客户端半/记忆页.js'))

const bundle = `// 本文件由 工具/打包客户端.js 生成，请勿手改；改 客户端半/界面源码.js 或 核心引擎/ 后重新打包。
window.__ModuleLoader__.load({
  id: '@local/dsh-prompt-sculpt',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    // react-dom 不一定在这个加载器里；拿不到就由组件退回「手动搬节点」方案
    let createPortal
    try { createPortal = require('react-dom').createPortal } catch { createPortal = undefined }

    // ======== 核心引擎（自动生成） ========
${engineParts.join('\n\n')}

    const core = { optimize, compose, extract, renderReport, renderHint, TYPE_LABELS }

    // ======== 界面 ========
${ui}

    // ======== 记忆管理页 ========
${memoryPage}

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
`

writeFileSync(join(root, '客户端半', '悬浮窗.js'), bundle, 'utf8')
console.log(`客户端半/悬浮窗.js 已生成 ${bundle.length} bytes`)
