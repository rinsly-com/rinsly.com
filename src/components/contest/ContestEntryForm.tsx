'use client'

import { useRef, useState, useSyncExternalStore } from 'react'

import type { Locale } from '@rinsly-com/site-core'
import { Section, SectionHeading, Turnstile, type TurnstileHandle } from '@rinsly-com/site-core/ui'
import { Button } from '@rinsly-com/ui/button'
import { Checkbox } from '@rinsly-com/ui/checkbox'
import { Field } from '@rinsly-com/ui/field'
import { Input } from '@rinsly-com/ui/input'

import type { ContestEntryBlock } from '@/payload-types'
import {
  CONTEST_ENTRY_PATH,
  CONTEST_RATE_LIMITED_MESSAGE,
  EMPTY_CONTEST_FORM,
  contestFieldErrors,
  contestStatusFrom,
  splitLinkToken,
  stripEditorialMarkers as clean,
  type ContestEntryField,
  type ContestFieldErrorKey,
  type ContestFormData,
  type ContestFormStatus,
} from '@/lib/contestForm'
import {
  contestPrivacyHref,
  contestTermsHref,
  contestWindowState,
  type ContestWindowState,
} from '@/lib/contestSlugs'
import { publicString } from '@/lib/env'
import { formAckSchema, readJsonResponse } from '@/lib/json'
import { logCaught } from '@/lib/logCaught'
import { turnstileHeaderRecord } from '@/lib/turnstileHeaders'

// Empty on accp (same origin). The static rinsly.com build inlines the accp API
// origin and posts cross-origin, the same wiring as the other public forms.
const API_BASE = publicString(process.env.NEXT_PUBLIC_API_URL).replace(/\/+$/, '')
const TURNSTILE_REQUIRED = Boolean(publicString(process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY))

const inputClass =
  'w-full rounded-lg border bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent'

type TextKey = 'email' | 'kvkNummer' | 'website'
type BoxKey = 'terms' | 'publicityAcknowledged'

const TEXT_FIELDS: Array<{
  key: TextKey
  type: string
  autoComplete: string
  inputMode?: 'numeric'
  wide?: boolean
}> = [
  { key: 'email', type: 'email', autoComplete: 'email' },
  { key: 'kvkNummer', type: 'text', autoComplete: 'off', inputMode: 'numeric' },
  { key: 'website', type: 'url', autoComplete: 'url', wide: true },
]

type LinkData = { label: string; href: string }

function InlineLink({ link }: { link: LinkData | undefined }) {
  if (!link?.label) return null
  return (
    <a href={link.href} className="font-semibold text-accent underline">
      {link.label}
    </a>
  )
}

/** A CMS text with an optional {link} token; without the token the link follows in brackets. */
function TextWithLink({ text, link }: { text: string; link: LinkData }) {
  const parts = splitLinkToken(clean(text))
  return (
    <>
      {parts.before}
      {parts.inline ? <InlineLink link={link} /> : null}
      {parts.after}
      {!parts.inline && link.label ? (
        <>
          {' '}
          (<InlineLink link={link} />)
        </>
      ) : null}
    </>
  )
}

/** The page's own address, without query or hash: no tracking or per-person parameters (spec §7). */
function plainPageUrl(): string {
  return `${window.location.origin}${window.location.pathname}`
}

/**
 * Self-entry form for 'Ouderwetste website van Woerden' (block `contestEntry`),
 * form spec 13 Dec 2026. All words come from the CMS block. Fields: e-mail,
 * KvK number, participating website; two boxes that start unticked; "Doe mee";
 * the privacy line under the button. Errors show at the field (errors.*) with
 * messages.missing as the general line. "Tip een bedrijf" only shares this
 * page's plain link (nothing is sent or stored). HTML comments in CMS strings
 * are never rendered (Lawyer A9).
 */
const noSubscribe = () => () => {}

const BOX_TO_FIELD: Record<BoxKey, 'terms' | 'publicity'> = {
  terms: 'terms',
  publicityAcknowledged: 'publicity',
}

export function ContestEntryForm({ locale, ...block }: ContestEntryBlock & { locale: Locale }) {
  const formLocale = locale === 'en' ? 'en' : 'nl'
  const [data, setData] = useState<ContestFormData>(EMPTY_CONTEST_FORM)
  const [status, setStatus] = useState<ContestFormStatus>('idle')
  const [touched, setTouched] = useState(false)
  const [serverErrors, setServerErrors] = useState<Partial<Record<ContestEntryField, ContestFieldErrorKey>>>({})
  const [shared, setShared] = useState<'copied' | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileHandle | null>(null)
  // The visitor's clock picks the window. Accp renders the same instant
  // on the server. A static export freezes the build-time window in the
  // HTML; hydration replaces it, so a December build still opens in January.
  // The server enforces the same window on POST; its answer wins (status below).
  const windowState = useSyncExternalStore<ContestWindowState | null>(
    noSubscribe,
    () => contestWindowState(new Date()),
    () => contestWindowState(new Date()),
  )
  const gate: 'notYetOpen' | 'closed' | null =
    status === 'notYetOpen' || windowState === 'notYetOpen'
      ? 'notYetOpen'
      : status === 'closed' || windowState === 'closed'
        ? 'closed'
        : null

  const clientErrors = contestFieldErrors(data)
  const fieldError = (key: ContestEntryField): ContestFieldErrorKey | undefined =>
    touched ? (clientErrors[key] ?? serverErrors[key]) : undefined
  const anyError = touched && Object.keys(clientErrors).length > 0
  const errorText = (key: ContestEntryField): string => {
    const code = fieldError(key)
    if (!code) return ''
    return clean(block.errors[code]) || clean(block.messages.missing)
  }
  const termsLink: LinkData = {
    label: clean(block.boxes.termsLinkLabel),
    href: contestTermsHref(formLocale),
  }
  const setText = (key: TextKey | 'homepage') => (e: React.ChangeEvent<HTMLInputElement>) => {
    setData((d) => ({ ...d, [key]: e.target.value }))
    if (key !== 'homepage') setServerErrors((s) => ({ ...s, [key]: undefined }))
  }
  const setBox = (key: BoxKey) => (checked: boolean) => {
    setData((d) => ({ ...d, [key]: checked }))
    setServerErrors((s) => ({ ...s, [key]: undefined }))
  }

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setTouched(true)
    if (Object.keys(clientErrors).length > 0 || status === 'submitting' || windowState !== 'open') return
    setStatus('submitting')
    const tokenToSend = turnstileToken
    setTurnstileToken(null)
    try {
      const res = await fetch(`${API_BASE}${CONTEST_ENTRY_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...turnstileHeaderRecord(tokenToSend) },
        body: JSON.stringify({ ...data, locale: formLocale }),
      })
      const json = await readJsonResponse(res, '[actie-inzending] response was not JSON')
      const parsed = formAckSchema.safeParse(json)
      if (!parsed.success) logCaught('[actie-inzending] response failed validation', parsed.error)
      const next = contestStatusFrom(res.status, parsed.success ? parsed.data : null)
      if (next === 'invalid') setServerErrors(readServerErrors(json))
      setStatus(next)
    } catch (err) {
      logCaught('[actie-inzending] submit failed', err)
      setStatus('error')
    } finally {
      turnstileRef.current?.reset()
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(plainPageUrl())
      setShared('copied')
    } catch (err) {
      logCaught('[actie-inzending] copy link failed', err)
    }
  }

  /** Web Share where available (page URL + share text), otherwise copy the plain link. */
  async function shareLink() {
    const url = plainPageUrl()
    const text = clean(block.share?.shareText)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ url, ...(text ? { text } : {}) })
        return
      } catch (err) {
        // The visitor closed the share sheet: nothing to do.
        if (err instanceof Error && err.name === 'AbortError') return
      }
    }
    await copyLink()
  }

  const header = {
    eyebrow: clean(block.eyebrow),
    title: clean(block.title),
    intro: clean(block.intro),
  }
  const share = block.share
  const notice: Partial<Record<ContestFormStatus, string>> = {
    error: clean(block.messages.error),
    rateLimited: clean(block.messages.rateLimited) || CONTEST_RATE_LIMITED_MESSAGE[formLocale],
    invalid: clean(block.messages.missing),
  }
  const shareTitle = clean(share?.title)
  const shareText = clean(share?.text)
  const shareButton = clean(share?.buttonLabel)
  const copyLabel = clean(share?.copyLabel)
  const copiedLabel = clean(share?.copiedLabel)

  return (
    <Section id="inzending" className="scroll-mt-20 border-t border-hair py-8 sm:py-10">
      <div className="mx-auto max-w-2xl">
      <SectionHeading header={header} />
      <div className="mt-6 grid gap-8">
        {status === 'success' ? (
          <div
            role="status"
            className="flex flex-col items-start gap-3 border-t border-good/40 pt-6"
          >
            <h3 className="text-lg font-bold text-ink">
              {clean(block.messages.verifySent.title)}
            </h3>
            <p className="max-w-md whitespace-pre-line text-sm text-ink">
              {clean(block.messages.verifySent.text)}
            </p>
            {clean(block.messages.verifySent.noMail) ? (
              <p className="max-w-md whitespace-pre-line text-xs text-muted" data-testid="contest-no-mail">
                {clean(block.messages.verifySent.noMail)}
              </p>
            ) : null}
          </div>
        ) : gate ? (
          <div
            role="status"
            data-testid={`contest-${gate}`}
            className="flex flex-col gap-3 border-t border-hair pt-6"
          >
            <p className="whitespace-pre-line text-base font-semibold text-ink">
              {gate === 'notYetOpen' ? clean(block.messages.notYetOpen) : clean(block.messages.closed)}
            </p>
            <p className="text-sm text-muted">
              <InlineLink link={termsLink} />
            </p>
          </div>
        ) : (
          <div>
            <form
              onSubmit={(event) => {
                void submit(event)
              }}
              noValidate
              className="flex flex-col gap-4"
              data-testid="contest-form"
            >
              {/* Honeypot: hidden from real visitors; a filled value is dropped server-side. */}
              <input
                type="text"
                name="homepage"
                value={data.homepage}
                onChange={setText('homepage')}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden
                className="hidden"
              />
              <div className="grid gap-4 sm:grid-cols-2">
              {TEXT_FIELDS.map(({ key, type, autoComplete, inputMode, wide }) => {
                const error = errorText(key)
                const placeholder = clean(block.labels[`${key}Placeholder`])
                const helper = key === 'kvkNummer' ? clean(block.labels.kvkNummerHelper) : ''
                const describedBy = [
                  helper ? `contest-${key}-help` : '',
                  error ? `contest-${key}-error` : '',
                ]
                  .filter(Boolean)
                  .join(' ')
                return (
                  <Field.Root
                    key={key}
                    className={[
                      'flex flex-col gap-1.5 text-sm font-semibold text-ink',
                      wide ? 'sm:col-span-2' : '',
                    ].join(' ')}
                  >
                    <Field.Label>{clean(block.labels[key])}</Field.Label>
                    <Input
                      id={`contest-${key}`}
                      type={type}
                      name={key}
                      required
                      autoComplete={autoComplete}
                      {...(inputMode ? { inputMode } : {})}
                      {...(placeholder ? { placeholder } : {})}
                      {...(describedBy ? { 'aria-describedby': describedBy } : {})}
                      aria-invalid={error ? true : undefined}
                      value={data[key]}
                      onChange={setText(key)}
                      className={`${inputClass} ${error ? 'border-accent' : 'border-hair'}`}
                    />
                    {helper ? (
                      <span id={`contest-${key}-help`} className="text-xs font-normal text-muted">
                        {helper}
                      </span>
                    ) : null}
                    {error ? (
                      <span
                        id={`contest-${key}-error`}
                        className="text-xs font-semibold text-accent"
                        data-testid={`contest-${key}-error`}
                      >
                        {error}
                      </span>
                    ) : null}
                  </Field.Root>
                )
              })}
              </div>

              <div className="flex flex-col gap-3" role="group">
                {(['terms', 'publicityAcknowledged'] as const).map((key) => {
                  const cmsKey = BOX_TO_FIELD[key]
                  const link: LinkData = {
                    label: clean(block.boxes[`${cmsKey}LinkLabel`]),
                    href: contestTermsHref(formLocale),
                  }
                  const checked = data[key]
                  const error = errorText(key)
                  return (
                    <div key={key} className="flex flex-col gap-1">
                      <div
                        className={[
                          'flex items-start gap-3 rounded-xl border px-4 py-3 text-sm transition-colors',
                          checked
                            ? 'border-accent bg-accent-soft'
                            : error
                              ? 'border-accent'
                              : 'border-hair',
                        ].join(' ')}
                      >
                        <Checkbox.Root
                          id={`contest-${key}`}
                          name={key}
                          nativeButton
                          checked={checked}
                          aria-required="true"
                          aria-invalid={error ? true : undefined}
                          aria-labelledby={`contest-${key}-label`}
                          {...(error ? { 'aria-describedby': `contest-${key}-error` } : {})}
                          onCheckedChange={setBox(key)}
                          render={<button type="button" />}
                          className={[
                            'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border p-0 transition-all',
                            checked
                              ? 'border-accent bg-accent text-white'
                              : 'border-hair bg-paper text-transparent',
                          ].join(' ')}
                        >
                          <Checkbox.Indicator keepMounted>
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="M5 12.5l4.5 4.5L19 7.5"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </Checkbox.Indicator>
                        </Checkbox.Root>
                        <span id={`contest-${key}-label`} className="text-ink">
                          <TextWithLink text={block.boxes[cmsKey]} link={link} />
                        </span>
                      </div>
                      {error ? (
                        <span
                          id={`contest-${key}-error`}
                          className="px-1 text-xs font-semibold text-accent"
                          data-testid={`contest-${key}-error`}
                        >
                          {error}
                        </span>
                      ) : null}
                    </div>
                  )
                })}
              </div>

              {clean(block.declineNote) ? (
                <p className="whitespace-pre-line text-xs leading-relaxed text-ink">
                  {clean(block.declineNote)}
                </p>
              ) : null}

              {anyError && status !== 'submitting' && (
                <p className="text-sm text-muted" role="alert">
                  {clean(block.messages.missing)}
                </p>
              )}
              {notice[status] && !anyError && (
                <p className="whitespace-pre-line text-sm font-semibold text-ink" role="alert">
                  {notice[status]}
                </p>
              )}
              <Turnstile
                action="actie-inzending"
                onToken={setTurnstileToken}
                onReady={(h) => {
                  turnstileRef.current = h
                }}
              />
              <Button
                type="submit"
                disabled={
                  status === 'submitting' ||
                  windowState !== 'open' ||
                  (TURNSTILE_REQUIRED && !turnstileToken)
                }
                className="inline-flex items-center justify-center gap-2 self-start rounded-pill bg-accent px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {status === 'submitting' ? '…' : clean(block.submitLabel)}
              </Button>
              <p
                className="text-xs leading-relaxed text-ink"
                data-testid="contest-privacy-line"
              >
                <TextWithLink
                  text={block.privacyLine}
                  link={{
                    label: clean(block.privacyLineLinkLabel),
                    href: contestPrivacyHref(formLocale),
                  }}
                />
              </p>
            </form>
          </div>
        )}

        <aside className="flex flex-col gap-4 border-t border-hair pt-6">
          {shareTitle || shareText || shareButton ? (
            <div data-testid="contest-share">
              {shareTitle ? <h3 className="text-base font-bold text-ink">{shareTitle}</h3> : null}
              {shareText ? (
                <p className="mt-2 whitespace-pre-line text-sm text-ink">{shareText}</p>
              ) : null}
              <div className="mt-4 flex flex-wrap items-center gap-4">
                {shareButton ? (
                  <button
                    type="button"
                    data-testid="contest-share-button"
                    onClick={() => {
                      void shareLink()
                    }}
                    className="inline-flex items-center gap-2 rounded-pill border border-accent px-5 py-2.5 text-sm font-semibold text-accent"
                  >
                    {shareButton}
                  </button>
                ) : null}
                {copyLabel ? (
                  <button
                    type="button"
                    data-testid="contest-copy-link"
                    onClick={() => {
                      void copyLink()
                    }}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-accent"
                  >
                    {copyLabel}
                  </button>
                ) : null}
                {shared === 'copied' && copiedLabel ? (
                  <span role="status" className="text-sm text-muted" data-testid="contest-copied">
                    {copiedLabel}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
          <p className="whitespace-pre-line text-xs text-muted" data-testid="contest-organiser">
            {clean(block.organiser)}
          </p>
        </aside>
      </div>
      </div>
    </Section>
  )
}

/** The 422 body's `errors` map, keeping only known fields and keys. */
function readServerErrors(body: unknown): Partial<Record<ContestEntryField, ContestFieldErrorKey>> {
  const out: Partial<Record<ContestEntryField, ContestFieldErrorKey>> = {}
  if (!body || typeof body !== 'object' || !('errors' in body)) return out
  const errors: unknown = body.errors
  if (!errors || typeof errors !== 'object') return out
  const allowed: Record<ContestEntryField, readonly ContestFieldErrorKey[]> = {
    email: ['emailRequired', 'emailInvalid'],
    kvkNummer: ['kvkRequired', 'kvkFormat'],
    website: ['websiteRequired', 'websiteInvalid'],
    terms: ['termsRequired'],
    publicityAcknowledged: ['publicityRequired'],
  }
  for (const [field, keys] of Object.entries(allowed) as Array<[ContestEntryField, readonly ContestFieldErrorKey[]]>) {
    const value: unknown = (errors as Record<string, unknown>)[field]
    const match = keys.find((key) => key === value)
    if (match) out[field] = match
  }
  return out
}
