export type AgnesRegion = 'cn' | 'global' | 'custom'

export type AgnesVideoMode = 'text' | 'keyframe' | 'reference'

export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:3' | '3:4'

export type TaskStatus =
  | 'queued'
  | 'submitting'
  | 'polling'
  | 'downloading'
  | 'succeeded'
  | 'failed'
  | 'canceled'

export interface KeyEntry {
  id: string
  label: string
  key: string
  enabled: boolean
  cooldownUntil?: number
  lastError?: string
  successCount?: number
  failCount?: number
}

export interface MaskedKeyEntry {
  id: string
  label: string
  keyMasked: string
  enabled: boolean
  inCooldown: boolean
  cooldownRemainingMs: number
  lastError?: string
  successCount: number
  failCount: number
}

export interface DshModelOption {
  provider: string
  model: string
  label?: string
}

export type WebSearchSourceId = 'dsh' | 'moegirl' | 'bing' | 'wikipedia'

export interface WebReferenceItem {
  source: string
  title: string
  snippet: string
  url?: string
}

export interface CharacterProfile {
  id: string
  createdAt: number
  updatedAt: number
  name: string
  appearancePrompt: string
  referenceImages: string[]
  notes?: string
}

export interface PromptOptimizeInput {
  target: 'video' | 'image' | 'character'
  prompt: string
  mode?: string
  aspectRatio?: string
  seconds?: number
  style?: 'zh-cinematic' | 'en-pro' | 'refine'
  provider?: string
  model?: string
  webSearch?: boolean
  webQuery?: string
  webSources?: WebSearchSourceId[]
}

export interface LlmUsageRecord {
  id: string
  timestamp: number
  target: 'video' | 'image' | 'character'
  provider: string
  model: string
  inputTokens: number
  outputTokens: number
  totalTokens: number
  estimated: boolean
  promptPreview: string
}

export interface LlmUsageSummary {
  totalCalls: number
  totalInputTokens: number
  totalOutputTokens: number
  totalTokens: number
  byModel: Array<{
    provider: string
    model: string
    calls: number
    inputTokens: number
    outputTokens: number
    totalTokens: number
  }>
  recent: LlmUsageRecord[]
}

export interface StudioSettings {
  region: AgnesRegion
  customBaseUrl: string
  keys: KeyEntry[]
  outputDir: string
  defaultModel: string
  defaultImageModel: string
  defaultSeconds: number
  defaultAspectRatio: AspectRatio
  rpmIntervalMs: number
  pollIntervalMs: number
  maxPollDurationMs: number
  maxRetries: number
  queueFullMaxRetries: number
  imageMaxConcurrency: number
  webSearchSources: WebSearchSourceId[]
  optimizerProvider: string
  optimizerModel: string
  standalone: boolean
  standalonePort: number
}

export interface PublicStudioSettings {
  region: AgnesRegion
  baseUrl: string
  customBaseUrl: string
  keys: MaskedKeyEntry[]
  hasEnvKeyFallback: boolean
  outputDir: string
  defaultModel: string
  defaultImageModel: string
  defaultSeconds: number
  defaultAspectRatio: AspectRatio
  rpmIntervalMs: number
  pollIntervalMs: number
  maxPollDurationMs: number
  maxRetries: number
  queueFullMaxRetries: number
  imageMaxConcurrency: number
  webSearchSources: WebSearchSourceId[]
  optimizerProvider: string
  optimizerModel: string
  ffmpegAvailable: boolean
}

export interface VideoGenerationInput {
  mode: AgnesVideoMode
  prompt: string
  model?: string
  seconds?: number
  size?: string
  aspectRatio?: AspectRatio
  seed?: number
  firstFrame?: string
  lastFrame?: string
  referenceImages?: string[]
  referenceAudios?: string[]
}

export type ImageAspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4' | '3:2' | '2:3' | '21:9'

export type ImageGenerationMode = 'text' | 'edit'

export interface ImageGenerationInput {
  mode?: ImageGenerationMode
  prompt: string
  model?: string
  size?: string
  aspectRatio?: ImageAspectRatio
  count?: number
  referenceImages?: string[]
}

export interface VideoTask {
  id: string
  createdAt: number
  updatedAt: number
  status: TaskStatus
  progress: number
  stageText: string
  mode: AgnesVideoMode
  model: string
  prompt: string
  seconds: number
  size: string
  aspectRatio: AspectRatio
  seed?: number
  firstFrame?: string
  lastFrame?: string
  referenceImages?: string[]
  referenceAudios?: string[]
  remoteVideoId?: string
  remoteVideoUrl?: string
  localFilePath?: string
  localFileName?: string
  fileSizeBytes?: number
  keyIdUsed?: string
  error?: string
  retryCount: number
  favorite?: boolean
}

export interface ImageAsset {
  id: string
  createdAt: number
  mode?: ImageGenerationMode
  prompt: string
  model: string
  size: string
  aspectRatio?: ImageAspectRatio
  referenceImages?: string[]
  localFilePath: string
  localFileName: string
  fileSizeBytes: number
  keyIdUsed?: string
  favorite?: boolean
}

export type ImageJobStatus = 'queued' | 'generating' | 'saving' | 'succeeded' | 'failed' | 'canceled'

export interface ImageJob {
  id: string
  createdAt: number
  updatedAt: number
  status: ImageJobStatus
  progress: number
  stageText: string
  mode: ImageGenerationMode
  prompt: string
  model: string
  size: string
  aspectRatio?: ImageAspectRatio
  count: number
  referenceImages?: string[]
  keyIdUsed?: string
  imageIds: string[]
  error?: string
  retryCount: number
}

export interface PersistedHistory {
  version: number
  tasks: VideoTask[]
  images: ImageAsset[]
  characters?: CharacterProfile[]
  llmUsage?: LlmUsageRecord[]
}

export interface SsePayload {
  type:
    | 'task:updated'
    | 'task:deleted'
    | 'image:created'
    | 'image:updated'
    | 'image:deleted'
    | 'imageJob:updated'
    | 'imageJob:deleted'
    | 'character:updated'
    | 'character:deleted'
    | 'usage:updated'
    | 'settings:updated'
    | 'ping'
  data?: unknown
}
