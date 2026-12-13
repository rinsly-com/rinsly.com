'use client'

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import type { Locale } from '@rinsly-com/site-core'
import { Turnstile, type TurnstileHandle } from '@rinsly-com/site-core/ui'
import { Checkbox } from '@rinsly-com/ui/checkbox'

import type { ContestEntryBlock } from '@/payload-types'
import {
  CONTEST_ENTRY_PATH,
  CONTEST_RATE_LIMITED_MESSAGE,
  EMPTY_CONTEST_FORM,
  contestStatusFrom,
  missingContestFields,
  splitLinkToken,
  type ContestFormData,
  type ContestFormStatus,
  type ContestWizardStep,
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

import { CONTEST_ENTRY_EVENT, CONTEST_LENS_GRAB_EVENT } from './contestEntryOpen'
import { ContestWizardArt } from './ContestWizardArt'

// Empty on accp (same origin). The static rinsly.com build inlines the accp API
// origin and posts cross-origin, the same wiring as the other public forms.
const API_BASE = publicString(process.env.NEXT_PUBLIC_API_URL).replace(/\/+$/, '')
const TURNSTILE_REQUIRED = Boolean(publicString(process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY))

const noSubscribe = () => () => {}

type Lang = 'nl' | 'en'

const WIZARD: Record<
  Lang,
  {
    steps: [string, string, string]
    email: string
    emailPlaceholder: string
    kvk: string
    kvkPlaceholder: string
    website: string
    websitePlaceholder: string
    owner: string
    shown: string
    next: string
    back: string
    submit: string
    privacy: string
    share: string
    copied: string
    done: string
    close: string
    stepOf: (n: number) => string
  }
> = {
  nl: {
    steps: ['Wat is je e-mailadres?', 'Wat is je KvK-nummer?', 'Bijna klaar.'],
    email: 'E-mailadres',
    emailPlaceholder: 'naam@jouwbedrijf.nl',
    kvk: 'KvK-nummer',
    kvkPlaceholder: '12345678',
    website: 'Website die meedoet',
    websitePlaceholder: 'jouwbedrijf.nl',
    owner:
      'Ik ben de eigenaar van dit bedrijf, of de eigenaar heeft mij gemachtigd. Ik heb de {link} gelezen en ga daarmee akkoord. Meedoen is geen overeenkomst voor het bouwen van een website.',
    shown:
      'Als ik win, worden mijn website en bedrijfsnaam getoond. Alleen de drie winnaars worden getoond.',
    next: 'Volgende',
    back: 'Terug',
    submit: 'Doe mee',
    privacy:
      'Rinsly uit Woerden verwerkt je e-mailadres, KvK-nummer en website voor deze prijsvraag. Lees de {link}.',
    share: 'Tip een bedrijf',
    copied: 'Link gekopieerd',
    done: 'Je bent klaar.',
    close: 'Sluiten',
    stepOf: (n) => `Stap ${n} van 3`,
  },
  en: {
    steps: ['What is your e-mail address?', 'What is your KvK number?', 'Almost there.'],
    email: 'E-mail address',
    emailPlaceholder: 'name@yourbusiness.com',
    kvk: 'KvK number',
    kvkPlaceholder: '12345678',
    website: 'Website that enters',
    websitePlaceholder: 'yourbusiness.com',
    owner:
      'I am the owner of this business, or the owner has authorised me. I have read the {link} and I agree to them. Entering is not a contract to build a website.',
    shown: 'If I win, my website and company name will be shown. Only the three winners are shown.',
    next: 'Next',
    back: 'Back',
    submit: 'Enter',
    privacy:
      'Rinsly from Woerden uses your e-mail address, KvK number and website for this contest. Read the {link}.',
    share: 'Tip a business',
    copied: 'Link copied',
    done: "You're all set.",
    close: 'Close',
    stepOf: (n) => `Step ${n} of 3`,
  },
}

const ART = ['mail', 'kvk', 'site'] as const

function LinkedText({
  text,
  href,
  label,
}: {
  text: string
  href: string
  label: string
}) {
  const parts = splitLinkToken(text)
  const link = (
    <a href={href} className="font-semibold underline">
      {label}
    </a>
  )
  if (!parts.inline) {
    return (
      <>
        {parts.before} {link}
      </>
    )
  }
  return (
    <>
      {parts.before}
      {link}
      {parts.after}
    </>
  )
}

/**
 * Entry wizard in a dialog. Nothing is drawn on the information page until
 * Doe mee (or a #inzending link) opens it. Three steps, then a done screen
 * after the confirm mail is requested.
 */
export function ContestEntryForm({ locale, ...block }: ContestEntryBlock & { locale: Locale }) {
  const formLocale: Lang = locale === 'en' ? 'en' : 'nl'
  const copy = WIZARD[formLocale]
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [step, setStep] = useState<ContestWizardStep>(0)
  const [data, setData] = useState<ContestFormData>(EMPTY_CONTEST_FORM)
  const [status, setStatus] = useState<ContestFormStatus>('idle')
  const [tried, setTried] = useState(false)
  const [copied, setCopied] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileHandle | null>(null)
  const fieldRef = useRef<HTMLInputElement | null>(null)
  const backdropPress = useRef(false)
  const closeRef = useRef<() => void>(() => {})
  const windowState = useSyncExternalStore<ContestWindowState | null>(
    noSubscribe,
    () => contestWindowState(new Date()),
    () => contestWindowState(new Date()),
  )
  const gate: 'closed' | null = status === 'closed' || windowState === 'closed' ? 'closed' : null

  useEffect(() => {
    setMounted(true)
    const show = () => setOpen(true)
    const onClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (!target.closest('a[href="#inzending"]')) return
      event.preventDefault()
      setOpen(true)
    }
    window.addEventListener(CONTEST_ENTRY_EVENT, show)
    document.addEventListener('click', onClick)
    if (window.location.hash === '#inzending') setOpen(true)
    return () => {
      window.removeEventListener(CONTEST_ENTRY_EVENT, show)
      document.removeEventListener('click', onClick)
    }
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    // overflow:hidden can drop window.scrollY and leave it there. Remember the
    // page position and put it back before paint, or the lens comes back over
    // a different part of the page.
    const scrollY = window.scrollY
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
      window.scrollTo(0, scrollY)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open) return
    return () => {
      window.dispatchEvent(new Event(CONTEST_LENS_GRAB_EVENT))
    }
  }, [open])

  useEffect(() => {
    if (!open || status === 'success' || gate) return
    fieldRef.current?.focus()
  }, [open, step, status, gate])

  function close() {
    setOpen(false)
    if (status === 'success') {
      setStatus('idle')
      setData(EMPTY_CONTEST_FORM)
      setStep(0)
      setTried(false)
    }
  }
  closeRef.current = close

  const missing = missingContestFields(data, step)
  const showMissing = tried && missing.length > 0
  const invalid = (key: keyof ContestFormData) => tried && missing.includes(key)

  function goNext() {
    setTried(true)
    if (missing.length > 0) return
    setTried(false)
    setStep((current) => (current < 2 ? ((current + 1) as ContestWizardStep) : current))
  }

  function goBack() {
    setTried(false)
    setStep((current) => (current > 0 ? ((current - 1) as ContestWizardStep) : current))
  }

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (step < 2) {
      goNext()
      return
    }
    setTried(true)
    if (missing.length > 0 || status === 'submitting' || windowState === 'closed' || windowState === null)
      return
    setStatus('submitting')
    const tokenToSend = turnstileToken
    setTurnstileToken(null)
    try {
      const res = await fetch(`${API_BASE}${CONTEST_ENTRY_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...turnstileHeaderRecord(tokenToSend) },
        body: JSON.stringify({
          email: data.email,
          kvkNummer: data.kvkNummer,
          website: data.website,
          bedrijfsnaam: '',
          contactNaam: '',
          motivatie: '',
          bevoegd: data.owner,
          voorwaarden: data.owner,
          privacy: true,
          getoond: data.shown,
          homepage: data.homepage,
          locale: formLocale,
        }),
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

  async function share() {
    const url = window.location.href.split('#')[0] ?? window.location.href
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ url })
        return
      }
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      logCaught('[actie-inzending] share failed', err)
      try {
        await navigator.clipboard.writeText(url)
        setCopied(true)
      } catch (copyErr) {
        logCaught('[actie-inzending] copy link failed', copyErr)
      }
    }
  }

  if (!open || !mounted) return null

  const termsLabel = block.boxes.voorwaardenLinkLabel || (formLocale === 'en' ? 'contest terms' : 'actievoorwaarden')
  const privacyLabel = block.boxes.privacyLinkLabel || (formLocale === 'en' ? 'privacy notice' : 'privacyverklaring')
  const notice: Partial<Record<ContestFormStatus, string>> = {
    error: block.messages.error,
    notYetOpen: block.messages.notYetOpen,
    rateLimited: block.messages.rateLimited.trim() || CONTEST_RATE_LIMITED_MESSAGE[formLocale],
    invalid: block.messages.missing,
  }
  const done = status === 'success'
  const art = done ? 'done' : ART[step]

  const shareButton = (
    <button type="button" className="contest-wizard-share" onClick={() => void share()}>
      {copied ? block.share?.copiedLabel || copy.copied : copy.share}
    </button>
  )

  const panel = (
    <div
      className="contest-wizard-root"
      onPointerDown={(event) => {
        backdropPress.current = event.target === event.currentTarget
      }}
      onPointerUp={(event) => {
        const pressed = backdropPress.current
        backdropPress.current = false
        // Unmounting on pointerdown drops the hit target mid-gesture, and the
        // browser then stops delivering moves until the next click. The lens
        // stays where the dialog was. Close after pointerup instead.
        if (pressed && event.target === event.currentTarget) close()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contest-wizard-title"
        className="contest-wizard"
        data-testid="contest-wizard"
      >
        <button type="button" className="contest-wizard-close" onClick={close} aria-label={copy.close}>
          ×
        </button>
        <ContestWizardArt kind={art} />
        {done ? (
          <div role="status" className="contest-wizard-done">
            <h2 id="contest-wizard-title">{copy.done}</h2>
            <p className="contest-wizard-lead">{block.messages.verifySent.title}</p>
            <p className="whitespace-pre-line">{block.messages.verifySent.text}</p>
            {block.messages.verifySent.noMail ? (
              <p className="contest-wizard-note" data-testid="contest-no-mail">
                {block.messages.verifySent.noMail}
              </p>
            ) : null}
            {shareButton}
          </div>
        ) : gate ? (
          <div role="status" data-testid="contest-closed">
            <h2 id="contest-wizard-title">{copy.steps[2]}</h2>
            <p className="whitespace-pre-line">{block.messages.closed}</p>
            <p>
              <a href={contestTermsHref(formLocale)} className="font-semibold underline">
                {termsLabel}
              </a>
            </p>
          </div>
        ) : (
          <form
            onSubmit={(event) => void submit(event)}
            noValidate
            data-testid="contest-form"
            className="contest-wizard-form"
          >
            <p className="contest-wizard-progress">{copy.stepOf(step + 1)}</p>
            <h2 id="contest-wizard-title">{copy.steps[step]}</h2>
            <input
              type="text"
              name="homepage"
              value={data.homepage}
              onChange={(event) => setData((current) => ({ ...current, homepage: event.target.value }))}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="hidden"
            />
            {step === 0 ? (
              <label className="contest-wizard-field">
                {copy.email}
                <input
                  ref={fieldRef}
                  id="contest-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder={copy.emailPlaceholder}
                  aria-invalid={invalid('email') || undefined}
                  value={data.email}
                  onChange={(event) => setData((current) => ({ ...current, email: event.target.value }))}
                />
              </label>
            ) : null}
            {step === 1 ? (
              <label className="contest-wizard-field">
                {copy.kvk}
                <input
                  ref={fieldRef}
                  id="contest-kvkNummer"
                  name="kvkNummer"
                  type="text"
                  inputMode="numeric"
                  required
                  autoComplete="off"
                  placeholder={copy.kvkPlaceholder}
                  aria-invalid={invalid('kvkNummer') || undefined}
                  value={data.kvkNummer}
                  onChange={(event) => setData((current) => ({ ...current, kvkNummer: event.target.value }))}
                />
              </label>
            ) : null}
            {step === 2 ? (
              <>
                <label className="contest-wizard-field">
                  {copy.website}
                  <input
                    ref={fieldRef}
                    id="contest-website"
                    name="website"
                    type="url"
                    required
                    autoComplete="url"
                    placeholder={copy.websitePlaceholder}
                    aria-invalid={invalid('website') || undefined}
                    value={data.website}
                    onChange={(event) => setData((current) => ({ ...current, website: event.target.value }))}
                  />
                </label>
                <Box
                  id="contest-owner"
                  name="owner"
                  checked={data.owner}
                  invalid={invalid('owner')}
                  onCheckedChange={(checked) => setData((current) => ({ ...current, owner: checked }))}
                >
                  <LinkedText text={copy.owner} href={contestTermsHref(formLocale)} label={termsLabel} />
                </Box>
                <Box
                  id="contest-shown"
                  name="shown"
                  checked={data.shown}
                  invalid={invalid('shown')}
                  onCheckedChange={(checked) => setData((current) => ({ ...current, shown: checked }))}
                >
                  {copy.shown}
                </Box>
              </>
            ) : null}
            {showMissing && status !== 'submitting' ? (
              <p className="contest-wizard-alert" role="alert">
                {block.messages.missing}
              </p>
            ) : null}
            {notice[status] && !showMissing ? (
              <p className="contest-wizard-alert" role="alert">
                {notice[status]}
              </p>
            ) : null}
            {step === 2 ? (
              <Turnstile
                action="actie-inzending"
                onToken={setTurnstileToken}
                onReady={(handle) => {
                  turnstileRef.current = handle
                }}
              />
            ) : null}
            <div className="contest-wizard-actions">
              {step > 0 ? (
                <button type="button" className="contest-wizard-back" onClick={goBack}>
                  {copy.back}
                </button>
              ) : null}
              {step < 2 ? (
                <button type="submit" className="contest-wizard-next">
                  {copy.next}
                </button>
              ) : (
                <button
                  type="submit"
                  className="contest-wizard-next"
                  disabled={
                    status === 'submitting' ||
                    windowState === 'closed' ||
                    windowState === null ||
                    (TURNSTILE_REQUIRED && !turnstileToken)
                  }
                >
                  {status === 'submitting' ? '…' : copy.submit}
                </button>
              )}
            </div>
            {step === 2 ? (
              <>
                <p className="contest-wizard-privacy" data-testid="contest-privacy-notice">
                  <LinkedText text={copy.privacy} href={contestPrivacyHref(formLocale)} label={privacyLabel} />
                </p>
                {block.declineNote ? <p className="contest-wizard-note">{block.declineNote}</p> : null}
                {shareButton}
              </>
            ) : null}
          </form>
        )}
      </div>
    </div>
  )

  return createPortal(panel, document.body)
}

function Box({
  id,
  name,
  checked,
  invalid,
  onCheckedChange,
  children,
}: {
  id: string
  name: string
  checked: boolean
  invalid: boolean
  onCheckedChange: (checked: boolean) => void
  children: React.ReactNode
}) {
  return (
    <div className={['contest-wizard-box', checked ? 'is-on' : '', invalid ? 'is-invalid' : ''].join(' ')}>
      <Checkbox.Root
        id={id}
        name={name}
        nativeButton
        checked={checked}
        aria-required="true"
        aria-invalid={invalid || undefined}
        aria-labelledby={`${id}-label`}
        onCheckedChange={onCheckedChange}
        render={<button type="button" />}
        className="contest-wizard-check"
      >
        <Checkbox.Indicator keepMounted>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
      <span id={`${id}-label`}>{children}</span>
    </div>
  )
}
