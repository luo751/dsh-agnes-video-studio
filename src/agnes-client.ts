import fs from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { DEFAULT_IMAGE_MODEL, DEFAULT_VIDEO_MODEL, stripInvisibleChars } from './config.js'
import type { AspectRatio, ImageAspectRatio, ImageGenerationInput, VideoGenerationInput } from './types.js'

const VALID_ASPECTS = new Set<AspectRatio>(['16:9', '9:16', '1:1', '4:3', '3:4'])
const VALID_IMAGE_ASPECTS = new Set<ImageAspectRatio>(['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'])

export interface ValidatedImageRequest {
  model: string
  prompt: string
  size: string
  n: number
  aspect_ratio?: ImageAspectRatio
  image?: string[]
}

export function validateAndBuildImagePayload(
  input: ImageGenerationInput,
  resolveMedia?: (ref: string) => string,
): { payload: ValidatedImageRequest; mode: 'text' | 'edit'; cleanPrompt: string; aspectRatio?: ImageAspectRatio } {
  const cleanPrompt = stripInvisibleChars(String(input.prompt ?? ''))
  if (!cleanPrompt) {
    throw new Error('生图提示词（Prompt）不能为空')
  }

  const refs = (input.referenceImages ?? []).map(s => s.trim()).filter(Boolean)
  const mode: 'text' | 'edit' = input.mode === 'edit' || refs.length > 0 ? 'edit' : 'text'
  if (mode === 'edit' && refs.length === 0) {
    throw new Error('图生图/编辑模式至少需要上传 1 张参考图')
  }
  if (refs.length > 5) {
    throw new Error('图生图参考图片最多支持 5 张')
  }

  const model = (input.model ?? DEFAULT_IMAGE_MODEL).trim() || DEFAULT_IMAGE_MODEL
  const size = (input.size ?? '2K').trim() || '2K'
  const n = Math.min(4, Math.max(1, Math.round(input.count ?? 1)))
  const aspectRatio = input.aspectRatio && VALID_IMAGE_ASPECTS.has(input.aspectRatio) ? input.aspectRatio : undefined

  const payload: ValidatedImageRequest = {
    model,
    prompt: cleanPrompt,
    size,
    n,
  }
  if (aspectRatio) {
    payload.aspect_ratio = aspectRatio
  }
  if (refs.length > 0) {
    payload.image = refs.map(ref => (resolveMedia ? resolveMedia(ref) : ref))
  }

  return { payload, mode, cleanPrompt, aspectRatio }
}

const QUEUE_FULL_RE =
  /(queue\s+is\s+full|system\s*busy|server\s*busy|overloaded|capacity|too\s+many\s+tasks|please\s+retry\s+later|try\s+again\s+later|队列已满|繁忙)/i

export class AgnesApiError extends Error {
  readonly statusCode: number
  readonly retryable: boolean
  readonly isRateLimit: boolean
  readonly isQueueFull: boolean
  readonly isAuthError: boolean

  constructor(
    message: string,
    opts: { statusCode: number; retryable?: boolean; isRateLimit?: boolean; isQueueFull?: boolean; isAuthError?: boolean },
  ) {
    super(message)
    this.name = 'AgnesApiError'
    this.statusCode = opts.statusCode
    this.isQueueFull = Boolean(opts.isQueueFull ?? QUEUE_FULL_RE.test(message))
    this.isRateLimit = Boolean(opts.isRateLimit ?? (opts.statusCode === 429 && !this.isQueueFull))
    this.isAuthError = Boolean(opts.isAuthError ?? (opts.statusCode === 401 || opts.statusCode === 403))
    this.retryable = Boolean(
      opts.retryable ?? (this.isQueueFull || opts.statusCode === 429 || opts.statusCode >= 500),
    )
  }
}

export interface ValidatedVideoRequest {
  model: string
  prompt: string
  mode: 'text' | 'keyframe' | 'reference'
  seconds: string
  size: string
  aspect_ratio: AspectRatio
  seed?: number
  first_frame?: string
  last_frame?: string
  images?: string[]
  audios?: string[]
}

/**
 * Validates and normalizes Agnes video parameters before hitting the network,
 * preventing common HTTP 400 errors (e.g. non-720P size on Flash, >5 reference
 * images, >3 reference audios, out-of-range duration).
 */
export function validateAndBuildVideoPayload(
  input: VideoGenerationInput,
  resolveMedia?: (ref: string) => string,
): { payload: ValidatedVideoRequest; normalizedSeconds: number; normalizedSize: string; cleanPrompt: string } {
  const cleanPrompt = stripInvisibleChars(String(input.prompt ?? ''))
  if (!cleanPrompt) {
    throw new Error('提示词（Prompt）不能为空')
  }

  const mode = input.mode
  if (mode !== 'text' && mode !== 'keyframe' && mode !== 'reference') {
    throw new Error(`不支持的生成模式: ${String(mode)}`)
  }

  const model = (input.model ?? DEFAULT_VIDEO_MODEL).trim() || DEFAULT_VIDEO_MODEL
  const isFlash = /flash/i.test(model)

  const rawSeconds = input.seconds ?? 5
  if (!Number.isFinite(rawSeconds) || rawSeconds < 4 || rawSeconds > 12) {
    throw new Error('视频时长必须在 4 至 12 秒之间')
  }
  const normalizedSeconds = Math.round(rawSeconds)

  const requestedSize = (input.size ?? '720P').trim().toUpperCase()
  const normalizedSize = isFlash ? '720P' : requestedSize || '720P'
  if (isFlash && requestedSize && requestedSize !== '720P') {
    throw new Error('agnes-video-2.5-flash 免费模型仅支持 720P 分辨率（传入其他分辨率会触发 HTTP 400）')
  }

  const aspectRatio: AspectRatio = input.aspectRatio && VALID_ASPECTS.has(input.aspectRatio)
    ? input.aspectRatio
    : '16:9'

  const payload: ValidatedVideoRequest = {
    model,
    prompt: cleanPrompt,
    mode,
    seconds: String(normalizedSeconds),
    size: normalizedSize,
    aspect_ratio: aspectRatio,
  }

  if (typeof input.seed === 'number' && Number.isFinite(input.seed)) {
    payload.seed = Math.round(input.seed)
  }

  const mapMedia = (ref: string): string => (resolveMedia ? resolveMedia(ref) : ref.trim())

  if (mode === 'keyframe') {
    const first = input.firstFrame?.trim()
    if (!first) {
      throw new Error('首尾帧模式（keyframe）至少需要提供一张首帧图片')
    }
    payload.first_frame = mapMedia(first)
    const last = input.lastFrame?.trim()
    if (last) {
      payload.last_frame = mapMedia(last)
    }
  } else if (mode === 'reference') {
    const imgs = (input.referenceImages ?? []).map(s => s.trim()).filter(Boolean)
    const auds = (input.referenceAudios ?? []).map(s => s.trim()).filter(Boolean)
    if (imgs.length === 0 && auds.length === 0) {
      throw new Error('多模态参考模式（reference）至少需要上传 1 张参考图或 1 段参考音频')
    }
    if (imgs.length > 5) {
      throw new Error('参考图片最多支持 5 张')
    }
    if (auds.length > 3) {
      throw new Error('参考音频最多支持 3 段')
    }
    if (imgs.length > 0) payload.images = imgs.map(mapMedia)
    if (auds.length > 0) payload.audios = auds.map(mapMedia)
  }

  return { payload, normalizedSeconds, normalizedSize, cleanPrompt }
}

export interface SubmitVideoResult {
  videoId: string
  status: string
  raw: Record<string, unknown>
}

export interface PollVideoResult {
  status: 'queued' | 'processing' | 'succeeded' | 'failed'
  progress: number
  videoUrl?: string
  error?: string
  raw: Record<string, unknown>
}

export interface GeneratedImageItem {
  b64Json?: string
  url?: string
}

function extractErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback
  const rec = body as Record<string, unknown>
  if (typeof rec.message === 'string' && rec.message.trim()) return rec.message.trim()
  if (typeof rec.error === 'string' && rec.error.trim()) return rec.error.trim()
  if (rec.error && typeof rec.error === 'object') {
    const errObj = rec.error as Record<string, unknown>
    if (typeof errObj.message === 'string' && errObj.message.trim()) return errObj.message.trim()
  }
  if (typeof rec.detail === 'string' && rec.detail.trim()) return rec.detail.trim()
  return fallback
}

function normalizeRemoteStatus(rawStatus: unknown): 'queued' | 'processing' | 'succeeded' | 'failed' {
  const s = String(rawStatus ?? '').trim().toLowerCase()
  if (s === 'succeeded' || s === 'completed' || s === 'complete' || s === 'done' || s === 'success') {
    return 'succeeded'
  }
  if (s === 'failed' || s === 'error' || s === 'canceled' || s === 'cancelled' || s === 'rejected') {
    return 'failed'
  }
  if (s === 'queued' || s === 'pending' || s === 'submitted' || s === 'created') {
    return 'queued'
  }
  return 'processing'
}

function extractVideoUrl(raw: Record<string, unknown>, baseUrl: string, videoId: string): string | undefined {
  const tryString = (v: unknown): string | undefined =>
    typeof v === 'string' && /^https?:\/\//i.test(v.trim()) ? v.trim() : undefined

  if (Array.isArray(raw.data) && raw.data.length > 0) {
    const first = raw.data[0]
    if (first && typeof first === 'object') {
      const rec = first as Record<string, unknown>
      const found = tryString(rec.url) ?? tryString(rec.video_url) ?? tryString(rec.download_url)
      if (found) return found
    }
  }
  if (raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)) {
    const rec = raw.data as Record<string, unknown>
    const found = tryString(rec.url) ?? tryString(rec.video_url) ?? tryString(rec.download_url)
    if (found) return found
  }
  if (raw.output && typeof raw.output === 'object') {
    const rec = raw.output as Record<string, unknown>
    const found = tryString(rec.url) ?? tryString(rec.video_url) ?? tryString(rec.download_url)
    if (found) return found
  }
  if (raw.result && typeof raw.result === 'object') {
    const rec = raw.result as Record<string, unknown>
    const found = tryString(rec.url) ?? tryString(rec.video_url) ?? tryString(rec.download_url)
    if (found) return found
  }
  const direct = tryString(raw.video_url) ?? tryString(raw.url) ?? tryString(raw.download_url)
  if (direct) return direct

  // Fallback OpenAI-style content endpoint when status is succeeded without an explicit URL
  return `${baseUrl.replace(/\/+$/, '')}/videos/${encodeURIComponent(videoId)}/content`
}

export class AgnesClient {
  private readonly fetchImpl: typeof fetch

  constructor(fetchImpl?: typeof fetch) {
    this.fetchImpl = fetchImpl ?? globalThis.fetch
  }

  private async readJsonSafe(res: Response): Promise<Record<string, unknown>> {
    const text = await res.text()
    if (!text.trim()) return {}
    try {
      const parsed = JSON.parse(text)
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : { text }
    } catch {
      return { message: text.slice(0, 400) }
    }
  }

  async submitVideoTask(
    baseUrl: string,
    apiKey: string,
    payload: ValidatedVideoRequest,
    signal?: AbortSignal,
  ): Promise<SubmitVideoResult> {
    const url = `${baseUrl.replace(/\/+$/, '')}/videos`
    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    })

    const json = await this.readJsonSafe(res)
    if (!res.ok) {
      throw new AgnesApiError(
        extractErrorMessage(json, `提交任务失败 (HTTP ${res.status})`),
        { statusCode: res.status },
      )
    }

    const nested = json.data && typeof json.data === 'object' && !Array.isArray(json.data)
      ? (json.data as Record<string, unknown>)
      : undefined
    const rawId = json.video_id ?? json.id ?? nested?.video_id ?? nested?.id
    if (typeof rawId !== 'string' || !rawId.trim()) {
      throw new AgnesApiError('接口未返回有效的 video_id', { statusCode: 502, retryable: true })
    }

    return {
      videoId: rawId.trim(),
      status: String(json.status ?? nested?.status ?? 'queued'),
      raw: json,
    }
  }

  async pollVideoTask(
    baseUrl: string,
    apiKey: string,
    videoId: string,
    modelName: string,
    signal?: AbortSignal,
  ): Promise<PollVideoResult> {
    const normalizedBase = baseUrl.replace(/\/+$/, '')
    const parsed = new URL(normalizedBase)
    const primaryUrl = `${parsed.origin}/agnesapi?video_id=${encodeURIComponent(videoId)}&model_name=${encodeURIComponent(modelName)}`
    const fallbackUrl = `${normalizedBase}/videos/${encodeURIComponent(videoId)}`

    const headers = { Authorization: `Bearer ${apiKey}` }
    let res = await this.fetchImpl(primaryUrl, { method: 'GET', headers, signal })
    if (res.status === 404 || res.status === 405) {
      res = await this.fetchImpl(fallbackUrl, { method: 'GET', headers, signal })
    }

    const json = await this.readJsonSafe(res)
    if (!res.ok) {
      throw new AgnesApiError(
        extractErrorMessage(json, `查询进度失败 (HTTP ${res.status})`),
        { statusCode: res.status },
      )
    }

    const status = normalizeRemoteStatus(json.status ?? (json.data as Record<string, unknown> | undefined)?.status)
    const rawProgress = Number(json.progress)
    const progress = Number.isFinite(rawProgress)
      ? Math.min(100, Math.max(0, Math.round(rawProgress)))
      : status === 'succeeded'
        ? 100
        : status === 'queued'
          ? 10
          : 50

    if (status === 'failed') {
      return {
        status: 'failed',
        progress,
        error: extractErrorMessage(json, '云端视频生成失败'),
        raw: json,
      }
    }

    if (status === 'succeeded') {
      return {
        status: 'succeeded',
        progress: 100,
        videoUrl: extractVideoUrl(json, normalizedBase, videoId),
        raw: json,
      }
    }

    return { status, progress, raw: json }
  }

  /**
   * Streams the remote MP4 directly to disk inside the Node host process,
   * avoiding Windows sandbox prompts and expiring remote links.
   */
  async downloadVideoToFile(
    videoUrl: string,
    baseUrl: string,
    apiKey: string,
    destPath: string,
    signal?: AbortSignal,
  ): Promise<{ sizeBytes: number }> {
    const headers: Record<string, string> = {}
    try {
      const targetHost = new URL(videoUrl).host
      const apiHost = new URL(baseUrl).host
      if (targetHost === apiHost) {
        headers.Authorization = `Bearer ${apiKey}`
      }
    } catch {
      // Omit auth header on malformed URL
    }

    const res = await this.fetchImpl(videoUrl, { method: 'GET', headers, signal })
    if (!res.ok || !res.body) {
      throw new AgnesApiError(`下载视频失败 (HTTP ${res.status})`, {
        statusCode: res.status,
        retryable: res.status >= 500 || res.status === 429,
      })
    }

    fs.mkdirSync(path.dirname(destPath), { recursive: true })
    const tmpPath = `${destPath}.${process.pid}.part`
    try {
      const nodeReadable = Readable.fromWeb(res.body as unknown as import('node:stream/web').ReadableStream)
      await pipeline(nodeReadable, fs.createWriteStream(tmpPath))
      fs.renameSync(tmpPath, destPath)
      const stat = fs.statSync(destPath)
      return { sizeBytes: stat.size }
    } catch (err) {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
      } catch {
        // ignore cleanup error
      }
      throw err
    }
  }

  async generateImages(
    baseUrl: string,
    apiKey: string,
    opts: ImageGenerationInput,
    resolveMedia?: (ref: string) => string,
    signal?: AbortSignal,
  ): Promise<GeneratedImageItem[]> {
    const { payload } = validateAndBuildImagePayload(opts, resolveMedia)

    const url = `${baseUrl.replace(/\/+$/, '')}/images/generations`
    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    })

    const json = await this.readJsonSafe(res)
    if (!res.ok) {
      throw new AgnesApiError(
        extractErrorMessage(json, `生图失败 (HTTP ${res.status})`),
        { statusCode: res.status },
      )
    }

    const items = Array.isArray(json.data) ? json.data : []
    const out: GeneratedImageItem[] = []
    for (const item of items) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Record<string, unknown>
      const b64Json = typeof rec.b64_json === 'string' ? rec.b64_json : undefined
      const imgUrl = typeof rec.url === 'string' ? rec.url : undefined
      if (b64Json || imgUrl) out.push({ b64Json, url: imgUrl })
    }
    if (out.length === 0) {
      throw new AgnesApiError('生图接口未返回有效图片数据', { statusCode: 502, retryable: true })
    }
    return out
  }

  async downloadBuffer(url: string, baseUrl: string, apiKey: string, signal?: AbortSignal): Promise<Buffer> {
    const headers: Record<string, string> = {}
    try {
      if (new URL(url).host === new URL(baseUrl).host) {
        headers.Authorization = `Bearer ${apiKey}`
      }
    } catch {
      // ignore
    }
    const res = await this.fetchImpl(url, { method: 'GET', headers, signal })
    if (!res.ok) {
      throw new AgnesApiError(`下载图片失败 (HTTP ${res.status})`, { statusCode: res.status })
    }
    return Buffer.from(await res.arrayBuffer())
  }

  async testConnection(baseUrl: string, apiKey: string): Promise<{ ok: boolean; statusCode: number; message: string }> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)
    try {
      const url = `${baseUrl.replace(/\/+$/, '')}/models`
      const res = await this.fetchImpl(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
      })
      if (res.ok) {
        return { ok: true, statusCode: res.status, message: '连接成功，API Key 可用' }
      }
      const json = await this.readJsonSafe(res)
      if (res.status === 401 || res.status === 403) {
        return { ok: false, statusCode: res.status, message: extractErrorMessage(json, 'API Key 无效或无权限') }
      }
      // Some gateways disable /models but still accept Bearer auth (404/405)
      if (res.status === 404 || res.status === 405) {
        return { ok: true, statusCode: res.status, message: '节点可达（该节点未开放 /models 列表，可直接尝试生成）' }
      }
      return { ok: false, statusCode: res.status, message: extractErrorMessage(json, `节点返回 HTTP ${res.status}`) }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return { ok: false, statusCode: 0, message: `无法连接节点：${msg}` }
    } finally {
      clearTimeout(timer)
    }
  }
}
