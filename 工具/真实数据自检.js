/**
 * 真实数据自检：拿**本机真实的工作目录与记忆库**跑一次聚合，把「会注入什么」打出来。
 *
 * 只读：只读文件，不写、不改、不落盘。
 * 运行：node 工具/真实数据自检.js
 */

import { homedir } from 'node:os'
import { join } from 'node:path'

import { collectAll } from '../宿主半/聚合.js'

const cwd = process.cwd()
const memoryDir = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'memories')

const rule = (title) => console.log(`\n${'─'.repeat(60)}\n${title}\n${'─'.repeat(60)}`)

const bundle = await collectAll({ cwd, memoryDir, include: { env: true, memory: true } })

rule('① 环境（只读名字，不读源码）')
console.log('工作目录 :', bundle.env.cwd)
console.log('顶层条目 :', bundle.env.topLevel.join('  ') || '（空）')
console.log('技术栈   :', bundle.env.stack ? JSON.stringify(bundle.env.stack) : '（没有 package.json）')

rule('② 记忆（已打码，这才是会进提示词的内容）')
const preview = (text, max = 260) => (text ? text.slice(0, max) + (text.length > max ? '…' : '') : '（空）')
console.log('USER.md  :', preview(bundle.memory.user))
console.log('MEMORY.md:', preview(bundle.memory.longTerm))
console.log('项目记忆 :', preview(bundle.memory.project), bundle.memory.projectKey ? `（键 ${bundle.memory.projectKey}）` : '（未找到本项目目录）')

rule('③ 元信息')
console.log('用到的源 :', JSON.stringify(bundle.meta.sources))
console.log('脱敏命中 :', bundle.meta.redactions.length ? JSON.stringify(bundle.meta.redactions) : '（无）')
console.log('总字数   :', bundle.meta.chars)
console.log('耗时     :', `${bundle.meta.elapsedMs}ms`)
