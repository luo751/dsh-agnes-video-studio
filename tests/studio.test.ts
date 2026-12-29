import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  AgnesClient,
  AgnesJobQueue,
  AgnesWebUiServer,
  apply,
  assertPathInsideRoots,
  ConfigManager,
  maskApiKey,
  stripInvisibleChars,
  StudioStore,
  validateAndBuildVideoPayload,
} from '../src/index.js'

function makeTempDir(prefix = 'dsh-agnes-test-'): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

test('stripInvisibleChars removes zero-width & BiDi control characters', () => {
  const dirty = '\u200B你好\u202E世界\uFEFF'
  assert.equal(stripInvisibleChars(dirty), '你好世界')
})

test('validateAndBuildVideoPayload enforces Flash 720P, duration 4-12s, and reference limits', () => {
  const ok = validateAndBuildVideoPayload({
    mode: 'text',
    prompt: '  \u200B雨夜纸船  ',
    model: 'agnes-video-2.5-flash',
    seconds: 8,
    size: '720P',
    aspectRatio: '9:16',
  })
  assert.equal(ok.payload.prompt, '雨夜纸船')
  assert.equal(ok.payload.seconds, '8')
  assert.equal(ok.payload.size, '720P')
  assert.equal(ok.payload.aspect_ratio, '9:16')

  // Non-720P on Flash must fail pre-flight
  assert.throws(
    () =>
      validateAndBuildVideoPayload({
        mode: 'text',
        prompt: 'test',
        model: 'agnes-video-2.5-flash',
        size: '1080P',
      }),
    /720P/,
  )

  // Non-flash model allows 1080P
  const pro = validateAndBuildVideoPayload({
    mode: 'text',
    prompt: 'test',
    model: 'agnes-video-2.5',
    size: '1080P',
  })
  assert.equal(pro.payload.size, '1080P')

  // Out-of-range duration
  assert.throws(
    () => validateAndBuildVideoPayload({ mode: 'text', prompt: 'test', seconds: 20 }),
    /4 至 12 秒/,
  )

  // Keyframe requires firstFrame
  assert.throws(
    () => validateAndBuildVideoPayload({ mode: 'keyframe', prompt: 'test' }),
    /首帧/,
  )

  // Reference limits: max 5 images, max 3 audios
  assert.throws(
    () =>
      validateAndBuildVideoPayload({
        mode: 'reference',
        prompt: 'test',
        referenceImages: ['1', '2', '3', '4', '5', '6'],
      }),
    /最多支持 5 张/,
  )
  assert.throws(
    () =>
      validateAndBuildVideoPayload({
        mode: 'reference',
        prompt: 'test',
        referenceAudios: ['a', 'b', 'c', 'd'],
      }),
    /最多支持 3 段/,
  )
})

test('assertPathInsideRoots blocks path traversal escapes', () => {
  const tmp = makeTempDir()
  try {
    const inside = path.join(tmp, 'sub', 'a.mp4')
    assert.equal(assertPathInsideRoots(inside, [tmp]), path.resolve(inside))
    assert.throws(() => assertPathInsideRoots(path.join(tmp, '..', 'outside.txt'), [tmp]), /超出允许/)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('AgnesJobQueue fails over across multiple keys on 429, polls, and downloads MP4 to disk', async () => {
  const tmp = makeTempDir()
  const outDir = path.join(tmp, 'videos')
  const config = new ConfigManager({
    dataDir: path.join(tmp, 'data'),
    initial: {
      region: 'cn',
      outputDir: outDir,
      rpmIntervalMs: 0,
      pollIntervalMs: 50,
      maxRetries: 2,
    },
  })
  const k1 = config.addKey('sk-first-rate-limited-key', '免费 Key 1')
  const k2 = config.addKey('sk-second-healthy-key', '免费 Key 2')

  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)
  const fakeMp4Bytes = Buffer.from('00000018ftypmp4200000000mp42isomFAKE_VIDEO_PAYLOAD')

  let pollCount = 0
  const calls: string[] = []

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input)
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? ''
    calls.push(`${init?.method ?? 'GET'} ${url} [${auth}]`)

    if (url.endsWith('/v1/videos') && init?.method === 'POST') {
      if (auth.includes(k1.key)) {
        return new Response(JSON.stringify({ error: { message: 'RPM limit exceeded' } }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ video_id: 'vid_abc123', status: 'queued' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (url.includes('/agnesapi?video_id=vid_abc123')) {
      pollCount += 1
      if (pollCount === 1) {
        return new Response(JSON.stringify({ video_id: 'vid_abc123', status: 'processing', progress: 55 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(
        JSON.stringify({
          video_id: 'vid_abc123',
          status: 'succeeded',
          progress: 100,
          data: [{ url: 'https://cdn.example.com/vid_abc123.mp4' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }

    if (url === 'https://cdn.example.com/vid_abc123.mp4') {
      // Ensure auth header is NOT leaked to third-party CDN
      assert.equal(auth, '')
      return new Response(fakeMp4Bytes, { status: 200, headers: { 'Content-Type': 'video/mp4' } })
    }

    return new Response('Not Found', { status: 404 })
  }

  const client = new AgnesClient(mockFetch)
  const queue = new AgnesJobQueue(config, store, client)

  try {
    const task = queue.enqueueVideo({
      mode: 'text',
      prompt: '夜雨霓虹街道',
      seconds: 5,
      aspectRatio: '16:9',
    })

    // Wait for async failover + poll + download
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      const latest = store.getTask(task.id)
      if (latest?.status === 'succeeded' || latest?.status === 'failed') break
      await new Promise(r => setTimeout(r, 40))
    }

    const done = store.getTask(task.id)
    assert.ok(done)
    assert.equal(done.status, 'succeeded', `Expected succeeded, got ${done.status}: ${done.error}`)
    assert.equal(done.keyIdUsed, k2.id)
    assert.ok(done.localFilePath && fs.existsSync(done.localFilePath))
    assert.equal(done.fileSizeBytes, fakeMp4Bytes.length)
    assert.deepEqual(fs.readFileSync(done.localFilePath), fakeMp4Bytes)

    // Key 1 should be marked in cooldown, Key 2 should have 1 success
    const pub = config.toPublicSettings(false)
    const pubK1 = pub.keys.find(k => k.id === k1.id)
    const pubK2 = pub.keys.find(k => k.id === k2.id)
    assert.equal(pubK1?.inCooldown, true)
    assert.equal(pubK2?.successCount, 1)
    assert.equal(pubK1?.keyMasked, maskApiKey(k1.key))
  } finally {
    queue.dispose()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('AgnesWebUiServer serves UI, masks keys, handles uploads, and streams 206 Partial Content', async () => {
  const tmp = makeTempDir()
  const outDir = path.join(tmp, 'videos')
  const config = new ConfigManager({
    dataDir: path.join(tmp, 'data'),
    initial: { outputDir: outDir },
  })
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)
  const client = new AgnesClient()
  const queue = new AgnesJobQueue(config, store, client)
  const webUi = new AgnesWebUiServer({ config, store, client, queue, isFfmpegAvailable: () => false })

  const baseUrl = await webUi.start(0)
  try {
    // 1. HTML page renders 0-token badge
    const htmlRes = await fetch(baseUrl)
    assert.equal(htmlRes.status, 200)
    const html = await htmlRes.text()
    assert.ok(html.includes('0 Token 纯面板'))

    // 2. Add key & verify masking in /api/state
    const addRes = await fetch(`${baseUrl}api/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'sk-super-secret-value-9999', label: '测试Key' }),
    })
    assert.equal(addRes.status, 200)

    const stateRes = await fetch(`${baseUrl}api/state`)
    const stateJson = (await stateRes.json()) as { settings: { keys: Array<{ keyMasked: string }> } }
    const rawText = JSON.stringify(stateJson)
    assert.ok(!rawText.includes('sk-super-secret-value-9999'), 'Raw key must never leak in API response')
    assert.equal(stateJson.settings.keys[0]?.keyMasked, 'sk-su****9999')

    // 3. Upload a 1x1 PNG via base64
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const upRes = await fetch(`${baseUrl}api/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUri: tinyPng, kind: 'image', name: 'dot.png' }),
    })
    assert.equal(upRes.status, 200)
    const upJson = (await upRes.json()) as { localFilePath: string }
    assert.ok(fs.existsSync(upJson.localFilePath))

    // 4. Range streaming (206 Partial Content) for MP4
    const { fullPath, fileName } = store.allocateVideoPath('range-demo')
    const mp4Payload = Buffer.from('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ')
    fs.writeFileSync(fullPath, mp4Payload)
    store.upsertTask({
      id: 'range-demo',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      status: 'succeeded',
      progress: 100,
      stageText: '完成',
      mode: 'text',
      model: 'agnes-video-2.5-flash',
      prompt: 'range test',
      seconds: 5,
      size: '720P',
      aspectRatio: '16:9',
      localFilePath: fullPath,
      localFileName: fileName,
      fileSizeBytes: mp4Payload.length,
      retryCount: 0,
    })

    const rangeRes = await fetch(`${baseUrl}api/media/video/range-demo`, {
      headers: { Range: 'bytes=0-9' },
    })
    assert.equal(rangeRes.status, 206)
    assert.equal(rangeRes.headers.get('content-range'), `bytes 0-9/${mp4Payload.length}`)
    assert.equal(await rangeRes.text(), '0123456789')
  } finally {
    queue.dispose()
    await webUi.stop()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('Cordis apply() mounts only webServer prefix and registers zero LLM tools or prompts (strict 0-token)', async () => {
  const registeredPrefixes: string[] = []
  let disposed = false
  let touchedTools = false
  let touchedPrompts = false

  const mockCtx = {
    inject(deps: string[], cb: (subCtx: unknown) => void) {
      assert.deepEqual(deps, ['webServer'])
      cb({
        get() {
          return undefined
        },
        webServer: {
          register(opts: { path: string }) {
            registeredPrefixes.push(opts.path)
            return () => {
              disposed = true
            }
          },
        },
        effect(fn: () => () => void) {
          const cleanup = fn()
          mockCtx._cleanups.push(cleanup)
        },
      })
    },
    get tools() {
      touchedTools = true
      return undefined
    },
    get systemPrompt() {
      touchedPrompts = true
      return undefined
    },
    _cleanups: [] as Array<() => void>,
    effect(fn: () => () => void) {
      const cleanup = fn()
      this._cleanups.push(cleanup)
    },
  }

  const tmp = makeTempDir()
  try {
    await apply(mockCtx as never, { outputDir: path.join(tmp, 'out') })
    assert.deepEqual(registeredPrefixes, ['/dsh-agnes-video-studio'])
    assert.equal(touchedTools, false, 'Must not touch LLM tools')
    assert.equal(touchedPrompts, false, 'Must not touch systemPrompt')
    for (const fn of mockCtx._cleanups) fn()
    assert.equal(disposed, true)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
