/**
 * 聚合效果演示：造一份"像真的"记忆库与工作区，把**打码前 / 打码后**并排打出来，
 * 让你直接看哪些内容会进提示词、哪些会被打掉。
 *
 * 运行：node 工具/聚合演示.js
 * 只读：全部在系统临时目录里造，跑完即删，不碰你的真实记忆。
 */

import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { REDACTION_RULES, collectAll, projectKeyCandidates, redact } from '../宿主半/聚合.js'

const rule = (title) => console.log(`\n${'─'.repeat(64)}\n${title}\n${'─'.repeat(64)}`)

const root = mkdtempSync(join(tmpdir(), 'sculpt-demo-'))
const workspace = join(root, '混沌与分形小组作业')
const memoryDir = join(root, 'memories')

try {
  mkdirSync(join(workspace, '核心引擎'), { recursive: true })
  mkdirSync(join(workspace, '文档'), { recursive: true })
  mkdirSync(join(workspace, 'node_modules', 'react'), { recursive: true })
  writeFileSync(join(workspace, 'README.md'), '# 作业')
  writeFileSync(join(workspace, 'package.json'), JSON.stringify({
    name: 'chaos-fractal-homework',
    scripts: { build: 'node build.js', report: 'node report.js' },
    dependencies: { react: '18.3.1', 'chart.js': '4.4.0' },
  }))

  const key = projectKeyCandidates(workspace)[0]
  mkdirSync(join(memoryDir, 'projects', key), { recursive: true })

  const userRaw = [
    '# 用户画像',
    '- 中文交流，喜欢先看结论再看细节。',
    '- 讨厌大段无效寒暄。',
    '- 我的 API key：sk-live-9f3a2b7c1d4e5f60718293a4b5c6 不要外传。',
    '- 家里 NAS 是 192.168.1.9，公司跳板 10.20.30.40。',
  ].join('\n')

  const memoryRaw = [
    '# 长期记忆',
    '- 用户常用编辑器路径 C:\\Users\\李雷\\AppData\\Local\\nvim。',
    '- 服务器账号：/home/zhangsan/.ssh/id_rsa（只读挂载）。',
    '- GitHub 令牌 ghp_aBcDeFgHiJkLmNoPqRsTuVwXyZ012345，用完要撤销。',
    '- 旧 Token: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abc  已过期。',
    '- 构建机用 AKIAIOSFODNN7EXAMPLE 访问对象存储。',
    '- 配置里写了 api_key = 8f14e45fceea167a5a36dedd4bea2543。',
    '- 上次那串哈希 3f786850e387550fdab836ed7e6dc881de23001b 是提交号。',
    '- 结论：先给数字，再给解释。',
  ].join('\n')

  const projectRaw = '# 本项目 KEY\n- 目标：混沌与分形小组作业，最终交一份报告 + 一页图。'
  writeFileSync(join(memoryDir, 'USER.md'), userRaw)
  writeFileSync(join(memoryDir, 'MEMORY.md'), memoryRaw)
  writeFileSync(join(memoryDir, 'projects', key, 'KEY.md'), projectRaw)

  rule('① 原始内容（模拟记忆库，含各种敏感串）')
  console.log(userRaw)
  console.log('---')
  console.log(memoryRaw)

  const bundle = await collectAll({ cwd: workspace, memoryDir, include: { env: true, memory: true } })

  rule('② 打码之后（这才是会进提示词的内容）')
  console.log(bundle.memory.user)
  console.log('---')
  console.log(bundle.memory.longTerm)
  console.log('---')
  console.log(bundle.memory.project)

  rule('③ 环境（目录一层 + 技术栈，不读源码）')
  console.log('cwd       :', bundle.env.cwd)
  console.log('顶层条目  :', bundle.env.topLevel.join('  '))
  console.log('技术栈    :', JSON.stringify(bundle.env.stack))

  rule('④ 元信息（审计用，不落盘）')
  console.log('用到的源  :', JSON.stringify(bundle.meta.sources))
  console.log('项目记忆键:', bundle.memory.projectKey)
  console.log('脱敏命中  :', JSON.stringify(bundle.meta.redactions))
  console.log('总字数    :', bundle.meta.chars)
  console.log('耗时      :', `${bundle.meta.elapsedMs}ms`)

  rule('⑤ 逐条规则自检（喂样本 → 看替换结果）')
  const samples = [
    ['sk- 密钥', 'sk-abcdefghijklmnopqrstuvwx'],
    ['GitHub 令牌', 'ghp_aBcDeFgHiJkLmNoPqRsTuVwXyZ012345'],
    ['AWS AK', 'AKIAIOSFODNN7EXAMPLE'],
    ['Bearer', 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig'],
    ['键值对', 'password=hunter2hunter2'],
    ['Windows 主目录', 'C:\\Users\\李雷\\Desktop'],
    ['POSIX 主目录', '/home/zhangsan/notes.md'],
    ['内网地址', '10.20.30.40'],
    ['内网地址', '192.168.1.9'],
    ['提交号（十六进制）', '3f786850e387550fdab836ed7e6dc881de23001b'],
    ['密钥型长串', 'aB3xY9kLmN2pQ7rS4tU6vW8zA1bC5dE0'],
    ['正常文本（不该动）', '帮我把这个表整理一下，做个报告'],
  ]
  for (const [label, sample] of samples) {
    const { text } = redact(sample)
    console.log(`${label.padEnd(18, ' ')} ${text === sample ? '（原样保留）' : `→ ${text}`}`)
  }

  rule('⑥ 降级（记忆库不存在时，什么都不给，也不报错）')
  const empty = await collectAll({ cwd: join(root, '不存在'), memoryDir: join(root, '也没有') })
  console.log('sources   :', JSON.stringify(empty.meta.sources))
  console.log('记忆长度  :', empty.memory.user.length + empty.memory.longTerm.length + empty.memory.project.length)
  console.log('仍然返回  :', empty.env.cwd === join(root, '不存在') ? 'cwd 原样回显（但 readable=false）' : '空对象')

  console.log(`\n规则总数：${REDACTION_RULES.length} 条（密钥 / 令牌 / 键值对 / 主目录 / 内网地址 / 长串）`)
} finally {
  rmSync(root, { recursive: true, force: true })
  console.log('临时目录已清理')
}
