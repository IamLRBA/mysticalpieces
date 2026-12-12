// Cloudflare entry point: lighter WebP copies of site images, video byte ranges, everything else via Next.js.
// @ts-ignore built by `opennextjs-cloudflare build`
import { default as handler } from './.open-next/worker.js'

interface Env {
  ASSETS: Fetcher
  [key: string]: unknown
}

const IMAGE_RE = /^\/assets\/images\/.+\.(jpe?g|png)$/i

/**
 * Site images: browsers that support WebP get a pre-made .webp copy of the same
 * picture (same URL, roughly half the size). Others get the original file.
 */
async function serveImage(request: Request, env: Env): Promise<Response> {
  const accept = request.headers.get('accept') || ''
  if (accept.includes('image/webp')) {
    const url = new URL(request.url)
    url.pathname = `${url.pathname}.webp`
    const webp = await env.ASSETS.fetch(new Request(url.toString(), { method: request.method, headers: request.headers }))
    if (webp.status === 200 || webp.status === 304) {
      const headers = new Headers(webp.headers)
      if (webp.status === 200) headers.set('content-type', 'image/webp')
      headers.set('vary', 'Accept')
      return new Response(webp.body, { status: webp.status, headers })
    }
  }
  const original = await env.ASSETS.fetch(request)
  const headers = new Headers(original.headers)
  headers.set('vary', 'Accept')
  return new Response(original.body, { status: original.status, headers })
}

const VIDEO_RE = /^\/assets\/videos\/.+\.mp4$/i

/** Short videos: answer byte-range requests (needed by Safari / iPhone to play video). */
async function serveVideo(request: Request, env: Env): Promise<Response> {
  const range = request.headers.get('range')
  const plain = new Request(request.url, { method: request.method })
  const res = await env.ASSETS.fetch(plain)
  if (res.status !== 200) return res
  const headers = new Headers(res.headers)
  headers.set('accept-ranges', 'bytes')
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null
  if (!m || request.method === 'HEAD') return new Response(res.body, { status: 200, headers })

  const buf = await res.arrayBuffer()
  const size = buf.byteLength
  const start = m[1] === '' ? Math.max(0, size - Number(m[2] || 0)) : Number(m[1])
  const end = m[1] === '' || m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= size) {
    headers.set('content-range', `bytes */${size}`)
    return new Response(null, { status: 416, headers })
  }
  headers.set('content-range', `bytes ${start}-${end}/${size}`)
  headers.set('content-length', String(end - start + 1))
  return new Response(buf.slice(start, end + 1), { status: 206, headers })
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    if (IMAGE_RE.test(url.pathname) && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveImage(request, env)
    }
    if (VIDEO_RE.test(url.pathname) && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveVideo(request, env)
    }
    return handler.fetch(request, env, ctx)
  },
} satisfies ExportedHandler<Env>
