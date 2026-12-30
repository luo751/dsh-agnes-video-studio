import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { atomicWriteFileSync } from './fs-utils.js'
import type {
  CharacterProfile,
  ImageAsset,
  LlmUsageRecord,
  LlmUsageSummary,
  PersistedHistory,
  VideoTask,
} from './types.js'

const execFileAsync = promisify(execFile)

export const MIME_BY_EXT: Readonly<Record<string, string>> = {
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

const ALLOWED_MEDIA_EXTS = new Set<string>(Object.keys(MIME_BY_EXT))
const BLOCKED_FILENAMES = new Set<string>(['config.json', 'history.json'])
const BLOCKED_EXTS = new Set<string>(['.json', '.tmp', '.part', '.env', '.key', '.pem', '.txt', '.log'])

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

export class MediaAccessError extends Error {
  readonly statusCode: number

  constructor(message: string, statusCode = 403) {
    super(message)
    this.name = 'MediaAccessError'
    this.statusCode = statusCode
  }
}

export function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  return MIME_BY_EXT[ext] ?? 'application/octet-stream'
}

export function isAllowedMediaExt(filePath: string): boolean {
  const base = path.basename(filePath).toLowerCase()
  if (BLOCKED_FILENAMES.has(base)) return false
  const ext = path.extname(base)
  if (!ext || BLOCKED_EXTS.has(ext)) return false
  return ALLOWED_MEDIA_EXTS.has(ext)
}

function normalizePathKey(p: string): string {
  const resolved = path.resolve(p).replace(/[\\/]+$/, '') || path.parse(path.resolve(p)).root
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

function isPathAncestorOrEqual(candidateAncestor: string, targetPath: string): boolean {
  const anc = normalizePathKey(candidateAncestor)
  const tgt = normalizePathKey(targetPath)
  const rel = path.relative(anc, tgt)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

function isDangerousRootDir(dir: string, dataDir: string): boolean {
  const resolved = path.resolve(dir)
  const realDir = fs.existsSync(resolved) ? fs.realpathSync(resolved) : resolved
  if (path.parse(resolved).root === resolved || path.parse(realDir).root === realDir) return true

  const home = path.resolve(os.homedir())
  const realHome = fs.existsSync(home) ? fs.realpathSync(home) : home
  if (normalizePathKey(resolved) === normalizePathKey(home) || normalizePathKey(realDir) === normalizePathKey(realHome)) {
    return true
  }

  const resolvedData = path.resolve(dataDir)
  const realData = fs.existsSync(resolvedData) ? fs.realpathSync(resolvedData) : resolvedData
  if (isPathAncestorOrEqual(resolved, resolvedData) || isPathAncestorOrEqual(realDir, realData)) {
    return true
  }

  return false
}

export function isPathInside(candidatePath: string, rootDir: string): boolean {
  const resolvedRoot = path.resolve(rootDir)
  const resolvedCandidate = path.resolve(candidatePath)
  const rel = path.relative(resolvedRoot, resolvedCandidate)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

export function assertPathInsideRoots(candidatePath: string, allowedRoots: readonly string[]): string {
  const raw = String(candidatePath ?? '').trim()
  if (!raw || raw.includes('\0')) {
    throw new MediaAccessError('无效的文件路径', 400)
  }
  const resolved = path.resolve(raw)
  // Resolve symlinks if the file already exists
  const realCandidate = fs.existsSync(resolved) ? fs.realpathSync(resolved) : resolved
  for (const root of allowedRoots) {
    const resolvedRoot = path.resolve(root)
    const realRoot = fs.existsSync(resolvedRoot) ? fs.realpathSync(resolvedRoot) : resolvedRoot
    if (isPathInside(realCandidate, realRoot)) {
      return realCandidate
    }
  }
  throw new MediaAccessError('路径超出允许的工作目录边界', 403)
}

export function assertSafeMediaFile(
  candidatePath: string,
  allowedRoots: readonly string[],
  options?: { mustExist?: boolean },
): string {
  const raw = String(candidatePath ?? '').trim()
  if (!raw || raw.includes('\0')) {
    throw new MediaAccessError('无效的媒体文件路径', 400)
  }
  if (!isAllowedMediaExt(raw)) {
    throw new MediaAccessError('仅允许访问受支持的媒体文件类型，已拦截敏感或非媒体文件', 403)
  }

  const mustExist = options?.mustExist ?? true
  const resolved = path.resolve(raw)
  const exists = fs.existsSync(resolved)
  if (mustExist && !exists) {
    throw new MediaAccessError('文件不存在', 404)
  }

  const safePath = assertPathInsideRoots(resolved, allowedRoots)

  // Re-validate after symlink resolution so a symlink `a.png -> config.json` cannot bypass the check
  if (!isAllowedMediaExt(safePath)) {
    throw new MediaAccessError('目标文件类型不受允许，已拦截访问', 403)
  }

  if (exists) {
    const stat = fs.statSync(safePath)
    if (!stat.isFile()) {
      throw new MediaAccessError('目标路径不是常规文件', 403)
    }
  }

  return safePath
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
  private legacyMediaRoots = new Set<string>()
  private dirty = false
  private flushTimer: ReturnType<typeof setTimeout> | null = null
  private readonly saveDebounceMs: number

  constructor(dataDir: string, getOutputDir: () => string, options?: { saveDebounceMs?: number }) {
    this.dataDir = path.resolve(dataDir)
    this.historyPath = path.join(this.dataDir, 'history.json')
    this.getOutputDir = getOutputDir
    this.saveDebounceMs = options?.saveDebounceMs ?? 400
    this.history = { version: 1, tasks: [], images: [], characters: [], llmUsage: [] }
    this.load()
    this.collectLegacyMediaRoots()
  }

  /**
   * Extracts safe, read-only parent directories from existing local media files
   * recorded in `history.json` so legacy users upgrading from older `cwd`-based
   * output directories keep uninterrupted access to historical videos/images/portraits.
   */
  private collectLegacyMediaRoots(): void {
    const candidates: string[] = []
    for (const t of this.history.tasks) {
      if (t.localFilePath) candidates.push(t.localFilePath)
      if (t.firstFrame) candidates.push(t.firstFrame)
      if (t.lastFrame) candidates.push(t.lastFrame)
      for (const p of t.referenceImages ?? []) candidates.push(p)
      for (const p of t.referenceAudios ?? []) candidates.push(p)
    }
    for (const img of this.history.images) {
      if (img.localFilePath) candidates.push(img.localFilePath)
      for (const p of img.referenceImages ?? []) candidates.push(p)
    }
    for (const ch of this.history.characters ?? []) {
      for (const p of ch.referenceImages ?? []) candidates.push(p)
    }

    for (const raw of candidates) {
      const trimmed = raw.trim()
      if (!trimmed || /^https?:\/\//i.test(trimmed) || /^data:/i.test(trimmed)) continue
      if (!isAllowedMediaExt(trimmed)) continue
      try {
        const resolved = path.resolve(trimmed)
        if (!fs.existsSync(resolved)) continue
        const real = fs.realpathSync(resolved)
        if (!isAllowedMediaExt(real)) continue
        if (!fs.statSync(real).isFile()) continue
        const parentDir = path.dirname(real)
        if (!isDangerousRootDir(parentDir, this.dataDir)) {
          this.legacyMediaRoots.add(parentDir)
        }
      } catch {
        // Ignore inaccessible legacy paths
      }
    }
  }

  /**
   * Returns readable media roots ONLY — strictly excludes `this.dataDir` top-level
   * (where `config.json` and `history.json` reside), filesystem roots, and `os.homedir()`.
   */
  getAllowedMediaRoots(): string[] {
    const roots = new Map<string, string>()
    const addRoot = (dir: string): void => {
      const resolved = path.resolve(dir)
      if (isDangerousRootDir(resolved, this.dataDir)) return
      const key = normalizePathKey(resolved)
      if (!roots.has(key)) roots.set(key, resolved)
    }

    addRoot(this.getOutputDir())
    addRoot(path.join(this.dataDir, 'media'))
    addRoot(path.join(this.dataDir, 'uploads'))
    addRoot(path.join(this.dataDir, 'frames'))
    for (const legacyDir of this.legacyMediaRoots) {
      addRoot(legacyDir)
    }
    return [...roots.values()]
  }

  getAllowedRoots(): string[] {
    return this.getAllowedMediaRoots()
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

  private writeHistoryNow(): void {
    atomicWriteFileSync(this.historyPath, JSON.stringify(this.history, null, 2), 'utf8')
    this.dirty = false
  }

  private save(immediate = true): void {
    if (immediate) {
      if (this.flushTimer) {
        clearTimeout(this.flushTimer)
        this.flushTimer = null
      }
      this.writeHistoryNow()
      return
    }
    this.dirty = true
    if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => {
        this.flushTimer = null
        if (this.dirty) {
          try {
            this.writeHistoryNow()
          } catch {
            // Retain dirty flag for next flush
          }
        }
      }, this.saveDebounceMs)
      this.flushTimer.unref?.()
    }
  }

  flush(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
      this.flushTimer = null
    }
    if (this.dirty) {
      this.writeHistoryNow()
    }
  }

  dispose(): void {
    this.flush()
  }

  private collectReferencedLocalPathKeys(extraPaths: readonly string[] = []): Set<string> {
    const refs = new Set<string>()
    const addRef = (p?: string): void => {
      if (!p) return
      const trimmed = p.trim()
      if (!trimmed || /^https?:\/\//i.test(trimmed) || /^data:/i.test(trimmed)) return
      try {
        const resolved = path.resolve(trimmed)
        refs.add(normalizePathKey(resolved))
        if (fs.existsSync(resolved)) {
          refs.add(normalizePathKey(fs.realpathSync(resolved)))
        }
      } catch {
        // ignore
      }
    }

    for (const t of this.history.tasks) {
      addRef(t.localFilePath)
      addRef(t.firstFrame)
      addRef(t.lastFrame)
      for (const p of t.referenceImages ?? []) addRef(p)
      for (const p of t.referenceAudios ?? []) addRef(p)
    }
    for (const img of this.history.images) {
      addRef(img.localFilePath)
      for (const p of img.referenceImages ?? []) addRef(p)
    }
    for (const ch of this.history.characters ?? []) {
      for (const p of ch.referenceImages ?? []) addRef(p)
    }
    for (const p of extraPaths) addRef(p)
    return refs
  }

  private isFileStillReferenced(filePath: string): boolean {
    const refs = this.collectReferencedLocalPathKeys()
    const resolved = path.resolve(filePath)
    if (refs.has(normalizePathKey(resolved))) return true
    try {
      if (fs.existsSync(resolved) && refs.has(normalizePathKey(fs.realpathSync(resolved)))) return true
    } catch {
      // ignore
    }
    return false
  }

  listTasks(): VideoTask[] {
    return [...this.history.tasks].sort((a, b) => b.createdAt - a.createdAt)
  }

  getTask(id: string): VideoTask | undefined {
    return this.history.tasks.find(t => t.id === id)
  }

  upsertTask(task: VideoTask, opts?: { immediate?: boolean }): VideoTask {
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
    this.save(opts?.immediate ?? true)
    return task
  }

  deleteTask(id: string, removeFile = false): boolean {
    const task = this.getTask(id)
    if (!task) return false
    const fileToDelete = task.localFilePath
    this.history.tasks = this.history.tasks.filter(t => t.id !== id)
    if (removeFile && fileToDelete && !this.isFileStillReferenced(fileToDelete)) {
      try {
        const safe = assertSafeMediaFile(fileToDelete, this.getAllowedMediaRoots(), { mustExist: false })
        if (fs.existsSync(safe)) fs.unlinkSync(safe)
      } catch {
        // Ignore file delete errors
      }
    }
    this.save(true)
    return true
  }

  toggleFavorite(id: string): VideoTask | undefined {
    const task = this.getTask(id)
    if (!task) return undefined
    task.favorite = !task.favorite
    task.updatedAt = Date.now()
    this.save(true)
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
    this.save(true)
    return asset
  }

  deleteImage(id: string, removeFile = false): boolean {
    const asset = this.getImage(id)
    if (!asset) return false
    const fileToDelete = asset.localFilePath
    this.history.images = this.history.images.filter(i => i.id !== id)
    if (removeFile && fileToDelete && !this.isFileStillReferenced(fileToDelete)) {
      try {
        const safe = assertSafeMediaFile(fileToDelete, this.getAllowedMediaRoots(), { mustExist: false })
        if (fs.existsSync(safe)) fs.unlinkSync(safe)
      } catch {
        // Ignore
      }
    }
    this.save(true)
    return true
  }

  toggleImageFavorite(id: string): ImageAsset | undefined {
    const asset = this.getImage(id)
    if (!asset) return undefined
    asset.favorite = !asset.favorite
    this.save(true)
    return asset
  }

  recordLlmUsage(record: LlmUsageRecord): LlmUsageSummary {
    const list = this.history.llmUsage ?? []
    list.unshift(record)
    this.history.llmUsage = list.slice(0, 500)
    this.save(true)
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
    this.save(true)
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
    const allowedRoots = this.getAllowedMediaRoots()
    for (const ref of refs) {
      if (!/^https?:\/\//i.test(ref)) {
        assertSafeMediaFile(ref, allowedRoots, { mustExist: false })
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
    this.save(true)
    return profile
  }

  deleteCharacter(id: string): boolean {
    const list = this.history.characters ?? []
    const next = list.filter(c => c.id !== id)
    if (next.length === list.length) return false
    this.history.characters = next
    this.save(true)
    return true
  }

  /**
   * Removes unreferenced media files from `uploads/` and `frames/` directories
   * without touching any asset still referenced by tasks, images, characters,
   * or in-flight jobs.
   */
  cleanupOrphanCacheFiles(extraReferencedPaths: readonly string[] = []): {
    removedCount: number
    freedBytes: number
  } {
    const refs = this.collectReferencedLocalPathKeys(extraReferencedPaths)
    const outDir = path.resolve(this.getOutputDir())
    const scanDirs = new Map<string, string>()
    for (const d of [
      path.join(outDir, 'uploads'),
      path.join(outDir, 'frames'),
      path.join(this.dataDir, 'uploads'),
      path.join(this.dataDir, 'frames'),
    ]) {
      const key = normalizePathKey(d)
      if (!scanDirs.has(key)) scanDirs.set(key, d)
    }

    let removedCount = 0
    let freedBytes = 0
    const allowedRoots = this.getAllowedMediaRoots()

    for (const dir of scanDirs.values()) {
      if (!fs.existsSync(dir)) continue
      let entries: fs.Dirent[]
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true })
      } catch {
        continue
      }
      for (const ent of entries) {
        if (!ent.isFile()) continue
        const full = path.join(dir, ent.name)
        if (!isAllowedMediaExt(full)) continue
        try {
          const safe = assertSafeMediaFile(full, allowedRoots, { mustExist: true })
          if (refs.has(normalizePathKey(full)) || refs.has(normalizePathKey(safe))) continue
          const stat = fs.statSync(safe)
          fs.unlinkSync(safe)
          removedCount += 1
          freedBytes += stat.size
        } catch {
          // Skip files that cannot be safely verified or removed
        }
      }
    }

    return { removedCount, freedBytes }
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
    const rawExt = EXT_BY_MIME[mime] ?? (originalName ? path.extname(originalName).toLowerCase() : '')
    const ext = ALLOWED_MEDIA_EXTS.has(rawExt) ? rawExt : (kind === 'image' ? '.png' : '.mp3')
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
    const candidateExt = (ext.startsWith('.') ? ext : `.${ext}`).toLowerCase()
    const safeExt = ALLOWED_MEDIA_EXTS.has(candidateExt) ? candidateExt : '.png'
    const fileName = `${prefix}_${Date.now()}_${randomUUID().slice(0, 6)}${safeExt}`
    const fullPath = path.join(dir, fileName)
    fs.writeFileSync(fullPath, buf)
    return { fullPath, fileName, size: buf.length }
  }

  /**
   * Converts a local media file inside allowed media roots into a Base64 Data URI for
   * Agnes API inputs; passes http(s) URLs and existing data URIs through unchanged.
   */
  resolveMediaForApi(ref: string): string {
    const trimmed = ref.trim()
    if (!trimmed) throw new Error('媒体引用不能为空')
    if (/^https?:\/\//i.test(trimmed) || /^data:(image|audio)\//i.test(trimmed)) {
      return trimmed
    }
    const safePath = assertSafeMediaFile(trimmed, this.getAllowedMediaRoots(), { mustExist: true })
    const mime = getMimeType(safePath)
    const buf = fs.readFileSync(safePath)
    return `data:${mime};base64,${buf.toString('base64')}`
  }

  resolveSafeLocalFile(filePath: string): string {
    return assertSafeMediaFile(filePath, this.getAllowedMediaRoots(), { mustExist: true })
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
