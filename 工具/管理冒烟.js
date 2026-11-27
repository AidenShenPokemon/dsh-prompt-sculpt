/**
 * 记忆管理冒烟：解析/序列化、列表、搜索、删除（含 allowRewrite 闸门）。
 * 全在临时目录，不碰真实记忆。
 *
 * 运行：node 工具/管理冒烟.js
 */
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { deleteMemory, listMemories, parseEntries, serializeEntries } from '../宿主半/记忆管理.js'
import { projectKeyCandidates } from '../宿主半/聚合.js'

const failures = []
const check = (name, ok, extra = '') => {
  if (ok) console.log(`✅ ${name}`)
  else { failures.push(name); console.log(`❌ ${name} ${extra}`) }
}

const root = mkdtempSync(join(tmpdir(), 'sculpt-mgmt-'))
const memoryDir = join(root, 'memories')
const cwd = join(root, '工作区')
mkdirSync(memoryDir, { recursive: true })
mkdirSync(cwd, { recursive: true })

try {
  const userFile = join(memoryDir, 'USER.md')
  writeFileSync(userFile, '[2026-11-01] 用户偏好：先给结论\n§\n[2026-11-03] 用户要求：核实引用 DOI\n§\n', 'utf8')

  const key = projectKeyCandidates(cwd)[0]
  mkdirSync(join(memoryDir, 'projects', key), { recursive: true })
  writeFileSync(join(memoryDir, 'projects', key, 'KEY.md'), '[2026-11-05] 本项目：交报告\n§\n', 'utf8')

  // 1) 解析
  const entries = parseEntries(readFileSync(userFile, 'utf8'))
  check('解析出两条', entries.length === 2, String(entries.length))
  check('解析出日期与正文', entries[0].date === '2026-11-01' && entries[0].text === '用户偏好：先给结论', JSON.stringify(entries[0]))
  check('条目有稳定 id', entries.every((entry) => typeof entry.id === 'string' && entry.id.length === 10))
  check('序列化可还原', parseEntries(serializeEntries(entries)).length === 2)

  // 2) 列表
  const list = await listMemories({ memoryDir, cwd })
  check('列出全局两条', list.counts.global === 2, JSON.stringify(list.counts))
  check('列出项目一条', list.counts.project === 1, JSON.stringify(list.counts))
  check('新的排在前面', list.global[0].text.includes('DOI'), JSON.stringify(list.global.map((e) => e.text)))
  const searched = await listMemories({ memoryDir, cwd, query: 'DOI' })
  check('搜索能过滤', searched.counts.global === 1 && searched.global[0].text.includes('DOI'), JSON.stringify(searched.counts))

  // 3) 删除闸门
  const blocked = await deleteMemory({ memoryDir, cwd, scope: 'global', id: entries[0].id, allowRewrite: false })
  check('未授权时不删除', blocked.ok === false && blocked.needsApproval === true, JSON.stringify(blocked))
  check('文件没被动过', readFileSync(userFile, 'utf8').includes('先给结论'))

  // 4) 确认后删除
  const removed = await deleteMemory({ memoryDir, cwd, scope: 'global', id: entries[0].id, allowRewrite: true })
  check('确认后删除成功', removed.ok === true && removed.removed === 1, JSON.stringify(removed))
  const after = readFileSync(userFile, 'utf8')
  check('删掉的是指定那条', !after.includes('先给结论') && after.includes('核实引用 DOI'), after)
  check('格式仍然合法', after.trimEnd().endsWith('§') && parseEntries(after).length === 1)

  // 5) 边界
  const missing = await deleteMemory({ memoryDir, cwd, scope: 'global', id: 'not-exists', allowRewrite: true })
  check('不存在的 id 报错不改文件', missing.ok === false && readFileSync(userFile, 'utf8').includes('核实引用 DOI'))
  const badScope = await deleteMemory({ memoryDir, cwd, scope: 'x', id: 'y', allowRewrite: true })
  check('非法 scope 被拒', badScope.ok === false)
} finally {
  rmSync(root, { recursive: true, force: true })
}

console.log('')
if (failures.length) { console.log(`❌ 管理冒烟失败 ${failures.length} 项：${failures.join(' / ')}`); process.exit(1) }
console.log('✅ 管理冒烟通过：解析、列表、搜索、删除闸门')
