import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EBUSY', 'EACCES'])

function sleepSync(ms: number): void {
  if (ms <= 0) return
  try {
    const sab = new SharedArrayBuffer(4)
    const view = new Int32Array(sab)
    Atomics.wait(view, 0, 0, ms)
  } catch {
    const end = Date.now() + ms
    while (Date.now() < end) {
      // Fallback busy wait when SharedArrayBuffer is unavailable
    }
  }
}

/**
 * Atomically writes a file using a unique per-write temporary sibling and retries
 * `fs.renameSync` briefly on Windows transient `EPERM`/`EBUSY` lock contention.
 */
export function atomicWriteFileSync(
  filePath: string,
  content: string | NodeJS.ArrayBufferView,
  options?: fs.WriteFileOptions,
): void {
  const dir = path.dirname(filePath)
  fs.mkdirSync(dir, { recursive: true })
  const tmpPath = `${filePath}.${process.pid}.${randomUUID().slice(0, 6)}.tmp`

  try {
    fs.writeFileSync(tmpPath, content, options)
    const maxAttempts = 3
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        fs.renameSync(tmpPath, filePath)
        return
      } catch (err) {
        const code = (err as NodeJS.ErrnoException | null)?.code
        if (attempt < maxAttempts && code && RETRYABLE_RENAME_CODES.has(code)) {
          sleepSync(25 * attempt)
          continue
        }
        throw err
      }
    }
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
    } catch {
      // Ignore cleanup error
    }
    throw err
  }
}
