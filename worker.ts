// Cloudflare entry point: serves large media from R2, everything else via Next.js.
// @ts-ignore built by `opennextjs-cloudflare build`
import { default as handler } from './.open-next/worker.js'

interface Env {
  MEDIA?: R2Bucket
  [key: string]: unknown
}

const MEDIA_PREFIXES = ['/assets/videos/', '/media/']

function parseRange(header: string | null, size: number): { offset: number; length: number } | null {
  if (!header) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m) return null
  let start: number
  let end: number
  if (m[1] === '') {
    const suffix = Number(m[2])
    if (!suffix) return null
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(m[1])
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
  }
  if (start > end || start >= size) return null
  return { offset: start, length: end - start + 1 }
}

async function serveMedia(request: Request, bucket: R2Bucket): Promise<Response> {
  const url = new URL(request.url)
  const key = decodeURIComponent(url.pathname.slice(1)) // e.g. assets/videos/fashion/x.mp4
  const head = await bucket.head(key)
  if (!head) return new Response('Not found', { status: 404 })

  const headers = new Headers()
  head.writeHttpMetadata(headers)
  headers.set('etag', head.httpEtag)
  headers.set('accept-ranges', 'bytes')
  headers.set('cache-control', 'public, max-age=31536000, immutable')

  if (request.method === 'HEAD') {
    headers.set('content-length', String(head.size))
    return new Response(null, { headers })
  }

  const range = parseRange(request.headers.get('range'), head.size)
  if (range) {
    const obj = await bucket.get(key, { range })
    if (!obj) return new Response('Not found', { status: 404 })
    headers.set('content-range', `bytes ${range.offset}-${range.offset + range.length - 1}/${head.size}`)
    headers.set('content-length', String(range.length))
    return new Response(obj.body, { status: 206, headers })
  }

  const obj = await bucket.get(key)
  if (!obj) return new Response('Not found', { status: 404 })
  headers.set('content-length', String(head.size))
  return new Response(obj.body, { headers })
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    if (env.MEDIA && MEDIA_PREFIXES.some((p) => url.pathname.startsWith(p)) && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveMedia(request, env.MEDIA)
    }
    return handler.fetch(request, env, ctx)
  },
} satisfies ExportedHandler<Env>
