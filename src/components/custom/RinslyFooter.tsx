import config from '@payload-config'
import Link from 'next/link'
import { getFooter } from '@rinsly-com/site-core/lib/globals'

import type { Footer } from '@/payload-types'
import { RINSLY_LOGO_KEY, staticCdnSrc, staticCdnSrcSet } from '@/lib/staticCdn'

type Item = { label?: string | null; url?: string | null; id?: string | null }

function FooterLink({ item, quiet = false }: { item: Item; quiet?: boolean }) {
  if (!item.label) return null
  const className = quiet
    ? 'text-xs text-muted transition-colors hover:text-accent'
    : 'text-sm text-ink transition-colors hover:text-accent'
  if (!item.url) return <span className={className}>{item.label}</span>
  return (
    <Link href={item.url} className={className}>
      {item.label}
    </Link>
  )
}

/**
 * Site footer. The engine still renders its own after main; that one is hidden
 * in CSS so this is the footer people see, including the address the engine skips.
 */
export async function RinslyFooter({ locale }: { locale: string }) {
  // getFooter reads the content snapshot while the static export builds
  // (CONTENT_SNAPSHOT is set) and the Local API on accp. Never call
  // getPayload here: the static build runs against a local D1 with no tables
  // (deploy-prod.yml has no migrate step), so a Local API read fails the
  // prerender (run 48422371165, 9 Dec 2026).
  const doc = await getFooter(config, locale === 'en' ? 'en' : 'nl')
  if (doc === null) throw new Error(`RinslyFooter: footer global missing for locale ${locale}`)
  const footer: Footer = doc
  const menu = footer.menuItems ?? []
  const info = footer.infoLinks ?? []

  return (
    <footer className="mt-block-lg border-t border-hair bg-paper">
      <div className="mx-auto w-full max-w-[1080px] px-5 py-12 sm:px-8">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-sm">
            <img
              src={staticCdnSrc(RINSLY_LOGO_KEY, 640)}
              srcSet={staticCdnSrcSet(RINSLY_LOGO_KEY, [24, 640])}
              sizes="36px"
              alt=""
              width={36}
              height={36}
              className="size-9 rounded-lg"
            />
            {footer.tagline && <p className="mt-4 text-sm leading-relaxed text-muted">{footer.tagline}</p>}
            {footer.address && <p className="mt-3 text-sm text-ink">{footer.address}</p>}
            {footer.email && (
              <a href={`mailto:${footer.email}`} className="mt-1 inline-block text-sm font-semibold text-ink hover:text-accent">
                {footer.email}
              </a>
            )}
          </div>
          {menu.length > 0 && (
            <nav aria-label="Footer" className="flex max-w-md flex-wrap gap-x-5 gap-y-2 lg:justify-end">
              {menu.map((item, i) => (
                <FooterLink key={item.id ?? i} item={item} />
              ))}
            </nav>
          )}
        </div>
        <div className="mt-10 flex flex-col gap-3 border-t border-hair pt-5 text-xs text-muted sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          {footer.copyright && <p>{footer.copyright}</p>}
          <p>
            {footer.kvk && <span>KvK {footer.kvk}</span>}
            {footer.kvk && footer.btw && <span aria-hidden> · </span>}
            {footer.btw && <span>BTW {footer.btw}</span>}
          </p>
          {info.length > 0 && (
            <div className="flex gap-4">
              {info.map((item, i) => (
                <FooterLink key={item.id ?? i} item={item} quiet />
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  )
}
