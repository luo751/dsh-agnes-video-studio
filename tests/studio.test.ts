import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import {
  AgnesClient,
  AgnesJobQueue,
  AgnesWebUiServer,
  apply,
  assertPathInsideRoots,
  ConfigManager,
  DshPromptOptimizer,
  maskApiKey,
  normalizeBaseUrl,
  resolveDefaultOutputDir,
  stripInvisibleChars,
  StudioStore,
  validateAndBuildImagePayload,
  validateAndBuildVideoPayload,
} from '../src/index.js'
import { renderWebUiHtml } from '../src/webui-page.js'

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
    // 1. HTML page renders 0-token badge & valid inline JS
    const htmlRes = await fetch(baseUrl)
    assert.equal(htmlRes.status, 200)
    const html = await htmlRes.text()
    assert.ok(html.includes('对话 0 Token'))
    const scriptMatch = /<script>([\s\S]*)<\/script>/.exec(renderWebUiHtml())
    assert.ok(scriptMatch?.[1], 'Inline script must exist')
    assert.doesNotThrow(() => new Function(scriptMatch[1]!))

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

test('validateAndBuildImagePayload supports Agnes text-to-image, image-to-image, aspect_ratio & 5-image limit', () => {
  const txt = validateAndBuildImagePayload({
    mode: 'text',
    prompt: '  \u200B清晨古镇小桥  ',
    model: 'agnes-image-2.5-flash',
    size: '2K',
    aspectRatio: '16:9',
    count: 2,
  })
  assert.equal(txt.mode, 'text')
  assert.equal(txt.payload.prompt, '清晨古镇小桥')
  assert.equal(txt.payload.size, '2K')
  assert.equal(txt.payload.aspect_ratio, '16:9')
  assert.equal(txt.payload.n, 2)
  assert.equal(txt.payload.image, undefined)

  const edit = validateAndBuildImagePayload({
    mode: 'edit',
    prompt: '改成黄昏暖光',
    referenceImages: ['https://example.com/a.png'],
  })
  assert.equal(edit.mode, 'edit')
  assert.deepEqual(edit.payload.image, ['https://example.com/a.png'])

  assert.throws(
    () => validateAndBuildImagePayload({ mode: 'edit', prompt: 'test', referenceImages: [] }),
    /至少需要上传 1 张/,
  )
  assert.throws(
    () =>
      validateAndBuildImagePayload({
        mode: 'edit',
        prompt: 'test',
        referenceImages: ['1', '2', '3', '4', '5', '6'],
      }),
    /最多支持 5 张/,
  )
})

test('AgnesJobQueue image generation fails over on 429 and saves local PNG', async () => {
  const tmp = makeTempDir()
  const config = new ConfigManager({
    dataDir: path.join(tmp, 'data'),
    initial: { region: 'cn', outputDir: path.join(tmp, 'out') },
  })
  const k1 = config.addKey('sk-img-429-key', 'Img Key 1')
  const k2 = config.addKey('sk-img-ok-key', 'Img Key 2')
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)

  const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input)
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization ?? ''
    if (url.endsWith('/v1/images/generations')) {
      if (auth.includes(k1.key)) {
        return new Response(JSON.stringify({ error: { message: 'Too many requests' } }), { status: 429 })
      }
      const body = JSON.parse(String(init?.body ?? '{}')) as { aspect_ratio?: string; size?: string }
      assert.equal(body.aspect_ratio, '9:16')
      assert.equal(body.size, '2K')
      return new Response(JSON.stringify({ data: [{ b64_json: tinyPngB64 }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response('Not Found', { status: 404 })
  }

  const queue = new AgnesJobQueue(config, store, new AgnesClient(mockFetch))
  try {
    const imgs = await queue.generateFirstFrameImages({
      mode: 'text',
      prompt: '雨夜霓虹街景',
      size: '2K',
      aspectRatio: '9:16',
    })
    assert.equal(imgs.length, 1)
    assert.equal(imgs[0]?.keyIdUsed, k2.id)
    assert.equal(imgs[0]?.aspectRatio, '9:16')
    assert.ok(imgs[0]?.localFilePath && fs.existsSync(imgs[0].localFilePath))
  } finally {
    queue.dispose()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('DshPromptOptimizer discovers DSH models, optimizes prompts via llm.stream, and tracks token usage', async () => {
  const tmp = makeTempDir()
  const config = new ConfigManager({
    dataDir: path.join(tmp, 'data'),
    initial: { outputDir: path.join(tmp, 'out') },
  })
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)
  const client = new AgnesClient()
  const queue = new AgnesJobQueue(config, store, client)

  const mockHostCtx = {
    get(key: string) {
      if (key === 'agentDefaultModel') {
        return { currentSelection: () => ({ provider: 'deepseek', model: 'deepseek-chat' }) }
      }
      if (key === 'llm') {
        return {
          listProviders: () => ['deepseek', 'zhipu'],
          listModels: (pid?: string) => {
            if (pid === 'deepseek') return ['deepseek-chat', 'deepseek-reasoner']
            if (pid === 'zhipu') return [{ id: 'glm-4.5-air', label: 'GLM 4.5 Air' }]
            return []
          },
          async *stream(opts: { provider: string; model: string }) {
            assert.equal(opts.provider, 'zhipu')
            assert.equal(opts.model, 'glm-4.5-air')
            yield { type: 'text-delta', text: '电影级广角镜头，' }
            yield { type: 'text-delta', text: '雨夜霓虹水洼中的纸船缓慢前行。' }
            yield { type: 'finish', usage: { inputTokens: 142, outputTokens: 38 } }
          },
        }
      }
      return undefined
    },
  }

  const optimizer = new DshPromptOptimizer(mockHostCtx as never)
  const webUi = new AgnesWebUiServer({ config, store, client, queue, optimizer, isFfmpegAvailable: () => false })
  const baseUrl = await webUi.start(0)

  try {
    // 1. Discover connected DSH models
    const modelsRes = await fetch(`${baseUrl}api/llm/models`)
    assert.equal(modelsRes.status, 200)
    const modelsJson = (await modelsRes.json()) as {
      available: boolean
      defaultModel: { provider: string; model: string }
      models: Array<{ provider: string; model: string }>
    }
    assert.equal(modelsJson.available, true)
    assert.equal(modelsJson.defaultModel.model, 'deepseek-chat')
    assert.ok(modelsJson.models.some(m => m.provider === 'zhipu' && m.model === 'glm-4.5-air'))

    // 2. Optimize prompt with chosen DSH model and check exact token accounting
    const optRes = await fetch(`${baseUrl}api/llm/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target: 'video',
        prompt: '雨夜纸船',
        style: 'zh-cinematic',
        provider: 'zhipu',
        model: 'glm-4.5-air',
      }),
    })
    assert.equal(optRes.status, 200)
    const optJson = (await optRes.json()) as {
      optimizedPrompt: string
      lastUsage: { inputTokens: number; outputTokens: number; totalTokens: number; estimated: boolean }
      usage: { totalCalls: number; totalTokens: number; byModel: Array<{ model: string; totalTokens: number }> }
    }
    assert.equal(optJson.optimizedPrompt, '电影级广角镜头，雨夜霓虹水洼中的纸船缓慢前行。')
    assert.equal(optJson.lastUsage.inputTokens, 142)
    assert.equal(optJson.lastUsage.outputTokens, 38)
    assert.equal(optJson.lastUsage.totalTokens, 180)
    assert.equal(optJson.lastUsage.estimated, false)
    assert.equal(optJson.usage.totalCalls, 1)
    assert.equal(optJson.usage.totalTokens, 180)
    assert.equal(optJson.usage.byModel[0]?.model, 'glm-4.5-air')

    // 3. Reset usage ledger
    const resetRes = await fetch(`${baseUrl}api/llm/usage`, { method: 'DELETE' })
    assert.equal(resetRes.status, 200)
    const resetJson = (await resetRes.json()) as { usage: { totalCalls: number; totalTokens: number } }
    assert.equal(resetJson.usage.totalCalls, 0)
    assert.equal(resetJson.usage.totalTokens, 0)
  } finally {
    queue.dispose()
    await webUi.stop()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('AgnesJobQueue patiently retries "video queue is full" without cooling down the key', async () => {
  const tmp = makeTempDir()
  const config = new ConfigManager({
    dataDir: path.join(tmp, 'data'),
    initial: {
      region: 'cn',
      outputDir: path.join(tmp, 'out'),
      rpmIntervalMs: 0,
      pollIntervalMs: 30,
      maxRetries: 1,
      queueFullMaxRetries: 6,
    },
  })
  const key = config.addKey('sk-valid-free-key', '单免费Key')
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)
  const fakeMp4 = Buffer.from('FAKE_MP4_QUEUE_FULL_RECOVERY')

  let submitCalls = 0
  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input)
    if (url.endsWith('/v1/videos') && init?.method === 'POST') {
      submitCalls += 1
      if (submitCalls <= 4) {
        return new Response(
          JSON.stringify({ error: { message: 'video queue is full, please retry later (request id: req123)' } }),
          { status: 429, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ video_id: 'vid_recovered', status: 'queued' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url.includes('/agnesapi?video_id=vid_recovered')) {
      return new Response(
        JSON.stringify({ status: 'succeeded', progress: 100, data: [{ url: 'https://cdn.example.com/ok.mp4' }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url === 'https://cdn.example.com/ok.mp4') {
      return new Response(fakeMp4, { status: 200, headers: { 'Content-Type': 'video/mp4' } })
    }
    return new Response('Not Found', { status: 404 })
  }

  const queue = new AgnesJobQueue(config, store, new AgnesClient(mockFetch), { queueFullBaseDelayMs: 20 })
  try {
    const task = queue.enqueueVideo({ mode: 'text', prompt: '队列满载恢复测试', seconds: 5 })
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      const cur = store.getTask(task.id)
      if (cur?.status === 'succeeded' || cur?.status === 'failed') break
      await new Promise(r => setTimeout(r, 30))
    }

    const done = store.getTask(task.id)
    assert.equal(done?.status, 'succeeded', `Expected succeeded, got ${done?.status}: ${done?.error}`)
    assert.equal(submitCalls, 5)
    const pubKey = config.toPublicSettings(false).keys.find(k => k.id === key.id)
    assert.equal(pubKey?.inCooldown, false, 'Global queue full must not cool down the API key')
  } finally {
    queue.dispose()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('Async /api/image-jobs tracks live progress ticks and saves generated image', async () => {
  const tmp = makeTempDir()
  const config = new ConfigManager({
    dataDir: path.join(tmp, 'data'),
    initial: { region: 'cn', outputDir: path.join(tmp, 'out') },
  })
  config.addKey('sk-img-progress-key', '生图Key')
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)

  const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const mockFetch: typeof fetch = async input => {
    if (String(input).endsWith('/v1/images/generations')) {
      await new Promise(r => setTimeout(r, 140))
      return new Response(JSON.stringify({ data: [{ b64_json: tinyPngB64 }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response('Not Found', { status: 404 })
  }

  const queue = new AgnesJobQueue(config, store, new AgnesClient(mockFetch), { imageProgressTickMs: 40 })
  const seenProgress: number[] = []
  queue.subscribe(ev => {
    if (ev.type === 'imageJob:updated' && ev.data && typeof ev.data === 'object') {
      seenProgress.push((ev.data as { progress: number }).progress)
    }
  })
  const webUi = new AgnesWebUiServer({ config, store, client: new AgnesClient(mockFetch), queue, isFfmpegAvailable: () => false })
  const baseUrl = await webUi.start(0)

  try {
    const createRes = await fetch(`${baseUrl}api/image-jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'text', prompt: '进度条测试画面', size: '2K', aspectRatio: '16:9', count: 1 }),
    })
    assert.equal(createRes.status, 201)
    const { job } = (await createRes.json()) as { job: { id: string; status: string } }
    assert.ok(job.id)

    const deadline = Date.now() + 4000
    while (Date.now() < deadline) {
      const cur = queue.getImageJob(job.id)
      if (cur?.status === 'succeeded' || cur?.status === 'failed') break
      await new Promise(r => setTimeout(r, 30))
    }

    const done = queue.getImageJob(job.id)
    assert.equal(done?.status, 'succeeded', `Expected succeeded, got ${done?.status}: ${done?.error}`)
    assert.equal(done?.progress, 100)
    assert.equal(done?.imageIds.length, 1)
    assert.ok(seenProgress.some(p => p > 20 && p < 92), `Expected intermediate progress ticks, got ${JSON.stringify(seenProgress)}`)
  } finally {
    queue.dispose()
    await webUi.stop()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('DshPromptOptimizer performs multi-source web lookup when webSearch is enabled', async () => {
  const tmp = makeTempDir()
  const config = new ConfigManager({
    dataDir: path.join(tmp, 'data'),
    initial: { outputDir: path.join(tmp, 'out') },
  })
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)
  const client = new AgnesClient()
  const queue = new AgnesJobQueue(config, store, client)

  const mockWebFetch: typeof fetch = async input => {
    const url = String(input)
    if (url.includes('zh.moegirl.org.cn')) {
      return new Response(
        JSON.stringify({
          query: {
            search: [
              {
                title: '薇斯纳',
                snippet: '<span class="searchmatch">薇斯纳</span>，银白色长发、浅紫眼瞳，身着深蓝与白色星纹长裙。',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url.includes('cn.bing.com')) {
      return new Response(
        '<ul><li class="b_algo"><h2><a href="https://example.com/vesna">薇斯纳角色设定</a></h2><div class="b_caption"><p>头戴银色星芒发饰，冷艳温柔气质。</p></div></li></ul>',
        { status: 200, headers: { 'Content-Type': 'text/html' } },
      )
    }
    return new Response(JSON.stringify({ query: { search: [] } }), { status: 200 })
  }

  let receivedUserMsg = ''
  const mockHostCtx = {
    get(key: string) {
      if (key === 'agentDefaultModel') {
        return { currentSelection: () => ({ provider: 'deepseek', model: 'deepseek-chat' }) }
      }
      if (key === 'llm') {
        return {
          async *stream(opts: { messages: Array<{ content: Array<{ text: string }> }> }) {
            receivedUserMsg = opts.messages[0]?.content[0]?.text ?? ''
            yield { type: 'text-delta', text: '16:9电影画面，银白色长发与浅紫眼瞳的薇斯纳身着深蓝白色星纹长裙，站在夕阳天台比心。' }
            yield { type: 'finish', usage: { inputTokens: 210, outputTokens: 52 } }
          },
        }
      }
      return undefined
    },
  }

  const optimizer = new DshPromptOptimizer(mockHostCtx as never, mockWebFetch)
  const webUi = new AgnesWebUiServer({ config, store, client, queue, optimizer, isFfmpegAvailable: () => false })
  const baseUrl = await webUi.start(0)

  try {
    const res = await fetch(`${baseUrl}api/llm/optimize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target: 'image',
        prompt: '薇斯纳站在天台比心',
        webSearch: true,
        webQuery: '薇斯纳',
      }),
    })
    assert.equal(res.status, 200)
    const json = (await res.json()) as {
      optimizedPrompt: string
      webQueryUsed: string
      webReferences: Array<{ source: string; title: string }>
      lastUsage: { totalTokens: number }
    }
    assert.equal(json.webQueryUsed, '薇斯纳')
    assert.equal(json.webReferences.length, 2)
    assert.ok(receivedUserMsg.includes('联网参考资料'))
    assert.ok(receivedUserMsg.includes('银白色长发'))
    assert.ok(json.optimizedPrompt.includes('星纹长裙'))
    assert.equal(json.lastUsage.totalTokens, 262)
  } finally {
    queue.dispose()
    await webUi.stop()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('Character Library CRUD persists profiles, validates image paths, and exposes via /api/state', async () => {
  const tmp = makeTempDir()
  const config = new ConfigManager({
    dataDir: path.join(tmp, 'data'),
    initial: { outputDir: path.join(tmp, 'out') },
  })
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)
  const client = new AgnesClient()
  const queue = new AgnesJobQueue(config, store, client)
  const webUi = new AgnesWebUiServer({ config, store, client, queue, isFfmpegAvailable: () => false })
  const baseUrl = await webUi.start(0)

  try {
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const upRes = await fetch(`${baseUrl}api/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUri: tinyPng, kind: 'image', name: 'vesna.png' }),
    })
    const { localFilePath } = (await upRes.json()) as { localFilePath: string }

    // Create character
    const createRes = await fetch(`${baseUrl}api/characters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '薇斯纳',
        notes: '原创/动漫',
        appearancePrompt: '银白色长发，浅紫瞳孔，星纹长裙',
        referenceImages: [localFilePath],
      }),
    })
    assert.equal(createRes.status, 200)
    const { character } = (await createRes.json()) as { character: { id: string; name: string } }
    assert.equal(character.name, '薇斯纳')

    // Reject path outside allowedRoots
    const badRes = await fetch(`${baseUrl}api/characters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '非法路径测试',
        appearancePrompt: 'test',
        referenceImages: [path.join(tmp, '..', 'escape.png')],
      }),
    })
    assert.equal(badRes.status, 400)

    // Verify returned in /api/state
    const stateRes = await fetch(`${baseUrl}api/state`)
    const stateJson = (await stateRes.json()) as { characters: Array<{ id: string; name: string }> }
    assert.equal(stateJson.characters.length, 1)
    assert.equal(stateJson.characters[0]?.id, character.id)

    // Delete character
    const delRes = await fetch(`${baseUrl}api/characters/${encodeURIComponent(character.id)}`, { method: 'DELETE' })
    assert.equal(delRes.status, 200)
    assert.equal(store.listCharacters().length, 0)
  } finally {
    queue.dispose()
    await webUi.stop()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('DshPromptOptimizer runs DSH native ctx.web search in parallel with Moegirlpedia/Bing and merges results', async () => {
  let moegirlCalled = false
  let dshQuerySeen = ''
  const mockParallelFetch: typeof fetch = async input => {
    const url = String(input)
    if (url.includes('zh.moegirl.org.cn')) {
      moegirlCalled = true
      return new Response(
        JSON.stringify({
          query: {
            search: [{ title: '薇斯纳', snippet: '萌娘百科补充：长发及腰，左耳佩戴星芒耳坠。' }],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response(JSON.stringify({ query: { search: [] } }), { status: 200 })
  }

  const mockHostCtx = {
    get(key: string) {
      if (key === 'agentDefaultModel') {
        return { currentSelection: () => ({ provider: 'deepseek', model: 'deepseek-chat' }) }
      }
      if (key === 'web') {
        return {
          async search(opts: { query: string; maxResults: number }) {
            dshQuerySeen = opts.query
            return {
              provider: 'deepseek',
              sources: [
                { title: '薇斯纳设定1', snippet: '金棕色长卷发，琥珀色眼眸，古典宫廷白裙。', url: 'https://example.com/1' },
                { title: '薇斯纳设定2', snippet: '佩戴细金星月项链，柔和微笑。', url: 'https://example.com/2' },
              ],
            }
          },
        }
      }
      if (key === 'llm') {
        return {
          async *stream() {
            yield { type: 'text-delta', text: '金棕色长卷发、琥珀色眼眸、佩戴星芒耳坠的薇斯纳身着古典宫廷白裙站在夕阳天台比心。' }
            yield { type: 'finish', usage: { inputTokens: 190, outputTokens: 45 } }
          },
        }
      }
      return undefined
    },
  }

  const optimizer = new DshPromptOptimizer(mockHostCtx as never, mockParallelFetch)
  const list = await optimizer.listModels()
  assert.equal(list.dshSearchAvailable, true)

  const res = await optimizer.optimizePrompt({
    target: 'image',
    prompt: '薇斯纳在天台比心',
    webSearch: true,
    webQuery: '薇斯纳',
  })
  assert.ok(dshQuerySeen.includes('薇斯纳'))
  assert.equal(moegirlCalled, true, 'Moegirlpedia should run in parallel with DSH ctx.web search')
  assert.equal(res.webReferences.length, 3)
  assert.ok(res.webReferences.some(r => r.source === 'DSH搜索(deepseek)'))
  assert.ok(res.webReferences.some(r => r.source === '萌娘百科'))
  assert.ok(res.optimizedPrompt.includes('星芒耳坠'))
})

test('DshPromptOptimizer respects user-selected webSources subset (e.g. only moegirl)', async () => {
  let dshCalled = false
  let bingCalled = false
  let wikiCalled = false
  let moegirlCalled = false

  const mockFetch: typeof fetch = async input => {
    const url = String(input)
    if (url.includes('zh.moegirl.org.cn')) {
      moegirlCalled = true
      return new Response(
        JSON.stringify({ query: { search: [{ title: '薇斯纳', snippet: '仅萌娘百科结果：银发紫瞳。' }] } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url.includes('cn.bing.com')) bingCalled = true
    if (url.includes('zh.wikipedia.org')) wikiCalled = true
    return new Response('{}', { status: 200 })
  }

  const mockHostCtx = {
    get(key: string) {
      if (key === 'agentDefaultModel') {
        return { currentSelection: () => ({ provider: 'deepseek', model: 'deepseek-chat' }) }
      }
      if (key === 'web') {
        return {
          async search() {
            dshCalled = true
            return { provider: 'deepseek', sources: [{ title: 'x', snippet: 'y' }] }
          },
        }
      }
      if (key === 'llm') {
        return {
          async *stream() {
            yield { type: 'text-delta', text: '银发紫瞳的薇斯纳。' }
            yield { type: 'finish', usage: { inputTokens: 80, outputTokens: 15 } }
          },
        }
      }
      return undefined
    },
  }

  const optimizer = new DshPromptOptimizer(mockHostCtx as never, mockFetch)
  const res = await optimizer.optimizePrompt({
    target: 'image',
    prompt: '薇斯纳',
    webSearch: true,
    webQuery: '薇斯纳',
    webSources: ['moegirl'],
  })
  assert.equal(moegirlCalled, true)
  assert.equal(dshCalled, false, 'Disabled DSH source must not be queried')
  assert.equal(bingCalled, false, 'Disabled Bing source must not be queried')
  assert.equal(wikiCalled, false, 'Disabled Wikipedia source must not be queried')
  assert.equal(res.webReferences.length, 1)
  assert.equal(res.webReferences[0]?.source, '萌娘百科')
})

test('DshPromptOptimizer gives thinking models 2048 maxTokens, handles reasoning-delta, and surfaces stream errors', async () => {
  let seenMaxTokens = 0
  const okCtx = {
    get(key: string) {
      if (key === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'deepseek', model: 'deepseek-flash' }) }
      if (key === 'llm') {
        return {
          async *stream(opts: { maxTokens?: number }) {
            seenMaxTokens = opts.maxTokens ?? 0
            yield { type: 'reasoning-delta', text: '正在分析检索到的薇斯纳角色设定...' }
            yield { type: 'text-delta', text: '银发紫瞳的薇斯纳站在夕阳天台。' }
            yield { type: 'finish', usage: { inputTokens: 310, outputTokens: 195 } }
          },
        }
      }
      return undefined
    },
  }
  const okOpt = new DshPromptOptimizer(okCtx as never)
  const okRes = await okOpt.optimizePrompt({ target: 'image', prompt: '薇斯纳' })
  assert.equal(seenMaxTokens, 2048)
  assert.equal(okRes.optimizedPrompt, '银发紫瞳的薇斯纳站在夕阳天台。')

  // Stream error chunk should surface exact error message instead of generic empty prompt message
  const errCtx = {
    get(key: string) {
      if (key === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'deepseek', model: 'deepseek-flash' }) }
      if (key === 'llm') {
        return {
          async *stream() {
            yield { type: 'error', error: { message: 'upstream rate limit' } }
          },
        }
      }
      return undefined
    },
  }
  const errOpt = new DshPromptOptimizer(errCtx as never)
  await assert.rejects(
    () => errOpt.optimizePrompt({ target: 'image', prompt: '薇斯纳' }),
    /upstream rate limit/,
  )
})

test('DshPromptOptimizer auto-fails over from empty default provider (deepseek-official) to working provider (deepseek-account)', async () => {
  const attemptedProviders: string[] = []
  const mockCtx = {
    get(key: string) {
      if (key === 'agentDefaultModel') {
        return { currentSelection: () => ({ provider: 'deepseek-official', model: 'deepseek-flash' }) }
      }
      if (key === 'llm') {
        return {
          listProviders: () => ['deepseek-official', 'deepseek-account'],
          listModels: () => ['deepseek-flash'],
          async *stream(opts: { provider: string; model: string }) {
            attemptedProviders.push(opts.provider)
            if (opts.provider === 'deepseek-official') {
              yield { type: 'finish' }
              return
            }
            yield { type: 'text-delta', text: '至冬风仙薇斯纳立于暮色天台，长发飘逸。' }
            yield { type: 'finish', usage: { inputTokens: 220, outputTokens: 48 } }
          },
        }
      }
      return undefined
    },
  }

  const opt = new DshPromptOptimizer(mockCtx as never)
  const res = await opt.optimizePrompt(
    { target: 'image', prompt: '薇斯纳' },
    { knownWorkingRoutes: [{ provider: 'deepseek-account', model: 'deepseek-flash' }] },
  )
  assert.deepEqual(attemptedProviders, ['deepseek-official', 'deepseek-account'])
  assert.equal(res.usage.provider, 'deepseek-account')
  assert.equal(res.optimizedPrompt, '至冬风仙薇斯纳立于暮色天台，长发飘逸。')
})

test('P0 Security: /api/media/file blocks config.json, history.json, non-media extensions, and unsafe outputDir/protocols', async () => {
  const tmp = makeTempDir()
  const dataDir = path.join(tmp, 'data')
  const outDir = path.join(dataDir, 'media')
  const config = new ConfigManager({ dataDir, initial: { outputDir: outDir } })
  config.addKey('sk-super-secret-plaintext-key-12345', '主Key')
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)
  // Ensure history.json exists on disk
  store.resetLlmUsage()

  // Create a non-media .txt and .json inside outputDir
  fs.mkdirSync(outDir, { recursive: true })
  const txtFile = path.join(outDir, 'secret.txt')
  const jsonFile = path.join(outDir, 'dump.json')
  fs.writeFileSync(txtFile, 'TOP_SECRET_TXT', 'utf8')
  fs.writeFileSync(jsonFile, '{"secret":true}', 'utf8')

  const client = new AgnesClient()
  const queue = new AgnesJobQueue(config, store, client)
  const webUi = new AgnesWebUiServer({ config, store, client, queue, isFfmpegAvailable: () => false })
  const baseUrl = await webUi.start(0)

  try {
    // 1. config.json must NEVER be returned
    const cfgRes = await fetch(`${baseUrl}api/media/file?path=${encodeURIComponent(config.configPath)}`)
    assert.ok(cfgRes.status === 400 || cfgRes.status === 403, `Expected 400/403 for config.json, got ${cfgRes.status}`)
    const cfgBody = await cfgRes.text()
    assert.ok(!cfgBody.includes('sk-super-secret-plaintext-key-12345'), 'Plaintext API key must never leak')

    // 2. history.json must NEVER be returned
    const histRes = await fetch(`${baseUrl}api/media/file?path=${encodeURIComponent(store.historyPath)}`)
    assert.ok(histRes.status === 400 || histRes.status === 403, `Expected 400/403 for history.json, got ${histRes.status}`)

    // 3. Non-media extensions inside outputDir must be rejected
    const txtRes = await fetch(`${baseUrl}api/media/file?path=${encodeURIComponent(txtFile)}`)
    assert.ok(txtRes.status === 400 || txtRes.status === 403, `Expected 400/403 for .txt, got ${txtRes.status}`)
    const jsonRes = await fetch(`${baseUrl}api/media/file?path=${encodeURIComponent(jsonFile)}`)
    assert.ok(jsonRes.status === 400 || jsonRes.status === 403, `Expected 400/403 for .json, got ${jsonRes.status}`)

    // 4. POST /api/settings rejects filesystem root, homedir, dataDir top-level, and any ancestor of dataDir (e.g. ~/.dsh)
    const fsRoot = path.parse(tmp).root
    for (const badDir of [fsRoot, os.homedir(), dataDir, path.dirname(dataDir)]) {
      const badRes = await fetch(`${baseUrl}api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outputDir: badDir }),
      })
      assert.equal(badRes.status, 400, `Expected 400 for dangerous outputDir: ${badDir}`)
    }

    // 5. Reject file:// or non-http(s) customBaseUrl while allowing localhost HTTP proxy
    assert.throws(() => normalizeBaseUrl('file:///etc/passwd'), /http:\/\/ 或 https:\/\//)
    assert.equal(normalizeBaseUrl('http://127.0.0.1:8080/v1/'), 'http://127.0.0.1:8080/v1')
    const badProtoRes = await fetch(`${baseUrl}api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ region: 'custom', customBaseUrl: 'file:///C:/Windows/win.ini' }),
    })
    assert.equal(badProtoRes.status, 400)
  } finally {
    queue.dispose()
    store.dispose()
    await webUi.stop()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('P0 Security: WebUI script compiles cleanly, validates postMessage origin/tokens, and escapes dynamic HTML fields', () => {
  const html = renderWebUiHtml()
  const scriptMatch = /<script>([\s\S]*)<\/script>/.exec(html)
  assert.ok(scriptMatch?.[1], 'Inline script must exist')
  const script = scriptMatch[1]!

  // Verify syntax via vm.Script & Function
  assert.doesNotThrow(() => new vm.Script(script))
  assert.doesNotThrow(() => new Function(script))

  // Verify postMessage origin check and token whitelist exist
  assert.ok(script.includes('if (ev.origin !== location.origin) return'), 'postMessage must enforce origin check')
  assert.ok(script.includes('HOST_TOKEN_KEYS'), 'postMessage must enforce CSS token whitelist')
  assert.ok(script.includes('isSafeCssTokenValue'), 'postMessage must validate CSS token values')
  assert.ok(script.includes('function escapeHtml('), 'escapeHtml helper must exist')

  // Static check: inspect every innerHTML assignment block to ensure dynamic fields are never raw-interpolated
  const innerHtmlBlocks = [...script.matchAll(/\.innerHTML\s*=\s*([\s\S]*?);/g)].map(m => m[1] ?? '')
  assert.ok(innerHtmlBlocks.length > 0, 'Expected innerHTML blocks to audit')
  const combinedInnerHtml = innerHtmlBlocks.join('\n')
  for (const forbidden of [
    'k.lastError',
    'k.keyMasked',
    'k.label',
    'statusText',
    'j.model',
    'j.size',
    'j.aspectRatio',
    't.model',
    't.size',
    't.aspectRatio',
    'img.size',
    'img.aspectRatio',
  ]) {
    assert.ok(!combinedInnerHtml.includes(forbidden), `${forbidden} must not be interpolated into innerHTML`)
  }

  // Extract and unit-test escapeHtml with an XSS payload
  const escapeFnMatch = /function escapeHtml\(str\) \{[\s\S]*?\n  \}/.exec(script)
  assert.ok(escapeFnMatch?.[0], 'escapeHtml implementation should be extractable')
  const escapeHtml = new Function(`${escapeFnMatch[0]}; return escapeHtml;`)() as (s: string) => string
  const xssPayload = '<img src=x onerror=alert(1)>"\'&'
  const escaped = escapeHtml(xssPayload)
  assert.ok(!escaped.includes('<img'), 'Angle brackets must be escaped')
  assert.equal(escaped, '&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;')
})

test('P1 Reliability: default outputDir is pinned under dataDir/media independent of cwd, and legacy history media remains readable', async () => {
  const tmp = makeTempDir()
  const dataDir = path.join(tmp, 'plugin-data')
  const legacyDir = path.join(tmp, 'old-cwd', 'agnes-videos')
  const legacyFramesDir = path.join(legacyDir, 'frames')
  const legacyVideoDir = path.join(legacyDir, '2026-12-29')
  fs.mkdirSync(legacyFramesDir, { recursive: true })
  fs.mkdirSync(legacyVideoDir, { recursive: true })

  const legacyPng = path.join(legacyFramesDir, 'legacy_portrait.png')
  const legacyMp4 = path.join(legacyVideoDir, 'agnes_old123.mp4')
  const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const fakeMp4 = Buffer.from('LEGACY_MP4_DATA')
  fs.writeFileSync(legacyPng, fakePng)
  fs.writeFileSync(legacyMp4, fakeMp4)

  // Seed legacy history.json BEFORE constructing ConfigManager / StudioStore (no explicit outputDir in config.json)
  fs.mkdirSync(dataDir, { recursive: true })
  fs.writeFileSync(
    path.join(dataDir, 'history.json'),
    JSON.stringify({
      version: 1,
      tasks: [
        {
          id: 'legacy-vid-1',
          createdAt: Date.now() - 10000,
          updatedAt: Date.now() - 10000,
          status: 'succeeded',
          progress: 100,
          stageText: '完成',
          mode: 'text',
          model: 'agnes-video-2.5-flash',
          prompt: 'legacy video',
          seconds: 5,
          size: '720P',
          aspectRatio: '16:9',
          localFilePath: legacyMp4,
          localFileName: 'agnes_old123.mp4',
          fileSizeBytes: fakeMp4.length,
          retryCount: 0,
        },
      ],
      images: [
        {
          id: 'legacy-img-1',
          createdAt: Date.now() - 10000,
          prompt: 'legacy image',
          model: 'agnes-image-2.5-flash',
          size: '2K',
          localFilePath: legacyPng,
          localFileName: 'legacy_portrait.png',
          fileSizeBytes: fakePng.length,
        },
      ],
      characters: [
        {
          id: 'legacy-char-1',
          createdAt: Date.now() - 10000,
          updatedAt: Date.now() - 10000,
          name: '老角色',
          appearancePrompt: '银发',
          referenceImages: [legacyPng],
        },
      ],
      llmUsage: [],
    }),
    'utf8',
  )

  const config = new ConfigManager({ dataDir })
  assert.equal(config.getSettings().outputDir, resolveDefaultOutputDir(dataDir))
  assert.equal(config.getSettings().outputDir, path.join(path.resolve(dataDir), 'media'))

  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)
  const client = new AgnesClient()
  const queue = new AgnesJobQueue(config, store, client)
  const webUi = new AgnesWebUiServer({ config, store, client, queue, isFfmpegAvailable: () => false })
  const baseUrl = await webUi.start(0)

  try {
    // Legacy video, image, and character portrait file preview must all succeed with HTTP 200
    const vidRes = await fetch(`${baseUrl}api/media/video/legacy-vid-1`)
    assert.equal(vidRes.status, 200)
    assert.deepEqual(Buffer.from(await vidRes.arrayBuffer()), fakeMp4)

    const imgRes = await fetch(`${baseUrl}api/media/image/legacy-img-1`)
    assert.equal(imgRes.status, 200)
    assert.deepEqual(Buffer.from(await imgRes.arrayBuffer()), fakePng)

    const fileRes = await fetch(`${baseUrl}api/media/file?path=${encodeURIComponent(legacyPng)}`)
    assert.equal(fileRes.status, 200)

    // Meanwhile config.json / history.json are STILL strictly blocked
    const histRes = await fetch(`${baseUrl}api/media/file?path=${encodeURIComponent(store.historyPath)}`)
    assert.equal(histRes.status, 403)
  } finally {
    queue.dispose()
    store.dispose()
    await webUi.stop()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('P1 Reliability: deleting in-flight video task and image job aborts coroutines and prevents resurrection', async () => {
  const tmp = makeTempDir()
  const dataDir = path.join(tmp, 'data')
  const config = new ConfigManager({
    dataDir,
    initial: { rpmIntervalMs: 0, pollIntervalMs: 30, maxRetries: 1 },
  })
  config.addKey('sk-abort-test-key', 'AbortKey')
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)

  let videoSubmitAborted = false
  let imageGenAborted = false
  let releaseVideoFetch!: () => void
  let releaseImageFetch!: () => void
  let videoStartedResolve!: () => void
  let imageStartedResolve!: () => void
  const videoStarted = new Promise<void>(r => { videoStartedResolve = r })
  const imageStarted = new Promise<void>(r => { imageStartedResolve = r })

  const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input)
    if (url.endsWith('/v1/videos')) {
      videoStartedResolve()
      await new Promise<void>(resolve => {
        releaseVideoFetch = resolve
        init?.signal?.addEventListener('abort', () => {
          videoSubmitAborted = true
          resolve()
        })
      })
      return new Response(JSON.stringify({ video_id: 'vid_ghost', status: 'queued' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url.endsWith('/v1/images/generations')) {
      imageStartedResolve()
      await new Promise<void>(resolve => {
        releaseImageFetch = resolve
        init?.signal?.addEventListener('abort', () => {
          imageGenAborted = true
          resolve()
        })
      })
      return new Response(JSON.stringify({ data: [{ b64_json: tinyPngB64 }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response('Not Found', { status: 404 })
  }

  const client = new AgnesClient(mockFetch)
  const queue = new AgnesJobQueue(config, store, client, { imageProgressTickMs: 25 })
  const webUi = new AgnesWebUiServer({ config, store, client, queue, isFfmpegAvailable: () => false })
  const baseUrl = await webUi.start(0)

  try {
    // 1. Start video task, wait until submitting, then DELETE it via HTTP
    const vRes = await fetch(`${baseUrl}api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'text', prompt: '删除竞态视频测试', seconds: 5 }),
    })
    assert.equal(vRes.status, 201)
    const { task } = (await vRes.json()) as { task: { id: string } }
    await videoStarted

    const delV = await fetch(`${baseUrl}api/tasks/${encodeURIComponent(task.id)}`, { method: 'DELETE' })
    assert.equal(delV.status, 200)
    releaseVideoFetch?.()

    // 2. Start image job, wait until generating, then DELETE it via HTTP
    const iRes = await fetch(`${baseUrl}api/image-jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'text', prompt: '删除竞态生图测试', size: '2K' }),
    })
    assert.equal(iRes.status, 201)
    const { job } = (await iRes.json()) as { job: { id: string } }
    await imageStarted

    const delI = await fetch(`${baseUrl}api/image-jobs/${encodeURIComponent(job.id)}`, { method: 'DELETE' })
    assert.equal(delI.status, 200)
    releaseImageFetch?.()

    // Give background tasks plenty of time to settle and verify neither resurrected
    await new Promise(r => setTimeout(r, 120))
    assert.equal(videoSubmitAborted, true, 'Deleting active video task must abort its AbortController')
    assert.equal(imageGenAborted, true, 'Deleting active image job must abort its AbortController')
    assert.equal(store.getTask(task.id), undefined, 'Deleted video task must not be resurrected into store')
    assert.equal(queue.getImageJob(job.id), undefined, 'Deleted image job must not be resurrected into queue')
    assert.equal(store.listImages().length, 0, 'Deleted image job must not save stray images')
  } finally {
    queue.dispose()
    store.dispose()
    await webUi.stop()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('P1 Reliability: image queue enforces concurrency cap and minimum dispatch interval', async () => {
  const tmp = makeTempDir()
  const config = new ConfigManager({
    dataDir: path.join(tmp, 'data'),
    initial: { imageMaxConcurrency: 2, rpmIntervalMs: 0 },
  })
  config.addKey('sk-img-conc-key', 'ConcKey')
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir)

  const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  let inFlight = 0
  let maxObservedInFlight = 0
  const dispatchTimes: number[] = []

  const mockFetch: typeof fetch = async input => {
    if (String(input).endsWith('/v1/images/generations')) {
      dispatchTimes.push(Date.now())
      inFlight += 1
      if (inFlight > maxObservedInFlight) maxObservedInFlight = inFlight
      await new Promise(r => setTimeout(r, 110))
      inFlight -= 1
      return new Response(JSON.stringify({ data: [{ b64_json: tinyPngB64 }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response('Not Found', { status: 404 })
  }

  const queue = new AgnesJobQueue(config, store, new AgnesClient(mockFetch), {
    imageMaxConcurrency: 2,
    imageMinIntervalMs: 40,
    imageProgressTickMs: 50,
  })

  try {
    const jobs = [1, 2, 3, 4].map(n =>
      queue.enqueueImage({ mode: 'text', prompt: `并发限流生图 ${n}`, size: '2K' }),
    )

    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      if (jobs.every(j => queue.getImageJob(j.id)?.status === 'succeeded')) break
      await new Promise(r => setTimeout(r, 30))
    }

    assert.ok(jobs.every(j => queue.getImageJob(j.id)?.status === 'succeeded'), 'All 4 image jobs should succeed')
    assert.ok(maxObservedInFlight <= 2, `Expected max concurrency <= 2, observed ${maxObservedInFlight}`)
    assert.equal(dispatchTimes.length, 4)
    assert.ok(
      dispatchTimes[1]! - dispatchTimes[0]! >= 30,
      `Expected interval throttling between submissions, delta=${dispatchTimes[1]! - dispatchTimes[0]!}ms`,
    )
  } finally {
    queue.dispose()
    store.dispose()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('P1 Reliability: long prompt webSearch keyword extraction uses 1024 maxTokens and auto-fails over on empty primary provider', async () => {
  const kwCalls: Array<{ provider: string; maxTokens?: number }> = []
  let webQueryFetched = ''

  const mockWebFetch: typeof fetch = async input => {
    const url = String(input)
    if (url.includes('zh.moegirl.org.cn')) {
      webQueryFetched = decodeURIComponent(url)
      return new Response(
        JSON.stringify({
          query: { search: [{ title: '薇斯纳', snippet: '金发青瞳，军装风披风。' }] },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response('{}', { status: 200 })
  }

  const mockCtx = {
    get(key: string) {
      if (key === 'agentDefaultModel') {
        return { currentSelection: () => ({ provider: 'deepseek-official', model: 'deepseek-flash' }) }
      }
      if (key === 'llm') {
        return {
          listProviders: () => ['deepseek-official', 'deepseek-account'],
          listModels: () => ['deepseek-flash'],
          async *stream(opts: { provider: string; model: string; system?: string; maxTokens?: number }) {
            const isKwExtraction = Boolean(opts.system?.includes('提取最核心'))
            if (isKwExtraction) {
              kwCalls.push({ provider: opts.provider, maxTokens: opts.maxTokens })
              if (opts.provider === 'deepseek-official') {
                yield { type: 'finish' }
                return
              }
              yield { type: 'reasoning-delta', text: '分析长句里的角色名是薇斯纳' }
              yield { type: 'text-delta', text: '薇斯纳' }
              yield { type: 'finish', usage: { inputTokens: 60, outputTokens: 25 } }
              return
            }
            if (opts.provider === 'deepseek-official') {
              yield { type: 'finish' }
              return
            }
            yield { type: 'text-delta', text: '暮色雪夜楼顶，金发青瞳身穿军装风披风的薇斯纳缓缓转身。' }
            yield { type: 'finish', usage: { inputTokens: 180, outputTokens: 42 } }
          },
        }
      }
      return undefined
    },
  }

  const opt = new DshPromptOptimizer(mockCtx as never, mockWebFetch)
  const longPrompt = '暮色沉落时分，在城市高楼顶层的空旷雪地天台，薇斯纳独自站立随后轻盈旋身起舞的慢镜头画面'
  assert.ok(longPrompt.length > 24)

  const res = await opt.optimizePrompt(
    {
      target: 'video',
      prompt: longPrompt,
      webSearch: true,
      webSources: ['moegirl'],
    },
    { knownWorkingRoutes: [{ provider: 'deepseek-account', model: 'deepseek-flash' }] },
  )

  assert.equal(kwCalls.length, 2, 'Keyword extraction should fail over from empty primary to fallback provider')
  assert.equal(kwCalls[0]?.provider, 'deepseek-official')
  assert.equal(kwCalls[0]?.maxTokens, 1024)
  assert.equal(kwCalls[1]?.provider, 'deepseek-account')
  assert.equal(kwCalls[1]?.maxTokens, 1024)
  assert.equal(res.webQueryUsed, '薇斯纳')
  assert.ok(webQueryFetched.includes('薇斯纳'))
  assert.ok(res.optimizedPrompt.includes('金发青瞳'))
})

test('P2 Streaming & Persistence: premature Range client abort causes no crash, dispose() flushes pending writes, and orphan cleanup preserves referenced files', async () => {
  const tmp = makeTempDir()
  const dataDir = path.join(tmp, 'data')
  const config = new ConfigManager({ dataDir })
  const store = new StudioStore(config.dataDir, () => config.getSettings().outputDir, { saveDebounceMs: 60_000 })
  const client = new AgnesClient()
  const queue = new AgnesJobQueue(config, store, client)
  const webUi = new AgnesWebUiServer({ config, store, client, queue, isFfmpegAvailable: () => false })
  const baseUrl = await webUi.start(0)

  try {
    // 1. Range streaming with abrupt client socket destroy
    const { fullPath, fileName } = store.allocateVideoPath('abort-stream')
    const bigPayload = Buffer.alloc(512 * 1024, 0x41)
    fs.writeFileSync(fullPath, bigPayload)
    store.upsertTask({
      id: 'abort-stream',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      status: 'succeeded',
      progress: 100,
      stageText: '完成',
      mode: 'text',
      model: 'agnes-video-2.5-flash',
      prompt: 'stream abort test',
      seconds: 5,
      size: '720P',
      aspectRatio: '16:9',
      localFilePath: fullPath,
      localFileName: fileName,
      fileSizeBytes: bigPayload.length,
      retryCount: 0,
    })

    await new Promise<void>(resolve => {
      const parsed = new URL(`${baseUrl}api/media/video/abort-stream`)
      const req = http.get(
        {
          hostname: parsed.hostname,
          port: parsed.port,
          path: parsed.pathname,
          headers: { Range: 'bytes=0-524287' },
        },
        res => {
          res.once('data', () => {
            req.destroy()
            resolve()
          })
        },
      )
      req.on('error', () => resolve())
    })

    // Server must remain completely healthy after aborted stream
    const followUp = await fetch(`${baseUrl}api/media/video/abort-stream`, {
      headers: { Range: 'bytes=0-15' },
    })
    assert.equal(followUp.status, 206)
    assert.equal((await followUp.text()).length, 16)

    // 2. Orphan cache cleanup deletes unreferenced upload while keeping character portrait
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const kept = store.saveUploadedBase64(tinyPng, 'image', 'kept.png')
    const orphan = store.saveUploadedBase64(tinyPng, 'image', 'orphan.png')
    store.upsertCharacter({ name: '保留角色', appearancePrompt: '测试', referenceImages: [kept.fullPath] })

    const cleanRes = await fetch(`${baseUrl}api/cache/cleanup`, { method: 'POST' })
    assert.equal(cleanRes.status, 200)
    const cleanJson = (await cleanRes.json()) as { removedCount: number; freedBytes: number }
    assert.equal(cleanJson.removedCount, 1)
    assert.equal(fs.existsSync(kept.fullPath), true, 'Referenced character portrait must be kept')
    assert.equal(fs.existsSync(orphan.fullPath), false, 'Unreferenced orphan upload must be removed')

    // 3. Debounced write (immediate: false) is flushed on store.dispose()
    store.upsertTask(
      {
        id: 'debounced-task',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        status: 'polling',
        progress: 42,
        stageText: '轮询中',
        mode: 'text',
        model: 'agnes-video-2.5-flash',
        prompt: 'debounced persist check',
        seconds: 5,
        size: '720P',
        aspectRatio: '16:9',
        retryCount: 0,
      },
      { immediate: false },
    )
    const beforeDispose = fs.readFileSync(store.historyPath, 'utf8')
    assert.ok(!beforeDispose.includes('debounced-task'), 'Debounced write should not have flushed yet with 60s debounce')

    store.dispose()
    const afterDispose = fs.readFileSync(store.historyPath, 'utf8')
    assert.ok(afterDispose.includes('debounced-task'), 'dispose() must flush pending history writes to disk')
  } finally {
    queue.dispose()
    store.dispose()
    await webUi.stop()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
