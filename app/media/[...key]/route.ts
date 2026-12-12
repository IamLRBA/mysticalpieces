import { prisma } from '@/lib/db'

/** Serves uploaded product photos. Keys contain a content hash, so they never change. */
export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params
  const id = key.join('/')
  if (!/^products\/[a-f0-9]{32}\.[a-z]+$/.test(id)) return new Response('Not found', { status: 404 })

  const etag = `"${id.split('/')[1].split('.')[0]}"`
  if (request.headers.get('if-none-match') === etag) {
    return new Response(null, { status: 304, headers: { etag, 'cache-control': 'public, max-age=31536000, immutable' } })
  }

  const file = await prisma.mediaFile.findUnique({ where: { key: id } })
  if (!file) return new Response('Not found', { status: 404 })

  return new Response(new Uint8Array(file.data), {
    headers: {
      'content-type': file.contentType,
      'content-length': String(file.size),
      'cache-control': 'public, max-age=31536000, immutable',
      etag,
    },
  })
}
