/**
 * Built-worker checks for the contest entry endpoint and pages (BD-20),
 * mirroring scripts/test-unsubscribe-worker.mjs (#138): starts the already
 * built `.open-next` worker with wrangler dev and local bindings only (no
 * remote D1/R2, no repo `.dev.vars`), applies the local migrations, then:
 *
 * - POST /api/actie-inzending without a Turnstile token -> 403
 *   verification_failed and nothing stored, with the entries flag off and on
 *   (production NODE_ENV: the Turnstile gate runs before the handler, so a
 *   local worker cannot reach the flag/window checks; those are covered by
 *   tests/unit/actieInzendingRoute.unit.spec.ts with an injected clock)
 * - the contest paths and the internal CMS slug are 404 without a document
 *
 * Requires a prior `opennextjs-cloudflare build`.
 */
import { spawn } from 'node:child_process'
import { mkdtemp, writeFile, rm, readFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { extractSqlTemplates } from './lint-migrations.mjs'
import { CONTEST_WINDOW, contestWindowState } from '../src/lib/contestSlugs.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const WORKER = path.join(ROOT, '.open-next/worker.js')
const ASSETS = path.join(ROOT, '.open-next/assets')

function fail(message) {
  console.error(`FAIL ${message}`)
  throw new Error(message)
}

function ok(message) {
  console.log(`PASS ${message}`)
}

function printStatus(label, response, body) {
  console.log(`----- ${label} ${response.status} ${body ?? ''}`)
}

async function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      if (!addr || typeof addr === 'string') {
        server.close()
        reject(new Error('could not bind a free port'))
        return
      }
      const port = addr.port
      server.close((err) => (err ? reject(err) : resolve(port)))
    })
    server.on('error', reject)
  })
}

async function waitForServer(url, child, timeoutMs = 90_000) {
  const start = Date.now()
  let lastErr
  while (Date.now() - start < timeoutMs) {
    if (child.exitCode !== null) {
      throw new Error(`wrangler exited early with code ${child.exitCode}`)
    }
    try {
      await fetch(url, { redirect: 'manual' })
      return
    } catch (err) {
      lastErr = err
      await new Promise((r) => setTimeout(r, 250))
    }
  }
  throw new Error(`wrangler did not become ready: ${lastErr?.message ?? 'timeout'}`)
}

function startWrangler({ configDir, persistDir, port }) {
  const wranglerBin = path.join(ROOT, 'node_modules/.bin/wrangler')
  const args = [
    'dev',
    '--config',
    path.join(configDir, 'wrangler.json'),
    '--port',
    String(port),
    '--ip',
    '127.0.0.1',
    '--persist-to',
    persistDir,
    '--local',
    '--show-interactive-dev-session',
    'false',
    '--inspector-port',
    '0',
  ]
  const child = spawn(wranglerBin, args, {
    cwd: configDir,
    env: {
      ...process.env,
      PAYLOAD_SECRET: 'test-payload-secret-not-for-prod',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  })
  let output = ''
  const onData = (chunk) => {
    output += chunk.toString()
  }
  child.stdout.on('data', onData)
  child.stderr.on('data', onData)
  child.output = () => output
  return child
}

function stopWrangler(child) {
  if (!child.pid || child.exitCode !== null) return
  try {
    process.kill(-child.pid, 'SIGTERM')
  } catch {
    try {
      child.kill('SIGTERM')
    } catch {
      /* already gone */
    }
  }
}

async function writeConfig(configDir, { entriesEnabled, bindD1 }) {
  const vars = {
    DEPLOY_DISPATCH_URL: 'https://example.com/dispatch',
    TURNSTILE_HOSTNAMES: 'localhost,127.0.0.1',
    PAYLOAD_SECRET: 'test-payload-secret-not-for-prod',
  }
  if (entriesEnabled) vars.RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED = 'true'
  const config = {
    name: 'rinsly-contest-worker-test',
    main: WORKER,
    compatibility_date: '2025-08-15',
    compatibility_flags: ['nodejs_compat', 'global_fetch_strictly_public'],
    assets: { directory: ASSETS, binding: 'ASSETS' },
    vars,
    r2_buckets: [
      { binding: 'R2', bucket_name: 'rinsly-contest-test-r2' },
      { binding: 'LEADLENS_CHECKS', bucket_name: 'rinsly-contest-test-ll' },
    ],
  }
  if (bindD1) {
    config.d1_databases = [
      {
        binding: 'D1',
        database_name: 'rinsly-contest-test',
        database_id: '00000000-0000-0000-0000-000000000001',
      },
    ]
  }
  await writeFile(path.join(configDir, 'wrangler.json'), `${JSON.stringify(config, null, 2)}\n`)
}

function splitUpDown(source) {
  const upIdx = source.search(/export\s+async\s+function\s+up\b/)
  const downIdx = source.search(/export\s+async\s+function\s+down\b/)
  if (upIdx === -1) return ''
  if (downIdx === -1 || upIdx < downIdx)
    return source.slice(upIdx, downIdx === -1 ? undefined : downIdx)
  return source.slice(upIdx)
}

async function migrationNamesInOrder() {
  const index = await readFile(path.join(ROOT, 'src/migrations/index.ts'), 'utf8')
  return [...index.matchAll(/name:\s*'([^']+)'/g)].map((m) => m[1])
}

/** Apply Payload up() SQL to the local D1 so the locale layout can read `header`. */
async function applyLocalSchema(configDir, persistDir) {
  const names = await migrationNamesInOrder()
  if (names.length === 0) fail('no migrations in src/migrations/index.ts')
  const statements = []
  for (const name of names) {
    const source = await readFile(path.join(ROOT, 'src/migrations', `${name}.ts`), 'utf8')
    statements.push(...extractSqlTemplates(splitUpDown(source)))
  }
  const sqlPath = path.join(configDir, 'schema.sql')
  await writeFile(sqlPath, `${statements.join(';\n')};\n`)
  const wranglerBin = path.join(ROOT, 'node_modules/.bin/wrangler')
  const result = spawn(
    wranglerBin,
    [
      'd1',
      'execute',
      'D1',
      '--local',
      '--yes',
      '--config',
      path.join(configDir, 'wrangler.json'),
      '--persist-to',
      persistDir,
      '--file',
      sqlPath,
    ],
    { cwd: configDir, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let output = ''
  await new Promise((resolve, reject) => {
    result.stdout.on('data', (c) => {
      output += c.toString()
    })
    result.stderr.on('data', (c) => {
      output += c.toString()
    })
    result.on('error', reject)
    result.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`wrangler d1 execute failed (${code}): ${output.slice(-2000)}`))
    })
  })
  ok(`applied ${names.length} local D1 migrations (${statements.length} SQL templates)`)
}

async function withWorker({ entriesEnabled, bindD1 = true }, fn) {
  const { access } = await import('node:fs/promises')
  try {
    await access(WORKER)
  } catch {
    fail(`missing ${WORKER}; run opennextjs-cloudflare build first`)
  }
  const tmp = await mkdtemp(path.join(tmpdir(), 'rinsly-contest-worker-'))
  const persistDir = path.join(tmp, 'persist')
  const port = await freePort()
  const origin = `http://127.0.0.1:${port}`
  await writeConfig(tmp, { entriesEnabled, bindD1 })
  if (bindD1) await applyLocalSchema(tmp, persistDir)
  const child = startWrangler({
    configDir: tmp,
    persistDir,
    port,
  })
  try {
    await waitForServer(`${origin}/nl`, child)
    await fn(origin, { configDir: tmp, persistDir, bindD1 })
  } catch (err) {
    console.error(child.output().slice(-4000))
    throw err
  } finally {
    stopWrangler(child)
    await new Promise((r) => setTimeout(r, 300))
    await rm(tmp, { recursive: true, force: true })
  }
}

async function countEntries(configDir, persistDir) {
  const wranglerBin = path.join(ROOT, 'node_modules/.bin/wrangler')
  const result = spawn(
    wranglerBin,
    [
      'd1',
      'execute',
      'D1',
      '--local',
      '--yes',
      '--json',
      '--config',
      path.join(configDir, 'wrangler.json'),
      '--persist-to',
      persistDir,
      '--command',
      'SELECT COUNT(*) AS n FROM actie_inzendingen',
    ],
    { cwd: configDir, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let output = ''
  await new Promise((resolve, reject) => {
    result.stdout.on('data', (c) => {
      output += c.toString()
    })
    result.stderr.on('data', (c) => {
      output += c.toString()
    })
    result.on('error', reject)
    result.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`wrangler d1 execute count failed (${code}): ${output.slice(-2000)}`))
    })
  })
  const start = output.indexOf('[')
  const jsonText = start === -1 ? output : output.slice(start)
  let parsed
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    fail(`actie_inzendingen count was not JSON: ${output.slice(-500)}`)
  }
  const rows = Array.isArray(parsed) ? parsed[0]?.results : parsed?.results
  const n = Number(rows?.[0]?.n)
  if (!Number.isFinite(n)) {
    fail(`could not read actie_inzendingen count from: ${output.slice(-500)}`)
  }
  return n
}

async function request(origin, path, init = {}) {
  const response = await fetch(`${origin}${path}`, {
    redirect: 'manual',
    ...init,
  })
  return response
}

const ENTRY = {
  bedrijfsnaam: 'Test BV (worker test)',
  kvkNummer: '12345678',
  website: 'https://example.com',
  contactNaam: 'Test Persoon',
  email: 'test@example.com',
  motivatie: '',
  bevoegd: true,
  voorwaarden: true,
  privacy: true,
  locale: 'nl',
}

async function postEntry(origin) {
  const response = await request(origin, '/api/actie-inzending', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(ENTRY),
  })
  const body = await response.text()
  printStatus('POST /api/actie-inzending', response, body)
  return {
    status: response.status,
    body: (() => {
      try {
        return JSON.parse(body)
      } catch {
        return body
      }
    })(),
  }
}

async function run() {
  for (const entriesEnabled of [false, true]) {
    console.log(
      `======= built worker (entries flag ${entriesEnabled ? 'on' : 'off'}, window ${contestWindowState(new Date())}; ${CONTEST_WINDOW.opensAt} .. ${CONTEST_WINDOW.closesAt}) =======`,
    )
    await withWorker({ entriesEnabled }, async (origin, ctx) => {
      const res = await postEntry(origin)
      if (res.status !== 403 || res.body?.error !== 'verification_failed') {
        fail(`no Turnstile token: expected 403 verification_failed, got ${res.status}`)
      }
      if ((await countEntries(ctx.configDir, ctx.persistDir)) !== 0)
        fail('an entry was stored without Turnstile')
      ok('POST without a Turnstile token returns 403 and stores nothing')

      if (!entriesEnabled) {
        for (const p of [
          '/nl/prijsvraag',
          '/nl/prijsvraag/actievoorwaarden',
          '/nl/prijsvraag/privacy',
          '/en/contest',
          '/en/contest/terms',
          '/en/contest/privacy',
          '/nl/prijsvraag-actievoorwaarden',
          '/nl/prijsvraag-privacy',
          '/nl/prijsvraag-bevestigen',
          '/nl/prijsvraag/bevestigen',
          '/en/contest/confirm',
        ]) {
          const r = await request(origin, p)
          printStatus(`GET ${p}`, r)
          if (r.status !== 404) fail(`GET ${p}: expected 404 without a document, got ${r.status}`)
        }
        ok('contest paths and the internal CMS slug are 404 without a document')
      }
    })
  }

  console.log('ALL PASSED')
}

run().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
