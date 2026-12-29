import { randomUUID } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import { stripInvisibleChars } from './config.js'
import type { DshModelOption, LlmUsageRecord, PromptOptimizeInput } from './types.js'

interface DshLlmServiceLike {
  listProviders?: () => unknown
  listConfigurableProviders?: () => unknown
  listModels?: (providerId?: string) => unknown
  complete?: (opts: {
    system?: string
    prompt?: string
    provider?: string
    model?: string
    maxTokens?: number
    signal?: AbortSignal
  }) => Promise<unknown>
  stream?: (opts: {
    provider: string
    model: string
    system?: string
    messages: Array<{ role: string; content: Array<{ type: 'text'; text: string }> }>
    maxTokens?: number
    signal?: AbortSignal
  }) => AsyncIterable<{
    type?: string
    text?: string
    usage?: {
      inputTokens?: number
      outputTokens?: number
      promptTokens?: number
      completionTokens?: number
      prompt_tokens?: number
      completion_tokens?: number
    }
    inputTokens?: number
    outputTokens?: number
    promptTokens?: number
    completionTokens?: number
    prompt_tokens?: number
    completion_tokens?: number
  }>
}

/**
 * Rough CJK + Latin token estimator used only when a provider does not report exact usage.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0
  let cjk = 0
  let other = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff00 && code <= 0xffef)
    ) {
      cjk += 1
    } else {
      other += 1
    }
  }
  return Math.max(1, Math.ceil(cjk * 1.15 + other / 3.8))
}

export function readDefaultDshModel(ctx: Context | null | undefined): DshModelOption | null {
  if (!ctx) return null
  try {
    const getFn = (ctx as unknown as { get?: (k: string) => unknown }).get
    if (typeof getFn !== 'function') return null
    const dm = getFn.call(ctx, 'agentDefaultModel') as
      | {
          currentSelection?: () => { provider?: string; model?: string } | undefined
          current?: () => { provider?: string; model?: string } | undefined
          provider?: string
          model?: string
        }
      | undefined
    const cur =
      typeof dm?.currentSelection === 'function'
        ? dm.currentSelection()
        : typeof dm?.current === 'function'
          ? dm.current()
          : dm
    if (cur?.provider && cur?.model) {
      return { provider: String(cur.provider).trim(), model: String(cur.model).trim() }
    }
  } catch {
    // Ignore incompatible host service shapes
  }
  return null
}

function getLlmService(ctx: Context | null | undefined): DshLlmServiceLike | null {
  if (!ctx) return null
  try {
    const getFn = (ctx as unknown as { get?: (k: string) => unknown }).get
    if (typeof getFn !== 'function') return null
    return (getFn.call(ctx, 'llm') as DshLlmServiceLike | undefined) ?? null
  } catch {
    return null
  }
}

export async function discoverDshModels(
  ctx: Context | null | undefined,
  extraRoutes: readonly DshModelOption[] = [],
): Promise<DshModelOption[]> {
  const map = new Map<string, DshModelOption>()
  const add = (provider: unknown, model: unknown, label?: unknown): void => {
    const p = typeof provider === 'string' ? provider.trim() : ''
    const m = typeof model === 'string' ? model.trim() : ''
    if (!p || !m) return
    const key = `${p}::${m}`
    if (!map.has(key)) {
      const lbl = typeof label === 'string' && label.trim() ? label.trim() : undefined
      map.set(key, { provider: p, model: m, ...(lbl ? { label: lbl } : {}) })
    }
  }

  const dm = readDefaultDshModel(ctx)
  if (dm) add(dm.provider, dm.model, `${dm.model} (DSH 默认)`)
  for (const r of extraRoutes) add(r.provider, r.model, r.label)

  const llm = getLlmService(ctx)
  if (llm) {
    const providerIds = new Set<string>()
    const collectProviders = async (fn: (() => unknown) | undefined): Promise<void> => {
      if (typeof fn !== 'function') return
      try {
        const res = await Promise.resolve(fn.call(llm))
        if (!Array.isArray(res)) return
        for (const item of res) {
          if (typeof item === 'string' && item.trim()) {
            providerIds.add(item.trim())
          } else if (item && typeof item === 'object') {
            const obj = item as { id?: unknown; name?: unknown; provider?: unknown; models?: unknown }
            const pid =
              typeof obj.id === 'string'
                ? obj.id.trim()
                : typeof obj.provider === 'string'
                  ? obj.provider.trim()
                  : typeof obj.name === 'string'
                    ? obj.name.trim()
                    : ''
            if (pid) {
              providerIds.add(pid)
              if (Array.isArray(obj.models)) {
                for (const mod of obj.models) {
                  if (typeof mod === 'string') add(pid, mod)
                  else if (mod && typeof mod === 'object') {
                    const mo = mod as { id?: unknown; model?: unknown; name?: unknown; label?: unknown }
                    add(pid, mo.id ?? mo.model, mo.label ?? mo.name)
                  }
                }
              }
            }
          }
        }
      } catch {
        // Ignore provider enumeration failure
      }
    }

    await collectProviders(llm.listProviders)
    await collectProviders(llm.listConfigurableProviders)

    if (typeof llm.listModels === 'function') {
      const targets = providerIds.size > 0 ? [...providerIds].slice(0, 12) : [undefined]
      await Promise.all(
        targets.map(async pid => {
          try {
            const res = await Promise.resolve(llm.listModels!(pid))
            if (!Array.isArray(res)) return
            for (const item of res) {
              if (typeof item === 'string') {
                if (pid) add(pid, item)
              } else if (item && typeof item === 'object') {
                const mo = item as { provider?: unknown; id?: unknown; model?: unknown; name?: unknown; label?: unknown }
                add(mo.provider ?? pid ?? 'host', mo.id ?? mo.model, mo.label ?? mo.name)
              }
            }
          } catch {
            // Isolate provider failure
          }
        }),
      )
    }
  }

  return [...map.values()].slice(0, 80)
}

function buildOptimizerPrompts(input: PromptOptimizeInput): { system: string; user: string } {
  const isVideo = input.target === 'video'
  const style = input.style ?? 'zh-cinematic'
  const langRule =
    style === 'en-pro'
      ? 'Output ONLY the final optimized English prompt (1 compact paragraph, 50-110 words). No explanations, no quotes, no markdown.'
      : style === 'refine'
        ? '保持用户输入的核心意思与原有语言，仅补全缺失的构图、光影、质感或运镜细节，只输出最终提示词本身，不要任何解释、引号或 Markdown。'
        : '输出一段紧凑、电影感强、可直接用于生成模型的中文提示词（80-160字），只输出最终提示词本身，不要任何前后解释、编号、引号或 Markdown。'

  const domainRule = isVideo
    ? `你是专业 AI 视频导演提示词专家，适配 Agnes Video 2.5 模型（支持文生视频、首尾帧、多图音参考）。
请将用户简短描述扩写为画面感极强的单镜头描述，自然融入：主体与动作轨迹、场景环境与氛围、镜头语言（如推拉摇移/景别/景深）、光影色调与细节质感。
如果原提示词包含 <Picture 1>、<Audio 1> 等参考标记，务必原样保留。`
    : `你是专业 AI 视觉与摄影提示词专家，适配 Agnes Image 2.5 模型（支持文生图与图生图编辑）。
请将用户简短描述扩写为细节饱满的静态画面描述，自然融入：主体细节、构图视角、环境背景、光影与材质质感、色彩风格。
如果是图生图编辑指令，请清晰指出需要保留与修改的元素。`

  const ctxBits: string[] = []
  if (input.mode) ctxBits.push(`模式: ${input.mode}`)
  if (input.aspectRatio) ctxBits.push(`画幅: ${input.aspectRatio}`)
  if (isVideo && input.seconds) ctxBits.push(`时长: ${input.seconds}秒`)

  const user = `${ctxBits.length ? `[参数参考：${ctxBits.join('，')}]\n` : ''}原始提示词：\n${input.prompt}`
  return { system: `${domainRule}\n${langRule}`, user }
}

export class DshPromptOptimizer {
  private ctx: Context | null

  constructor(ctx?: Context | null) {
    this.ctx = ctx ?? null
  }

  setContext(ctx: Context | null): void {
    this.ctx = ctx
  }

  isAvailable(): boolean {
    return getLlmService(this.ctx) !== null
  }

  async listModels(extraRoutes: readonly DshModelOption[] = []): Promise<{
    available: boolean
    defaultModel: DshModelOption | null
    models: DshModelOption[]
  }> {
    const defaultModel = readDefaultDshModel(this.ctx)
    const models = await discoverDshModels(this.ctx, extraRoutes)
    return {
      available: this.isAvailable(),
      defaultModel,
      models,
    }
  }

  async optimizePrompt(
    input: PromptOptimizeInput,
    fallbackRoute?: { provider?: string; model?: string },
    signal?: AbortSignal,
  ): Promise<{ optimizedPrompt: string; usage: LlmUsageRecord }> {
    const cleanPrompt = stripInvisibleChars(String(input.prompt ?? ''))
    if (!cleanPrompt) {
      throw new Error('请先输入一段原始提示词再优化')
    }

    const llm = getLlmService(this.ctx)
    if (!llm) {
      throw new Error('当前环境未检测到 DSH 模型服务（请在 DeepSeek Harness 内打开插件，并先在 DSH 中配置好至少一个大模型）')
    }

    const explicitProvider = input.provider?.trim() || fallbackRoute?.provider?.trim() || ''
    const explicitModel = input.model?.trim() || fallbackRoute?.model?.trim() || ''
    const route: DshModelOption | null =
      explicitProvider && explicitModel
        ? { provider: explicitProvider, model: explicitModel }
        : readDefaultDshModel(this.ctx) ?? (await discoverDshModels(this.ctx))[0] ?? null

    const { system, user } = buildOptimizerPrompts({ ...input, prompt: cleanPrompt })
    const maxTokens = 400

    let text = ''
    let exactIn: number | undefined
    let exactOut: number | undefined
    let usedProvider = route?.provider ?? 'dsh'
    let usedModel = route?.model ?? 'default'

    if (typeof llm.stream === 'function' && route) {
      for await (const chunk of llm.stream({
        provider: route.provider,
        model: route.model,
        system,
        messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
        maxTokens,
        signal,
      })) {
        if (signal?.aborted) throw new Error('已取消优化')
        if (!chunk) continue
        if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
          text += chunk.text
        } else if (typeof chunk.text === 'string' && !chunk.type) {
          text += chunk.text
        }
        const u = chunk.usage ?? chunk
        const cIn = u.inputTokens ?? u.promptTokens ?? u.prompt_tokens
        const cOut = u.outputTokens ?? u.completionTokens ?? u.completion_tokens
        if (typeof cIn === 'number' && cIn >= 0) exactIn = cIn
        if (typeof cOut === 'number' && cOut >= 0) exactOut = cOut
      }
    } else if (typeof llm.complete === 'function') {
      const res = await llm.complete({
        system,
        prompt: user,
        provider: route?.provider,
        model: route?.model,
        maxTokens,
        signal,
      })
      if (typeof res === 'string') {
        text = res
      } else if (res && typeof res === 'object') {
        const obj = res as {
          text?: unknown
          content?: unknown
          model?: unknown
          provider?: unknown
          usage?: {
            inputTokens?: number
            outputTokens?: number
            promptTokens?: number
            completionTokens?: number
            prompt_tokens?: number
            completion_tokens?: number
          }
        }
        if (typeof obj.text === 'string') text = obj.text
        else if (typeof obj.content === 'string') text = obj.content
        if (typeof obj.provider === 'string' && obj.provider.trim()) usedProvider = obj.provider.trim()
        if (typeof obj.model === 'string' && obj.model.trim()) usedModel = obj.model.trim()
        if (obj.usage) {
          exactIn = obj.usage.inputTokens ?? obj.usage.promptTokens ?? obj.usage.prompt_tokens
          exactOut = obj.usage.outputTokens ?? obj.usage.completionTokens ?? obj.usage.completion_tokens
        }
      }
    } else {
      throw new Error('DSH 尚未配置默认可用模型，请先在 DSH 模型设置中启用一个模型')
    }

    const optimizedPrompt = stripInvisibleChars(text).replace(/^["'“”「」`]+|["'“”「」`]+$/g, '').trim()
    if (!optimizedPrompt) {
      throw new Error('模型未返回有效提示词内容，请重试或切换其他 DSH 模型')
    }

    const hasExact = typeof exactIn === 'number' && typeof exactOut === 'number'
    const inputTokens = hasExact ? exactIn! : estimateTokens(system) + estimateTokens(user)
    const outputTokens = hasExact ? exactOut! : estimateTokens(optimizedPrompt)

    const usage: LlmUsageRecord = {
      id: randomUUID(),
      timestamp: Date.now(),
      target: input.target,
      provider: usedProvider,
      model: usedModel,
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
      estimated: !hasExact,
      promptPreview: cleanPrompt.slice(0, 60),
    }

    return { optimizedPrompt, usage }
  }
}
