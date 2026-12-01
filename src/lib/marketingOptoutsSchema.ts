/**
 * Register the raw `marketing_optouts` table in Payload's Drizzle schema.
 *
 * The table is created by a hand-written migration (not a collection). Without
 * this hook, the next `payload migrate:create` diffs the snapshot (which lists
 * the table) against a schema that does not, and emits
 * `DROP TABLE marketing_optouts` — the DNC list.
 */
import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type { SQLiteSchemaHook } from '@payloadcms/db-d1-sqlite'

export const marketingOptoutsTable = sqliteTable(
  'marketing_optouts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    email_hash: text('email_hash').notNull(),
    opted_out_at: text('opted_out_at').notNull(),
    source: text('source').notNull(),
    locale: text('locale'),
    token_version: integer('token_version').notNull().default(1),
  },
  (table) => [uniqueIndex('marketing_optouts_email_hash_idx').on(table.email_hash)],
)

export const registerMarketingOptouts: SQLiteSchemaHook = ({ schema }) => ({
  ...schema,
  tables: {
    ...schema.tables,
    marketing_optouts: marketingOptoutsTable,
  },
})

type SchemaAdapter = {
  afterSchemaInit?: SQLiteSchemaHook[]
}

type ConfigWithDbInit = {
  db?: {
    init?: (args: { payload: unknown }) => SchemaAdapter
  }
}

/**
 * Append {@link registerMarketingOptouts} to the D1 adapter's `afterSchemaInit`.
 * site-core does not expose that hook, so this wraps `config.db.init`.
 */
export function withMarketingOptoutsSchema<T>(config: T): T {
  const db = (config as ConfigWithDbInit).db
  if (!db || typeof db.init !== 'function') {
    throw new Error('withMarketingOptoutsSchema: config.db.init is missing')
  }
  const originalInit = db.init.bind(db)
  db.init = (args: { payload: unknown }) => {
    const adapter = originalInit(args)
    adapter.afterSchemaInit = [...(adapter.afterSchemaInit ?? []), registerMarketingOptouts]
    return adapter
  }
  return config
}
