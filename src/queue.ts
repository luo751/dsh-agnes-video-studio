import { randomUUID } from 'node:crypto'
import { AgnesApiError, AgnesClient, validateAndBuildImagePayload, validateAndBuildVideoPayload } from './agnes-client.js'
import type { ConfigManager } from './config.js'
import type { StudioStore } from './store.js'
import type {
  ImageAsset,
  ImageGenerationInput,
  KeyEntry,
  SsePayload,
  VideoGenerationInput,
  VideoTask,
} from './types.js'

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('aborted'))
      return
    }
    const timer = setTimeout(() => {
      cleanup()
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      cleanup()
      reject(new Error('aborted'))
    }
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort)
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export class AgnesJobQueue {
  private readonly config: ConfigManager
  private readonly store: StudioStore
  private readonly client: AgnesClient
  private readonly listeners = new Set<(event: SsePayload) => void>()
  private readonly controllers = new Map<string, AbortController>()

  private processingQueue = false
  private lastSubmitAt = 0
  private roundRobinCursor = 0
  private disposed = false

  constructor(config: ConfigManager, store: StudioStore, client?: AgnesClient) {
    this.config = config
    this.store = store
    this.client = client ?? new AgnesClient()
  }

  subscribe(listener: (event: SsePayload) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  emit(event: SsePayload): void {
    for (const fn of this.listeners) {
      try {
        fn(event)
      } catch {
        // Ignore subscriber failure
      }
    }
  }

  dispose(): void {
    this.disposed = true
    for (const ctrl of this.controllers.values()) {
      try {
        ctrl.abort()
      } catch {
        // ignore
      }
    }
    this.controllers.clear()
    this.listeners.clear()
  }

  /**
   * Resumes incomplete tasks left on disk after a DSH restart.
   */
  resumePendingTasks(): void {
    const tasks = this.store.listTasks()
    let hasQueued = false
    for (const task of tasks) {
      if (task.status === 'polling' && task.remoteVideoId) {
        void this.pollAndDownload(task)
      } else if (task.status === 'submitting' || task.status === 'downloading') {
        task.status = 'queued'
        task.stageText = '宿主重启，已重新加入队列'
        task.updatedAt = Date.now()
        this.store.upsertTask(task)
        hasQueued = true
      } else if (task.status === 'queued') {
        hasQueued = true
      }
    }
    if (hasQueued) {
      void this.pumpQueue()
    }
  }

  enqueueVideo(input: VideoGenerationInput): VideoTask {
    const settings = this.config.getSettings()
    const merged: VideoGenerationInput = {
      ...input,
      model: input.model?.trim() || settings.defaultModel,
      seconds: input.seconds ?? settings.defaultSeconds,
      aspectRatio: input.aspectRatio ?? settings.defaultAspectRatio,
    }
    // Validate parameters up-front (without resolving file bytes yet so enqueue is instant)
    const { normalizedSeconds, normalizedSize, cleanPrompt, payload } = validateAndBuildVideoPayload(merged)

    const now = Date.now()
    const task: VideoTask = {
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
      status: 'queued',
      progress: 0,
      stageText: '等待队列调度',
      mode: payload.mode,
      model: payload.model,
      prompt: cleanPrompt,
      seconds: normalizedSeconds,
      size: normalizedSize,
      aspectRatio: payload.aspect_ratio,
      seed: payload.seed,
      firstFrame: input.firstFrame?.trim() || undefined,
      lastFrame: input.lastFrame?.trim() || undefined,
      referenceImages: input.referenceImages?.filter(Boolean),
      referenceAudios: input.referenceAudios?.filter(Boolean),
      retryCount: 0,
    }

    this.store.upsertTask(task)
    this.emit({ type: 'task:updated', data: task })
    void this.pumpQueue()
    return task
  }

  cancelTask(id: string): VideoTask {
    const task = this.store.getTask(id)
    if (!task) throw new Error('任务不存在')
    const ctrl = this.controllers.get(id)
    if (ctrl) {
      ctrl.abort()
      this.controllers.delete(id)
    }
    if (task.status === 'queued' || task.status === 'submitting' || task.status === 'polling' || task.status === 'downloading') {
      task.status = 'canceled'
      task.stageText = '已手动取消'
      task.updatedAt = Date.now()
      this.store.upsertTask(task)
      this.emit({ type: 'task:updated', data: task })
    }
    return task
  }

  retryTask(id: string): VideoTask {
    const task = this.store.getTask(id)
    if (!task) throw new Error('任务不存在')
    if (task.status === 'queued' || task.status === 'submitting' || task.status === 'polling' || task.status === 'downloading') {
      return task
    }
    task.status = 'queued'
    task.progress = 0
    task.stageText = '重新排队中'
    task.error = undefined
    task.remoteVideoId = undefined
    task.remoteVideoUrl = undefined
    task.retryCount = 0
    task.updatedAt = Date.now()
    this.store.upsertTask(task)
    this.emit({ type: 'task:updated', data: task })
    void this.pumpQueue()
    return task
  }

  private pickNextKey(excludeIds?: Set<string>): { key?: KeyEntry; waitMs: number } {
    const keys = this.config.getActiveKeys()
    if (keys.length === 0) {
      throw new Error('请先在设置中配置至少一个 Agnes API Key（或设置环境变量 AGNES_API_KEY）')
    }
    const now = Date.now()
    let earliestCooldown = Number.POSITIVE_INFINITY

    for (let offset = 0; offset < keys.length; offset++) {
      const idx = (this.roundRobinCursor + offset) % keys.length
      const candidate = keys[idx]!
      if (excludeIds?.has(candidate.id)) continue
      const until = candidate.cooldownUntil ?? 0
      if (until <= now) {
        this.roundRobinCursor = (idx + 1) % keys.length
        return { key: candidate, waitMs: 0 }
      }
      if (until < earliestCooldown) earliestCooldown = until
    }

    if (Number.isFinite(earliestCooldown)) {
      return { waitMs: Math.max(500, earliestCooldown - now) }
    }
    return { key: keys[0], waitMs: 0 }
  }

  private updateTask(task: VideoTask, patch: Partial<VideoTask>): VideoTask {
    Object.assign(task, patch, { updatedAt: Date.now() })
    this.store.upsertTask(task)
    this.emit({ type: 'task:updated', data: task })
    return task
  }

  private async pumpQueue(): Promise<void> {
    if (this.processingQueue || this.disposed) return
    this.processingQueue = true

    try {
      while (!this.disposed) {
        const queued = this.store
          .listTasks()
          .filter(t => t.status === 'queued')
          .sort((a, b) => a.createdAt - b.createdAt)
        const next = queued[0]
        if (!next) break

        // Respect RPM pacing between remote submissions
        const rpmInterval = this.config.getSettings().rpmIntervalMs
        const elapsed = Date.now() - this.lastSubmitAt
        if (this.lastSubmitAt > 0 && elapsed < rpmInterval) {
          const waitSec = Math.ceil((rpmInterval - elapsed) / 1000)
          this.updateTask(next, { stageText: `RPM 限流排队中（约 ${waitSec}s 后提交）` })
          await sleep(rpmInterval - elapsed).catch(() => {})
          if (this.disposed) break
          const refreshed = this.store.getTask(next.id)
          if (!refreshed || refreshed.status !== 'queued') continue
        }

        await this.submitOneTask(next)
      }
    } finally {
      this.processingQueue = false
    }
  }

  private async submitOneTask(task: VideoTask): Promise<void> {
    const controller = new AbortController()
    this.controllers.set(task.id, controller)
    const maxRetries = this.config.getSettings().maxRetries
    const baseUrl = this.config.getEffectiveBaseUrl()

    try {
      const { payload } = validateAndBuildVideoPayload(
        {
          mode: task.mode,
          prompt: task.prompt,
          model: task.model,
          seconds: task.seconds,
          size: task.size,
          aspectRatio: task.aspectRatio,
          seed: task.seed,
          firstFrame: task.firstFrame,
          lastFrame: task.lastFrame,
          referenceImages: task.referenceImages,
          referenceAudios: task.referenceAudios,
        },
        ref => this.store.resolveMediaForApi(ref),
      )

      let attempt = 0
      const triedKeysInRound = new Set<string>()

      while (!this.disposed && !controller.signal.aborted) {
        const picked = this.pickNextKey(triedKeysInRound)
        if (!picked.key) {
          const waitSec = Math.ceil(picked.waitMs / 1000)
          this.updateTask(task, { stageText: `所有 Key 冷却中，${waitSec}s 后自动重试` })
          await sleep(picked.waitMs, controller.signal)
          triedKeysInRound.clear()
          continue
        }

        const keyEntry = picked.key
        this.updateTask(task, {
          status: 'submitting',
          progress: 5,
          stageText: `正在提交至 Agnes（${keyEntry.label}）`,
          keyIdUsed: keyEntry.id,
        })

        try {
          this.lastSubmitAt = Date.now()
          const result = await this.client.submitVideoTask(baseUrl, keyEntry.key, payload, controller.signal)
          this.config.markKeySuccess(keyEntry.id)
          this.updateTask(task, {
            status: 'polling',
            progress: 12,
            stageText: `云端队列已接收（${result.videoId.slice(0, 14)}）`,
            remoteVideoId: result.videoId,
            error: undefined,
          })
          // Hand off async polling so queue can advance to next queued video after RPM interval
          void this.pollAndDownload(task)
          return
        } catch (err) {
          if (controller.signal.aborted) return

          const apiErr = err instanceof AgnesApiError ? err : null
          const errMsg = err instanceof Error ? err.message : String(err)

          if (apiErr?.isRateLimit) {
            const backoffMs = Math.min(180_000, 30_000 * 2 ** Math.min(attempt, 3))
            this.config.markKeyCooldown(keyEntry.id, backoffMs, `429 限流：${errMsg}`)
            triedKeysInRound.add(keyEntry.id)
            // If another key is immediately ready, fail over without counting against retry budget
            const activeCount = this.config.getActiveKeys().length
            if (triedKeysInRound.size < activeCount) {
              this.updateTask(task, { stageText: `${keyEntry.label} 触发限流，正在热切下一个 Key…` })
              continue
            }
          } else if (apiErr?.isAuthError) {
            this.config.markKeyCooldown(keyEntry.id, 5 * 60_000, `认证失败：${errMsg}`)
            triedKeysInRound.add(keyEntry.id)
            const activeCount = this.config.getActiveKeys().length
            if (triedKeysInRound.size < activeCount) {
              this.updateTask(task, { stageText: `${keyEntry.label} 认证失效，切换下一个 Key…` })
              continue
            }
          }

          attempt += 1
          if (apiErr && !apiErr.retryable) {
            throw err
          }
          if (attempt > maxRetries) {
            throw err
          }

          const retryDelay = Math.min(60_000, 3000 * 2 ** (attempt - 1))
          this.updateTask(task, {
            retryCount: attempt,
            stageText: `提交遇阻（${errMsg}），${Math.ceil(retryDelay / 1000)}s 后第 ${attempt} 次重试`,
          })
          await sleep(retryDelay, controller.signal)
          triedKeysInRound.clear()
        }
      }
    } catch (err) {
      if (controller.signal.aborted) return
      const errMsg = err instanceof Error ? err.message : String(err)
      this.updateTask(task, {
        status: 'failed',
        stageText: '生成失败',
        error: errMsg,
      })
    } finally {
      if (task.status !== 'polling') {
        this.controllers.delete(task.id)
      }
    }
  }

  private async pollAndDownload(task: VideoTask): Promise<void> {
    const controller = this.controllers.get(task.id) ?? new AbortController()
    this.controllers.set(task.id, controller)

    const settings = this.config.getSettings()
    const baseUrl = this.config.getEffectiveBaseUrl()
    const keyEntry = (task.keyIdUsed ? this.config.getKeyById(task.keyIdUsed) : undefined) ?? this.config.getActiveKeys()[0]

    if (!keyEntry || !task.remoteVideoId) {
      this.updateTask(task, {
        status: 'failed',
        stageText: '缺少 Key 或任务 ID',
        error: '无法轮询任务：缺少可用的 API Key 或 video_id',
      })
      this.controllers.delete(task.id)
      return
    }

    const startedAt = Date.now()
    let consecutiveErrors = 0

    try {
      while (!this.disposed && !controller.signal.aborted) {
        if (Date.now() - startedAt > settings.maxPollDurationMs) {
          throw new Error('云端渲染轮询超时，可点击重试')
        }

        await sleep(settings.pollIntervalMs, controller.signal)

        let pollRes
        try {
          pollRes = await this.client.pollVideoTask(
            baseUrl,
            keyEntry.key,
            task.remoteVideoId,
            task.model,
            controller.signal,
          )
          consecutiveErrors = 0
        } catch (err) {
          if (controller.signal.aborted) return
          consecutiveErrors += 1
          if (consecutiveErrors > Math.max(3, settings.maxRetries)) {
            throw err
          }
          const msg = err instanceof Error ? err.message : String(err)
          this.updateTask(task, { stageText: `查询波动（${msg}），稍后继续轮询…` })
          await sleep(Math.min(20_000, 2000 * consecutiveErrors), controller.signal)
          continue
        }

        if (pollRes.status === 'failed') {
          throw new Error(pollRes.error || '云端视频渲染失败')
        }

        if (pollRes.status === 'succeeded' && pollRes.videoUrl) {
          this.updateTask(task, {
            status: 'downloading',
            progress: 92,
            stageText: '云端渲染完成，宿主正在直下 MP4…',
            remoteVideoUrl: pollRes.videoUrl,
          })

          const { fullPath, fileName } = this.store.allocateVideoPath(task.id)
          const { sizeBytes } = await this.client.downloadVideoToFile(
            pollRes.videoUrl,
            baseUrl,
            keyEntry.key,
            fullPath,
            controller.signal,
          )

          this.updateTask(task, {
            status: 'succeeded',
            progress: 100,
            stageText: '已生成并落盘到本地',
            localFilePath: fullPath,
            localFileName: fileName,
            fileSizeBytes: sizeBytes,
            error: undefined,
          })
          return
        }

        const nextProgress = Math.max(task.progress, Math.min(89, pollRes.progress))
        this.updateTask(task, {
          status: 'polling',
          progress: nextProgress,
          stageText: pollRes.status === 'queued' ? '云端排队渲染中…' : `云端渲染中（${nextProgress}%）`,
        })
      }
    } catch (err) {
      if (controller.signal.aborted) return
      const errMsg = err instanceof Error ? err.message : String(err)
      this.updateTask(task, {
        status: 'failed',
        stageText: '生成失败',
        error: errMsg,
      })
    } finally {
      this.controllers.delete(task.id)
    }
  }

  async generateFirstFrameImages(input: ImageGenerationInput): Promise<ImageAsset[]> {
    const settings = this.config.getSettings()
    const baseUrl = this.config.getEffectiveBaseUrl()
    const merged: ImageGenerationInput = {
      ...input,
      model: input.model?.trim() || settings.defaultImageModel,
      size: input.size?.trim() || '2K',
    }
    const validated = validateAndBuildImagePayload(merged)

    const triedKeys = new Set<string>()
    let items: Awaited<ReturnType<AgnesClient['generateImages']>> | null = null
    let usedKey: KeyEntry | null = null

    while (true) {
      const picked = this.pickNextKey(triedKeys)
      const keyEntry = picked.key
      if (!keyEntry) {
        throw new Error(`所有 Key 均处于冷却状态，请约 ${Math.ceil(picked.waitMs / 1000)} 秒后再试`)
      }
      try {
        items = await this.client.generateImages(
          baseUrl,
          keyEntry.key,
          merged,
          ref => this.store.resolveMediaForApi(ref),
        )
        usedKey = keyEntry
        this.config.markKeySuccess(keyEntry.id)
        break
      } catch (err) {
        const apiErr = err instanceof AgnesApiError ? err : null
        const errMsg = err instanceof Error ? err.message : String(err)
        if (apiErr?.isRateLimit || apiErr?.isAuthError) {
          this.config.markKeyCooldown(
            keyEntry.id,
            apiErr.isAuthError ? 5 * 60_000 : 30_000,
            `${apiErr.statusCode}: ${errMsg}`,
          )
          triedKeys.add(keyEntry.id)
          if (triedKeys.size < this.config.getActiveKeys().length) {
            continue
          }
        }
        throw err
      }
    }

    const saved: ImageAsset[] = []
    for (const item of items ?? []) {
      let buf: Buffer
      let ext = '.png'
      if (item.b64Json) {
        buf = Buffer.from(item.b64Json, 'base64')
      } else if (item.url) {
        buf = await this.client.downloadBuffer(item.url, baseUrl, usedKey.key)
        if (/\.jpe?g(\?|$)/i.test(item.url)) ext = '.jpg'
        else if (/\.webp(\?|$)/i.test(item.url)) ext = '.webp'
      } else {
        continue
      }

      const file = this.store.saveFrameBuffer(buf, ext, validated.mode === 'edit' ? 'edit' : 'img')
      const asset: ImageAsset = {
        id: randomUUID(),
        createdAt: Date.now(),
        mode: validated.mode,
        prompt: validated.cleanPrompt,
        model: validated.payload.model,
        size: validated.payload.size,
        aspectRatio: validated.aspectRatio,
        referenceImages: merged.referenceImages?.filter(Boolean),
        localFilePath: file.fullPath,
        localFileName: file.fileName,
        fileSizeBytes: file.size,
        keyIdUsed: usedKey.id,
      }
      this.store.addImage(asset)
      this.emit({ type: 'image:created', data: asset })
      saved.push(asset)
    }

    return saved
  }
}
