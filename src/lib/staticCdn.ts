const STATIC_CDN_BASE = 'https://cdn.rinsly.com/rinsly'
const STATIC_CDN_QUALITY = 75

export type StaticCdnWidth = 24 | 640 | 828 | 1200 | 1600 | 2048

export function staticCdnSrc(key: string, width: StaticCdnWidth): string {
  return `${STATIC_CDN_BASE}/${encodeURIComponent(key)}?w=${String(width)}&q=${String(STATIC_CDN_QUALITY)}`
}

export function staticCdnSrcSet(key: string, widths: readonly StaticCdnWidth[]): string {
  return widths.map((width) => `${staticCdnSrc(key, width)} ${String(width)}w`).join(', ')
}

export const RINSLY_LOGO_KEY = 'rinsly-logo.png'
