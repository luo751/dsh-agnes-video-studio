import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import type {
  CharacterProfile,
  ImageAsset,
  LlmUsageRecord,
  LlmUsageSummary,
  PersistedHistory,
  VideoTask,
} from './types.js'

const execFileAsync = promisify(execFile)

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.aac': 'audio/aac',
}

const EXT_BY_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/mp4': '.m4a',
  'audio/ogg': '.ogg',
  'audio/aac': '.aac',
  'video/mp4': '.mp4',
}

export function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  return MIME_BY_EXT[ext] ?? 'application/octet-stream'
}

export function isPathInside(candidatePath: string, rootDir: string): boolean {
  const resolvedRoot = path.resolve(rootDir)
  const resolvedCandidate = path.resolve(candidatePath)
  const rel = path.relative(resolvedRoot, resolvedCandidate)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

export function assertPathInsideRoots(candidatePath: string, allowedRoots: readonly string[]): string {
  const resolved = path.resolve(candidatePath)
  // Resolve symlinks if the file already exists
  const realCandidate = fs.existsSync(resolved) ? fs.realpathSync(resolved) : resolved
  for (const root of allowedRoots) {
    const resolvedRoot = path.resolve(root)
    const realRoot = fs.existsSync(resolvedRoot) ? fs.realpathSync(resolvedRoot) : resolvedRoot
    if (isPathInside(realCandidate, realRoot)) {
      return realCandidate
    }
  }
  throw new Error('路径超出允许的工作目录边界')
}

export async function probeFfmpegAvailable(): Promise<boolean> {
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 3000 })
    return true
  } catch {
    return false
  }
}

export class StudioStore {
  readonly dataDir: string
  readonly historyPath: string
  private getOutputDir: () => string
  private history: PersistedHistory

  constructor(dataDir: string, getOutputDir: () => string) {
    this.dataDir = path.resolve(dataDir)
    this.historyPath = path.join(this.dataDir, 'history.json')
    this.getOutputDir = getOutputDir
    this.history = { version: 1, tasks: [], images: [], characters: [], llmUsage: [] }
    this.load()
  }

  getAllowedRoots(): string[] {
    return [this.dataDir, path.resolve(this.getOutputDir())]
  }

  private load(): void {
    try {
      if (!fs.existsSync(this.historyPath)) return
      const raw = fs.readFileSync(this.historyPath, 'utf8')
      const parsed = JSON.parse(raw) as Partial<PersistedHistory>
      this.history = {
        version: 1,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        images: Array.isArray(parsed.images) ? parsed.images : [],
        characters: Array.isArray(parsed.characters) ? parsed.characters : [],
        llmUsage: Array.isArray(parsed.llmUsage) ? parsed.llmUsage : [],
      }
    } catch {
      this.history = { version: 1, tasks: [], images: [], characters: [], llmUsage: [] }
    }
  }

  private save(): void {
    fs.mkdirSync(this.dataDir, { recursive: true })
    const tmpPath = `${this.historyPath}.${process.pid}.tmp`
    fs.writeFileSync(tmpPath, JSON.stringify(this.history, null, 2), 'utf8')
    fs.renameSync(tmpPath, this.historyPath)
  }

  listTasks(): VideoTask[] {
    return [...this.history.tasks].sort((a, b) => b.createdAt - a.createdAt)
  }

  getTask(id: string): VideoTask | undefined {
    return this.history.tasks.find(t => t.id === id)
  }

  upsertTask(task: VideoTask): VideoTask {
    const idx = this.history.tasks.findIndex(t => t.id === task.id)
    if (idx >= 0) {
      this.history.tasks[idx] = task
    } else {
      this.history.tasks.unshift(task)
    }
    // Keep history bounded to latest 500 entries
    if (this.history.tasks.length > 500) {
      this.history.tasks = this.history.tasks.slice(0, 500)
    }
    this.save()
    return task
  }

  deleteTask(id: string, removeFile = false): boolean {
    const task = this.getTask(id)
    if (!task) return false
    if (removeFile && task.localFilePath) {
      try {
        const safe = assertPathInsideRoots(task.localFilePath, this.getAllowedRoots())
        if (fs.existsSync(safe)) fs.unlinkSync(safe)
      } catch {
        // Ignore file delete errors
      }
    }
    this.history.tasks = this.history.tasks.filter(t => t.id !== id)
    this.save()
    return true
  }

  toggleFavorite(id: string): VideoTask | undefined {
    const task = this.getTask(id)
    if (!task) return undefined
    task.favorite = !task.favorite
    task.updatedAt = Date.now()
    this.save()
    return task
  }

  listImages(): ImageAsset[] {
    return [...this.history.images].sort((a, b) => b.createdAt - a.createdAt)
  }

  getImage(id: string): ImageAsset | undefined {
    return this.history.images.find(i => i.id === id)
  }

  addImage(asset: ImageAsset): ImageAsset {
    this.history.images.unshift(asset)
    if (this.history.images.length > 300) {
      this.history.images = this.history.images.slice(0, 300)
    }
    this.save()
    return asset
  }

  deleteImage(id: string, removeFile = false): boolean {
    const asset = this.getImage(id)
    if (!asset) return false
    if (removeFile && asset.localFilePath) {
      try {
        const safe = assertPathInsideRoots(asset.localFilePath, this.getAllowedRoots())
        if (fs.existsSync(safe)) fs.unlinkSync(safe)
      } catch {
        // Ignore
      }
    }
    this.history.images = this.history.images.filter(i => i.id !== id)
    this.save()
    return true
  }

  toggleImageFavorite(id: string): ImageAsset | undefined {
    const asset = this.getImage(id)
    if (!asset) return undefined
    asset.favorite = !asset.favorite
    this.save()
    return asset
  }

  recordLlmUsage(record: LlmUsageRecord): LlmUsageSummary {
    const list = this.history.llmUsage ?? []
    list.unshift(record)
    this.history.llmUsage = list.slice(0, 500)
    this.save()
    return this.getLlmUsageSummary()
  }

  getLlmUsageSummary(limit = 50): LlmUsageSummary {
    const records = this.history.llmUsage ?? []
    let totalInputTokens = 0
    let totalOutputTokens = 0
    const byModelMap = new Map<
      string,
      { provider: string; model: string; calls: number; inputTokens: number; outputTokens: number; totalTokens: number }
    >()

    for (const r of records) {
      totalInputTokens += r.inputTokens
      totalOutputTokens += r.outputTokens
      const key = `${r.provider}::${r.model}`
      const cur = byModelMap.get(key) ?? {
        provider: r.provider,
        model: r.model,
        calls: 0,
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
      }
      cur.calls += 1
      cur.inputTokens += r.inputTokens
      cur.outputTokens += r.outputTokens
      cur.totalTokens += r.totalTokens
      byModelMap.set(key, cur)
    }

    return {
      totalCalls: records.length,
      totalInputTokens,
      totalOutputTokens,
      totalTokens: totalInputTokens + totalOutputTokens,
      byModel: [...byModelMap.values()].sort((a, b) => b.totalTokens - a.totalTokens),
      recent: records.slice(0, limit),
    }
  }

  resetLlmUsage(): LlmUsageSummary {
    this.history.llmUsage = []
    this.save()
    return this.getLlmUsageSummary()
  }

  listCharacters(): CharacterProfile[] {
    return [...(this.history.characters ?? [])].sort((a, b) => b.updatedAt - a.updatedAt)
  }

  getCharacter(id: string): CharacterProfile | undefined {
    return (this.history.characters ?? []).find(c => c.id === id)
  }

  upsertCharacter(input: {
    id?: string
    name: string
    appearancePrompt: string
    referenceImages?: string[]
    notes?: string
  }): CharacterProfile {
    const cleanName = input.name.trim()
    if (!cleanName) throw new Error('角色名称不能为空')
    const cleanAppearance = input.appearancePrompt.trim()
    const refs = (input.referenceImages ?? []).map(s => s.trim()).filter(Boolean).slice(0, 3)
    if (!cleanAppearance && refs.length === 0) {
      throw new Error('请至少填写外貌特征词或上传 1 张角色立绘')
    }
    for (const ref of refs) {
      if (!/^https?:\/\//i.test(ref)) {
        assertPathInsideRoots(ref, this.getAllowedRoots())
      }
    }

    const now = Date.now()
    const list = this.history.characters ?? []
    const existingIdx = input.id ? list.findIndex(c => c.id === input.id) : -1
    const profile: CharacterProfile =
      existingIdx >= 0
        ? {
            ...list[existingIdx]!,
            updatedAt: now,
            name: cleanName,
            appearancePrompt: cleanAppearance,
            referenceImages: refs,
            notes: input.notes?.trim() || undefined,
          }
        : {
            id: randomUUID(),
            createdAt: now,
            updatedAt: now,
            name: cleanName,
            appearancePrompt: cleanAppearance,
            referenceImages: refs,
            notes: input.notes?.trim() || undefined,
          }

    if (existingIdx >= 0) {
      list[existingIdx] = profile
    } else {
      list.unshift(profile)
    }
    this.history.characters = list.slice(0, 200)
    this.save()
    return profile
  }

  deleteCharacter(id: string): boolean {
    const list = this.history.characters ?? []
    const next = list.filter(c => c.id !== id)
    if (next.length === list.length) return false
    this.history.characters = next
    this.save()
    return true
  }

  allocateVideoPath(taskId: string): { fullPath: string; fileName: string } {
    const now = new Date()
    const dateFolder = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const dir = path.join(path.resolve(this.getOutputDir()), dateFolder)
    fs.mkdirSync(dir, { recursive: true })
    const shortId = taskId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || randomUUID().slice(0, 8)
    const fileName = `agnes_${shortId}.mp4`
    return { fullPath: path.join(dir, fileName), fileName }
  }

  saveUploadedBase64(dataUri: string, kind: 'image' | 'audio', originalName?: string): {
    fullPath: string
    fileName: string
    mime: string
    size: number
  } {
    const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUri.trim())
    if (!match || !match[1] || !match[2]) {
      throw new Error('无效的上传文件格式，需要 Base64 Data URI')
    }
    const mime = match[1].toLowerCase()
    const allowedPrefix = kind === 'image' ? 'image/' : 'audio/'
    if (!mime.startsWith(allowedPrefix)) {
      throw new Error(kind === 'image' ? '仅支持图片文件' : '仅支持音频文件')
    }
    const buf = Buffer.from(match[2], 'base64')
    const maxBytes = kind === 'image' ? 15 * 1024 * 1024 : 20 * 1024 * 1024
    if (buf.length === 0 || buf.length > maxBytes) {
      throw new Error(`文件大小超限（最大 ${Math.round(maxBytes / 1024 / 1024)}MB）`)
    }
    const ext = EXT_BY_MIME[mime] ?? (originalName ? path.extname(originalName).toLowerCase() : '') ?? (kind === 'image' ? '.png' : '.mp3')
    const dir = path.join(path.resolve(this.getOutputDir()), 'uploads')
    fs.mkdirSync(dir, { recursive: true })
    const fileName = `${kind}_${Date.now()}_${randomUUID().slice(0, 6)}${ext}`
    const fullPath = path.join(dir, fileName)
    fs.writeFileSync(fullPath, buf)
    return { fullPath, fileName, mime, size: buf.length }
  }

  saveFrameBuffer(buf: Buffer, ext = '.png', prefix = 'frame'): { fullPath: string; fileName: string; size: number } {
    const dir = path.join(path.resolve(this.getOutputDir()), 'frames')
    fs.mkdirSync(dir, { recursive: true })
    const safeExt = ext.startsWith('.') ? ext : `.${ext}`
    const fileName = `${prefix}_${Date.now()}_${randomUUID().slice(0, 6)}${safeExt}`
    const fullPath = path.join(dir, fileName)
    fs.writeFileSync(fullPath, buf)
    return { fullPath, fileName, size: buf.length }
  }

  /**
   * Converts a local file path inside allowedRoots into a Base64 Data URI for
   * Agnes API inputs; passes http(s) URLs and existing data URIs through unchanged.
   */
  resolveMediaForApi(ref: string): string {
    const trimmed = ref.trim()
    if (!trimmed) throw new Error('媒体引用不能为空')
    if (/^https?:\/\//i.test(trimmed) || /^data:(image|audio)\//i.test(trimmed)) {
      return trimmed
    }
    const safePath = assertPathInsideRoots(trimmed, this.getAllowedRoots())
    if (!fs.existsSync(safePath)) {
      throw new Error(`本地参考文件不存在: ${path.basename(safePath)}`)
    }
    const mime = getMimeType(safePath)
    const buf = fs.readFileSync(safePath)
    return `data:${mime};base64,${buf.toString('base64')}`
  }

  resolveSafeLocalFile(filePath: string): string {
    const safe = assertPathInsideRoots(filePath, this.getAllowedRoots())
    if (!fs.existsSync(safe)) {
      throw new Error('文件不存在')
    }
    return safe
  }

  async extractLastFrame(taskId: string): Promise<ImageAsset> {
    const task = this.getTask(taskId)
    if (!task || !task.localFilePath) {
      throw new Error('该任务尚无本地视频文件')
    }
    const safeVideo = this.resolveSafeLocalFile(task.localFilePath)
    const dir = path.join(path.resolve(this.getOutputDir()), 'frames')
    fs.mkdirSync(dir, { recursive: true })
    const fileName = `tail_${task.id.slice(0, 8)}_${Date.now()}.jpg`
    const outPath = path.join(dir, fileName)

    try {
      await execFileAsync(
        'ffmpeg',
        ['-sseof', '-0.25', '-i', safeVideo, '-update', '1', '-frames:v', '1', '-q:v', '2', '-y', outPath],
        { timeout: 15_000 },
      )
    } catch {
      // Fallback without -update for older ffmpeg versions
      await execFileAsync(
        'ffmpeg',
        ['-sseof', '-0.25', '-i', safeVideo, '-frames:v', '1', '-q:v', '2', '-y', outPath],
        { timeout: 15_000 },
      )
    }

    if (!fs.existsSync(outPath)) {
      throw new Error('FFmpeg 未能提取到尾帧，请确认本机已正确安装 ffmpeg')
    }
    const stat = fs.statSync(outPath)
    const asset: ImageAsset = {
      id: randomUUID(),
      createdAt: Date.now(),
      prompt: `[尾帧提取] ${task.prompt.slice(0, 80)}`,
      model: 'ffmpeg-tail-frame',
      size: task.size,
      localFilePath: outPath,
      localFileName: fileName,
      fileSizeBytes: stat.size,
    }
    return this.addImage(asset)
  }
}
