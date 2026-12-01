import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { sqliteD1Adapter } from '@payloadcms/db-d1-sqlite'
import { buildConfig, getPayload, type Payload } from 'payload'
import { afterAll, describe, expect, it } from 'vitest'

import { withMarketingOptoutsSchema } from '../../src/lib/marketingOptoutsSchema'

const MIGRATIONS = join(process.cwd(), 'src/migrations')

type DrizzleSnapshot = {
  tables: Record<string, unknown>
}

type DrizzleKitApi = {
  generateDrizzleJson: (schema: unknown) => Promise<DrizzleSnapshot>
  generateMigration: (before: DrizzleSnapshot, after: DrizzleSnapshot) => Promise<string[]>
}

function latestSnapshotTable(): unknown {
  const names = readdirSync(MIGRATIONS)
    .filter((file) => file.endsWith('.json'))
    .sort()
  const name = names.at(-1)
  if (!name) throw new Error('no migration snapshot found')
  const snapshot = JSON.parse(readFileSync(join(MIGRATIONS, name), 'utf8')) as {
    tables?: { marketing_optouts?: unknown }
  }
  const table = snapshot.tables?.marketing_optouts
  if (!table) throw new Error(`${name} has no marketing_optouts table`)
  return table
}

function d1Shim() {
  const db = new DatabaseSync(':memory:')
  const statement = (sql: string, params: unknown[]) => {
    const prepared = db.prepare(sql)
    return {
      bind(...next: unknown[]) {
        return statement(sql, next)
      },
      run() {
        const info = prepared.run(...(params as never[]))
        return Promise.resolve({
          success: true,
          meta: { changes: info.changes, last_row_id: Number(info.lastInsertRowid), duration: 0 },
          results: [],
        })
      },
      all() {
        return Promise.resolve({
          success: true,
          results: prepared.all(...(params as never[])),
          meta: { duration: 0 },
        })
      },
      raw() {
        return Promise.resolve([] as unknown[])
      },
    }
  }
  return {
    prepare(sql: string) {
      return statement(sql, [])
    },
    async batch(statements: { run: () => Promise<unknown> }[]) {
      const out = []
      for (const item of statements) out.push(await item.run())
      return out
    },
    exec(sql: string) {
      db.exec(sql)
      return Promise.resolve({ count: 0, duration: 0 })
    },
  }
}

async function schemaPayload(hook: boolean, key: string): Promise<Payload> {
  const db = sqliteD1Adapter({ binding: d1Shim() as never, push: false })
  let config = await buildConfig({
    secret: 'test-secret-test-secret-test-secret',
    collections: [{ slug: 'notes', fields: [{ name: 'title', type: 'text' }], timestamps: false }],
    db,
  })
  if (hook) config = withMarketingOptoutsSchema(config)
  return getPayload({ config, key })
}

function sqlText(statements: string[]): string {
  return statements.join('\n')
}

describe('marketing_optouts in the Payload schema', () => {
  let hooked: Payload | undefined
  let bare: Payload | undefined

  afterAll(async () => {
    await hooked?.destroy()
    await bare?.destroy()
  })

  it('is registered so migrate:create does not DROP TABLE marketing_optouts', async () => {
    hooked = await schemaPayload(true, 'optouts-schema-hooked')
    bare = await schemaPayload(false, 'optouts-schema-bare')

    const kit = hooked.db.requireDrizzleKit() as DrizzleKitApi
    const afterHooked = await kit.generateDrizzleJson(hooked.db.schema)
    const afterBare = await kit.generateDrizzleJson(bare.db.schema)
    const snapshotTable = latestSnapshotTable()

    expect(afterHooked.tables.marketing_optouts).toEqual(snapshotTable)
    expect(afterBare.tables.marketing_optouts).toBeUndefined()

    const sqlHooked = await kit.generateMigration(
      { ...afterHooked, tables: { ...afterHooked.tables, marketing_optouts: snapshotTable } },
      afterHooked,
    )
    expect(sqlText(sqlHooked)).not.toMatch(/DROP TABLE `marketing_optouts`/)
    expect(sqlText(sqlHooked)).not.toContain('__new_marketing_optouts')
    expect(sqlHooked).toEqual([])

    const sqlBare = await kit.generateMigration(
      { ...afterBare, tables: { ...afterBare.tables, marketing_optouts: snapshotTable } },
      afterBare,
    )
    expect(sqlText(sqlBare)).toMatch(/DROP TABLE `marketing_optouts`/)
  })

  it('is wired through payload.config.ts', () => {
    const src = readFileSync(join(process.cwd(), 'src/payload.config.ts'), 'utf8')
    expect(src).toContain('withMarketingOptoutsSchema')
    expect(src).toContain('.then(withMarketingOptoutsSchema)')
  })
})
