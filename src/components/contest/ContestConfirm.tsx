'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { publicString } from '@/lib/publicEnv'
import { contestDisplayValue, contestTokenFromHash, type ContestVerifyPageCopy } from '@/lib/contestVerify'

export const CONTEST_VERIFY_PATH = '/api/actie-inzending/bevestigen'
export const CONTEST_DETAILS_PATH = '/api/actie-inzending/details'

// Seven retries, ten seconds apart, outlast the 60-second rate limit window.
const DETAILS_RETRY_DELAY_MS = 10_000
const DETAILS_MAX_RETRIES = 7

type Details = { kvk: string; website: string }

function readDetails(body: unknown): Details | null {
  if (!body || typeof body !== 'object' || !('entry' in body)) return null
  const entry: unknown = body.entry
  if (!entry || typeof entry !== 'object') return null
  const { kvk, website } = entry as Record<string, unknown>
  if (typeof kvk !== 'string' || typeof website !== 'string') return null
  // Defence in depth (M-5): no bidi or zero-width characters, whatever the API sent.
  return { kvk: contestDisplayValue(kvk), website: contestDisplayValue(website) }
}

// Empty on accp (same origin). The static rinsly.com build inlines the accp API
// origin and posts cross-origin (CORS), like the entry, offerte and check forms.
const API_BASE = publicString(process.env.NEXT_PUBLIC_API_URL).replace(/\/+$/, '')

const subscribeHash = (notify: () => void) => {
  window.addEventListener('hashchange', notify)
  return () => {
    window.removeEventListener('hashchange', notify)
  }
}
const readHash = () => window.location.hash
const serverHash = () => null

/**
 * Confirm-button page for the mailed token (M2). The token comes from the URL
 * fragment (`#token=…`), read here on the client: the page itself is
 * pre-rendered on the static rinsly.com export, so it can never see a query
 * string, and a fragment is never sent to a server or in a Referer header
 * (Security F1 / L-2, Code Review). GET only renders; the POST to the API
 * does the verify so a mail scanner cannot auto-confirm.
 */
export function ContestConfirm({ copy }: { copy: ContestVerifyPageCopy }) {
  const hash = useSyncExternalStore(subscribeHash, readHash, serverHash)
  const token = hash === null ? null : contestTokenFromHash(hash)
  // All per-token state lives under the token it belongs to (Bugbot round 6):
  // when the fragment changes (hashchange, pasted second link) the old
  // outcome, details and busy flag stop applying, so a later token starts
  // from a clean 'confirm' view and never inherits 'ok' / 'invalid'.
  type View = { token: string | null; outcome: 'ok' | 'invalid' | null; busy: boolean; details: Details | null }
  const [state, setState] = useState<View>({ token: null, outcome: null, busy: false, details: null })
  const tokenRef = useRef(token)
  useEffect(() => {
    tokenRef.current = token
  }, [token])
  const current = state.token === token ? state : { token, outcome: null, busy: false, details: null }
  const { outcome, busy, details } = current
  // Updates from a request that belongs to an older token are dropped.
  const apply = (forToken: string, patch: Partial<Omit<View, 'token'>>) => {
    if (tokenRef.current !== forToken) return
    setState((prev) => ({
      ...(prev.token === forToken ? prev : { token: forToken, outcome: null, busy: false, details: null }),
      ...patch,
    }))
  }

  // Security M-4: show WHAT is being confirmed before the button works. The
  // static page cannot contain the data, so ask the API with the token. The
  // lookup changes nothing; the button stays disabled until it answers.
  useEffect(() => {
    if (!token) return
    const life = { cancelled: false }
    let retries = 0
    let retryTimer: number | undefined
    const isCurrent = () => !life.cancelled && contestTokenFromHash(window.location.hash) === token
    const lookup = async () => {
      try {
        const res = await fetch(`${API_BASE}${CONTEST_DETAILS_PATH}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ token }),
        })
        // A rate limit rejects the request before the token is read: keep the
        // confirm view, with the button disabled because no details loaded.
        if (res.status === 429) {
          if (isCurrent() && retries < DETAILS_MAX_RETRIES) {
            retries += 1
            retryTimer = window.setTimeout(() => {
              retryTimer = undefined
              if (isCurrent()) void lookup()
            }, DETAILS_RETRY_DELAY_MS)
          }
          return
        }
        const body: unknown = await res.json()
        const found = res.ok ? readDetails(body) : null
        if (life.cancelled) return
        if (found) apply(token, { details: found })
        else apply(token, { outcome: 'invalid' })
      } catch {
        if (!life.cancelled) apply(token, { outcome: 'invalid' })
      }
    }
    void lookup()
    return () => {
      life.cancelled = true
      window.clearTimeout(retryTimer)
    }
    // `apply` only reads refs and the setter: it is stable in effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  async function onSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !token || !details) return
    const forToken = token
    apply(forToken, { busy: true })
    try {
      const res = await fetch(`${API_BASE}${CONTEST_VERIFY_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ token: forToken }),
      })
      if (res.status === 429) {
        apply(forToken, { busy: false })
        return
      }
      const body: unknown = await res.json()
      const result =
        body && typeof body === 'object' && 'result' in body ? body.result : undefined
      apply(forToken, { outcome: res.ok && result === 'ok' ? 'ok' : 'invalid', busy: false })
    } catch {
      apply(forToken, { outcome: 'invalid', busy: false })
    }
  }

  // Server render and first client render (hash unknown) show the confirm
  // copy; a missing token flips to the "not valid" copy after hydration.
  const view: 'confirm' | 'ok' | 'invalid' =
    outcome ?? (token === null ? 'confirm' : token === '' ? 'invalid' : 'confirm')
  const title =
    view === 'ok'
      ? copy.verified.title
      : view === 'invalid'
        ? copy.expired.title
        : copy.confirm.title
  const text =
    view === 'ok' ? copy.verified.text : view === 'invalid' ? copy.expired.text : copy.confirm.text

  return (
    <div
      role="status"
      data-testid={`contest-confirm-${view}`}
      className="shadow-card flex min-h-[240px] flex-col items-center justify-center gap-4 rounded-2xl border border-hair bg-card p-8 text-center"
    >
      <h1 className="text-lg font-bold text-ink">{title}</h1>
      <p className="max-w-md whitespace-pre-line text-sm text-ink">{text}</p>
      {view === 'confirm' && details ? (
        <dl
          data-testid="contest-confirm-details"
          className="grid w-full max-w-md grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border border-hair p-4 text-left text-sm"
        >
          <dt className="text-muted">{copy.details.kvk}</dt>
          <dd className="break-words font-semibold text-ink">{details.kvk}</dd>
          <dt className="text-muted">{copy.details.website}</dt>
          <dd className="break-words font-semibold text-ink">{details.website}</dd>
        </dl>
      ) : null}
      {view === 'confirm' ? (
        <form onSubmit={(event) => void onSubmit(event)}>
          <button
            type="submit"
            disabled={busy || !token || !details}
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {copy.confirm.confirmLabel}
          </button>
        </form>
      ) : null}
    </div>
  )
}
