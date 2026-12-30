import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import path from 'node:path'
import type { AgnesClient } from './agnes-client.js'
import type { ConfigManager } from './config.js'
import { DshPromptOptimizer } from './dsh-llm.js'
import type { AgnesJobQueue } from './queue.js'
import { getMimeType, MediaAccessError, type StudioStore } from './store.js'
import type { ImageGenerationInput, PromptOptimizeInput, SsePayload, VideoGenerationInput } from './types.js'
import { renderWebUiHtml } from './webui-page.js'

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  if (res.headersSent) return
  const body = JSON.stringify(data)
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

function readJsonBody<T = Record<string, unknown>>(req: IncomingMessage, maxBytes = 256 * 1024): Promise<T> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let total = 0
    req.on('data', (chunk: Buffer) => {
      total += chunk.length
      if (total > maxBytes) {
        req.destroy()
        reject(new Error(`请求体过大（上限 ${Math.round(maxBytes / 1024 / 1024)}MB）`))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim()
      if (!raw) {
        resolve({} as T)
        return
      }
      try {
        resolve(JSON.parse(raw) as T)
      } catch {
        reject(new Error('请求体不是合法 JSON'))
      }
    })
    req.on('error', err => reject(err))
  })
}

function pipeFileStreamSafely(
  req: IncomingMessage,
  res: ServerResponse,
  filePath: string,
  options?: { start: number; end: number },
): void {
  const stream = options ? fs.createReadStream(filePath, options) : fs.createReadStream(filePath)
  const cleanup = (): void => {
    if (!stream.destroyed) {
      stream.destroy()
    }
  }
  req.once('aborted', cleanup)
  res.once('close', cleanup)
  stream.once('error', err => {
    cleanup()
    if (!res.headersSent) {
      sendJson(res, 500, { error: `读取媒体文件失败：${err.message}` })
    } else if (!res.writableEnded) {
      res.destroy()
    }
  })
  stream.pipe(res)
}

function streamFileWithRange(req: IncomingMessage, res: ServerResponse, filePath: string): void {
  const stat = fs.statSync(filePath)
  const fileSize = stat.size
  const mime = getMimeType(filePath)
  const range = req.headers.range

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
    if (!match || fileSize === 0) {
      res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` })
      res.end()
      return
    }
    const start = match[1] ? Number.parseInt(match[1], 10) : 0
    const end = match[2] ? Math.min(fileSize - 1, Number.parseInt(match[2], 10)) : fileSize - 1
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= fileSize) {
      res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` })
      res.end()
      return
    }
    const chunkSize = end - start + 1
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(chunkSize),
      'Content-Type': mime,
      'Cache-Control': 'private, max-age=3600',
    })
    pipeFileStreamSafely(req, res, filePath, { start, end })
    return
  }

  res.writeHead(200, {
    'Accept-Ranges': 'bytes',
    'Content-Length': String(fileSize),
    'Content-Type': mime,
    'Cache-Control': 'private, max-age=3600',
  })
  pipeFileStreamSafely(req, res, filePath)
}

function openFileInExplorer(filePath: string): void {
  const resolved = path.resolve(filePath)
  if (process.platform === 'win32') {
    const child = spawn('explorer.exe', [`/select,${resolved}`], { detached: true, stdio: 'ignore' })
    child.unref()
  } else if (process.platform === 'darwin') {
    const child = spawn('open', ['-R', resolved], { detached: true, stdio: 'ignore' })
    child.unref()
  } else {
    const child = spawn('xdg-open', [path.dirname(resolved)], { detached: true, stdio: 'ignore' })
    child.unref()
  }
}

export class AgnesWebUiServer {
  private readonly config: ConfigManager
  private readonly store: StudioStore
  private readonly client: AgnesClient
  private readonly queue: AgnesJobQueue
  private readonly optimizer: DshPromptOptimizer
  private readonly isFfmpegAvailable: () => boolean

  private server: Server | null = null
  private sockets = new Set<Socket>()
  private sseClients = new Set<ServerResponse>()
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private unsubscribeQueue: (() => void) | null = null

  constructor(deps: {
    config: ConfigManager
    store: StudioStore
    client: AgnesClient
    queue: AgnesJobQueue
    optimizer?: DshPromptOptimizer
    isFfmpegAvailable: () => boolean
  }) {
    this.config = deps.config
    this.store = deps.store
    this.client = deps.client
    this.queue = deps.queue
    this.optimizer = deps.optimizer ?? new DshPromptOptimizer(null)
    this.isFfmpegAvailable = deps.isFfmpegAvailable

    this.unsubscribeQueue = this.queue.subscribe(ev => this.broadcastSse(ev))
    this.heartbeatTimer = setInterval(() => {
      this.broadcastSse({ type: 'ping' })
    }, 25_000)
    this.heartbeatTimer.unref?.()
  }

  private broadcastSse(payload: SsePayload): void {
    if (this.sseClients.size === 0) return
    const frame = `event: ${payload.type}\ndata: ${JSON.stringify(payload.data ?? {})}\n\n`
    for (const res of this.sseClients) {
      try {
        res.write(frame)
      } catch {
        this.sseClients.delete(res)
      }
    }
  }

  async start(port?: number, host = '127.0.0.1'): Promise<string> {
    if (this.server) {
      const addr = this.server.address() as AddressInfo | null
      return `http://${host}:${addr?.port ?? port ?? 18923}/`
    }
    const listenPort = port ?? this.config.getSettings().standalonePort
    const srv = createServer((req, res) => {
      void this.handleRequest(req, res, '').catch(err => {
        const msg = err instanceof Error ? err.message : String(err)
        sendJson(res, 500, { error: msg })
      })
    })
    srv.on('connection', socket => {
      this.sockets.add(socket)
      socket.on('close', () => this.sockets.delete(socket))
    })

    await new Promise<void>((resolve, reject) => {
      srv.once('error', reject)
      srv.listen(listenPort, host, () => {
        srv.off('error', reject)
        resolve()
      })
    })

    this.server = srv
    const addr = srv.address() as AddressInfo
    return `http://${host}:${addr.port}/`
  }

  async stop(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
    if (this.unsubscribeQueue) {
      this.unsubscribeQueue()
      this.unsubscribeQueue = null
    }
    for (const res of this.sseClients) {
      try {
        res.end()
      } catch {
        // ignore
      }
    }
    this.sseClients.clear()

    if (this.server) {
      const srv = this.server
      this.server = null
      for (const s of this.sockets) {
        try {
          s.destroy()
        } catch {
          // ignore
        }
      }
      this.sockets.clear()
      await new Promise<void>(resolve => srv.close(() => resolve()))
    }
  }

  async handleRequest(req: IncomingMessage, res: ServerResponse, mountPrefix = ''): Promise<void> {
    const method = (req.method ?? 'GET').toUpperCase()
    const parsedUrl = new URL(req.url ?? '/', 'http://localhost')
    let relPath = parsedUrl.pathname

    if (mountPrefix) {
      const normalizedPrefix = mountPrefix.replace(/\/+$/, '')
      const idx = relPath.indexOf(normalizedPrefix)
      if (idx >= 0) {
        relPath = relPath.slice(idx + normalizedPrefix.length) || '/'
      }
    }
    if (!relPath.startsWith('/')) relPath = `/${relPath}`

    try {
      // 1. Main Single-Page HTML
      if (method === 'GET' && (relPath === '/' || relPath === '/index.html')) {
        const html = renderWebUiHtml()
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        })
        res.end(html)
        return
      }

      // 2. Full state snapshot
      if (method === 'GET' && relPath === '/api/state') {
        const usage = this.store.getLlmUsageSummary()
        const settings = this.config.toPublicSettings(this.isFfmpegAvailable())
        const extraRoutes = [
          ...(settings.optimizerProvider && settings.optimizerModel
            ? [{ provider: settings.optimizerProvider, model: settings.optimizerModel }]
            : []),
          ...usage.byModel.map(m => ({ provider: m.provider, model: m.model })),
        ]
        const llmModels = await this.optimizer.listModels(extraRoutes)
        sendJson(res, 200, {
          settings,
          tasks: this.store.listTasks(),
          images: this.store.listImages(),
          imageJobs: this.queue.listImageJobs(),
          characters: this.store.listCharacters(),
          llm: llmModels,
          usage,
        })
        return
      }

      // 3. Real-time SSE events
      if (method === 'GET' && relPath === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        })
        res.write('event: ping\ndata: {}\n\n')
        this.sseClients.add(res)
        req.on('close', () => {
          this.sseClients.delete(res)
        })
        return
      }

      // 4. Settings update
      if (method === 'POST' && relPath === '/api/settings') {
        const body = await readJsonBody<Record<string, unknown>>(req)
        this.config.updateSettings({
          region: body.region as 'cn' | 'global' | 'custom' | undefined,
          customBaseUrl: typeof body.customBaseUrl === 'string' ? body.customBaseUrl : undefined,
          outputDir: typeof body.outputDir === 'string' ? body.outputDir : undefined,
          defaultModel: typeof body.defaultModel === 'string' ? body.defaultModel : undefined,
          defaultImageModel: typeof body.defaultImageModel === 'string' ? body.defaultImageModel : undefined,
          defaultSeconds: typeof body.defaultSeconds === 'number' ? body.defaultSeconds : undefined,
          defaultAspectRatio: body.defaultAspectRatio as '16:9' | '9:16' | '1:1' | '4:3' | '3:4' | undefined,
          rpmIntervalMs: typeof body.rpmIntervalMs === 'number' ? body.rpmIntervalMs : undefined,
          pollIntervalMs: typeof body.pollIntervalMs === 'number' ? body.pollIntervalMs : undefined,
          maxRetries: typeof body.maxRetries === 'number' ? body.maxRetries : undefined,
          queueFullMaxRetries: typeof body.queueFullMaxRetries === 'number' ? body.queueFullMaxRetries : undefined,
          imageMaxConcurrency: typeof body.imageMaxConcurrency === 'number' ? body.imageMaxConcurrency : undefined,
          webSearchSources: Array.isArray(body.webSearchSources)
            ? (body.webSearchSources as ('dsh' | 'moegirl' | 'bing' | 'wikipedia')[])
            : undefined,
          optimizerProvider: typeof body.optimizerProvider === 'string' ? body.optimizerProvider : undefined,
          optimizerModel: typeof body.optimizerModel === 'string' ? body.optimizerModel : undefined,
        })
        const pub = this.config.toPublicSettings(this.isFfmpegAvailable())
        this.broadcastSse({ type: 'settings:updated', data: pub })
        sendJson(res, 200, { settings: pub })
        return
      }

      // 5. Multi-Key Pool management
      if (method === 'POST' && relPath === '/api/keys') {
        const body = await readJsonBody<{ key?: string; label?: string }>(req)
        const added = this.config.addKey(body.key ?? '', body.label)
        const pub = this.config.toPublicSettings(this.isFfmpegAvailable())
        this.broadcastSse({ type: 'settings:updated', data: pub })
        sendJson(res, 200, { id: added.id, settings: pub })
        return
      }

      if (method === 'POST' && relPath === '/api/keys/test') {
        const body = await readJsonBody<{ keyId?: string; rawKey?: string }>(req)
        const apiKey = body.rawKey?.trim()
          || (body.keyId ? this.config.getKeyById(body.keyId)?.key : this.config.getActiveKeys()[0]?.key)
        if (!apiKey) {
          sendJson(res, 400, { ok: false, message: '请先添加或输入一个 API Key 再测试' })
          return
        }
        const probe = await this.client.testConnection(this.config.getEffectiveBaseUrl(), apiKey)
        sendJson(res, 200, probe)
        return
      }

      const keyToggleMatch = /^\/api\/keys\/([^/]+)\/toggle$/.exec(relPath)
      if (method === 'POST' && keyToggleMatch?.[1]) {
        const body = await readJsonBody<{ enabled?: boolean }>(req)
        this.config.toggleKey(decodeURIComponent(keyToggleMatch[1]), body.enabled !== false)
        const pub = this.config.toPublicSettings(this.isFfmpegAvailable())
        this.broadcastSse({ type: 'settings:updated', data: pub })
        sendJson(res, 200, { settings: pub })
        return
      }

      const keyDeleteMatch = /^\/api\/keys\/([^/]+)$/.exec(relPath)
      if (method === 'DELETE' && keyDeleteMatch?.[1]) {
        this.config.removeKey(decodeURIComponent(keyDeleteMatch[1]))
        const pub = this.config.toPublicSettings(this.isFfmpegAvailable())
        this.broadcastSse({ type: 'settings:updated', data: pub })
        sendJson(res, 200, { settings: pub })
        return
      }

      // 6. Local Reference Image/Audio Upload
      if (method === 'POST' && relPath === '/api/upload') {
        const body = await readJsonBody<{ dataUri?: string; kind?: 'image' | 'audio'; name?: string }>(
          req,
          30 * 1024 * 1024,
        )
        const kind = body.kind === 'audio' ? 'audio' : 'image'
        const saved = this.store.saveUploadedBase64(body.dataUri ?? '', kind, body.name)
        sendJson(res, 200, {
          localFilePath: saved.fullPath,
          fileName: saved.fileName,
          mime: saved.mime,
          size: saved.size,
        })
        return
      }

      // 6.5. Orphan Cache Cleanup
      if (method === 'POST' && relPath === '/api/cache/cleanup') {
        const result = this.store.cleanupOrphanCacheFiles(this.queue.getActiveImageJobRefPaths())
        sendJson(res, 200, result)
        return
      }

      // 7. Video Tasks
      if (method === 'POST' && relPath === '/api/tasks') {
        const body = await readJsonBody<VideoGenerationInput>(req, 30 * 1024 * 1024)
        const task = this.queue.enqueueVideo(body)
        sendJson(res, 201, { task })
        return
      }

      const taskActionMatch = /^\/api\/tasks\/([^/]+)\/(cancel|retry|favorite|extract-tail|open-folder)$/.exec(relPath)
      if (method === 'POST' && taskActionMatch?.[1] && taskActionMatch[2]) {
        const taskId = decodeURIComponent(taskActionMatch[1])
        const action = taskActionMatch[2]
        if (action === 'cancel') {
          const task = this.queue.cancelTask(taskId)
          sendJson(res, 200, { task })
          return
        }
        if (action === 'retry') {
          const task = this.queue.retryTask(taskId)
          sendJson(res, 200, { task })
          return
        }
        if (action === 'favorite') {
          const task = this.store.toggleFavorite(taskId)
          if (!task) {
            sendJson(res, 404, { error: '任务不存在' })
            return
          }
          this.broadcastSse({ type: 'task:updated', data: task })
          sendJson(res, 200, { task })
          return
        }
        if (action === 'extract-tail') {
          const image = await this.store.extractLastFrame(taskId)
          this.broadcastSse({ type: 'image:created', data: image })
          sendJson(res, 200, { image })
          return
        }
        if (action === 'open-folder') {
          const task = this.store.getTask(taskId)
          if (!task?.localFilePath) {
            sendJson(res, 404, { error: '尚无本地视频文件' })
            return
          }
          const safe = this.store.resolveSafeLocalFile(task.localFilePath)
          openFileInExplorer(safe)
          sendJson(res, 200, { ok: true })
          return
        }
      }

      const taskDeleteMatch = /^\/api\/tasks\/([^/]+)$/.exec(relPath)
      if (method === 'DELETE' && taskDeleteMatch?.[1]) {
        const taskId = decodeURIComponent(taskDeleteMatch[1])
        const removeFile = parsedUrl.searchParams.get('removeFile') === '1'
        const ok = this.queue.deleteTask(taskId, removeFile)
        if (!ok) {
          sendJson(res, 404, { error: '任务不存在' })
          return
        }
        sendJson(res, 200, { ok: true })
        return
      }

      // 8. Agnes Image Generation (Async Progress Queue + Backward-Compatible Sync Endpoint)
      if (method === 'POST' && relPath === '/api/image-jobs') {
        const body = await readJsonBody<ImageGenerationInput>(req, 30 * 1024 * 1024)
        const job = this.queue.enqueueImage(body)
        sendJson(res, 201, { job })
        return
      }

      const imgJobActionMatch = /^\/api\/image-jobs\/([^/]+)\/(cancel|retry)$/.exec(relPath)
      if (method === 'POST' && imgJobActionMatch?.[1] && imgJobActionMatch[2]) {
        const jobId = decodeURIComponent(imgJobActionMatch[1])
        const action = imgJobActionMatch[2]
        const job = action === 'cancel' ? this.queue.cancelImageJob(jobId) : this.queue.retryImageJob(jobId)
        sendJson(res, 200, { job })
        return
      }

      const imgJobDeleteMatch = /^\/api\/image-jobs\/([^/]+)$/.exec(relPath)
      if (method === 'DELETE' && imgJobDeleteMatch?.[1]) {
        this.queue.deleteImageJob(decodeURIComponent(imgJobDeleteMatch[1]))
        sendJson(res, 200, { ok: true })
        return
      }

      if (method === 'POST' && relPath === '/api/images/generate') {
        const body = await readJsonBody<ImageGenerationInput>(req, 30 * 1024 * 1024)
        const images = await this.queue.generateFirstFrameImages(body)
        sendJson(res, 200, { images })
        return
      }

      const imgActionMatch = /^\/api\/images\/([^/]+)\/(favorite|open-folder)$/.exec(relPath)
      if (method === 'POST' && imgActionMatch?.[1] && imgActionMatch[2]) {
        const imgId = decodeURIComponent(imgActionMatch[1])
        const action = imgActionMatch[2]
        if (action === 'favorite') {
          const image = this.store.toggleImageFavorite(imgId)
          if (!image) {
            sendJson(res, 404, { error: '图片不存在' })
            return
          }
          this.broadcastSse({ type: 'image:updated', data: image })
          sendJson(res, 200, { image })
          return
        }
        if (action === 'open-folder') {
          const image = this.store.getImage(imgId)
          if (!image?.localFilePath) {
            sendJson(res, 404, { error: '图片文件不存在' })
            return
          }
          const safe = this.store.resolveSafeLocalFile(image.localFilePath)
          openFileInExplorer(safe)
          sendJson(res, 200, { ok: true })
          return
        }
      }

      const imgDeleteMatch = /^\/api\/images\/([^/]+)$/.exec(relPath)
      if (method === 'DELETE' && imgDeleteMatch?.[1]) {
        const imgId = decodeURIComponent(imgDeleteMatch[1])
        const removeFile = parsedUrl.searchParams.get('removeFile') === '1'
        const ok = this.store.deleteImage(imgId, removeFile)
        if (!ok) {
          sendJson(res, 404, { error: '图片不存在' })
          return
        }
        this.broadcastSse({ type: 'image:deleted', data: { id: imgId } })
        sendJson(res, 200, { ok: true })
        return
      }

      // 8.5. DSH Connected Model Prompt Optimization & Token Usage Ledger
      if (method === 'GET' && relPath === '/api/llm/models') {
        const settings = this.config.getSettings()
        const usage = this.store.getLlmUsageSummary()
        const extra = [
          ...(settings.optimizerProvider && settings.optimizerModel
            ? [{ provider: settings.optimizerProvider, model: settings.optimizerModel }]
            : []),
          ...usage.byModel.map(m => ({ provider: m.provider, model: m.model })),
        ]
        const llm = await this.optimizer.listModels(extra)
        sendJson(res, 200, llm)
        return
      }

      if (method === 'POST' && relPath === '/api/llm/optimize') {
        const body = await readJsonBody<PromptOptimizeInput>(req)
        const settings = this.config.getSettings()
        const knownWorkingRoutes = this.store
          .getLlmUsageSummary()
          .byModel.map(m => ({ provider: m.provider, model: m.model }))
        const result = await this.optimizer.optimizePrompt(body, {
          provider: settings.optimizerProvider,
          model: settings.optimizerModel,
          webSources: settings.webSearchSources,
          knownWorkingRoutes,
        })
        const summary = this.store.recordLlmUsage(result.usage)
        this.broadcastSse({ type: 'usage:updated', data: summary })
        sendJson(res, 200, {
          optimizedPrompt: result.optimizedPrompt,
          lastUsage: result.usage,
          usage: summary,
          webQueryUsed: result.webQueryUsed,
          webReferences: result.webReferences,
        })
        return
      }

      // 8.6. Local Character Library CRUD
      if (method === 'GET' && relPath === '/api/characters') {
        sendJson(res, 200, { characters: this.store.listCharacters() })
        return
      }

      if (method === 'POST' && relPath === '/api/characters') {
        const body = await readJsonBody<{
          id?: string
          name?: string
          appearancePrompt?: string
          referenceImages?: string[]
          notes?: string
        }>(req)
        const character = this.store.upsertCharacter({
          id: body.id,
          name: body.name ?? '',
          appearancePrompt: body.appearancePrompt ?? '',
          referenceImages: body.referenceImages,
          notes: body.notes,
        })
        this.broadcastSse({ type: 'character:updated', data: character })
        sendJson(res, 200, { character })
        return
      }

      const charDelMatch = /^\/api\/characters\/([^/]+)$/.exec(relPath)
      if (method === 'DELETE' && charDelMatch?.[1]) {
        const id = decodeURIComponent(charDelMatch[1])
        const ok = this.store.deleteCharacter(id)
        if (!ok) {
          sendJson(res, 404, { error: '角色不存在' })
          return
        }
        this.broadcastSse({ type: 'character:deleted', data: { id } })
        sendJson(res, 200, { ok: true })
        return
      }

      if (method === 'GET' && relPath === '/api/llm/usage') {
        sendJson(res, 200, { usage: this.store.getLlmUsageSummary() })
        return
      }

      if (method === 'DELETE' && relPath === '/api/llm/usage') {
        const summary = this.store.resetLlmUsage()
        this.broadcastSse({ type: 'usage:updated', data: summary })
        sendJson(res, 200, { usage: summary })
        return
      }

      // 9. Local Media Streaming (Range support for MP4 + safe image/audio preview)
      const videoMediaMatch = /^\/api\/media\/video\/([^/]+)$/.exec(relPath)
      if (method === 'GET' && videoMediaMatch?.[1]) {
        const task = this.store.getTask(decodeURIComponent(videoMediaMatch[1]))
        if (!task?.localFilePath) {
          sendJson(res, 404, { error: '视频文件尚未落盘' })
          return
        }
        const safe = this.store.resolveSafeLocalFile(task.localFilePath)
        streamFileWithRange(req, res, safe)
        return
      }

      const imageMediaMatch = /^\/api\/media\/image\/([^/]+)$/.exec(relPath)
      if (method === 'GET' && imageMediaMatch?.[1]) {
        const asset = this.store.getImage(decodeURIComponent(imageMediaMatch[1]))
        if (!asset?.localFilePath) {
          sendJson(res, 404, { error: '图片文件不存在' })
          return
        }
        const safe = this.store.resolveSafeLocalFile(asset.localFilePath)
        streamFileWithRange(req, res, safe)
        return
      }

      if (method === 'GET' && relPath === '/api/media/file') {
        const target = parsedUrl.searchParams.get('path')
        if (!target) {
          sendJson(res, 400, { error: '缺少 path 参数' })
          return
        }
        const safe = this.store.resolveSafeLocalFile(target)
        streamFileWithRange(req, res, safe)
        return
      }

      sendJson(res, 404, { error: 'Not Found' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      const statusCode =
        err instanceof MediaAccessError && relPath.startsWith('/api/media/') ? err.statusCode : 400
      sendJson(res, statusCode, { error: msg })
    }
  }
}
