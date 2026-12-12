import { readFileSync } from 'node:fs'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { IMPORTMAP_TOTP_ENV } from '@/lib/localDevTotp'

const root = process.cwd()
const importMapPath = path.join(root, 'src/app/(payload)/admin/importMap.js')

/** Every `/components/RinslyAdmin#Export` the config references, in string or { path, exportName } form. */
function collectRinslyAdminPaths(config: unknown): string[] {
  const found = new Set<string>()
  const seen = new Set<object>()
  const walk = (value: unknown) => {
    if (typeof value === 'string') {
      if (/^\/components\/RinslyAdmin#[A-Za-z0-9_]+$/.test(value)) found.add(value)
      return
    }
    if (!value || typeof value !== 'object' || seen.has(value)) return
    seen.add(value)
    const record = value as Record<string, unknown>
    if (record.path === '/components/RinslyAdmin' && typeof record.exportName === 'string') {
      found.add(`${record.path}#${record.exportName}`)
    }
    for (const child of Object.values(record)) walk(child)
  }
  walk(config)
  return [...found].sort()
}

/** Keys of the generated `export const importMap = { ... }`. */
function importMapKeys(source: string): Set<string> {
  return new Set([...source.matchAll(/^\s*"([^"]+)":\s/gm)].map((match) => match[1]))
}

async function loadProductionModeConfig() {
  // Outside production the config turns TOTP off, which drops the TOTP admin
  // components. This flag gives the config accp's admin components without
  // NODE_ENV=production (which would point the Payload CLI at the remote D1).
  vi.stubEnv(IMPORTMAP_TOTP_ENV, 'admin')
  vi.resetModules()
  return (await import('@/payload.config')).default
}

describe('admin importMap covers the production (accp) admin components', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('has an importMap entry for every /components/RinslyAdmin#X in the production-mode config', async () => {
    const config = await loadProductionModeConfig()
    const referenced = collectRinslyAdminPaths(config)
    // Guard: the production-mode config must reference the TOTP login components,
    // otherwise this test would pass on a config that lost them.
    for (const name of ['TotpLoginView', 'TotpSetupView', 'TotpGate', 'TotpNavLink']) {
      expect(referenced).toContain(`/components/RinslyAdmin#${name}`)
    }
    const keys = importMapKeys(readFileSync(importMapPath, 'utf8'))
    const missing = referenced.filter((componentPath) => !keys.has(componentPath))
    expect(missing, 'missing from src/app/(payload)/admin/importMap.js; run pnpm generate:importmap').toEqual([])
  })

  it('binds every importMap key to the exact named export from the module the key names', () => {
    const source = readFileSync(importMapPath, 'utf8')
    expect(importMapKeys(source).size).toBeGreaterThan(0)
    expect(importMapBindingMismatches(source)).toEqual([])
  })
})

/**
 * For every importMap entry: the key's `#Export` must be the named export that
 * the bound identifier imports, from the module the key's path names.
 */
function importMapBindingMismatches(source: string): string[] {
  const imports = new Map<string, { name: string; from: string }>()
  for (const m of source.matchAll(/^import\s+\{([^}]+)\}\s+from\s+'([^']+)'/gm)) {
    const specifiers = m[1].split(/\s+as\s+/).map((part) => part.trim())
    const name = specifiers[0] ?? ''
    const local = specifiers.length > 1 ? specifiers[1] : name
    imports.set(local, { name, from: m[2] })
  }
  const problems: string[] = []
  for (const m of source.matchAll(/^\s*"([^"]+)"\s*:\s*([A-Za-z0-9_$]+)\s*,?\s*$/gm)) {
    const key = m[1]
    const bound = m[2]
    const hash = key.lastIndexOf('#')
    const modulePath = key.slice(0, hash)
    const exportName = key.slice(hash + 1)
    const imp = imports.get(bound)
    if (!imp) {
      problems.push(`${key}: ${bound} is not imported`)
      continue
    }
    if (imp.name !== exportName) problems.push(`${key}: bound to export ${imp.name}`)
    const from = imp.from.replace(/\.(js|jsx|ts|tsx)$/, '')
    const moduleOk = modulePath.startsWith('/')
      ? from.startsWith('.') && from.endsWith(modulePath)
      : from === modulePath
    if (!moduleOk) problems.push(`${key}: imported from ${imp.from}`)
  }
  return problems
}
