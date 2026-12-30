import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { atomicWriteFileSync } from './fs-utils.js'
import type {
  AgnesRegion,
  AspectRatio,
  KeyEntry,
  MaskedKeyEntry,
  PublicStudioSettings,
  StudioSettings,
  WebSearchSourceId,
} from './types.js'

export const ALL_WEB_SEARCH_SOURCES: readonly WebSearchSourceId[] = ['dsh', 'moegirl', 'bing', 'wikipedia']
const VALID_WEB_SOURCES = new Set<WebSearchSourceId>(ALL_WEB_SEARCH_SOURCES)

export function sanitizeWebSearchSources(raw: unknown): WebSearchSourceId[] {
  if (!Array.isArray(raw)) return [...ALL_WEB_SEARCH_SOURCES]
  const out: WebSearchSourceId[] = []
  for (const item of raw) {
    if (typeof item === 'string' && VALID_WEB_SOURCES.has(item as WebSearchSourceId)) {
      const id = item as WebSearchSourceId
      if (!out.includes(id)) out.push(id)
    }
  }
  return out
}

export const AGNES_REGION_URLS: Record<'cn' | 'global', string> = {
  cn: 'https://apihub.agnes-ai.cn/v1',
  global: 'https://apihub.agnes-ai.com/v1',
}

export const DEFAULT_VIDEO_MODEL = 'agnes-video-2.5-flash'
export const DEFAULT_IMAGE_MODEL = 'agnes-image-2.5-flash'

const VALID_ASPECT_RATIOS = new Set<AspectRatio>(['16:9', '9:16', '1:1', '4:3', '3:4'])

/**
 * Strips invisible Unicode format/BiDi control characters (zero-width spaces,
 * RTL/LTR overrides, tag chars) to neutralize hidden prompt-injection payloads.
 */
export function stripInvisibleChars(input: string): string {
  return input
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '')
    .replace(/\uDB40[\uDC00-\uDC7F]/g, '')
    .trim()
}

export function maskApiKey(key: string): string {
  const clean = key.trim()
  if (!clean) return ''
  if (clean.length <= 8) return `${clean.slice(0, 2)}****`
  return `${clean.slice(0, 5)}****${clean.slice(-4)}`
}

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (!trimmed) return AGNES_REGION_URLS.cn
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error('Base URL 格式不合法，请输入有效的 http:// 或 https:// 地址')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Base URL 仅支持 http:// 或 https:// 协议')
  }
  if (!parsed.hostname) {
    throw new Error('Base URL 缺少有效主机名')
  }
  return trimmed
}

export function resolveBaseUrl(settings: Pick<StudioSettings, 'region' | 'customBaseUrl'>): string {
  if (settings.region === 'custom' && settings.customBaseUrl.trim()) {
    return normalizeBaseUrl(settings.customBaseUrl)
  }
  if (settings.region === 'global') {
    return AGNES_REGION_URLS.global
  }
  return AGNES_REGION_URLS.cn
}

export function resolveDefaultDataDir(): string {
  return path.join(os.homedir(), '.dsh', 'agnes-video-studio')
}

export function resolveDefaultOutputDir(dataDir?: string): string {
  return path.join(path.resolve(dataDir ?? resolveDefaultDataDir()), 'media')
}

function normalizePathForCompare(p: string): string {
  const resolved = path.resolve(p).replace(/[\\/]+$/, '') || path.parse(path.resolve(p)).root
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

function isFilesystemRoot(p: string): boolean {
  const resolved = path.resolve(p)
  return path.parse(resolved).root === resolved
}

function isPathAncestorOrEqual(candidateAncestor: string, targetPath: string): boolean {
  const anc = normalizePathForCompare(candidateAncestor)
  const tgt = normalizePathForCompare(targetPath)
  const rel = path.relative(anc, tgt)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

/**
 * Validates that an output directory is not a dangerous top-level root
 * (filesystem root, user home directory root, or plugin config `dataDir` itself / any ancestor of `dataDir`).
 */
export function validateOutputDir(candidateDir: string, dataDir?: string): string {
  const raw = String(candidateDir ?? '').trim()
  if (!raw) {
    throw new Error('本地保存目录不能为空')
  }
  if (raw.includes('\0')) {
    throw new Error('本地保存目录包含非法字符')
  }
  const resolved = path.resolve(raw)
  const realResolved = fs.existsSync(resolved) ? fs.realpathSync(resolved) : resolved

  if (isFilesystemRoot(resolved) || isFilesystemRoot(realResolved)) {
    throw new Error('本地保存目录不能设为系统根目录（如 / 或 C:\\）')
  }

  const homeDir = path.resolve(os.homedir())
  const realHomeDir = fs.existsSync(homeDir) ? fs.realpathSync(homeDir) : homeDir
  if (
    normalizePathForCompare(resolved) === normalizePathForCompare(homeDir) ||
    normalizePathForCompare(realResolved) === normalizePathForCompare(realHomeDir)
  ) {
    throw new Error('本地保存目录不能设为用户主目录根路径，请使用子目录')
  }

  const resolvedDataDir = path.resolve(dataDir ?? resolveDefaultDataDir())
  const realDataDir = fs.existsSync(resolvedDataDir) ? fs.realpathSync(resolvedDataDir) : resolvedDataDir
  if (
    isPathAncestorOrEqual(resolved, resolvedDataDir) ||
    isPathAncestorOrEqual(realResolved, realDataDir)
  ) {
    throw new Error('本地保存目录不能设为插件配置根目录或其上级目录（请使用子目录如 media）')
  }

  return resolved
}

export function createDefaultSettings(overrides?: Partial<StudioSettings>, dataDir?: string): StudioSettings {
  const envBase = process.env.AGNES_BASE_URL?.trim()
  const region: AgnesRegion = overrides?.region ?? (envBase ? 'custom' : 'cn')
  return {
    region,
    customBaseUrl: overrides?.customBaseUrl ?? envBase ?? '',
    keys: overrides?.keys ?? [],
    outputDir: overrides?.outputDir ?? resolveDefaultOutputDir(dataDir),
    defaultModel: overrides?.defaultModel ?? DEFAULT_VIDEO_MODEL,
    defaultImageModel: overrides?.defaultImageModel ?? DEFAULT_IMAGE_MODEL,
    defaultSeconds: overrides?.defaultSeconds ?? 5,
    defaultAspectRatio: overrides?.defaultAspectRatio ?? '16:9',
    rpmIntervalMs: overrides?.rpmIntervalMs ?? 6000,
    pollIntervalMs: overrides?.pollIntervalMs ?? 4000,
    maxPollDurationMs: overrides?.maxPollDurationMs ?? 10 * 60 * 1000,
    maxRetries: overrides?.maxRetries ?? 3,
    queueFullMaxRetries: overrides?.queueFullMaxRetries ?? 20,
    imageMaxConcurrency: overrides?.imageMaxConcurrency ?? 2,
    webSearchSources: overrides?.webSearchSources ? sanitizeWebSearchSources(overrides.webSearchSources) : [...ALL_WEB_SEARCH_SOURCES],
    optimizerProvider: overrides?.optimizerProvider ?? '',
    optimizerModel: overrides?.optimizerModel ?? '',
    standalone: overrides?.standalone ?? false,
    standalonePort: overrides?.standalonePort ?? 18923,
  }
}

export class ConfigManager {
  readonly dataDir: string
  readonly configPath: string
  private settings: StudioSettings
  private explicitOutputDirConfigured = false

  constructor(options?: { dataDir?: string; initial?: Partial<StudioSettings> }) {
    this.dataDir = path.resolve(options?.dataDir ?? resolveDefaultDataDir())
    this.configPath = path.join(this.dataDir, 'config.json')
    if (options?.initial?.outputDir?.trim()) {
      this.explicitOutputDirConfigured = true
    }
    this.settings = this.sanitizeSettings(createDefaultSettings(options?.initial, this.dataDir))
    this.loadFromDisk()
  }

  hasExplicitOutputDir(): boolean {
    return this.explicitOutputDirConfigured
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.configPath)) return
      const raw = fs.readFileSync(this.configPath, 'utf8')
      const parsed = JSON.parse(raw) as Partial<StudioSettings>
      if (typeof parsed.outputDir === 'string' && parsed.outputDir.trim()) {
        this.explicitOutputDirConfigured = true
      }
      this.settings = this.sanitizeSettings({ ...this.settings, ...parsed })
    } catch {
      // Keep default settings if disk config is missing or corrupted
    }
  }

  private saveToDisk(): void {
    atomicWriteFileSync(this.configPath, JSON.stringify(this.settings, null, 2), { encoding: 'utf8', mode: 0o600 })
  }

  private sanitizeSettings(raw: Partial<StudioSettings>): StudioSettings {
    const base = createDefaultSettings(undefined, this.dataDir)
    const region: AgnesRegion =
      raw.region === 'cn' || raw.region === 'global' || raw.region === 'custom' ? raw.region : base.region
    let customBaseUrl = typeof raw.customBaseUrl === 'string' ? raw.customBaseUrl.trim() : base.customBaseUrl
    if (customBaseUrl) {
      try {
        customBaseUrl = normalizeBaseUrl(customBaseUrl)
      } catch {
        customBaseUrl = ''
      }
    }
    const defaultAspectRatio: AspectRatio =
      typeof raw.defaultAspectRatio === 'string' && VALID_ASPECT_RATIOS.has(raw.defaultAspectRatio as AspectRatio)
        ? (raw.defaultAspectRatio as AspectRatio)
        : base.defaultAspectRatio
    const defaultSeconds =
      typeof raw.defaultSeconds === 'number' && Number.isFinite(raw.defaultSeconds)
        ? Math.min(12, Math.max(4, Math.round(raw.defaultSeconds)))
        : base.defaultSeconds
    const rpmIntervalMs =
      typeof raw.rpmIntervalMs === 'number' && Number.isFinite(raw.rpmIntervalMs)
        ? Math.min(120_000, Math.max(0, Math.round(raw.rpmIntervalMs)))
        : base.rpmIntervalMs
    const pollIntervalMs =
      typeof raw.pollIntervalMs === 'number' && Number.isFinite(raw.pollIntervalMs)
        ? Math.min(30_000, Math.max(1000, Math.round(raw.pollIntervalMs)))
        : base.pollIntervalMs
    const maxPollDurationMs =
      typeof raw.maxPollDurationMs === 'number' && Number.isFinite(raw.maxPollDurationMs)
        ? Math.min(30 * 60 * 1000, Math.max(30_000, Math.round(raw.maxPollDurationMs)))
        : base.maxPollDurationMs
    const maxRetries =
      typeof raw.maxRetries === 'number' && Number.isFinite(raw.maxRetries)
        ? Math.min(8, Math.max(0, Math.round(raw.maxRetries)))
        : base.maxRetries
    const queueFullMaxRetries =
      typeof raw.queueFullMaxRetries === 'number' && Number.isFinite(raw.queueFullMaxRetries)
        ? Math.min(60, Math.max(1, Math.round(raw.queueFullMaxRetries)))
        : base.queueFullMaxRetries
    const imageMaxConcurrency =
      typeof raw.imageMaxConcurrency === 'number' && Number.isFinite(raw.imageMaxConcurrency)
        ? Math.min(6, Math.max(1, Math.round(raw.imageMaxConcurrency)))
        : base.imageMaxConcurrency

    const keys: KeyEntry[] = Array.isArray(raw.keys)
      ? raw.keys
          .filter((item): item is KeyEntry => Boolean(item && typeof item.key === 'string' && item.key.trim()))
          .map((item, idx) => ({
            id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : randomUUID(),
            label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : `Key ${idx + 1}`,
            key: item.key.trim(),
            enabled: item.enabled !== false,
            cooldownUntil: typeof item.cooldownUntil === 'number' ? item.cooldownUntil : undefined,
            lastError: typeof item.lastError === 'string' ? item.lastError : undefined,
            successCount: typeof item.successCount === 'number' ? item.successCount : 0,
            failCount: typeof item.failCount === 'number' ? item.failCount : 0,
          }))
      : []

    let outputDir = base.outputDir
    if (typeof raw.outputDir === 'string' && raw.outputDir.trim()) {
      try {
        outputDir = validateOutputDir(raw.outputDir, this.dataDir)
      } catch {
        outputDir = base.outputDir
      }
    }

    return {
      region,
      customBaseUrl,
      keys,
      outputDir,
      defaultModel:
        typeof raw.defaultModel === 'string' && raw.defaultModel.trim()
          ? raw.defaultModel.trim()
          : base.defaultModel,
      defaultImageModel:
        typeof raw.defaultImageModel === 'string' && raw.defaultImageModel.trim()
          ? raw.defaultImageModel.trim()
          : base.defaultImageModel,
      defaultSeconds,
      defaultAspectRatio,
      rpmIntervalMs,
      pollIntervalMs,
      maxPollDurationMs,
      maxRetries,
      queueFullMaxRetries,
      imageMaxConcurrency,
      webSearchSources: raw.webSearchSources !== undefined ? sanitizeWebSearchSources(raw.webSearchSources) : [...ALL_WEB_SEARCH_SOURCES],
      optimizerProvider: typeof raw.optimizerProvider === 'string' ? raw.optimizerProvider.trim() : '',
      optimizerModel: typeof raw.optimizerModel === 'string' ? raw.optimizerModel.trim() : '',
      standalone: Boolean(raw.standalone),
      standalonePort:
        typeof raw.standalonePort === 'number' && raw.standalonePort > 0 && raw.standalonePort < 65536
          ? Math.round(raw.standalonePort)
          : base.standalonePort,
    }
  }

  getSettings(): StudioSettings {
    return this.settings
  }

  getEffectiveBaseUrl(): string {
    return resolveBaseUrl(this.settings)
  }

  /**
   * Returns all enabled API keys, falling back to `process.env.AGNES_API_KEY`
   * when no explicit keys are stored in the pool.
   */
  getActiveKeys(): KeyEntry[] {
    const enabled = this.settings.keys.filter(k => k.enabled && k.key.trim().length > 0)
    if (enabled.length > 0) return enabled
    const envKey = process.env.AGNES_API_KEY?.trim()
    if (envKey) {
      return [
        {
          id: 'env-agnes-api-key',
          label: '环境变量 AGNES_API_KEY',
          key: envKey,
          enabled: true,
        },
      ]
    }
    return []
  }

  getKeyById(id: string): KeyEntry | undefined {
    return this.getActiveKeys().find(k => k.id === id) ?? this.settings.keys.find(k => k.id === id)
  }

  updateSettings(patch: {
    region?: AgnesRegion
    customBaseUrl?: string
    outputDir?: string
    defaultModel?: string
    defaultImageModel?: string
    defaultSeconds?: number
    defaultAspectRatio?: AspectRatio
    rpmIntervalMs?: number
    pollIntervalMs?: number
    maxRetries?: number
    queueFullMaxRetries?: number
    imageMaxConcurrency?: number
    webSearchSources?: WebSearchSourceId[]
    optimizerProvider?: string
    optimizerModel?: string
  }): StudioSettings {
    const nextRegion = patch.region ?? this.settings.region
    if (patch.customBaseUrl !== undefined && patch.customBaseUrl.trim()) {
      normalizeBaseUrl(patch.customBaseUrl)
    } else if (nextRegion === 'custom' && patch.customBaseUrl !== undefined) {
      normalizeBaseUrl(patch.customBaseUrl)
    }
    if (patch.outputDir !== undefined) {
      validateOutputDir(patch.outputDir, this.dataDir)
      this.explicitOutputDirConfigured = true
    }
    this.settings = this.sanitizeSettings({ ...this.settings, ...patch })
    this.saveToDisk()
    return this.settings
  }

  addKey(key: string, label?: string): KeyEntry {
    const cleanKey = key.trim()
    if (!cleanKey) throw new Error('API Key 不能为空')
    const entry: KeyEntry = {
      id: randomUUID(),
      label: label?.trim() || `Agnes Key ${this.settings.keys.length + 1}`,
      key: cleanKey,
      enabled: true,
      successCount: 0,
      failCount: 0,
    }
    this.settings = {
      ...this.settings,
      keys: [...this.settings.keys, entry],
    }
    this.saveToDisk()
    return entry
  }

  toggleKey(id: string, enabled: boolean): KeyEntry {
    const found = this.settings.keys.find(k => k.id === id)
    if (!found) throw new Error('未找到指定的 API Key')
    found.enabled = enabled
    if (enabled) found.cooldownUntil = undefined
    this.saveToDisk()
    return found
  }

  removeKey(id: string): boolean {
    const before = this.settings.keys.length
    this.settings = {
      ...this.settings,
      keys: this.settings.keys.filter(k => k.id !== id),
    }
    if (this.settings.keys.length !== before) {
      this.saveToDisk()
      return true
    }
    return false
  }

  markKeySuccess(id: string): void {
    const found = this.settings.keys.find(k => k.id === id)
    if (!found) return
    found.successCount = (found.successCount ?? 0) + 1
    found.cooldownUntil = undefined
    found.lastError = undefined
    this.saveToDisk()
  }

  markKeyCooldown(id: string, cooldownMs: number, errorMsg: string): void {
    const found = this.settings.keys.find(k => k.id === id)
    if (!found) return
    found.failCount = (found.failCount ?? 0) + 1
    found.cooldownUntil = Date.now() + cooldownMs
    found.lastError = errorMsg
    this.saveToDisk()
  }

  toPublicSettings(ffmpegAvailable: boolean): PublicStudioSettings {
    const now = Date.now()
    const keys: MaskedKeyEntry[] = this.settings.keys.map(k => {
      const remaining = k.cooldownUntil && k.cooldownUntil > now ? k.cooldownUntil - now : 0
      return {
        id: k.id,
        label: k.label,
        keyMasked: maskApiKey(k.key),
        enabled: k.enabled,
        inCooldown: remaining > 0,
        cooldownRemainingMs: remaining,
        lastError: k.lastError,
        successCount: k.successCount ?? 0,
        failCount: k.failCount ?? 0,
      }
    })
    return {
      region: this.settings.region,
      baseUrl: this.getEffectiveBaseUrl(),
      customBaseUrl: this.settings.customBaseUrl,
      keys,
      hasEnvKeyFallback: Boolean(process.env.AGNES_API_KEY?.trim()),
      outputDir: this.settings.outputDir,
      defaultModel: this.settings.defaultModel,
      defaultImageModel: this.settings.defaultImageModel,
      defaultSeconds: this.settings.defaultSeconds,
      defaultAspectRatio: this.settings.defaultAspectRatio,
      rpmIntervalMs: this.settings.rpmIntervalMs,
      pollIntervalMs: this.settings.pollIntervalMs,
      maxPollDurationMs: this.settings.maxPollDurationMs,
      maxRetries: this.settings.maxRetries,
      queueFullMaxRetries: this.settings.queueFullMaxRetries,
      imageMaxConcurrency: this.settings.imageMaxConcurrency,
      webSearchSources: [...this.settings.webSearchSources],
      optimizerProvider: this.settings.optimizerProvider,
      optimizerModel: this.settings.optimizerModel,
      ffmpegAvailable,
    }
  }
}
