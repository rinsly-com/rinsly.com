import { NextRequest, NextResponse } from 'next/server'

import { createEditorProxy } from '@rinsly-com/site-core/app'
import { siteConfig } from '@/site.config'

import { contestLocaleSwapRedirect } from '@/lib/contestSlugs'
import { applyNonIndexableRobotsHeader } from '@/lib/robotsPolicy'
import { unsubscribeBareRedirect } from '@/lib/unsubscribeBareRedirect'
import { unsubscribeDocumentStatusRewrite } from '@/lib/unsubscribeDocumentStatus'
import { applyUnsubscribeHeaders } from '@/lib/unsubscribeHeaders'
import { unsubscribePostRewrite } from '@/lib/unsubscribePostRewrite'
import { readUnsubscribeTokenSecret } from '@/lib/unsubscribeSecret'

// Next still runs this file as middleware. A sibling proxy.ts is refused
// while middleware.ts exists. The editor commitment has to be set here, on
// document routes, or the page never stamps.
const editorProxy = createEditorProxy(siteConfig)

/** Preview documents must not get `.anim`. The layout reads this header. */
function withPreviewAnimHeader(req: NextRequest): NextRequest {
  const preview = req.nextUrl.searchParams.get('preview')
  if (preview !== '1' && preview !== 'true') return req
  const headers = new Headers(req.headers)
  headers.set('x-rinsly-no-anim', '1')
  return new NextRequest(req, { headers })
}

export async function middleware(req: NextRequest) {
  const requestHost = req.headers.get('host') ?? req.nextUrl.host

  // BD-31 C4: the header language switch on a contest page (see contestSlugs).
  const contestSwap = contestLocaleSwapRedirect(req.nextUrl.pathname)
  if (contestSwap) {
    const url = req.nextUrl.clone()
    url.pathname = contestSwap
    const res = NextResponse.redirect(url, 308)
    applyNonIndexableRobotsHeader(res.headers, requestHost)
    return res
  }

  const bare = unsubscribeBareRedirect(req.nextUrl.pathname)
  if (bare) {
    const url = req.nextUrl.clone()
    url.pathname = bare.pathname
    const res = NextResponse.redirect(url, 307)
    applyUnsubscribeHeaders(res.headers)
    applyNonIndexableRobotsHeader(res.headers, requestHost)
    return res
  }

  const rewrite = unsubscribePostRewrite({
    method: req.method,
    pathname: req.nextUrl.pathname,
    hasNextAction: req.headers.has('next-action') || req.headers.has('Next-Action'),
  })
  if (rewrite) {
    const url = req.nextUrl.clone()
    url.pathname = rewrite.rewritePath
    return NextResponse.rewrite(url)
  }

  const lookup = await readUnsubscribeTokenSecret()
  // `unknown` means this isolate could not read bindings and has no env
  // secret. Rewriting 503 would put that status on a confirm form the page
  // can still render when it does see the Worker secret. Intermediaries
  // may replace a 503 body, which hides the opt-out.
  const statusRewrite =
    lookup.state === 'unknown'
      ? null
      : await unsubscribeDocumentStatusRewrite({
          method: req.method,
          pathname: req.nextUrl.pathname,
          token: req.nextUrl.searchParams.get('token') ?? '',
          secret: lookup.state === 'present' ? lookup.secret : '',
        })
  if (statusRewrite) {
    // Same-URL rewrite so OpenNext (and Node after middleware) keep 400/503
    // on the document response. The App Router page cannot set these itself.
    return NextResponse.rewrite(req.nextUrl, { status: statusRewrite.status })
  }
  return editorProxy(withPreviewAnimHeader(req))
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
    '/nl/afmelden/:path*',
    '/en/afmelden/:path*',
    '/afmelden',
    '/afmelden/',
  ],
}
