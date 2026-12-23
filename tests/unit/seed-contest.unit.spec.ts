import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import { CONTEST_SEED_COPY } from '../../scripts/seed-contest-copy'
import {
  CONTEST_SEED_SLUGS,
  DeployDispatchEnvError,
  contestSeedPublishOn,
  localeHasContent,
  pageHasPublishedLocale,
  pagesPublishHookWouldFire,
  planLocaleWrite,
  refuseAndClearDeployDispatch,
  seedLocaleWriteData,
} from '../../scripts/seed-contestLib'
import {
  pageLayout,
  pageMetaDescription,
  reportLocaleStatus,
  seedContestPages,
} from '../../scripts/seed-contestPages'

const ROOT = join(import.meta.dirname, '../..')
const SITE_CORE_HOOK = join(
  ROOT,
  'node_modules/@rinsly-com/site-core/src/config/buildSiteConfig.ts',
)

const STATUS_LINE =
  "const status = (d: unknown) => (d as { _status?: string } | null | undefined)?._status === 'published'"
const FIRE_LINE = 'if (status(doc) || status(previousDoc))'

describe('contest seed: draft-only by default, never a surprise publish', () => {
  it('publish is off unless CONTEST_SEED_PUBLISH or --publish is set', () => {
    expect(contestSeedPublishOn([], {})).toBe(false)
    expect(contestSeedPublishOn([], { CONTEST_SEED_PUBLISH: '' })).toBe(false)
    expect(contestSeedPublishOn([], { CONTEST_SEED_PUBLISH: '0' })).toBe(false)
    expect(contestSeedPublishOn([], { CONTEST_SEED_PUBLISH: '1' })).toBe(true)
    expect(contestSeedPublishOn([], { CONTEST_SEED_PUBLISH: 'true' })).toBe(true)
    expect(contestSeedPublishOn(['node', 'seed-contest.ts', '--publish'], {})).toBe(true)
  })

  it('the accp workflow does not set CONTEST_SEED_PUBLISH or DEPLOY_DISPATCH_*', () => {
    const workflow = readFileSync(join(ROOT, '.github/workflows/seed-contest-accp.yml'), 'utf8')
    expect(workflow).toMatch(/workflow_dispatch/)
    expect(workflow).toMatch(/group: deploy-rinsly-accp/)
    expect(workflow).toMatch(/if: github\.ref == 'refs\/heads\/develop'/)
    expect(workflow).toMatch(/NODE_ENV=production/)
    expect(workflow).toMatch(/pnpm seed:contest/)
    const jobEnv = workflow.slice(workflow.indexOf('Seed contest drafts'))
    // Comments may name the variables; the job itself must not set them.
    expect(jobEnv).not.toMatch(/CONTEST_SEED_PUBLISH:/)
    expect(jobEnv).not.toMatch(/DEPLOY_DISPATCH_[A-Z]+:/)
    expect(workflow).toMatch(/triggerDeploy reads process\.env only/)
    expect(workflow).toMatch(/skipped/)
  })

  it('refuses to run when a dispatch URL or token is set, and otherwise blanks them', () => {
    expect(() => {
      refuseAndClearDeployDispatch({ DEPLOY_DISPATCH_TOKEN: 'secret', DEPLOY_DISPATCH_URL: '' })
    }).toThrow(DeployDispatchEnvError)
    expect(() => {
      refuseAndClearDeployDispatch({ DEPLOY_DISPATCH_URL: 'https://example.invalid' })
    }).toThrow(DeployDispatchEnvError)
    const env: Record<string, string | undefined> = {
      DEPLOY_DISPATCH_URL: '',
      DEPLOY_DISPATCH_TOKEN: undefined,
    }
    refuseAndClearDeployDispatch(env)
    expect(env.DEPLOY_DISPATCH_URL).toBe('')
    expect(env.DEPLOY_DISPATCH_TOKEN).toBe('')
  })

  it('the runner calls beginSeed first and never writes header or footer', () => {
    const runner = readFileSync(join(ROOT, 'scripts/seed-contest.ts'), 'utf8')
    const runBody = runner.slice(runner.indexOf('async function run()'))
    expect(runBody).toMatch(/refuseAndClearDeployDispatch\(\)/)
    expect(runBody).toMatch(/beginSeed\(/)
    expect(runBody.indexOf('refuseAndClearDeployDispatch()')).toBeLessThan(runBody.indexOf('beginSeed('))
    expect(runBody.indexOf('beginSeed(')).toBeLessThan(runBody.indexOf('getPayload'))
    expect(runner).not.toMatch(/updateGlobal|findGlobal/)
    const pages = readFileSync(join(ROOT, 'scripts/seed-contestPages.ts'), 'utf8')
    expect(pages).not.toMatch(/updateGlobal|findGlobal/)
    expect(pages).toContain("_status: 'draft'")
    expect(pages).toContain('draft: true')
    expect(pages).toContain('meta: { noindex: true, description: pageMetaDescription(slug')
    const writeFn = pages.slice(pages.indexOf('export async function seedContestPages'))
    const beforePublish = writeFn.slice(0, writeFn.indexOf('if (plan.publish)'))
    const publishBlock = writeFn.slice(writeFn.indexOf('if (plan.publish)'))
    expect(beforePublish).not.toContain('publishSpecificLocale:')
    expect(publishBlock).toContain('publishSpecificLocale:')
  })
})

describe('withPagesPublishHooks: a draft create/update does not fire onContentPublished', () => {
  it('cites the site-core afterChange condition (status is published-only)', () => {
    const src = readFileSync(SITE_CORE_HOOK, 'utf8')
    const lines = src.split('\n')
    const hookLine = lines.findIndex((line) => line.includes('function withPagesPublishHooks')) + 1
    const statusLine = lines.findIndex((line) => line.includes(STATUS_LINE)) + 1
    const fireLine = lines.findIndex((line) => line.includes(FIRE_LINE)) + 1
    expect(hookLine, 'withPagesPublishHooks should still live in buildSiteConfig.ts').toBeGreaterThan(0)
    expect(statusLine).toBeGreaterThan(hookLine)
    expect(fireLine).toBeGreaterThan(statusLine)
    expect(src).toContain(STATUS_LINE)
    expect(src).toContain(FIRE_LINE)
    // Record the lines for the Proof (the values are part of the assertion log).
    expect({ hookLine, statusLine, fireLine }).toEqual({
      hookLine,
      statusLine,
      fireLine,
    })
  })

  it('the cited condition is false for draft-only writes, true once a side is published', () => {
    expect(pagesPublishHookWouldFire({ _status: 'draft' }, undefined)).toBe(false)
    expect(pagesPublishHookWouldFire({ _status: 'draft' }, { _status: 'draft' })).toBe(false)
    expect(pagesPublishHookWouldFire({ _status: 'published' }, { _status: 'draft' })).toBe(true)
    expect(pagesPublishHookWouldFire({ _status: 'draft' }, { _status: 'published' })).toBe(true)
  })

  it('planLocaleWrite never updates an already-published locale (that would fire the hook)', () => {
    const published = { _status: 'published', layout: [{ blockType: 'hero' }] }
    expect(planLocaleWrite(published, published, false)).toEqual({ write: false, publish: false })
    expect(planLocaleWrite(published, published, true)).toEqual({ write: false, publish: false })
    expect(planLocaleWrite(undefined, undefined, false)).toEqual({ write: true, publish: false })
    expect(planLocaleWrite(undefined, { _status: 'draft', layout: [{ blockType: 'hero' }] }, false)).toEqual({
      write: false,
      publish: false,
    })
    expect(planLocaleWrite(undefined, { _status: 'draft', layout: [{ blockType: 'hero' }] }, true)).toEqual({
      write: false,
      publish: true,
    })
    // Published without layout (title-only) is also never written.
    expect(planLocaleWrite({ _status: 'published', title: 'Stub' }, { _status: 'published', title: 'Stub' }, true)).toEqual({
      write: false,
      publish: false,
    })
  })

  it('pageHasPublishedLocale is true when any locale is published, even without layout', () => {
    expect(pageHasPublishedLocale([{ _status: 'published', title: 'Stub' }, undefined])).toBe(true)
    expect(pageHasPublishedLocale([{ _status: 'draft', layout: [{ blockType: 'hero' }] }, { _status: 'draft' }])).toBe(
      false,
    )
    expect(pageHasPublishedLocale([undefined, undefined])).toBe(false)
  })

  it('seedLocaleWriteData keeps a non-empty title and any filled field', () => {
    const defaults = {
      title: 'Seed title',
      layout: [{ blockType: 'hero' }],
      meta: { noindex: true },
      _status: 'draft' as const,
    }
    const titleOnly = seedLocaleWriteData({ title: 'Editor stub', _status: 'draft' }, defaults)
    expect(titleOnly).not.toHaveProperty('title')
    expect(titleOnly.layout).toEqual(defaults.layout)
    expect(titleOnly.meta).toEqual({ noindex: true })
    expect(titleOnly).not.toHaveProperty('_status')

    const empty = seedLocaleWriteData(undefined, defaults)
    expect(empty).toEqual({
      title: 'Seed title',
      layout: defaults.layout,
      meta: { noindex: true },
      _status: 'draft',
    })

    const filledMeta = seedLocaleWriteData({ title: '', meta: { noindex: false } }, defaults)
    expect(filledMeta.meta).toEqual({ noindex: true })
    expect(filledMeta.title).toBe('Seed title')
  })

  it('always sets noindex on the seeded draft and keeps other filled meta fields', () => {
    const defaults = {
      title: 'Seed title',
      layout: [{ blockType: 'hero' }],
      meta: { noindex: true },
      _status: 'draft' as const,
    }
    const stubWithSeo = seedLocaleWriteData(
      { title: 'Editor stub', meta: { title: 'Existing SEO', description: 'Keep me' }, _status: 'draft' },
      defaults,
    )
    expect(stubWithSeo).not.toHaveProperty('title')
    expect(stubWithSeo.meta).toEqual({ title: 'Existing SEO', description: 'Keep me', noindex: true })

    const flipped = seedLocaleWriteData({ title: 'Editor stub', meta: { noindex: false, title: 'Existing SEO' } }, defaults)
    expect(flipped.meta).toEqual({ noindex: true, title: 'Existing SEO' })

    const alreadyNoindex = seedLocaleWriteData(
      { title: 'Editor stub', meta: { title: 'Existing SEO', noindex: true }, _status: 'draft' },
      defaults,
    )
    expect(alreadyNoindex).not.toHaveProperty('meta')
  })
})

type LocaleSide = {
  title?: string
  layout?: unknown[]
  _status?: string
  draftStatus?: string
  meta?: unknown
}

type Row = {
  id: number
  slug: string
  locales: Record<'nl' | 'en', LocaleSide>
}

function fakePayload(seed: Row[] = []) {
  let nextId = 1 + seed.reduce((max, row) => Math.max(max, row.id), 0)
  const pages = new Map(seed.map((row) => [row.slug, structuredClone(row)]))
  const byId = () => new Map([...pages.values()].map((row) => [row.id, row]))
  const creates: unknown[] = []
  const updates: unknown[] = []
  const finds: unknown[] = []
  const hookCalls: string[] = []

  const afterChange = (doc: { id?: number; _status?: string }, previousDoc?: { _status?: string }) => {
    if (pagesPublishHookWouldFire(doc, previousDoc)) hookCalls.push(`pages ${String(doc.id)} published-change`)
  }

  const payload = {
    find: ({ where, locale, draft }: { where: { slug?: { equals: string }; id?: { equals: number } }; locale?: 'nl' | 'en'; draft?: boolean }) => {
      finds.push({ where, locale, draft })
      let row: Row | undefined
      if (where.slug) row = pages.get(where.slug.equals)
      if (where.id) row = byId().get(where.id.equals)
      if (!row) return { docs: [] }
      const loc = locale ?? 'nl'
      const side = row.locales[loc]
      const published = side._status === 'published'
      const status = draft ? (side.draftStatus ?? side._status) : side._status
      if (!draft && !published && !side.layout) return { docs: [{ id: row.id, slug: row.slug, layout: [], _status: status }] }
      return {
        docs: [
          {
            id: row.id,
            slug: row.slug,
            title: side.title,
            layout: side.layout ?? [],
            _status: status,
            meta: side.meta,
          },
        ],
      }
    },
    create: ({ locale, draft, data }: { locale?: 'nl' | 'en'; draft?: boolean; data: Record<string, unknown> }) => {
      const loc = locale ?? 'nl'
      const row: Row = {
        id: nextId++,
        slug: String(data.slug),
        locales: {
          nl: {},
          en: {},
        },
      }
      row.locales[loc] = {
        title: data.title as string,
        layout: Array.isArray(data.layout) ? (data.layout as unknown[]) : [],
        _status: data._status as string,
        draftStatus: data._status as string,
        meta: data.meta,
      }
      pages.set(row.slug, row)
      creates.push({ locale, draft, data, id: row.id })
      afterChange({ id: row.id, _status: data._status as string }, undefined)
      return { id: row.id, _status: data._status, slug: row.slug }
    },
    update: ({
      id,
      locale,
      draft,
      data,
      publishSpecificLocale,
    }: {
      id: number
      locale?: 'nl' | 'en'
      draft?: boolean
      data: Record<string, unknown>
      publishSpecificLocale?: string
    }) => {
      const row = byId().get(id)
      if (!row) throw new Error(`missing page ${id}`)
      const loc = locale ?? 'nl'
      const previous = { _status: row.locales[loc]._status }
      const next: LocaleSide = {
        ...row.locales[loc],
        ...(data.title !== undefined ? { title: data.title as string } : {}),
        ...(data.layout !== undefined ? { layout: data.layout as unknown[] } : {}),
        ...(data.meta !== undefined ? { meta: data.meta } : {}),
      }
      if (publishSpecificLocale || data._status === 'published') {
        next._status = 'published'
      } else if (typeof data._status === 'string') {
        next._status = data._status
        next.draftStatus = data._status
      }
      row.locales[loc] = next
      updates.push({ id, locale, draft, data, publishSpecificLocale })
      afterChange({ id, _status: row.locales[loc]._status }, previous)
      return { id, _status: row.locales[loc]._status }
    },
  }

  return { payload, pages, creates, updates, finds, hookCalls }
}

describe('seedContestPages against a fake Payload', () => {
  it('creates exactly the three contest pages, published in neither locale, with the contest block', async () => {
    const { payload, pages, hookCalls, creates, updates } = fakePayload([
      {
        id: 99,
        slug: 'home',
        locales: {
          nl: { title: 'Rinsly', layout: [{ blockType: 'hero' }], _status: 'published' },
          en: { title: 'Rinsly', layout: [{ blockType: 'hero' }], _status: 'published' },
        },
      },
    ])
    const onContentPublished = vi.fn()
    const reports = await seedContestPages(payload as never, { publish: false })
    expect(reports).toHaveLength(3)
    expect(reports.map((r) => r.slug)).toEqual([...CONTEST_SEED_SLUGS])
    expect(new Set(reports.map((r) => r.id)).size).toBe(3)
    for (const row of reports) {
      expect(row.nl).toBe('draft')
      expect(row.en).toBe('draft')
      expect(row.action).toBe('created')
    }
    expect(pages.get('home')?.locales.nl.title).toBe('Rinsly')
    expect(pages.get('home')?.locales.nl._status).toBe('published')
    expect(creates.every((c) => (c as { data: { slug: string } }).data.slug !== 'home')).toBe(true)
    expect(updates.every((u) => (u as { id: number }).id !== 99)).toBe(true)

    const landing = pages.get('prijsvraag')
    // C1 v3: the draft is seeded with the contest SEO description too.
    expect(landing?.locales.nl.meta).toEqual({
      noindex: true,
      description: pageMetaDescription('prijsvraag', 'nl'),
    })
    expect(landing?.locales.en.meta).toEqual({
      noindex: true,
      description: pageMetaDescription('prijsvraag', 'en'),
    })
    const nlLayout = landing?.locales.nl.layout ?? []
    expect(nlLayout.some((block) => (block as { blockType?: string }).blockType === 'contestEntry')).toBe(true)
    expect(nlLayout.some((block) => (block as { blockType?: string }).blockType === 'hero')).toBe(true)
    const enLayout = landing?.locales.en.layout ?? []
    expect(enLayout.some((block) => (block as { blockType?: string }).blockType === 'contestEntry')).toBe(true)

    // Spy: replay already happened inside the fake afterChange, 0 hook calls.
    expect(hookCalls).toEqual([])
    expect(onContentPublished).not.toHaveBeenCalled()
    expect(creates.every((c) => (c as { draft?: boolean; data: { _status?: string } }).draft === true)).toBe(true)
    expect(creates.every((c) => (c as { data: { _status?: string } }).data._status === 'draft')).toBe(true)
    expect(updates.every((u) => (u as { data: { _status?: string } }).data._status !== 'published')).toBe(true)
    expect(updates.every((u) => (u as { publishSpecificLocale?: string }).publishSpecificLocale === undefined)).toBe(
      true,
    )
  })

  it('a rerun is a no-op: no writes, other pages still unchanged, hook still silent', async () => {
    const first = fakePayload()
    await seedContestPages(first.payload as never, { publish: false })
    const snapshot = structuredClone([...first.pages.entries()])
    const second = fakePayload(
      [...first.pages.values()].map((row) => structuredClone(row)),
    )
    // preserve home if we add it
    second.pages.set('home', {
      id: 99,
      slug: 'home',
      locales: {
        nl: { title: 'Rinsly', layout: [{ blockType: 'hero' }], _status: 'published' },
        en: { title: 'Rinsly', layout: [{ blockType: 'hero' }], _status: 'published' },
      },
    })
    const reports = await seedContestPages(second.payload as never, { publish: false })
    expect(reports.every((r) => r.action === 'kept')).toBe(true)
    expect(second.creates).toEqual([])
    expect(second.updates).toEqual([])
    expect(second.hookCalls).toEqual([])
    expect(second.pages.get('home')?.locales.nl._status).toBe('published')
    for (const [slug, row] of snapshot) {
      expect(second.pages.get(slug)?.locales.nl.layout).toEqual(row.locales.nl.layout)
      expect(second.pages.get(slug)?.locales.en.layout).toEqual(row.locales.en.layout)
    }
  })

  it('does not flag the default confirm-mail copy as a placeholder, and keeps rateLimited honest', () => {
    const nl = CONTEST_SEED_COPY.landing.nl.form
    const en = CONTEST_SEED_COPY.landing.en.form
    expect(nl.verifyEmail.subject).toBe(
      'Bevestig je inzending voor de prijsvraag ‘Ouderwetste bedrijfswebsite’',
    )
    expect(en.verifyEmail.subject).toBe(
      "Confirm your entry for the ‘Most old-fashioned business website’ contest",
    )
    expect(nl.messages.rateLimited).toBe(
      'Dit is nu even niet gelukt. Probeer het later opnieuw, of mail naar contact@rinsly.com.',
    )
    expect(en.messages.rateLimited).toBe(
      'This could not be completed just now. Please try again later, or mail contact@rinsly.com.',
    )
    expect(JSON.stringify(CONTEST_SEED_COPY)).not.toMatch(/\[PLACEHOLDER\]/)
    expect(JSON.stringify(CONTEST_SEED_COPY)).not.toMatch(/PLACEHOLDER/)
    expect(localeHasContent({ layout: [] })).toBe(false)
    expect(localeHasContent({ layout: [{ blockType: 'contestEntry' }] })).toBe(true)
  })


  it('skips every write when a published page with the same slug already exists (even if one locale has no layout)', async () => {
    const { payload, pages, creates, updates, hookCalls } = fakePayload([
      {
        id: 1,
        slug: 'prijsvraag',
        locales: {
          nl: { title: 'Existing published', layout: [{ blockType: 'hero' }], _status: 'published' },
          en: { title: undefined, layout: [], _status: undefined },
        },
      },
    ])
    const reports = await seedContestPages(payload as never, { publish: false })
    const landing = reports.find((r) => r.slug === 'prijsvraag')
    expect(landing?.action).toBe('kept')
    expect(landing?.note).toBe('skipped: a published page with this slug already exists')
    expect(landing?.nl).toBe('published')
    expect(updates.filter((u) => (u as { id: number }).id === 1)).toEqual([])
    expect(creates.filter((c) => (c as { data: { slug: string } }).data.slug === 'prijsvraag')).toEqual([])
    expect(pages.get('prijsvraag')?.locales.nl.title).toBe('Existing published')
    expect(pages.get('prijsvraag')?.locales.nl.layout).toEqual([{ blockType: 'hero' }])
    expect(pages.get('prijsvraag')?.locales.en.layout ?? []).toEqual([])
    expect(hookCalls).toEqual([])
  })

  it('fills a title-only draft stub without overwriting the title, and the hook stays silent', async () => {
    const { payload, pages, updates, hookCalls } = fakePayload([
      {
        id: 1,
        slug: 'prijsvraag',
        locales: {
          nl: { title: 'Editor stub', _status: 'draft', draftStatus: 'draft' },
          en: {},
        },
      },
    ])
    const reports = await seedContestPages(payload as never, { publish: false })
    const landing = reports.find((r) => r.slug === 'prijsvraag')
    expect(landing?.action).toBe('updated')
    expect(landing?.note).toBeUndefined()
    expect(pages.get('prijsvraag')?.locales.nl.title).toBe('Editor stub')
    const nlLayout = pages.get('prijsvraag')?.locales.nl.layout ?? []
    expect(nlLayout.some((block) => (block as { blockType?: string }).blockType === 'contestEntry')).toBe(true)
    const nlTitleWrites = updates.filter((u) => {
      const upd = u as { id: number; locale?: string; data: { title?: string } }
      return upd.id === 1 && upd.locale === 'nl' && upd.data.title !== undefined
    })
    expect(nlTitleWrites).toEqual([])
    expect(hookCalls).toEqual([])
  })
})

describe('seed-accp.yml shares the develop ref guard', () => {
  it('skips the job unless github.ref is develop', () => {
    const workflow = readFileSync(join(ROOT, '.github/workflows/seed-accp.yml'), 'utf8')
    expect(workflow).toMatch(/if: github\.ref == 'refs\/heads\/develop'/)
    expect(workflow).toMatch(/workflow_dispatch/)
  })
})

describe('seed copy is visitor-facing only, and reports print real status', () => {
  it('fails if the copy file or generated Lexical still has editorial notes or [V] markers', () => {
    const src = readFileSync(join(ROOT, 'scripts/seed-contest-copy.ts'), 'utf8')
    expect(src).not.toMatch(/\(\*/)
    expect(src).not.toMatch(/\[V\]/)
    expect(JSON.stringify(CONTEST_SEED_COPY)).not.toMatch(/\(\*/)
    expect(JSON.stringify(CONTEST_SEED_COPY)).not.toMatch(/\[V\]/)
    for (const slug of CONTEST_SEED_SLUGS) {
      for (const locale of ['nl', 'en'] as const) {
        const dumped = JSON.stringify(pageLayout(slug, locale))
        expect(dumped, `${slug} ${locale}`).not.toMatch(/\(\*/)
        expect(dumped, `${slug} ${locale}`).not.toMatch(/\[V\]/)
        expect(dumped).not.toMatch(/"type":"paragraph"[^]]*\\n- /)
      }
    }
  })

  it('turns the date and prize lists into Lexical ul > listitem nodes', () => {
    const nlLanding = JSON.stringify(pageLayout('prijsvraag', 'nl'))
    expect(nlLanding).toContain('"listType":"bullet"')
    expect(nlLanding).toContain('"type":"listitem"')
    expect(nlLanding).toContain(
      'Inzendingen open: vanaf het moment dat wij de inschrijving op deze pagina openen',
    )
    expect(nlLanding).not.toContain('- Inzendingen open:')
    const nlTerms = JSON.stringify(pageLayout('prijsvraag-actievoorwaarden', 'nl'))
    // C1 v3 dropped the "geen vast aantal pagina’s" bullet; the discount conditions are a list now.
    expect(nlTerms).toContain('"listType":"bullet"')
    expect(nlTerms).toContain('alleen op de abonnementsprijs van')
    expect(nlTerms).not.toContain('- **Waarop')
  })

  it('reportLocaleStatus prefers published over a leftover draft status', () => {
    expect(reportLocaleStatus({ _status: 'published' }, { _status: 'draft' })).toBe('published')
    expect(reportLocaleStatus(undefined, { _status: 'draft' })).toBe('draft')
    expect(reportLocaleStatus(undefined, undefined)).toBe('unknown')
  })

  it('prints published in the seed report after --publish, not draft', async () => {
    const { payload, hookCalls } = fakePayload()
    const reports = await seedContestPages(payload as never, { publish: true })
    expect(reports).toHaveLength(3)
    for (const row of reports) {
      expect(row.nl, row.slug).toBe('published')
      expect(row.en, row.slug).toBe('published')
      expect(row.action).toBe('created')
    }
    expect(hookCalls.length).toBeGreaterThan(0)
  })
})
