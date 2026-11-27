/**
 * 宿主半：把聚合层挂到一个同源 HTTP 路由上，供悬浮窗读取环境与记忆。
 *
 * 写法参照本机插件 dsh-life-planner：`ctx.inject(['webServer','connection'])` +
 * `webServer.register({kind:'prefix'})` + `connection.requestRejection()` 鉴权。
 *
 * 边界：只读（不写文件、不改记忆）、失败降级为空结果、开关由客户端逐项传。
 */

import { homedir } from 'node:os'
import { join } from 'node:path'

import { API_PREFIX, createHandler } from './接口.js'
import { appendMemory } from './记忆写入.js'
import { deleteMemory, listMemories } from './记忆管理.js'
import { advise, polishFull, polishPatch } from './模型润色.js'
import { generateOptions } from './选项生成.js'
import { lockBrief, saveBrief, unlockBrief } from './任务书锁定.js'

const HOME = process.env.DSH_HOME || join(homedir(), '.dsh')
const MEMORY_DIR = join(HOME, 'memories')

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  // webServer / connection 可能在 apply 时还没就绪；声明依赖让 Cordis 稍后重新进入
  ctx.inject(['webServer', 'connection'], (webCtx) => {
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'prefix',
      path: API_PREFIX,
      handler: createHandler({
        connection: webCtx.connection,
        memoryDir: MEMORY_DIR,
        // 唯一写入口：追加一条记忆（S2 例外，客户端必须经用户点确认才会调用）
        append: (request) => appendMemory({ ...request, memoryDir: MEMORY_DIR }),
        listMemories: (request) => listMemories({ ...request, memoryDir: MEMORY_DIR }),
        deleteMemory: (request) => deleteMemory({ ...request, memoryDir: MEMORY_DIR }),
        // 锁定任务书：注册到该会话的 systemPrompt 作用域（每步重申）
        lockBrief: (request) => lockBrief({ ...request, agents: webCtx.get?.('agents') }),
        unlockBrief: (request) => unlockBrief(request),
        saveBrief: (request) => saveBrief(request),
        // 模型润色：只在用户点「润色」时被调用；模型跟随设置里的默认选择
        // 统一用设置里的默认模型，界面上不再让用户选
        generateOptions: async (request) => {
          const selection = webCtx.get?.('agentDefaultModel')?.currentSelection?.() ?? {}
          return generateOptions({
            ...request,
            provider: selection.provider,
            model: selection.model,
            llm: webCtx.get?.('llm'),
          })
        },
        polishPatch: async (request) => {
          const selection = webCtx.get?.('agentDefaultModel')?.currentSelection?.() ?? {}
          return polishPatch({
            ...request,
            provider: request.provider || selection.provider,
            model: request.model || selection.model,
            llm: webCtx.get?.('llm'),
          })
        },
        polishFull: async (request) => {
          const selection = webCtx.get?.('agentDefaultModel')?.currentSelection?.() ?? {}
          return polishFull({
            ...request,
            provider: request.provider || selection.provider,
            model: request.model || selection.model,
            llm: webCtx.get?.('llm'),
          })
        },
        advise: async (request) => {
          const selection = webCtx.get?.('agentDefaultModel')?.currentSelection?.() ?? {}
          return advise({
            ...request,
            provider: request.provider || selection.provider,
            model: request.model || selection.model,
            llm: webCtx.get?.('llm'),
          })
        },
        /**
         * sessionId → 会话工作目录。两处接口都是宿主 Service：
         *   agents.get(id) → Agent，workingDirectory.get(session) → 目录
         * Agent 上承载当前 Session 的属性名按 `session` 取，取不到就退回 Agent 本身。
         */
        resolveCwd: (sessionId) => {
          const agents = webCtx.get?.('agents')
          const agent = agents?.get?.(sessionId)
          if (!agent) return undefined
          const session = agent.session ?? agent
          const workingDirectory = webCtx.get?.('workingDirectory')
          return workingDirectory?.get?.(session) ?? undefined
        },
      }),
    }))
  })
}
