/**
 * Product photo storage.
 *
 * The admin page sends new photos as base64 data URLs. When a media bucket is
 * available (Cloudflare R2 binding `MEDIA`), each photo is stored there once as
 * a real file and the product keeps a short `/media/...` URL instead of the
 * whole image. Browsers and Cloudflare can then cache photos, and catalogue
 * responses stay small. Without a bucket the data URL is kept as before.
 */

type R2Like = {
  put(key: string, value: ArrayBuffer | Uint8Array, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>
}

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
}

type ImagesLike = {
  input(stream: ReadableStream): {
    transform(opts: { width?: number; height?: number; fit?: string }): {
      output(opts: { format: string; quality?: number }): Promise<{ response(): Response }>
    }
  }
}

function getBindings(): { bucket: R2Like | null; images: ImagesLike | null } {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = require('@opennextjs/cloudflare')
    const { env } = getCloudflareContext()
    return { bucket: (env?.MEDIA as R2Like) ?? null, images: (env?.IMAGES as ImagesLike) ?? null }
  } catch {
    return { bucket: null, images: null }
  }
}

/** Shrink very large uploads to a sensible web size (keeps the original if anything fails). */
async function optimise(
  images: ImagesLike | null,
  photo: { type: string; bytes: Uint8Array<ArrayBuffer> }
): Promise<{ type: string; bytes: Uint8Array<ArrayBuffer> }> {
  if (!images || photo.type === 'image/gif') return photo
  try {
    const stream = new Blob([photo.bytes]).stream()
    const result = await images
      .input(stream)
      .transform({ width: 1600, height: 1600, fit: 'scale-down' })
      .output({ format: 'image/webp', quality: 85 })
    const out = new Uint8Array(await result.response().arrayBuffer())
    if (out.length > 0 && out.length < photo.bytes.length) return { type: 'image/webp', bytes: out }
  } catch (err) {
    console.warn('[media-store] resize skipped', err)
  }
  return photo
}

function decodeDataUrl(url: string): { type: string; bytes: Uint8Array<ArrayBuffer> } | null {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.*)$/i.exec(url)
  if (!m) return null
  const bin = atob(m[2])
  const bytes = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return { type: m[1].toLowerCase(), bytes }
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/** Replace any base64 photos with stored file URLs (no-op without a bucket). */
export async function storeProductImages(urls: unknown): Promise<string[]> {
  const list = Array.isArray(urls) ? urls.filter((u): u is string => typeof u === 'string') : []
  const { bucket, images } = getBindings()
  if (!bucket) return list

  return Promise.all(
    list.map(async (url) => {
      const raw = decodeDataUrl(url)
      if (!raw) return url
      try {
        const decoded = await optimise(images, raw)
        const ext = EXT[decoded.type] ?? 'bin'
        const key = `media/products/${(await sha256Hex(decoded.bytes)).slice(0, 32)}.${ext}`
        await bucket.put(key, decoded.bytes, {
          httpMetadata: { contentType: decoded.type, cacheControl: 'public, max-age=31536000, immutable' },
        })
        return `/${key}`
      } catch (err) {
        console.error('[media-store] upload failed, keeping inline image', err)
        return url
      }
    })
  )
}
