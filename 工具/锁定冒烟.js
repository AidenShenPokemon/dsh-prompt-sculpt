/**
 * 锁定冒烟：用假的 agents/systemPrompt 验证
 *   ① 注册到该会话的 ctx（带 order/name/text）
 *   ② 重复锁定先撤旧的
 *   ③ 解锁调用 dispose
 *   ④ 拿不到会话时报错
 *   ⑤ 另存文件只写 .prompt-sculpt/任务书.md
 *
 * 运行：node 工具/锁定冒烟.js
 */
import { lockBrief, lockedSessions, saveBrief, unlockBrief } from '../宿主半/任务书锁定.js'

const failures = []
const check = (name, ok, extra = '') => {
  if (ok) console.log(`✅ ${name}`)
  else { failures.push(name); console.log(`❌ ${name} ${extra}`) }
}

const makeAgent = () => {
  const calls = { sections: [], disposed: 0 }
  const ctx = {
    systemPrompt: {
      section(definition) {
        calls.sections.push(definition)
        return () => { calls.disposed += 1 }
      },
    },
  }
  return { agent: { ctx }, calls }
}

// 1) 正常锁定
{
  const { agent, calls } = makeAgent()
  const agents = { get: (id) => (id === 'S1' ? agent : undefined) }
  const result = lockBrief({ agents, sessionId: 'S1', text: '## 任务书\n- 目标：写 README' })
  check('锁定成功', result.ok === true && result.locked === true, JSON.stringify(result))
  check('注册了一个 system 段落', calls.sections.length === 1, String(calls.sections.length))
  const section = calls.sections[0]
  check('段落名固定', section.name === 'prompt-sculpt-brief', section.name)
  check('order 是有限数', Number.isFinite(section.order), String(section.order))
  check('文本惰性求值且含任务书', typeof section.text === 'function' && section.text().includes('写 README'), typeof section.text)

  // 2) 重复锁定：先撤旧的
  lockBrief({ agents, sessionId: 'S1', text: '第二次内容' })
  check('重复锁定会先 dispose 旧的', calls.disposed === 1, String(calls.disposed))
  check('仍然只有一个活跃锁', lockedSessions().join(',') === 'S1', lockedSessions().join(','))

  // 3) 解锁
  unlockBrief({ sessionId: 'S1' })
  check('解锁会 dispose', calls.disposed === 2, String(calls.disposed))
  check('解锁后没有活跃锁', lockedSessions().length === 0)
}

// 4) 边界
{
  const { agent } = makeAgent()
  check('缺 sessionId 被拒', lockBrief({ agents: { get: () => agent }, sessionId: '', text: 'x' }).ok === false)
  check('空任务书被拒', lockBrief({ agents: { get: () => agent }, sessionId: 'S1', text: '   ' }).ok === false)
  check('会话不存在被拒', lockBrief({ agents: { get: () => undefined }, sessionId: 'X', text: 'x' }).ok === false)
  const noCtx = lockBrief({ agents: { get: () => ({}) }, sessionId: 'Y', text: 'x' })
  check('会话没有 systemPrompt 被拒', noCtx.ok === false && String(noCtx.error).includes('systemPrompt'), noCtx.error)
}

// 5) 另存文件（假的 fs，不真写盘）
{
  const written = []
  const result = await saveBrief({
    cwd: 'D:\\work',
    text: '## 任务书',
    writeFileImpl: async (file, body) => { written.push([file, body]) },
    mkdirImpl: async () => undefined,
    joinImpl: (...parts) => parts.join('/'),
  })
  check('另存返回相对路径', result.ok === true && result.file === '.prompt-sculpt/任务书.md', JSON.stringify(result))
  check('写入路径在 .prompt-sculpt 下', written[0]?.[0] === 'D:\\work/.prompt-sculpt/任务书.md', written[0]?.[0])
  check('内容带换行收尾', String(written[0]?.[1]).endsWith('\n'), JSON.stringify(written[0]?.[1]))
  check('空内容被拒', (await saveBrief({ cwd: 'D:\\work', text: '  ' })).ok === false)
  check('没有 cwd 被拒', (await saveBrief({ cwd: '', text: 'x' })).ok === false)
}

console.log('')
if (failures.length) { console.log(`❌ 锁定冒烟失败 ${failures.length} 项：${failures.join(' / ')}`); process.exit(1) }
console.log('✅ 锁定冒烟通过：注册/撤销/边界/另存')
