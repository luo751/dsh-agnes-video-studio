import type { Context } from '@deepseek-ai/cordis'
import { ALL_WEB_SEARCH_SOURCES, stripInvisibleChars } from './config.js'
import type { WebReferenceItem, WebSearchSourceId } from './types.js'

interface DshWebServiceLike {
  search?: (...args: unknown[]) => Promise<unknown>
}

function getDshWebService(ctx: Context | null | undefined): DshWebServiceLike | null {
  if (!ctx) return null
  try {
    const getFn = (ctx as unknown as { get?: (k: string) => unknown }).get
    if (typeof getFn !== 'function') return null
    const web = getFn.call(ctx, 'web') as DshWebServiceLike | undefined
    if (web && typeof web.search === 'function') return web
  } catch {
    // ignore
  }
  return null
}

export function isDshWebSearchAvailable(ctx: Context | null | undefined): boolean {
  return getDshWebService(ctx) !== null
}

function parseDshSearchResponse(raw: unknown): WebReferenceItem[] {
  if (!raw) return []
  const obj = typeof raw === 'object' ? (raw as Record<string, unknown>) : null
  const providerTag =
    obj && typeof obj.provider === 'string' && obj.provider.trim()
      ? `DSH搜索(${obj.provider.trim()})`
      : 'DSH搜索'

  const candidateList: unknown[] = Array.isArray(raw)
    ? raw
    : Array.isArray(obj?.sources)
      ? (obj.sources as unknown[])
      : Array.isArray(obj?.results)
        ? (obj.results as unknown[])
        : Array.isArray(obj?.items)
          ? (obj.items as unknown[])
          : Array.isArray(obj?.data)
            ? (obj.data as unknown[])
            : []

  const out: WebReferenceItem[] = []
  for (const item of candidateList) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const title = cleanSnippet(String(rec.title ?? rec.name ?? ''), 100)
    const snippet = cleanSnippet(
      String(rec.snippet ?? rec.content ?? rec.summary ?? rec.description ?? rec.text ?? ''),
      280,
    )
    const url = typeof rec.url === 'string' ? rec.url : typeof rec.link === 'string' ? rec.link : undefined
    if (title || snippet) {
      out.push({
        source: providerTag,
        title: title || '检索结果',
        snippet: snippet || title,
        url,
      })
    }
  }
  return out
}

async function searchViaDshWeb(
  ctx: Context | null | undefined,
  query: string,
  maxResults = 5,
): Promise<WebReferenceItem[]> {
  const web = getDshWebService(ctx)
  if (!web?.search) return []

  const attempts: Array<() => Promise<unknown>> = [
    () => Promise.resolve(web.search!({ query, maxResults })),
    () => Promise.resolve(web.search!({ queries: [query], maxResults })),
    () => Promise.resolve(web.search!(query, { maxResults })),
  ]

  for (const run of attempts) {
    try {
      const res = await run()
      const parsed = parseDshSearchResponse(res)
      if (parsed.length > 0) return parsed.slice(0, maxResults)
    } catch {
      // Try next compatible signature
    }
  }
  return []
}

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&(nbsp|ensp|emsp|thinsp);/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const cp = Number.parseInt(hex, 16)
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : ''
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const cp = Number.parseInt(dec, 10)
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : ''
    })
}

function isRelevantToKeyword(item: WebReferenceItem, keyword: string): boolean {
  const kw = keyword.trim().toLowerCase()
  if (!kw || kw.length <= 1) return true
  const hay = `${item.title} ${item.snippet}`.toLowerCase().replace(/\s+/g, '')
  const compactKw = kw.replace(/\s+/g, '')
  if (hay.includes(compactKw)) return true
  // For multi-word queries (e.g. "薇斯纳 原神"), require at least the primary token (first word) to match
  const tokens = kw.split(/\s+/).filter(t => t.length >= 2)
  if (tokens.length > 1) {
    return tokens.some(t => hay.includes(t))
  }
  return false
}

function cleanSnippet(raw: string, maxLen = 240): string {
  const noTags = raw.replace(/<[^>]+>/g, ' ')
  const decoded = decodeHtmlEntities(noTags)
  const clean = stripInvisibleChars(decoded).replace(/\s+/g, ' ').trim()
  return clean.length > maxLen ? `${clean.slice(0, maxLen)}…` : clean
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  timeoutMs = 5500,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetchImpl(url, {
      method: 'GET',
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

async function searchMoegirl(query: string, fetchImpl: typeof fetch): Promise<WebReferenceItem[]> {
  const url = `https://zh.moegirl.org.cn/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&utf8=1&format=json`
  const res = await fetchWithTimeout(fetchImpl, url)
  if (!res.ok) return []
  const json = (await res.json()) as {
    query?: { search?: Array<{ title?: string; snippet?: string }> }
  }
  const items = json.query?.search ?? []
  return items
    .map(it => ({
      source: '萌娘百科',
      title: cleanSnippet(it.title ?? '', 80),
      snippet: cleanSnippet(it.snippet ?? '', 260),
      url: it.title ? `https://zh.moegirl.org.cn/${encodeURIComponent(it.title)}` : undefined,
    }))
    .filter(x => x.title && x.snippet)
}

async function searchBingCn(query: string, fetchImpl: typeof fetch): Promise<WebReferenceItem[]> {
  const url = `https://cn.bing.com/search?q=${encodeURIComponent(query)}&count=5`
  const res = await fetchWithTimeout(fetchImpl, url)
  if (!res.ok) return []
  const html = await res.text()
  const out: WebReferenceItem[] = []
  const blocks = html.match(/<li class="b_algo"[\s\S]*?<\/li>/g) ?? []
  for (const block of blocks.slice(0, 4)) {
    const titleMatch = /<h2[^>]*>[\s\S]*?<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i.exec(block)
    const snippetMatch = /<div class="b_caption"[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i.exec(block)
      ?? /<p[^>]*>([\s\S]*?)<\/p>/i.exec(block)
    const title = cleanSnippet(titleMatch?.[2] ?? '', 100)
    const snippet = cleanSnippet(snippetMatch?.[1] ?? '', 260)
    if (title && snippet) {
      out.push({
        source: 'Bing',
        title,
        snippet,
        url: titleMatch?.[1],
      })
    }
  }
  return out
}

async function searchWikipediaZh(query: string, fetchImpl: typeof fetch): Promise<WebReferenceItem[]> {
  const url = `https://zh.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=2&utf8=1&format=json`
  const res = await fetchWithTimeout(fetchImpl, url)
  if (!res.ok) return []
  const json = (await res.json()) as {
    query?: { search?: Array<{ title?: string; snippet?: string }> }
  }
  const items = json.query?.search ?? []
  return items
    .map(it => ({
      source: '维基百科',
      title: cleanSnippet(it.title ?? '', 80),
      snippet: cleanSnippet(it.snippet ?? '', 260),
      url: it.title ? `https://zh.wikipedia.org/wiki/${encodeURIComponent(it.title)}` : undefined,
    }))
    .filter(x => x.title && x.snippet)
}

/**
 * Fallback heuristic query builder when user did not type an explicit search keyword.
 */
export function buildFallbackSearchQuery(rawPrompt: string): string {
  const cleaned = stripInvisibleChars(rawPrompt)
    .replace(/\b(16:9|9:16|1:1|4:3|3:4|21:9|2K|4K|720P|1080P|8K)\b/gi, ' ')
    .replace(/[，。！？、；：“”"‘’'（）()【】\[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const short = cleaned.slice(0, 36).trim()
  return short || rawPrompt.slice(0, 36).trim()
}

/**
 * Parallel multi-source web lookup for character/IP visual settings:
 * Runs DSH native `ctx.web` search (DeepSeek / installed search provider)
 * IN PARALLEL with zero-key Moegirlpedia + Bing CN + Zh Wikipedia,
 * then merges and deduplicates the best snippets from every source.
 */
export async function lookupVisualReference(
  keyword: string,
  options?: { ctx?: Context | null; fetchImpl?: typeof fetch; sources?: readonly WebSearchSourceId[] },
): Promise<WebReferenceItem[]> {
  const cleanKw = stripInvisibleChars(keyword).trim()
  if (!cleanKw) return []

  const enabled = new Set<WebSearchSourceId>(
    options?.sources !== undefined ? options.sources : ALL_WEB_SEARCH_SOURCES,
  )
  if (enabled.size === 0) return []

  const fetchImpl = options?.fetchImpl ?? globalThis.fetch
  // Bing CN degrades to single-character dictionary hits when cluttered with generic suffixes,
  // whereas an exact-quoted entity query hits BWIKI / Baidu Baike character pages accurately.
  const exactBingQuery = cleanKw.includes(' ') || cleanKw.includes('"') ? cleanKw : `"${cleanKw}"`
  const dshSearchQuery = `${cleanKw} 角色 外貌 服装`
  const merged: WebReferenceItem[] = []
  const seen = new Set<string>()

  const pushItems = (items: readonly WebReferenceItem[], maxTake: number, requireMatch: boolean): void => {
    let taken = 0
    for (const item of items) {
      if (taken >= maxTake || merged.length >= 8) return
      if (requireMatch && !isRelevantToKeyword(item, cleanKw)) continue
      const dedupeKey = `${item.title.toLowerCase()}::${item.snippet.slice(0, 40)}`
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)
      merged.push(item)
      taken += 1
    }
  }

  const [dshRes, moegirlRes, bingRes, wikiRes] = await Promise.allSettled([
    enabled.has('dsh') && options?.ctx ? searchViaDshWeb(options.ctx, dshSearchQuery, 5) : Promise.resolve([]),
    enabled.has('moegirl') ? searchMoegirl(cleanKw, fetchImpl) : Promise.resolve([]),
    enabled.has('bing') ? searchBingCn(exactBingQuery, fetchImpl) : Promise.resolve([]),
    enabled.has('wikipedia') ? searchWikipediaZh(cleanKw, fetchImpl) : Promise.resolve([]),
  ])

  // Interleave relevant results from enabled sources first (filtering out single-char noise)
  if (dshRes.status === 'fulfilled') pushItems(dshRes.value, 3, false)
  if (moegirlRes.status === 'fulfilled') pushItems(moegirlRes.value, 3, true)
  if (bingRes.status === 'fulfilled') pushItems(bingRes.value, 3, true)
  if (wikiRes.status === 'fulfilled') pushItems(wikiRes.value, 2, true)

  if (dshRes.status === 'fulfilled') pushItems(dshRes.value, 5, false)
  if (moegirlRes.status === 'fulfilled') pushItems(moegirlRes.value, 4, true)
  if (bingRes.status === 'fulfilled') pushItems(bingRes.value, 5, true)
  if (wikiRes.status === 'fulfilled') pushItems(wikiRes.value, 4, true)
  return merged
}
