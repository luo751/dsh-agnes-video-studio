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

export interface ImageGenerationInput {
  prompt: string
  model?: string
  size?: string
  count?: number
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
  prompt: string
  model: string
  size: string
  localFilePath: string
  localFileName: string
  fileSizeBytes: number
  keyIdUsed?: string
}

export interface PersistedHistory {
  version: number
  tasks: VideoTask[]
  images: ImageAsset[]
}

export interface SsePayload {
  type: 'task:updated' | 'task:deleted' | 'image:created' | 'image:deleted' | 'settings:updated' | 'ping'
  data?: unknown
}
