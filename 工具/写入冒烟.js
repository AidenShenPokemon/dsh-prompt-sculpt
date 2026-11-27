/**
 * 记忆写入冒烟：在临时目录里验证格式、去重、白名单、长度限制、项目目录创建。
 * 绝不碰真实记忆库。
 *
 * 运行：node 工具/写入冒烟.js
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { appendMemory, normalizeEntry, today } from '../宿主半/记忆写入.js'

const failures = []
const check = (name, ok, extra = '') => {
  if (ok) console.log(`✅ ${name}`)
  else { failures.push(name); console.log(`❌ ${name} ${extra}`) }
}

const root = mkdtempSync(join(tmpdir(), 'sculpt-write-'))
const memoryDir = join(root, 'memories')
const cwd = join(root, '工作区')
mkdirSync(memoryDir, { recursive: true })
mkdirSync(cwd, { recursive: true })
const stamp = today()

try {
  // 1) 全局写入
  const global = await appendMemory({ memoryDir, scope: 'global', text: '用户偏好：回复先给结论' })
  check('全局写入成功', global.ok === true, JSON.stringify(global))
  const userFile = join(memoryDir, 'USER.md')
  const userText = readFileSync(userFile, 'utf8')
  check('格式与记忆插件一致', userText.includes(`[${stamp}] 用户偏好：回复先给结论`) && userText.trim().endsWith('§'),
    JSON.stringify(userText))

  // 2) 去重
  const again = await appendMemory({ memoryDir, scope: 'global', text: '用户偏好：回复先给结论' })
  check('同内容不重复写', again.ok === true && again.deduped === true, JSON.stringify(again))
  check('文件里只有一条', readFileSync(userFile, 'utf8').split('§').filter((part) => part.trim()).length === 1)

  // 3) 项目写入 + 目录自动创建
  const project = await appendMemory({ memoryDir, cwd, scope: 'project', text: '本项目目标：交一份报告' })
  check('项目写入成功', project.ok === true, JSON.stringify(project))
  check('项目目录被创建', existsSync(join(memoryDir, 'projects')), project.file)
  check('写入的是 KEY.md', String(project.file).endsWith('KEY.md'), String(project.file))

  // 4) 校验
  check('太短被拒', (await appendMemory({ memoryDir, scope: 'global', text: '嗯' })).ok === false)
  check('太长被拒', (await appendMemory({ memoryDir, scope: 'global', text: '字'.repeat(201) })).ok === false)
  check('带 § 被拒', (await appendMemory({ memoryDir, scope: 'global', text: '有问题§的内容' })).ok === false)
  check('非法 scope 被拒', (await appendMemory({ memoryDir, scope: 'other', text: '随便写点' })).ok === false)
  check('没有 cwd 时项目写入被拒', (await appendMemory({ memoryDir, scope: 'project', text: '随便写点' })).ok === false)

  // 5) 已有内容不被破坏
  writeFileSync(userFile, '[2026-01-01] 老条目\n§\n', 'utf8')
  await appendMemory({ memoryDir, scope: 'global', text: '新条目一条' })
  const merged = readFileSync(userFile, 'utf8')
  check('老内容仍在', merged.startsWith('[2026-01-01] 老条目'), merged.slice(0, 30))
  check('新条目追加在末尾', merged.trimEnd().endsWith('§') && merged.includes('新条目一条'))

  // 6) 纯函数
  check('normalizeEntry 合并换行', normalizeEntry('第一行\n第二行').text === '第一行 第二行')
  check('normalizeEntry 去首尾空白', normalizeEntry('  有内容了  ').text === '有内容了')
} finally {
  rmSync(root, { recursive: true, force: true })
}

console.log('')
if (failures.length) { console.log(`❌ 写入冒烟失败 ${failures.length} 项：${failures.join(' / ')}`); process.exit(1) }
console.log('✅ 写入冒烟通过：格式、去重、白名单、校验、项目目录')
