/**
 * Product photo storage.
 *
 * The admin page sends new photos as base64 data URLs. Each photo is resized to
 * a sensible web size (WebP, when the Cloudflare Images binding is available),
 * stored once in the database's media_files table, and the product keeps a
 * short `/media/...` URL instead of the whole image. Browsers and Cloudflare
 * can then cache photos, and catalogue responses stay small.
 */
import { prisma } from '@/lib/db'

// Cloudflare D1 rows are limited to 2 MB; stay safely below it.
const MAX_STORED_BYTES = 1_800_000

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
}

type Photo = { type: string; bytes: Uint8Array<ArrayBuffer> }

type ImagesLike = {
  input(stream: ReadableStream): {
    transform(opts: { width?: number; height?: number; fit?: string }): {
      output(opts: { format: string; quality?: number }): Promise<{ response(): Response }>
    }
  }
}

function getImagesBinding(): ImagesLike | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = require('@opennextjs/cloudflare')
    return (getCloudflareContext().env?.IMAGES as ImagesLike) ?? null
  } catch {
    return null
  }
}

function decodeDataUrl(url: string): Photo | null {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.*)$/i.exec(url)
  if (!m) return null
  const bin = atob(m[2])
  const bytes = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return { type: m[1].toLowerCase(), bytes }
}

async function resize(images: ImagesLike, photo: Photo, size: number, quality: number): Promise<Photo | null> {
  try {
    const result = await images
      .input(new Blob([photo.bytes]).stream())
      .transform({ width: size, height: size, fit: 'scale-down' })
      .output({ format: 'image/webp', quality })
    const out = new Uint8Array(await result.response().arrayBuffer())
    return out.length > 0 ? { type: 'image/webp', bytes: out } : null
  } catch (err) {
    console.warn('[media-store] resize skipped', err)
    return null
  }
}

/** Shrink to web size; returns null when the photo can't be made small enough to store. */
async function optimise(photo: Photo): Promise<Photo | null> {
  const images = getImagesBinding()
  if (images && photo.type !== 'image/gif') {
    for (const [size, quality] of [
      [1600, 85],
      [1200, 78],
      [900, 72],
    ] as const) {
      const out = await resize(images, photo, size, quality)
      if (out && out.bytes.length <= MAX_STORED_BYTES) {
        return out.bytes.length < photo.bytes.length ? out : photo.bytes.length <= MAX_STORED_BYTES ? photo : out
      }
    }
  }
  return photo.bytes.length <= MAX_STORED_BYTES ? photo : null
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/** Replace any base64 photos with stored file URLs. */
export async function storeProductImages(urls: unknown): Promise<string[]> {
  const list = Array.isArray(urls) ? urls.filter((u): u is string => typeof u === 'string') : []
  const out: string[] = []
  for (const url of list) {
    const raw = decodeDataUrl(url)
    if (!raw) {
      out.push(url)
      continue
    }
    try {
      const photo = await optimise(raw)
      if (!photo) {
        out.push(url) // too large to store separately; keep inline as before
        continue
      }
      const ext = EXT[photo.type] ?? 'bin'
      const key = `products/${(await sha256Hex(photo.bytes)).slice(0, 32)}.${ext}`
      await prisma.mediaFile.upsert({
        where: { key },
        create: { key, contentType: photo.type, size: photo.bytes.length, data: photo.bytes },
        update: {},
      })
      out.push(`/media/${key}`)
    } catch (err) {
      console.error('[media-store] store failed, keeping inline image', err)
      out.push(url)
    }
  }
  return out
}
