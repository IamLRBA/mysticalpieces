// Cloudflare entry point: lighter WebP copies of site images, everything else via Next.js.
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

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    if (IMAGE_RE.test(url.pathname) && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveImage(request, env)
    }
    return handler.fetch(request, env, ctx)
  },
} satisfies ExportedHandler<Env>
