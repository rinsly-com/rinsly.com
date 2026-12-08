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
  CONTEST_MOTIVATION_MAX,
  CONTEST_RATE_LIMITED_MESSAGE,
  EMPTY_CONTEST_FORM,
  contestStatusFrom,
  missingContestFields,
  splitLinkToken,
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

type TextKey = 'bedrijfsnaam' | 'kvkNummer' | 'website' | 'contactNaam' | 'email'
type BoxKey = 'bevoegd' | 'voorwaarden' | 'privacy'

const TEXT_FIELDS: Array<{
  key: TextKey
  type: string
  autoComplete: string
  inputMode?: 'numeric'
  wide?: boolean
}> = [
  { key: 'bedrijfsnaam', type: 'text', autoComplete: 'organization' },
  { key: 'kvkNummer', type: 'text', autoComplete: 'off', inputMode: 'numeric' },
  { key: 'website', type: 'url', autoComplete: 'url', wide: true },
  { key: 'contactNaam', type: 'text', autoComplete: 'name' },
  { key: 'email', type: 'email', autoComplete: 'email' },
]

type BoxLinkData = { label: string; href: string }

function BoxLink({ link }: { link: BoxLinkData | undefined }) {
  if (!link?.label) return null
  return (
    <a href={link.href} className="font-semibold text-accent underline">
      {link.label}
    </a>
  )
}

/**
 * Self-entry form for 'Ouderwetste website van Woerden' (block `contestEntry`).
 * All words come from the CMS block. The three boxes start unticked; the short
 * privacy notice sits above the send button. Recommending another business is
 * only copying this page's link (nothing is sent or stored).
 */
const noSubscribe = () => () => {}

export function ContestEntryForm({ locale, ...block }: ContestEntryBlock & { locale: Locale }) {
  const formLocale = locale === 'en' ? 'en' : 'nl'
  const [data, setData] = useState<ContestFormData>(EMPTY_CONTEST_FORM)
  const [status, setStatus] = useState<ContestFormStatus>('idle')
  const [touched, setTouched] = useState(false)
  const [copied, setCopied] = useState(false)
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

  const missing = missingContestFields(data)
  const showMissing = touched && missing.length > 0
  const invalid = (key: keyof ContestFormData) => touched && missing.includes(key)
  const setText =
    (key: TextKey | 'motivatie' | 'homepage') =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setData((d) => ({ ...d, [key]: e.target.value }))
    }
  const setBox = (key: BoxKey) => (checked: boolean) => {
    setData((d) => ({ ...d, [key]: checked }))
  }

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setTouched(true)
    if (missing.length > 0 || status === 'submitting' || windowState !== 'open') return
    setStatus('submitting')
    const tokenToSend = turnstileToken
    setTurnstileToken(null)
    try {
      const res = await fetch(`${API_BASE}${CONTEST_ENTRY_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...turnstileHeaderRecord(tokenToSend) },
        body: JSON.stringify({ ...data, locale: formLocale }),
      })
      const parsed = formAckSchema.safeParse(
        await readJsonResponse(res, '[actie-inzending] response was not JSON'),
      )
      if (!parsed.success) logCaught('[actie-inzending] response failed validation', parsed.error)
      setStatus(contestStatusFrom(res.status, parsed.success ? parsed.data : null))
    } catch (err) {
      logCaught('[actie-inzending] submit failed', err)
      setStatus('error')
    } finally {
      turnstileRef.current?.reset()
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        window.location.href.split('#')[0] ?? window.location.href,
      )
      setCopied(true)
    } catch (err) {
      logCaught('[actie-inzending] copy link failed', err)
    }
  }

  const header = { eyebrow: block.eyebrow, title: block.title, intro: block.intro }
  const share = block.share
  const notice: Partial<Record<ContestFormStatus, string>> = {
    error: block.messages.error,
    rateLimited: block.messages.rateLimited.trim() || CONTEST_RATE_LIMITED_MESSAGE[formLocale],
    invalid: block.messages.missing,
  }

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
              {block.messages.verifySent.title}
            </h3>
            <p className="max-w-md whitespace-pre-line text-sm text-ink">
              {block.messages.verifySent.text}
            </p>
            {block.messages.verifySent.noMail ? (
              <p className="max-w-md whitespace-pre-line text-xs text-muted" data-testid="contest-no-mail">
                {block.messages.verifySent.noMail}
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
              {gate === 'notYetOpen' ? block.messages.notYetOpen : block.messages.closed}
            </p>
            <p className="text-sm text-muted">
              <a
                href={contestTermsHref(formLocale)}
                className="font-semibold text-accent underline"
              >
                {block.boxes.voorwaardenLinkLabel}
              </a>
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
              {TEXT_FIELDS.map(({ key, type, autoComplete, inputMode, wide }) => (
                <Field.Root
                  key={key}
                  className={[
                    'flex flex-col gap-1.5 text-sm font-semibold text-ink',
                    wide ? 'sm:col-span-2' : '',
                  ].join(' ')}
                >
                  <Field.Label>{block.labels[key]}</Field.Label>
                  <Input
                    id={`contest-${key}`}
                    type={type}
                    name={key}
                    required
                    autoComplete={autoComplete}
                    {...(inputMode ? { inputMode } : {})}
                    aria-invalid={invalid(key) || undefined}
                    value={data[key]}
                    onChange={setText(key)}
                    className={`${inputClass} ${invalid(key) ? 'border-accent' : 'border-hair'}`}
                  />
                </Field.Root>
              ))}
              </div>
              <Field.Root className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
                <Field.Label>{block.labels.motivatie}</Field.Label>
                <textarea
                  id="contest-motivatie"
                  name="motivatie"
                  rows={4}
                  maxLength={CONTEST_MOTIVATION_MAX}
                  aria-invalid={invalid('motivatie') || undefined}
                  value={data.motivatie}
                  onChange={setText('motivatie')}
                  className={`${inputClass} border-hair`}
                />
                <span className="flex justify-between text-xs font-normal text-muted">
                  <span>{block.labels.motivatieHint}</span>
                  <span aria-live="polite">
                    {data.motivatie.length}/{CONTEST_MOTIVATION_MAX}
                  </span>
                </span>
              </Field.Root>

              <div className="flex flex-col gap-3" role="group">
                {(['bevoegd', 'voorwaarden', 'privacy'] as const).map((key) => {
                  const link: BoxLinkData | undefined =
                    key === 'voorwaarden'
                      ? {
                          label: block.boxes.voorwaardenLinkLabel,
                          href: contestTermsHref(formLocale),
                        }
                      : key === 'privacy'
                        ? {
                            label: block.boxes.privacyLinkLabel,
                            href: contestPrivacyHref(formLocale),
                          }
                        : undefined
                  const parts = splitLinkToken(block.boxes[key])
                  const checked = data[key]
                  return (
                    <div
                      key={key}
                      className={[
                        'flex items-start gap-3 rounded-xl border px-4 py-3 text-sm transition-colors',
                        checked
                          ? 'border-accent bg-accent-soft'
                          : invalid(key)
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
                        aria-invalid={invalid(key) || undefined}
                        aria-labelledby={`contest-${key}-label`}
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
                        {parts.before}
                        {parts.inline ? <BoxLink link={link} /> : null}
                        {parts.after}
                        {!parts.inline && link?.label ? (
                          <>
                            {' '}
                            (<BoxLink link={link} />)
                          </>
                        ) : null}
                      </span>
                    </div>
                  )
                })}
              </div>

              <div
                className="border-t border-hair pt-4 text-xs leading-relaxed text-ink"
                data-testid="contest-privacy-notice"
              >
                <p className="whitespace-pre-line">{block.privacyNotice}</p>
                {block.declineNote ? (
                  <p className="mt-2 whitespace-pre-line">{block.declineNote}</p>
                ) : null}
              </div>

              {showMissing && status !== 'submitting' && (
                <p className="text-sm text-muted" role="alert">
                  {block.messages.missing}
                </p>
              )}
              {notice[status] && !showMissing && (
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
                {status === 'submitting' ? '…' : block.submitLabel}
              </Button>
            </form>
          </div>
        )}

        <aside className="flex flex-col gap-4 border-t border-hair pt-6">
          {share?.title || share?.text ? (
            <div>
              {share.title ? <h3 className="text-base font-bold text-ink">{share.title}</h3> : null}
              {share.text ? (
                <p className="mt-2 whitespace-pre-line text-sm text-ink">{share.text}</p>
              ) : null}
              {share.copyLabel ? (
                <button
                  type="button"
                  onClick={() => {
                    void copyLink()
                  }}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-accent"
                >
                  {copied && share.copiedLabel ? share.copiedLabel : share.copyLabel}
                </button>
              ) : null}
            </div>
          ) : null}
          <p className="whitespace-pre-line text-xs text-muted" data-testid="contest-organiser">
            {block.organiser}
          </p>
        </aside>
      </div>
      </div>
    </Section>
  )
}
