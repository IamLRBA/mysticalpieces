/**
 * Custom events for Open Metrics (the script tag in app/layout.tsx).
 *
 * Event names say what the visitor did (`add_to_cart`, `purchase`). Properties describe the product, the order or
 * the place on the site, never the visitor: no names, emails, phone numbers, addresses or message text.
 */

type PropertyValue = string | number | boolean | null | undefined

/** Properties of an event; `undefined` values are left out. */
export type EventProperties = Record<string, PropertyValue>

/** Money an event brought in, such as a placed order. */
export interface Revenue {
  amount: number
  currency: string
}

declare global {
  interface Window {
    openmetrics?: {
      track: (name: string, properties?: EventProperties, options?: { revenue?: Revenue }) => boolean
      q?: unknown[][]
    }
  }
}

/** The shop's prices are in Ugandan shillings. */
export const SHOP_CURRENCY = 'UGX'

/**
 * Sends a custom event. Calls made before the script has loaded are queued (app/layout.tsx) and sent once it has.
 * Never throws: analytics must not break the shop.
 */
export function track(name: string, properties?: EventProperties, revenue?: Revenue): void {
  if (typeof window === 'undefined') return
  try {
    window.openmetrics?.track(name, properties, revenue ? { revenue } : undefined)
  } catch {
    /* analytics is best effort */
  }
}

/** The shop's place a click came from, for events sent from several pages. */
export function currentPage(): string {
  return typeof window === 'undefined' ? '' : window.location.pathname
}
