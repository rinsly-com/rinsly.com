import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * 9 Dec 2026: prod deploy run 48422371165 failed because RinslyFooter called
 * getPayload during the static export. The CI build has a local D1 with no
 * tables, so every prerender died on "no such table: footer" / SQLITE_BUSY.
 * While CONTENT_SNAPSHOT is set the footer must come from the snapshot only.
 */
const payloadCalls = vi.fn()
vi.mock('payload', () => ({
  getPayload: (...args: unknown[]) => {
    payloadCalls(...args)
    throw new Error('getPayload must not run in the static export')
  },
}))
vi.mock('@payload-config', () => ({ default: Promise.resolve({}) }))
vi.mock('next/link', () => ({
  default: (props: { href: string; className?: string; children?: unknown }) => (
    <a href={props.href} className={props.className}>
      {props.children as never}
    </a>
  ),
}))

const fixture = JSON.parse(
  readFileSync(new URL('./fixtures/accp-footer-en.json', import.meta.url), 'utf8'),
) as Record<string, unknown>

describe('RinslyFooter in the static export', () => {
  let dir: string
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'footer-snapshot-'))
    writeFileSync(join(dir, 'global-footer-en.json'), JSON.stringify(fixture))
    writeFileSync(join(dir, 'global-footer-nl.json'), 'null')
    vi.stubEnv('CONTENT_SNAPSHOT', dir)
    payloadCalls.mockClear()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('renders the footer from the snapshot and never initialises Payload', async () => {
    const { RinslyFooter } = await import('../../src/components/custom/RinslyFooter')
    const html = renderToStaticMarkup(await RinslyFooter({ locale: 'en' }))
    expect(payloadCalls).not.toHaveBeenCalled()
    expect(html).toContain('<footer')
    expect(html).toContain('/en/platform')
    expect(html).toContain('/en/privacy')
    expect(html).toContain('src="https://cdn.rinsly.com/rinsly/rinsly-logo.png?w=640&amp;q=75"')
    expect(html).toContain('sizes="36px"')
  })

  it('fails the build when the snapshot has no footer, instead of shipping none', async () => {
    const { RinslyFooter } = await import('../../src/components/custom/RinslyFooter')
    await expect(RinslyFooter({ locale: 'nl' })).rejects.toThrow(/footer global missing/)
    expect(payloadCalls).not.toHaveBeenCalled()
  })
})
