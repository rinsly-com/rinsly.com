'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense, useImperativeHandle, useRef, useState } from 'react'

import { Turnstile, type TurnstileHandle } from '@rinsly-com/site-core/ui'
import { Button } from '@rinsly-com/ui/button'
import { Field } from '@rinsly-com/ui/field'
import { Input } from '@rinsly-com/ui/input'

import { CHECK_COPY, type CheckLocale } from '@/components/check/checkCopy'
import { publicString } from '@/lib/publicEnv'
import { formAckSchema, readJsonResponse } from '@/lib/json'
import { logCaught } from '@/lib/logCaught'
import { turnstileHeaderRecord } from '@/lib/turnstileHeaders'

const API_BASE = publicString(process.env.NEXT_PUBLIC_API_URL).replace(/\/+$/, '')
const TURNSTILE_REQUIRED = Boolean(publicString(process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY))

const inputClass =
  'w-full rounded-lg border border-hair bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent'

const isPhone = (value: string) => value.replace(/[^\d]/g, '').length >= 8
const looksLikeSite = (value: string) => /.\../.test(value.trim())

/**
 * useSearchParams needs a Suspense boundary on the statically exported page,
 * hence the split component.
 */
function ExpiredNotice({ message }: { message: string }) {
  const params = useSearchParams()
  if (params.get('link') !== 'verlopen') return null
  return (
    <div
      role="status"
      className="mb-5 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-ink"
    >
      {message}
    </div>
  )
}

export type CheckAanvraagFormHandle = {
  prefillUrl: (url: string) => void
}

export function CheckAanvraagForm({
  locale = 'nl',
  formRef,
}: {
  locale?: CheckLocale
  formRef?: React.RefObject<CheckAanvraagFormHandle | null>
} = {}) {
  const copy = CHECK_COPY[locale].form
  const [data, setData] = useState({ url: '', naam: '', telefoon: '', bedrijfsnaam: '' })
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [touched, setTouched] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileHandle | null>(null)
  const nameInputRef = useRef<HTMLInputElement | null>(null)

  useImperativeHandle(formRef, () => ({
    prefillUrl(url: string) {
      if (url) {
        setData((current) => ({ ...current, url }))
      }
      nameInputRef.current?.focus()
    },
  }))

  const valid = looksLikeSite(data.url) && data.naam.trim() !== '' && isPhone(data.telefoon)

  const set = (key: keyof typeof data) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setData((d) => ({ ...d, [key]: e.target.value }))
  }

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setTouched(true)
    if (!valid || status === 'submitting') return
    setStatus('submitting')
    const tokenToSend = turnstileToken
    setTurnstileToken(null)
    try {
      const res = await fetch(`${API_BASE}/api/check-aanvraag`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...turnstileHeaderRecord(tokenToSend),
        },
        body: JSON.stringify(data),
      })
      const parsed = formAckSchema.safeParse(
        await readJsonResponse(res, '[check-aanvraag] response was not JSON'),
      )
      if (!parsed.success) logCaught('[check-aanvraag] response failed validation', parsed.error)
      setStatus(res.ok && parsed.success && parsed.data.ok ? 'success' : 'error')
    } catch (err) {
      logCaught('[check-aanvraag] submit failed', err)
      setStatus('error')
    } finally {
      turnstileRef.current?.reset()
    }
  }

  if (status === 'success') {
    return (
      <div className="shadow-card flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-2xl border border-good/40 bg-card p-8 text-center">
        <span className="rinsly-check-circle mx-auto flex size-16 items-center justify-center rounded-full bg-good text-white">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              className="rinsly-check-path"
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <h3 className="text-xl font-bold text-ink">{copy.successHeading}</h3>
        <p className="max-w-md text-sm leading-relaxed text-muted">{copy.successBody}</p>
      </div>
    )
  }

  return (
    <div className="shadow-card rounded-2xl border border-hair bg-card p-6 sm:p-8">
      <Suspense fallback={null}>
        <ExpiredNotice message={copy.expiredNotice} />
      </Suspense>
      <form
        onSubmit={(event) => {
          void submit(event)
        }}
        noValidate
        className="flex flex-col gap-4"
      >
        <input
          type="text"
          name="bedrijfsnaam"
          value={data.bedrijfsnaam}
          onChange={set('bedrijfsnaam')}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          className="hidden"
        />
        <Field.Root className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
          <Field.Label>{copy.urlLabel}</Field.Label>
          <Input
            id="check-url"
            type="url"
            name="url"
            required
            placeholder={copy.urlPlaceholder}
            value={data.url}
            onChange={set('url')}
            className={inputClass}
          />
        </Field.Root>
        <Field.Root className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
          <Field.Label>{copy.nameLabel}</Field.Label>
          <Input
            ref={nameInputRef}
            id="check-naam"
            type="text"
            name="naam"
            required
            autoComplete="name"
            placeholder={copy.namePlaceholder}
            value={data.naam}
            onChange={set('naam')}
            className={inputClass}
          />
        </Field.Root>
        <Field.Root className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
          <Field.Label>{copy.phoneLabel}</Field.Label>
          <Input
            id="check-telefoon"
            type="tel"
            name="telefoon"
            required
            autoComplete="tel"
            placeholder={copy.phonePlaceholder}
            value={data.telefoon}
            onChange={set('telefoon')}
            className={inputClass}
          />
        </Field.Root>
        {touched && !valid && status !== 'submitting' && (
          <p className="text-sm text-muted" role="alert">
            {copy.validationError}
          </p>
        )}
        {status === 'error' && (
          <p className="text-sm font-semibold text-ink" role="alert">
            {copy.submitErrorPrefix}
            <a href="mailto:contact@rinsly.com" className="text-accent underline">
              contact@rinsly.com
            </a>
            .
          </p>
        )}
        <Turnstile
          action="check-aanvraag"
          onToken={setTurnstileToken}
          onReady={(h) => {
            turnstileRef.current = h
          }}
        />
        <Button
          type="submit"
          disabled={status === 'submitting' || (TURNSTILE_REQUIRED && !turnstileToken)}
          data-magnetic=""
          className="inline-flex items-center justify-center gap-2 self-start rounded-pill bg-accent px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {status === 'submitting' ? copy.submittingButton : copy.submitButton}
        </Button>
        <p className="text-xs text-muted">{copy.privacyNote}</p>
      </form>
    </div>
  )
}
