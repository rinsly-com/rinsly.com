'use client'

import { useEffect, useRef, useState } from 'react'

import { Turnstile } from '@rinsly-com/site-core/ui'

import { publicString } from '@/lib/env'
import { turnstileHeaderRecord } from '@/lib/turnstileHeaders'
import { checkPollSchema, checkStartSchema, readJsonResponse } from '@/lib/json'
import { logCaught } from '@/lib/logCaught'
import { Button } from '@rinsly-com/ui/button'
import { Field } from '@rinsly-com/ui/field'
import { Input } from '@rinsly-com/ui/input'

// Empty on accp (same origin); the static rinsly.com build inlines the accp API
// origin — same wiring as the other public forms. The final scorecard link uses
// the same base so it works before the rinsly.com/check/* zone route exists.
const API_BASE = publicString(process.env.NEXT_PUBLIC_API_URL).replace(/\/+$/, '')
const TURNSTILE_REQUIRED = Boolean(publicString(process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY))

const inputClass =
  'w-full rounded-lg border border-hair bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent'

const looksLikeSite = (value: string) => /.\../.test(value.trim())

/** Pause between two status polls; the next poll starts only after the previous one finished. */
const POLL_INTERVAL_MS = 2500
/** Total time the visitor waits for the report after the check started. */
const POLL_BUDGET_MS = 150_000
/** Deadline for one request (start or status). A status request that hits it counts as a hiccup and is retried. */
const REQUEST_TIMEOUT_MS = 10_000

const START_FAILED =
  'De check kon niet worden gestart. Probeer het nog eens, of gebruik het formulier hieronder.'

/**
 * Reads `signal.aborted` afresh. The flag changes while the code awaits a request,
 * which control-flow analysis cannot see, so a plain read looks constant to lint.
 */
const isAborted = (signal: AbortSignal): boolean => signal.aborted

/** Resolves after `ms`, or as soon as `signal` aborts. */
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

/** One request's signal and the cleanup that ends its deadline. */
type RequestDeadline = {
  signal: AbortSignal
  /** Clears the deadline timer and detaches from the run signal. Does not abort anything. */
  dispose: () => void
}

/**
 * A signal for one request (start or status) that aborts when the run aborts or
 * when the request passes REQUEST_TIMEOUT_MS. Built by hand from AbortController
 * and setTimeout, because AbortSignal.any and AbortSignal.timeout are missing in
 * browsers inside Next 16.5's default support floor (Safari 16.4, Chrome 111,
 * Firefox 111). The deadline aborts only this request, never the run signal, so
 * the caller can tell a deadline apart from the visitor leaving. Call `dispose`
 * once the request has finished.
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

/** Progress steps, in pipeline order (matches CheckRunStatus.step). */
const STEPS = [
  { key: 'probe', label: 'Bereikbaarheid & beveiliging controleren' },
  { key: 'psi', label: 'Snelheid en mobiel meten (via Google)' },
  { key: 'compose', label: 'Uw persoonlijke rapport samenstellen' },
] as const

type Phase =
  | { kind: 'idle' }
  | { kind: 'running'; token: string; step: string }
  | { kind: 'done'; token: string }
  | { kind: 'error'; message: string }

/**
 * The self-service checker: domain in → live progress → redirect to the
 * freshly generated /check/<token> scorecard. Failures point at the manual
 * form below as fallback.
 */
export function CheckRunner() {
  const [url, setUrl] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  // One controller per run. Aborting it stops the pending request, the pause
  // between polls and the poll loop, so nothing continues after unmount.
  const runRef = useRef<AbortController | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)

  useEffect(() => () => {
    runRef.current?.abort()
  }, [])

  async function start(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (phase.kind === 'running' || !looksLikeSite(url)) return
    // Capture then clear before unmount: running phase tears down Turnstile, so
    // reset() would miss; remounted form must wait for a fresh token.
    const tokenToSend = turnstileToken
    setTurnstileToken(null)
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
        parsed = checkStartSchema.safeParse(await readJsonResponse(res, '[check-run] start response was not JSON'))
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
              ? 'U heeft het maximum aantal gratis checks voor vandaag bereikt. Probeer het morgen opnieuw, of laat uw gegevens achter via het formulier hieronder, dan kijken wij persoonlijk mee.'
              : body.error === 'validation'
                ? 'Dat lijkt geen geldig websiteadres. Controleer de spelling (bijv. www.uwbedrijf.nl).'
                : START_FAILED,
        })
        return
      }
      const token = body.token
      setPhase({ kind: 'running', token, step: 'probe' })

      // The visitor may leave before the report is ready; after unmount the run
      // signal is aborted and nothing below may touch state or redirect.
      const showPhase = (next: Phase) => {
        if (!isAborted(signal)) setPhase(next)
      }

      const startedAt = Date.now()
      while (!isAborted(signal)) {
        await wait(POLL_INTERVAL_MS, signal)
        if (isAborted(signal)) return
        if (Date.now() - startedAt > POLL_BUDGET_MS) {
          showPhase({ kind: 'error', message: 'De check duurt langer dan verwacht. Laat uw gegevens achter via het formulier hieronder, dan kijken wij er persoonlijk naar.' })
          return
        }
        const statusDeadline = requestDeadline(signal)
        try {
          const s = await fetch(`${API_BASE}/api/check-run/status?token=${token}`, {
            signal: statusDeadline.signal,
          })
          if (isAborted(signal)) return
          if (s.status === 404) continue // status.json not written yet — keep waiting
          const polled = checkPollSchema.safeParse(await readJsonResponse(s, '[check-run] status response was not JSON'))
          if (isAborted(signal)) return
          if (!polled.success) {
            logCaught('[check-run] status response failed validation', polled.error)
            continue
          }
          const data = polled.data
          if (!data.ok || !data.status) continue
          if (data.status.state === 'done') {
            showPhase({ kind: 'done', token })
            if (!isAborted(signal)) window.location.assign(`${API_BASE}/check/${token}`)
            return
          } else if (data.status.state === 'error') {
            showPhase({ kind: 'error', message: 'We konden de site niet volledig beoordelen. Laat uw gegevens achter via het formulier hieronder, dan kijken wij er persoonlijk naar.' })
            return
          }
          showPhase({ kind: 'running', token, step: data.status.step })
        } catch (err) {
          if (isAborted(signal)) return
          // transient network hiccup or request deadline — the next poll retries
          logCaught('[check-run] status poll failed', err)
        } finally {
          statusDeadline.dispose()
        }
      }
    } catch (err) {
      if (isAborted(signal)) return
      logCaught('[check-run] start failed', err)
      setPhase({ kind: 'error', message: START_FAILED })
    }
  }

  if (phase.kind === 'running' || phase.kind === 'done') {
    const activeIndex =
      phase.kind === 'done' ? STEPS.length : STEPS.findIndex((s) => s.key === phase.step)
    return (
      <div className="shadow-card rounded-2xl border border-hair bg-card p-6 sm:p-8" aria-live="polite">
        <h2 className="text-lg font-bold tracking-[-0.01em] text-ink">
          We testen {url.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}…
        </h2>
        <p className="mt-1 text-sm text-muted">Dit duurt meestal een halve minuut.</p>
        <ol className="mt-6 flex flex-col gap-4">
          {STEPS.map((step, i) => {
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
          <p className="mt-6 text-sm font-semibold text-good">
            Klaar! We sturen u door naar uw rapport…
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="shadow-card rounded-2xl border border-hair bg-card p-6 sm:p-8">
      <form onSubmit={(event) => { void start(event) }} noValidate className="flex flex-col gap-4">
        <input
          type="text"
          name="bedrijfsnaam"
          value={honeypot}
          onChange={(e) => { setHoneypot(e.target.value); }}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          className="hidden"
        />
        <Field.Root className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
          <Field.Label>Uw websiteadres</Field.Label>
          <Input
            id="check-run-url"
            type="url"
            name="url"
            required
            placeholder="bijv. www.uwbedrijf.nl"
            value={url}
            onChange={(e) => { setUrl(e.target.value); }}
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
          disabled={!looksLikeSite(url) || (TURNSTILE_REQUIRED && !turnstileToken)}
          data-magnetic=""
          className="inline-flex items-center justify-center gap-2 self-start rounded-pill bg-accent px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          Test mijn website nu
        </Button>
        <p className="text-xs text-muted">
          Direct resultaat, geen gegevens nodig. We bewaren alleen het domein en het rapport.
        </p>
      </form>
    </div>
  )
}
