import { NextResponse } from 'next/server'
import {
  ADMIN_COOKIE,
  ADMIN_SESSION_SECONDS,
  adminCookieOptions,
  checkAdminCredentials,
  createAdminToken,
  isAdminRequest,
} from '@/lib/admin-auth'

/** Is the current browser signed in as admin? */
export async function GET(request: Request) {
  const res = NextResponse.json({ admin: await isAdminRequest(request) })
  res.headers.set('Cache-Control', 'private, no-store')
  return res
}

/** Sign in. */
export async function POST(request: Request) {
  let body: { username?: unknown; password?: unknown } = {}
  try {
    body = await request.json()
  } catch {
    /* empty body */
  }
  const username = typeof body.username === 'string' ? body.username : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (!checkAdminCredentials(username, password)) {
    // Small delay to slow down guessing
    await new Promise((r) => setTimeout(r, 600))
    return NextResponse.json({ ok: false }, { status: 401 })
  }

  const res = NextResponse.json({ ok: true })
  res.cookies.set(ADMIN_COOKIE, await createAdminToken(), adminCookieOptions(ADMIN_SESSION_SECONDS))
  res.headers.set('Cache-Control', 'private, no-store')
  return res
}

/** Sign out. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true })
  res.cookies.set(ADMIN_COOKIE, '', adminCookieOptions(0))
  return res
}
