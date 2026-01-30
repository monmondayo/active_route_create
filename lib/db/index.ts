import { drizzle, LibSQLDatabase } from 'drizzle-orm/libsql'
import { createClient, Client } from '@libsql/client'
import * as schema from './schema'

let client: Client | null = null
let dbInstance: LibSQLDatabase<typeof schema> | null = null

function getClient(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL
    const authToken = process.env.TURSO_AUTH_TOKEN

    if (!url) {
      throw new Error('TURSO_DATABASE_URL is not set')
    }

    client = createClient({
      url,
      authToken,
    })
  }
  return client
}

export function getDb(): LibSQLDatabase<typeof schema> {
  if (!dbInstance) {
    dbInstance = drizzle(getClient(), { schema })
  }
  return dbInstance
}

// Export a proxy that lazily initializes the database
export const db = new Proxy({} as LibSQLDatabase<typeof schema>, {
  get(_, prop) {
    const database = getDb()
    const value = database[prop as keyof typeof database]
    if (typeof value === 'function') {
      return value.bind(database)
    }
    return value
  }
})
