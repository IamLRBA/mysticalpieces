/**
 * Server-side admin sessions.
 *
 * Admin sign-in is checked on the server against ADMIN_USERNAME / ADMIN_PASSWORD
 * (environment secrets). A successful sign-in sets a signed, HttpOnly cookie,
 * and admin-only API routes call `requireAdmin()` before doing anything.
 */
import { NextResponse } from 'next/server'

export const ADMIN_COOKIE = 'mp_admin'
const SESSION_HOURS = 12

function secret(): string {
  return process.env.ADMIN_SESSION_SECRET || ''
}

const enc = new TextEncoder()

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data))
  const bytes = new Uint8Array(sig)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD && secret().length >= 16)
}

export function checkAdminCredentials(username: string, password: string): boolean {
  if (!adminConfigured()) return false
  const userOk = safeEqual(username, process.env.ADMIN_USERNAME as string)
  const passOk = safeEqual(password, process.env.ADMIN_PASSWORD as string)
  return userOk && passOk
}

export async function createAdminToken(): Promise<string> {
  const expires = Date.now() + SESSION_HOURS * 3600 * 1000
  const payload = `admin.${expires}`
  return `${payload}.${await hmac(payload)}`
}

async function verifyToken(token: string | undefined): Promise<boolean> {
  if (!token || !adminConfigured()) return false
  const parts = token.split('.')
  if (parts.length !== 3 || parts[0] !== 'admin') return false
  const expires = Number(parts[1])
  if (!Number.isFinite(expires) || expires < Date.now()) return false
  return safeEqual(parts[2], await hmac(`${parts[0]}.${parts[1]}`))
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get('cookie') || ''
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
  return undefined
}

export async function isAdminRequest(request: Request): Promise<boolean> {
  return verifyToken(readCookie(request, ADMIN_COOKIE))
}

/** Returns a 401 response when the caller isn't a signed-in admin, otherwise null. */
export async function requireAdmin(request: Request): Promise<NextResponse | null> {
  if (await isAdminRequest(request)) return null
  return NextResponse.json({ error: 'Admin sign-in required' }, { status: 401 })
}

export function adminCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge: maxAgeSeconds,
  }
}

export const ADMIN_SESSION_SECONDS = SESSION_HOURS * 3600
