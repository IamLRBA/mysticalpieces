'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { AuthManager } from '@/lib/auth'

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const isLogin = pathname?.includes('/admin/login')

  // The server is the source of truth for admin access: if the session cookie
  // is missing or expired, clear the local flag and go back to sign-in.
  useEffect(() => {
    if (isLogin) return
    let cancelled = false
    fetch('/api/admin/session', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { admin: false }))
      .then((d: { admin?: boolean }) => {
        if (cancelled || d.admin) return
        AuthManager.adminLogout()
        router.replace('/admin/login')
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isLogin, pathname, router])

  if (isLogin) {
    return <>{children}</>
  }

  return (
    <div className="min-h-screen bg-unified pt-24 pb-20">{children}</div>
  )
}
