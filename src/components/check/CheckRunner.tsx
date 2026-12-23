'use client'

import { useEffect, useRef, useState } from 'react'

import { Turnstile } from '@rinsly-com/site-core/ui'
import { Button } from '@rinsly-com/ui/button'
import { Field } from '@rinsly-com/ui/field'
import { Input } from '@rinsly-com/ui/input'

import { CHECK_COPY, type CheckLocale } from '@/components/check/checkCopy'
import {
  normalizePublicSiteUrl,
  type CheckDetectedSignals,
  type NormalizedSiteUrl,
} from '@/lib/checkPreview'
import { publicString } from '@/lib/publicEnv'
import { checkPollSchema, checkStartSchema, readJsonResponse } from '@/lib/json'
import { logCaught } from '@/lib/logCaught'
import { turnstileHeaderRecord } from '@/lib/turnstileHeaders'

// Empty on accp (same origin); the static rinsly.com build inlines the accp API
// origin, same wiring as the other public forms. The final scorecard link uses
// the same base so it works before the rinsly.com/check/* zone route exists.
const API_BASE = publicString(process.env.NEXT_PUBLIC_API_URL).replace(/\/+$/, '')
const TURNSTILE_REQUIRED = Boolean(publicString(process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY))

const inputClass =
  'w-full rounded-lg border border-hair bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent'

const nowMs = () => Date.now()
const POLL_INTERVAL_MS = 2500
const POLL_BUDGET_MS = 150_000
const REQUEST_TIMEOUT_MS = 10_000

/**
 * Reads `signal.aborted` afresh. The flag changes while the code awaits a request,
 * which control-flow analysis cannot see, so a plain read looks constant to lint.
 */
const isAborted = (signal: AbortSignal): boolean => signal.aborted

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (isAborted(signal)) {
      resolve()
      return
    }
    const onAbort = () => {
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

type RequestDeadline = {
  signal: AbortSignal
  dispose: () => void
}

/**
 * Built by hand from AbortController and setTimeout because AbortSignal.any and
 * AbortSignal.timeout are missing in browsers inside Next 16.5's support floor
 * (Safari 16.4, Chrome 111, Firefox 111).
 */
function requestDeadline(run: AbortSignal): RequestDeadline {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined

  const dispose = () => {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
    run.removeEventListener('abort', onRunAbort)
  }

  function onRunAbort() {
    dispose()
    if (!controller.signal.aborted) controller.abort(run.reason)
  }

  if (isAborted(run)) {
    controller.abort(run.reason)
  } else {
    timer = setTimeout(() => {
      timer = undefined
      run.removeEventListener('abort', onRunAbort)
      if (!controller.signal.aborted) {
        controller.abort(new DOMException('The operation timed out.', 'TimeoutError'))
      }
    }, REQUEST_TIMEOUT_MS)
    run.addEventListener('abort', onRunAbort, { once: true })
  }

  return { signal: controller.signal, dispose }
}

export type CheckCompletedResult = {
  token: string
  normalizedUrl: NormalizedSiteUrl
  detected?: CheckDetectedSignals
}

type Phase =
  | { kind: 'idle' }
  | { kind: 'running'; token: string; step: string }
  | { kind: 'done'; token: string }
  | { kind: 'error'; message: string }

export function CheckRunner({
  locale = 'nl',
  onUrlChange,
  onComplete,
  onReset,
}: {
  locale?: CheckLocale
  onUrlChange?: (normalized: NormalizedSiteUrl | null) => void
  onComplete?: (result: CheckCompletedResult) => void
  onReset?: () => void
} = {}) {
  const copy = CHECK_COPY[locale].runner
  const [url, setUrl] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const runRef = useRef<AbortController | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)

  const normalizedUrl = normalizePublicSiteUrl(url)

  useEffect(() => () => {
    runRef.current?.abort()
  }, [])

  function handleUrlChange(nextValue: string) {
    setUrl(nextValue)
    onUrlChange?.(normalizePublicSiteUrl(nextValue))
  }

  function resetRunner() {
    runRef.current?.abort()
    setPhase({ kind: 'idle' })
    setTurnstileToken(null)
    onReset?.()
  }

  async function start(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (phase.kind === 'running' || !normalizedUrl) return
    // Capture then clear before unmount: running phase tears down Turnstile, so
    // reset() would miss; remounted form must wait for a fresh token.
    const tokenToSend = turnstileToken
    setTurnstileToken(null)
    onReset?.()
    setPhase({ kind: 'running', token: '', step: 'probe' })

    runRef.current?.abort()
    const controller = new AbortController()
    runRef.current = controller
    const signal = controller.signal

    try {
      const startDeadline = requestDeadline(signal)
      let res: Response
      let parsed: ReturnType<typeof checkStartSchema.safeParse>
      try {
        res = await fetch(`${API_BASE}/api/check-run`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...turnstileHeaderRecord(tokenToSend),
          },
          body: JSON.stringify({ url, bedrijfsnaam: honeypot }),
          signal: startDeadline.signal,
        })
        if (isAborted(signal)) return
        parsed = checkStartSchema.safeParse(
          await readJsonResponse(res, '[check-run] start response was not JSON'),
        )
      } finally {
        startDeadline.dispose()
      }
      if (isAborted(signal)) return
      if (!parsed.success) logCaught('[check-run] start response failed validation', parsed.error)
      const body = parsed.success ? parsed.data : {}
      if (!res.ok || !body.ok || !body.token) {
        setPhase({
          kind: 'error',
          message:
            body.error === 'rate_limited'
              ? copy.rateLimited
              : body.error === 'validation'
                ? copy.invalidUrl
                : copy.startFailed,
        })
        return
      }
      const token = body.token
      setPhase({ kind: 'running', token, step: 'probe' })

      const showPhase = (next: Phase) => {
        if (!isAborted(signal)) setPhase(next)
      }

      const startedAt = nowMs()
      while (!isAborted(signal)) {
        await wait(POLL_INTERVAL_MS, signal)
        if (isAborted(signal)) return
        if (nowMs() - startedAt > POLL_BUDGET_MS) {
          showPhase({ kind: 'error', message: copy.timedOut })
          return
        }
        const statusDeadline = requestDeadline(signal)
        try {
          const s = await fetch(`${API_BASE}/api/check-run/status?token=${token}`, {
            signal: statusDeadline.signal,
          })
          if (isAborted(signal)) return
          if (s.status === 404) continue
          const polled = checkPollSchema.safeParse(
            await readJsonResponse(s, '[check-run] status response was not JSON'),
          )
          if (isAborted(signal)) return
          if (!polled.success) {
            logCaught('[check-run] status response failed validation', polled.error)
            continue
          }
          const data = polled.data
          if (!data.ok || !data.status) continue
          if (data.status.state === 'done') {
            showPhase({ kind: 'done', token })
            if (!isAborted(signal)) {
              onComplete?.({
                token,
                normalizedUrl,
                detected: data.status.preview,
              })
            }
            return
          } else if (data.status.state === 'error') {
            showPhase({ kind: 'error', message: copy.runFailed })
            return
          }
          showPhase({ kind: 'running', token, step: data.status.step })
        } catch (err) {
          if (isAborted(signal)) return
          logCaught('[check-run] status poll failed', err)
        } finally {
          statusDeadline.dispose()
        }
      }
    } catch (err) {
      if (isAborted(signal)) return
      logCaught('[check-run] start failed', err)
      setPhase({ kind: 'error', message: copy.startFailed })
    }
  }

  if (phase.kind === 'running' || phase.kind === 'done') {
    const activeIndex =
      phase.kind === 'done' ? copy.steps.length : copy.steps.findIndex((s) => s.key === phase.step)
    const host = normalizedUrl?.hostname ?? url.replace(/^https?:\/\//, '').replace(/\/.*$/, '')
    return (
      <div className="shadow-card rounded-2xl border border-hair bg-card p-6 sm:p-8" aria-live="polite">
        <h2 className="text-lg font-bold tracking-[-0.01em] text-ink">
          {phase.kind === 'done' ? copy.doneHeading(host) : copy.runningHeading(host)}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {phase.kind === 'done' ? copy.doneRedirect : copy.runningSubtitle}
        </p>
        <ol className="mt-6 flex flex-col gap-4">
          {copy.steps.map((step, i) => {
            const state = i < activeIndex ? 'done' : i === activeIndex ? 'busy' : 'todo'
            return (
              <li key={step.key} className="flex items-center gap-3 text-[15px]">
                {state === 'done' ? (
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-good/15 font-extrabold text-good">
                    ✓
                  </span>
                ) : state === 'busy' ? (
                  <span
                    aria-hidden
                    className="size-7 shrink-0 animate-spin rounded-full border-2 border-accent-soft border-t-accent"
                  />
                ) : (
                  <span className="size-7 shrink-0 rounded-full border-2 border-hair" />
                )}
                <span className={state === 'todo' ? 'text-muted' : 'text-ink'}>{step.label}</span>
              </li>
            )
          })}
        </ol>
        {phase.kind === 'done' && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={`${API_BASE}/check/${phase.token}`}
              className="inline-flex items-center justify-center rounded-pill bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              {copy.openScorecardButton}
            </a>
            <button
              type="button"
              onClick={resetRunner}
              className="inline-flex items-center justify-center rounded-pill border border-hair bg-paper px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent"
            >
              {copy.runAnotherButton}
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="shadow-card rounded-2xl border border-hair bg-card p-6 sm:p-8">
      <form
        onSubmit={(event) => {
          void start(event)
        }}
        noValidate
        className="flex flex-col gap-4"
      >
        <input
          type="text"
          name="bedrijfsnaam"
          value={honeypot}
          onChange={(e) => {
            setHoneypot(e.target.value)
          }}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          className="hidden"
        />
        <Field.Root className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
          <Field.Label>{copy.urlLabel}</Field.Label>
          <Input
            id="check-run-url"
            type="url"
            name="url"
            required
            placeholder={copy.urlPlaceholder}
            value={url}
            onChange={(e) => {
              handleUrlChange(e.target.value)
            }}
            className={inputClass}
          />
        </Field.Root>
        {phase.kind === 'error' && (
          <p className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-ink" role="alert">
            {phase.message}
          </p>
        )}
        <Turnstile action="check-run" onToken={setTurnstileToken} />
        <Button
          type="submit"
          disabled={!normalizedUrl || (TURNSTILE_REQUIRED && !turnstileToken)}
          data-magnetic=""
          className="inline-flex items-center justify-center gap-2 self-start rounded-pill bg-accent px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {copy.submitButton}
        </Button>
        <p className="text-xs text-muted">{copy.privacyNote}</p>
      </form>
    </div>
  )
}
