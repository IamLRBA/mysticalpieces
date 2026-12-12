import { PrismaClient, type Prisma } from '@prisma/client'

/**
 * Database client (SQLite schema).
 *
 * - On Cloudflare Workers the database is Cloudflare D1 (binding `DB`), and a
 *   client is created once per request, keyed on the request's context.
 * - On a normal Node server (e.g. the home-server copy) it is a local SQLite
 *   file given by DATABASE_URL (default: file:./data/mysticalpieces.db).
 */

type CfContext = { env: Record<string, unknown>; ctx: object }

function cloudflareContext(): CfContext | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = require('@opennextjs/cloudflare')
    const c = getCloudflareContext()
    return c?.env?.DB ? (c as CfContext) : null
  } catch {
    return null
  }
}

const logLevels: ('query' | 'warn' | 'error')[] =
  process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['error']

function createD1Client(db: unknown) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PrismaD1 } = require('@prisma/adapter-d1')
  return new PrismaClient({ adapter: new PrismaD1(db), log: logLevels })
}

function createNodeClient() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PrismaBetterSQLite3 } = require('@prisma/adapter-better-sqlite3')
  const url = process.env.DATABASE_URL || 'file:./data/mysticalpieces.db'
  return new PrismaClient({ adapter: new PrismaBetterSQLite3({ url }), log: logLevels })
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
  prismaPerRequest: WeakMap<object, PrismaClient> | undefined
}

function getClient(): PrismaClient {
  const cf = cloudflareContext()
  if (cf) {
    const map = (globalForPrisma.prismaPerRequest ??= new WeakMap())
    let client = map.get(cf.ctx)
    if (!client) {
      client = createD1Client(cf.env.DB)
      map.set(cf.ctx, client)
    }
    return client
  }
  return (globalForPrisma.prisma ??= createNodeClient())
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient()
    const value = Reflect.get(client, prop, client)
    return typeof value === 'function' ? value.bind(client) : value
  },
})

/**
 * Run several writes together. Cloudflare D1 doesn't support interactive
 * transactions, so there the steps run one after another (these are small,
 * admin-only updates); on a Node server a real transaction is used.
 */
export async function withTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  if (cloudflareContext()) return fn(prisma)
  return prisma.$transaction(fn)
}
