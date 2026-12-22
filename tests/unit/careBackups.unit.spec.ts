import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const seed = readFileSync(new URL('../../scripts/seed.ts', import.meta.url), 'utf8')
const checkConfig = readFileSync(new URL('../../src/check.config.ts', import.meta.url), 'utf8')

const PLAIN_BACKUP_NL = 'Elke nacht een kopie van je site en terugzetten naar een eerder moment'
const PLAIN_BACKUP_EN = 'Nightly backup of your site and restore to an earlier point in time'
const PITR_CHECK_NL = 'doorlopend puntherstel van de database via Cloudflare D1 Time Travel'
const MEDIA_CHECK_NL = 'nachtelijke mediaback-up'

function prijzenLayoutSource(): string {
  const start = seed.indexOf('const prijzenLayout')
  const end = seed.indexOf('/* -------------------------------- /website')
  if (start < 0 || end < start) throw new Error('prijzenLayout slice not found')
  return seed.slice(start, end)
}

function tierSource(name: string): string {
  const layout = prijzenLayoutSource()
  const start = layout.indexOf(`name: '${name}'`)
  if (start < 0) throw new Error(`tier ${name} not found`)
  const next = layout.indexOf('name:', start + 1)
  return layout.slice(start, next < 0 ? undefined : next)
}

describe('One-pager and Care daily backups with point-in-time restore', () => {
  const onepager = tierSource('One-pager')
  const care = tierSource('Care')
  const growth = tierSource('Growth')

  it('includes nightly backups and point-in-time restore in plain language on both One-pager and Care', () => {
    for (const tier of [onepager, care]) {
      expect(tier).toContain(PLAIN_BACKUP_NL)
      expect(tier).toContain(PLAIN_BACKUP_EN)
      expect(tier).not.toContain('D1 Time Travel')
      expect(tier).not.toContain('Wekelijkse')
      expect(tier).not.toContain('Weekly')
    }
  })

  it('does not list daily backups as a Growth-only extra', () => {
    expect(growth).toContain('Alles uit Managed')
    expect(growth).toContain('Everything in Managed')
    expect(growth).not.toContain(PLAIN_BACKUP_NL)
    expect(growth).not.toContain(PLAIN_BACKUP_EN)
    expect(growth).not.toContain('Wekelijkse')
    expect(growth).not.toContain('Weekly')
  })

  it('says the platform FAQ includes nightly backups and point-in-time restore on every plan including One-pager', () => {
    expect(seed).toContain(
      'Elke nacht een kopie van je site en terugzetten naar een eerder moment horen bij elk pakket, ook bij One-pager, zonder onderscheid.',
    )
    expect(seed).toContain(
      'A nightly backup of your site and restore to an earlier point in time come with every plan, including One-pager, with no distinction.',
    )
    expect(seed).not.toContain('Wekelijkse back-ups')
    expect(seed).not.toContain('Weekly backups')
  })

  it('uses the same phrase on the scorecard price line (pricelist v2 from-price)', () => {
    expect(checkConfig).toContain('One-pager (website van één pagina) vanaf €19,95 per maand, excl. btw')
    expect(checkConfig).not.toContain('vanaf €49 per maand')
    expect(checkConfig).toContain('dagelijkse back-ups')
    expect(checkConfig).toContain(PITR_CHECK_NL)
    expect(checkConfig).toContain(MEDIA_CHECK_NL)
  })
})
