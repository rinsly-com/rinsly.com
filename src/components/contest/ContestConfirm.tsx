'use client'

import { useState } from 'react'

import type { ContestVerifyPageCopy } from '@/lib/contestVerify'

export const CONTEST_VERIFY_PATH = '/api/actie-inzending/bevestigen'

/**
 * Confirm-button page for the mailed token (M2). GET only renders this;
 * the POST to the API does the verify so a mail scanner cannot auto-confirm.
 */
export function ContestConfirm({
  token,
  initial,
  copy,
}: {
  token: string
  initial: 'confirm' | 'ok' | 'invalid'
  copy: ContestVerifyPageCopy
}) {
  const [view, setView] = useState<'confirm' | 'ok' | 'invalid'>(initial)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !token) return
    setBusy(true)
    try {
      const res = await fetch(CONTEST_VERIFY_PATH, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ token }),
      })
      const body: unknown = await res.json()
      const result =
        body && typeof body === 'object' && 'result' in body ? body.result : undefined
      setView(res.ok && result === 'ok' ? 'ok' : 'invalid')
    } catch {
      setView('invalid')
    } finally {
      setBusy(false)
    }
  }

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
      {view === 'confirm' ? (
        <form onSubmit={(event) => void onSubmit(event)}>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {copy.confirm.confirmLabel}
          </button>
        </form>
      ) : null}
    </div>
  )
}
