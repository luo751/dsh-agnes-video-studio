import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import { AgnesClient } from './agnes-client.js'
import { ConfigManager } from './config.js'
import { DshPromptOptimizer } from './dsh-llm.js'
import { AgnesJobQueue } from './queue.js'
import { probeFfmpegAvailable, StudioStore } from './store.js'
import type { StudioSettings } from './types.js'
import { AgnesWebUiServer } from './webui.js'

export const name = 'dsh-agnes-video-studio'

export {
  AgnesApiError,
  AgnesClient,
  validateAndBuildImagePayload,
  validateAndBuildVideoPayload,
} from './agnes-client.js'
export {
  AGNES_REGION_URLS,
  ConfigManager,
  createDefaultSettings,
  DEFAULT_IMAGE_MODEL,
  DEFAULT_VIDEO_MODEL,
  maskApiKey,
  normalizeBaseUrl,
  resolveBaseUrl,
  resolveDefaultDataDir,
  resolveDefaultOutputDir,
  stripInvisibleChars,
  validateOutputDir,
} from './config.js'
export { atomicWriteFileSync } from './fs-utils.js'
export { discoverDshModels, DshPromptOptimizer, estimateTokens, readDefaultDshModel } from './dsh-llm.js'
export { buildFallbackSearchQuery, isDshWebSearchAvailable, lookupVisualReference } from './web-lookup.js'
export { AgnesJobQueue } from './queue.js'
export {
  assertPathInsideRoots,
  assertSafeMediaFile,
  getMimeType,
  isAllowedMediaExt,
  isPathInside,
  MediaAccessError,
  probeFfmpegAvailable,
  StudioStore,
} from './store.js'
export { AgnesWebUiServer } from './webui.js'
export type * from './types.js'

export interface StudioRuntime {
  config: ConfigManager
  store: StudioStore
  client: AgnesClient
  queue: AgnesJobQueue
  optimizer: DshPromptOptimizer
  webUi: AgnesWebUiServer
  dispose: () => Promise<void>
}

export function createStudioRuntime(options?: {
  ctx?: Context | null
  dataDir?: string
  initialConfig?: Partial<StudioSettings>
  fetchImpl?: typeof fetch
}): StudioRuntime {
  const config = new ConfigManager({ dataDir: options?.dataDir, initial: options?.initialConfig })
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)
  const client = new AgnesClient(options?.fetchImpl)
  const queue = new AgnesJobQueue(config, store, client)
  const optimizer = new DshPromptOptimizer(options?.ctx ?? null, options?.fetchImpl)

  let ffmpegAvailable = false
  void probeFfmpegAvailable().then(ok => {
    ffmpegAvailable = ok
  })

  const webUi = new AgnesWebUiServer({
    config,
    store,
    client,
    queue,
    optimizer,
    isFfmpegAvailable: () => ffmpegAvailable,
  })

  queue.resumePendingTasks()

  return {
    config,
    store,
    client,
    queue,
    optimizer,
    webUi,
    dispose: async () => {
      optimizer.setContext(null)
      queue.dispose()
      store.dispose()
      await webUi.stop()
    },
  }
}

interface DshWebServerLike {
  register(opts: {
    kind: 'prefix'
    path: string
    auth?: 'required'
    handler: (req: IncomingMessage, res: ServerResponse) => void
  }): () => void
}

interface DshConnectionLike {
  requestRejection?: (req: IncomingMessage) => number | undefined | null
  admit?: (...args: unknown[]) => unknown
}

/**
 * Cordis plugin entry point for DeepSeek Harness (DSH 0.1.x–0.4.0+).
 *
 * Strictly 0-token design:
 * - Registers NO LLM tools
 * - Registers NO systemPrompt sections or context injectors
 * - Mounts ONLY the local HTTP/SSE/Range workbench at `/dsh-agnes-video-studio`,
 *   embedded into the plugin's own Settings tab via `src/client.js`.
 */
export async function apply(ctx: Context, rawConfig?: Partial<StudioSettings>): Promise<void> {
  const runtime = createStudioRuntime({ ctx, initialConfig: rawConfig })

  try {
    ;(ctx as unknown as { inject: (deps: string[], cb: (subCtx: Context) => void) => void }).inject(
      ['webServer'],
      subCtx => {
        try {
          const checkRejected = (req: IncomingMessage, res: ServerResponse): boolean => {
            try {
              const conn =
                typeof (subCtx as unknown as { get?: (k: string) => unknown }).get === 'function'
                  ? ((subCtx as unknown as { get: (k: string) => unknown }).get('connection') as DshConnectionLike | undefined)
                  : undefined
              if (!conn || typeof conn.requestRejection !== 'function') return false
              const code = conn.requestRejection(req)
              if (!code) return false
              res.statusCode = code
              res.end()
              return true
            } catch {
              return false
            }
          }

          const routeHandler = (req: IncomingMessage, res: ServerResponse): void => {
            if (checkRejected(req, res)) return
            void runtime.webUi.handleRequest(req, res, '/dsh-agnes-video-studio').catch(() => {
              if (!res.headersSent) {
                res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
              }
              res.end(JSON.stringify({ error: '操作暂时没成功，请稍后再试' }))
            })
          }

          const conn =
            typeof (subCtx as unknown as { get?: (k: string) => unknown }).get === 'function'
              ? ((subCtx as unknown as { get: (k: string) => unknown }).get('connection') as DshConnectionLike | undefined)
              : undefined
          const platformAuth = Boolean(
            conn && typeof conn.requestRejection !== 'function' && typeof conn.admit === 'function',
          )

          const webServer = (subCtx as unknown as { webServer?: DshWebServerLike }).webServer
          if (!webServer || typeof webServer.register !== 'function') return

          const offPrefix = webServer.register({
            kind: 'prefix',
            path: '/dsh-agnes-video-studio',
            ...(platformAuth ? { auth: 'required' as const } : {}),
            handler: routeHandler,
          })

          subCtx.effect(() => () => {
            try {
              offPrefix()
            } catch {
              /* ignore */
            }
          })
        } catch {
          // webServer mount failure must never crash host startup
        }
      },
    )
  } catch {
    // ignore if host does not support webServer injection
  }

  if (runtime.config.getSettings().standalone) {
    await runtime.webUi.start()
  }

  ctx.effect(() => () => {
    void runtime.dispose()
  })
}

export async function startStandaloneServer(port?: number): Promise<{ url: string; runtime: StudioRuntime }> {
  const runtime = createStudioRuntime({ initialConfig: { standalone: true } })
  const url = await runtime.webUi.start(port)
  console.log(`[dsh-agnes-video-studio] Standalone workbench running at ${url}`)
  return { url, runtime }
}
