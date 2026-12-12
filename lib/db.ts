import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

/**
 * Database client.
 *
 * On a normal Node server one client is shared for the whole process.
 * On Cloudflare Workers a socket can't be reused across requests, so a
 * client is created once per request (keyed on the request's context).
 */

function connectionString(): string | undefined {
  try {
    // Hyperdrive binding when running on Cloudflare
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = require('@opennextjs/cloudflare')
    const { env } = getCloudflareContext()
    if (env?.HYPERDRIVE?.connectionString) return env.HYPERDRIVE.connectionString
  } catch {
    /* not on Cloudflare */
  }
  return process.env.DATABASE_URL
}

function createClient() {
  const adapter = new PrismaPg({ connectionString: connectionString(), max: 5 })
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['error'],
  })
}

function requestScope(): object | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = require('@opennextjs/cloudflare')
    return getCloudflareContext().ctx ?? null
  } catch {
    return null
  }
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
  prismaPerRequest: WeakMap<object, PrismaClient> | undefined
}

function getClient(): PrismaClient {
  const scope = requestScope()
  if (scope) {
    const map = (globalForPrisma.prismaPerRequest ??= new WeakMap())
    let client = map.get(scope)
    if (!client) {
      client = createClient()
      map.set(scope, client)
    }
    return client
  }
  return (globalForPrisma.prisma ??= createClient())
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient()
    const value = Reflect.get(client, prop, client)
    return typeof value === 'function' ? value.bind(client) : value
  },
})
