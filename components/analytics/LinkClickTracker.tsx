'use client'

import { useEffect } from 'react'
import { currentPage, track } from '@/lib/analytics'

const SOCIAL_NETWORKS: Record<string, string> = {
  'instagram.com': 'instagram',
  'tiktok.com': 'tiktok',
  'x.com': 'x',
  'twitter.com': 'x',
  'threads.com': 'threads',
  'threads.net': 'threads',
  'facebook.com': 'facebook',
  'youtube.com': 'youtube',
}

/** The contact channel or social network a link leads to, or null for other links. */
function linkEvent(href: string): { name: string; properties: Record<string, string> } | null {
  if (href.startsWith('mailto:')) return { name: 'contact_click', properties: { channel: 'email' } }
  if (href.startsWith('tel:')) return { name: 'contact_click', properties: { channel: 'phone' } }
  let url: URL
  try {
    url = new URL(href, window.location.href)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\./, '')
  if (host === 'wa.me' || host.endsWith('whatsapp.com')) return { name: 'contact_click', properties: { channel: 'whatsapp' } }
  if (host.startsWith('maps.google.') || (host.startsWith('google.') && url.pathname.startsWith('/maps'))) {
    return { name: 'contact_click', properties: { channel: 'maps' } }
  }
  const network = SOCIAL_NETWORKS[host]
  return network ? { name: 'social_click', properties: { network } } : null
}

/**
 * Counts clicks on links to WhatsApp, email, phone, maps and the shop's social networks on every page, so each link
 * does not need its own call. Buttons that open such links with `window.open` send their own event.
 */
export function LinkClickTracker() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href]')
      if (!link) return
      const found = linkEvent(link.getAttribute('href') ?? '')
      if (found) track(found.name, { ...found.properties, page: currentPage() })
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
  return null
}
