import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { disableImportMapAutoGenerate } from '@/lib/importMapAutoGenerate'

describe('importMap auto-generation', () => {
  it('turns auto-generation off and keeps the rest of admin.importMap', () => {
    const config = { admin: { importMap: { baseDir: '/app/src' } } }
    expect(disableImportMapAutoGenerate(config).admin.importMap).toEqual({
      baseDir: '/app/src',
      autoGenerate: false,
    })
  })

  it('is off in the real payload config, so next dev cannot drop the TOTP entries', async () => {
    const config = await (await import('@/payload.config')).default
    expect(config.admin.importMap.autoGenerate).toBe(false)
  })

  it('is wired into payload.config.ts', () => {
    const src = readFileSync(path.join(process.cwd(), 'src/payload.config.ts'), 'utf8')
    expect(src).toMatch(/\.then\(disableImportMapAutoGenerate\)/)
  })
})
