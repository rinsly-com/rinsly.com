'use client'

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import type { Locale } from '@rinsly-com/site-core'
import { Turnstile, type TurnstileHandle } from '@rinsly-com/site-core/ui'
import { Checkbox } from '@rinsly-com/ui/checkbox'

import type { ContestEntryBlock } from '@/payload-types'
import { contestCmsText } from '@/lib/contestFormCopy'
import {
  CONTEST_ENTRY_PATH,
  CONTEST_RATE_LIMITED_MESSAGE,
  CONTEST_WIZARD_STEP_FIELDS,
  EMPTY_CONTEST_FORM,
  contestStatusFrom,
  contestStepErrors,
  splitLinkToken,
  stripEditorialMarkers as clean,
  type ContestEntryField,
  type ContestFieldErrorKey,
  type ContestFormData,
  type ContestFormStatus,
  type ContestWizardStep,
} from '@/lib/contestForm'
import {
  contestEntryGate,
  contestPrivacyHref,
  contestTermsHref,
  contestWindowState,
  type ContestWindowState,
} from '@/lib/contestSlugs'
import { publicString } from '@/lib/publicEnv'
import { formAckSchema, readJsonResponse } from '@/lib/json'
import { logCaught } from '@/lib/logCaught'
import { turnstileHeaderRecord } from '@/lib/turnstileHeaders'

import { CONTEST_ENTRY_EVENT, CONTEST_LENS_GRAB_EVENT } from './contestEntryOpen'
import { ContestClosedView } from './ContestClosedView'
import { useContestEntriesOpen } from './ContestEntriesFlag'
import { ContestWizardArt } from './ContestWizardArt'

// Empty on accp (same origin). The static rinsly.com build inlines the accp API
// origin and posts cross-origin, the same wiring as the other public forms.
const API_BASE = publicString(process.env.NEXT_PUBLIC_API_URL).replace(/\/+$/, '')
const TURNSTILE_REQUIRED = Boolean(publicString(process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY))

const noSubscribe = () => () => {}

type Lang = 'nl' | 'en'
type TextKey = 'email' | 'kvkNummer' | 'website'
type BoxKey = 'terms' | 'publicityAcknowledged'

/**
 * Wizard chrome only (step questions, buttons, progress). Every field label,
 * placeholder, box text, error, the privacy line and "Doe mee" come from the
 * CMS block (Lawyer-approved copy, #183); these are not entry terms.
 */
const WIZARD: Record<
  Lang,
  {
    steps: [string, string, string]
    next: string
    back: string
    share: string
    copied: string
    done: string
    closed: string
    close: string
    stepOf: (n: number) => string
  }
> = {
  nl: {
    steps: ['Wat is je e-mailadres?', 'Wat is je KvK-nummer?', 'Bijna klaar.'],
    next: 'Volgende',
    back: 'Terug',
    share: 'Tip een bedrijf',
    copied: 'Link gekopieerd',
    done: 'Je bent klaar.',
    closed: 'Inschrijven kan nu niet',
    close: 'Sluiten',
    stepOf: (n) => `Stap ${n} van 3`,
  },
  en: {
    steps: ['What is your e-mail address?', 'What is your KvK number?', 'Almost there.'],
    next: 'Next',
    back: 'Back',
    share: 'Tip a business',
    copied: 'Link copied',
    done: "You're all set.",
    closed: "Entries aren't open right now",
    close: 'Close',
    stepOf: (n) => `Step ${n} of 3`,
  },
}

const ART = ['mail', 'kvk', 'site'] as const

const TEXT_FIELDS: Record<TextKey, { type: string; autoComplete: string; inputMode?: 'numeric' }> =
  {
    email: { type: 'email', autoComplete: 'email' },
    kvkNummer: { type: 'text', autoComplete: 'off', inputMode: 'numeric' },
    website: { type: 'url', autoComplete: 'url' },
  }

const BOX_TO_CMS: Record<BoxKey, 'terms' | 'publicity'> = {
  terms: 'terms',
  publicityAcknowledged: 'publicity',
}

/** A CMS text with an optional {link} token; without the token the link follows in brackets. */
function LinkedText({ text, href, label }: { text: string; href: string; label: string }) {
  const parts = splitLinkToken(clean(text))
  const link = label ? (
    <a href={href} className="font-semibold underline">
      {label}
    </a>
  ) : null
  if (!parts.inline) {
    return (
      <>
        {parts.before}
        {link ? <> ({link})</> : null}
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

/** The page's own address, without query or hash: no tracking or per-person parameters (spec §7). */
function plainPageUrl(): string {
  return `${window.location.origin}${window.location.pathname}`
}

/** First wizard step that holds one of these fields (a 422 can name a field from an earlier step). */
function stepOf(fields: ContestEntryField[]): ContestWizardStep | null {
  for (const step of [0, 1, 2] as const) {
    if (CONTEST_WIZARD_STEP_FIELDS[step].some((key) => fields.includes(key))) return step
  }
  return null
}

/**
 * Entry wizard in a dialog (#182). Nothing is drawn on the information page
 * until Doe mee (or a #inzending link) opens it. Three steps (e-mail, KvK,
 * website + the two unticked boxes), then a done screen after the confirm mail
 * is requested. Fields, rules and copy are #183's: the one client = server
 * rule set (contestFieldErrors), CMS words with editorial markers stripped
 * (Lawyer A9), body { email, kvkNummer, website, terms, publicityAcknowledged,
 * homepage, locale }, Turnstile token in the cf-turnstile-response header.
 * Entries are closed until the one flag RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED is on (the server
 * resolves it and hands a boolean over through ContestEntriesFlagProvider in template.tsx, also
 * for the admin live preview; `entriesOpen` overrides it; unset = closed): the dialog then shows
 * messages.notYetOpen only.
 * After the close it shows messages.closed.
 */
export function ContestEntryForm({
  locale,
  entriesOpen: entriesOpenProp,
  ...block
}: ContestEntryBlock & { locale: Locale; entriesOpen?: boolean }) {
  const entriesFlag = useContestEntriesOpen()
  const entriesOpen = entriesOpenProp ?? entriesFlag
  const formLocale: Lang = locale === 'en' ? 'en' : 'nl'
  const copy = WIZARD[formLocale]
  // A new CMS column can still hold its own name until the v1213 copy is
  // published. That string is not visitor copy.
  const cms = (
    path: readonly [string] | readonly [string, string],
    value: string | null | undefined,
  ) => contestCmsText(formLocale, path, value)
  // A #inzending link opens the dialog on arrival. Nothing renders before
  // hydration (mounted is false on the server and during hydration), so the
  // lazy client-only initial value cannot cause a hydration mismatch.
  const [open, setOpen] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#inzending',
  )
  const mounted = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
  const [step, setStep] = useState<ContestWizardStep>(0)
  const [data, setData] = useState<ContestFormData>(EMPTY_CONTEST_FORM)
  const [status, setStatus] = useState<ContestFormStatus>('idle')
  const [tried, setTried] = useState(false)
  const [serverErrors, setServerErrors] = useState<
    Partial<Record<ContestEntryField, ContestFieldErrorKey>>
  >({})
  const [copied, setCopied] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileHandle | null>(null)
  const fieldRef = useRef<HTMLInputElement | null>(null)
  const backdropPress = useRef(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const closeRef = useRef<() => void>(() => {})
  const windowState = useSyncExternalStore<ContestWindowState | null>(
    noSubscribe,
    () => contestWindowState(new Date()),
    () => contestWindowState(new Date()),
  )
  // Closed until the entries flag is on (the prop is the server's reading of the same flag the API
  // checks; absent = closed): the dialog then shows the notice only, no form (Lawyer K4).
  const entryGate = contestEntryGate({
    entriesOpen,
    windowState: windowState ?? 'open',
    apiClosed: status === 'closed',
  })
  const gate: 'soon' | 'closed' | null = entryGate === 'open' ? null : entryGate

  useEffect(() => {
    const show = () => {
      setOpen(true)
    }
    const onClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (!target.closest('a[href="#inzending"]')) return
      event.preventDefault()
      setOpen(true)
    }
    window.addEventListener(CONTEST_ENTRY_EVENT, show)
    document.addEventListener('click', onClick)
    return () => {
      window.removeEventListener(CONTEST_ENTRY_EVENT, show)
      document.removeEventListener('click', onClick)
    }
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeRef.current()
        return
      }
      // Focus stays inside the dialog (Bugbot): Tab wraps at both ends.
      if (event.key === 'Tab') trapTab(event, dialogRef.current)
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
      // html has scroll-behavior: smooth, so a plain scrollTo animates and can
      // land elsewhere once focus returns to the opener. Restore instantly,
      // before paint (Bugbot #185).
      window.scrollTo({ left: 0, top: scrollY, behavior: 'instant' })
    }
  }, [open])

  useLayoutEffect(() => {
    if (!open) return
    return () => {
      window.dispatchEvent(new Event(CONTEST_LENS_GRAB_EVENT))
    }
  }, [open])

  // Modal for real (Bugbot): the page behind is inert while the dialog is open,
  // and focus goes back to whatever opened it (Doe mee) when it closes.
  useLayoutEffect(() => {
    if (!open || !mounted) return
    const root = rootRef.current
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const made: Element[] = []
    for (const child of Array.from(document.body.children)) {
      if (child === root || child.hasAttribute('inert')) continue
      child.setAttribute('inert', '')
      made.push(child)
    }
    return () => {
      for (const child of made) child.removeAttribute('inert')
      // preventScroll: focusing the opener would otherwise scroll it into view,
      // smoothly because of html { scroll-behavior: smooth }, and undo the
      // restore above when the opener is off screen (Bugbot #185).
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [open, mounted])

  useEffect(() => {
    if (!open || status === 'success' || gate) return
    // preventScroll: iOS otherwise scrolls the page under the fixed dialog to
    // bring the field into the layout viewport, which is the zoom jump.
    const field = fieldRef.current
    field?.focus({ preventScroll: true })
    keepInDialog(dialogRef.current, field)
  }, [open, step, status, gate])

  // The keyboard shrinks the visual viewport and leaves a position:fixed
  // overlay on the layout viewport, so the field sits under the keyboard.
  // Pin the overlay to the visible area and keep the focused control inside
  // the dialog's own scroller.
  useLayoutEffect(() => {
    if (!open || !mounted) return
    const root = rootRef.current
    const viewport = window.visualViewport
    if (!root || !viewport) return
    const pin = () => {
      root.style.top = `${viewport.offsetTop}px`
      root.style.height = `${viewport.height}px`
      root.style.bottom = 'auto'
      const active = document.activeElement
      keepInDialog(dialogRef.current, active instanceof HTMLElement ? active : null)
    }
    pin()
    viewport.addEventListener('resize', pin)
    viewport.addEventListener('scroll', pin)
    return () => {
      viewport.removeEventListener('resize', pin)
      viewport.removeEventListener('scroll', pin)
      root.style.top = ''
      root.style.height = ''
      root.style.bottom = ''
    }
  }, [open, mounted])

  function close() {
    setOpen(false)
    if (status === 'success') {
      setStatus('idle')
      setData(EMPTY_CONTEST_FORM)
      setStep(0)
      setTried(false)
      setServerErrors({})
    }
  }
  useLayoutEffect(() => {
    closeRef.current = close
  })

  const stepErrors = contestStepErrors(data, step)
  const hasStepErrors = Object.keys(stepErrors).length > 0
  const showMissing = tried && hasStepErrors
  const fieldError = (key: ContestEntryField): ContestFieldErrorKey | undefined =>
    tried ? (stepErrors[key] ?? serverErrors[key]) : serverErrors[key]
  const errorText = (key: ContestEntryField): string => {
    const code = fieldError(key)
    if (!code) return ''
    return cms(['errors', code], block.errors[code]) || clean(block.messages.missing)
  }

  const setText = (key: TextKey) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value
    setData((current) => ({ ...current, [key]: value }))
    setServerErrors((current) => ({ ...current, [key]: undefined }))
  }
  const setBox = (key: BoxKey) => (checked: boolean) => {
    setData((current) => ({ ...current, [key]: checked }))
    setServerErrors((current) => ({ ...current, [key]: undefined }))
  }

  function goNext() {
    setTried(true)
    if (hasStepErrors) return
    setTried(false)
    // A 422 on an earlier step leaves status 'invalid' (or 'error' /
    // 'rateLimited'). Once the visitor fixes it and moves on, that alert is
    // stale, so clear it (Code Review 6317338509). Only error states are
    // cleared: never 'submitting', so Terug + Volgende while a POST is in
    // flight cannot drop the in-flight guard (Security B1 / Bugbot).
    setStatus((current) =>
      current === 'invalid' || current === 'error' || current === 'rateLimited' ? 'idle' : current,
    )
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
    if (hasStepErrors || status === 'submitting' || windowState !== 'open' || entryGate !== 'open')
      return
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
      if (next === 'invalid') {
        const errors = readServerErrors(json)
        setServerErrors(errors)
        const back = stepOf(Object.keys(errors) as ContestEntryField[])
        if (back !== null && back < 2) {
          setTried(false)
          setStep(back)
        }
      }
      setStatus(next)
    } catch (err) {
      logCaught('[actie-inzending] submit failed', err)
      setStatus('error')
    } finally {
      turnstileRef.current?.reset()
    }
  }

  async function share() {
    const url = plainPageUrl()
    const text = cms(['share', 'shareText'], block.share?.shareText)
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ url, ...(text ? { text } : {}) })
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

  const termsHref = contestTermsHref(formLocale)
  const termsLabel = cms(['boxes', 'termsLinkLabel'], block.boxes.termsLinkLabel)
  const notice: Partial<Record<ContestFormStatus, string>> = {
    error: clean(block.messages.error),
    rateLimited: clean(block.messages.rateLimited) || CONTEST_RATE_LIMITED_MESSAGE[formLocale],
    invalid: clean(block.messages.missing),
  }
  const done = status === 'success'
  const art = done ? 'done' : ART[step]

  const shareButton = (
    <button
      type="button"
      className="contest-wizard-share"
      data-testid="contest-share-button"
      onClick={() => void share()}
    >
      {copied
        ? cms(['share', 'copiedLabel'], block.share?.copiedLabel) || copy.copied
        : cms(['share', 'buttonLabel'], block.share?.buttonLabel) || copy.share}
    </button>
  )

  const textField = (key: TextKey) => {
    const spec = TEXT_FIELDS[key]
    const error = errorText(key)
    const placeholder = cms(['labels', `${key}Placeholder`], block.labels[`${key}Placeholder`])
    const helper =
      key === 'kvkNummer' ? cms(['labels', 'kvkNummerHelper'], block.labels.kvkNummerHelper) : ''
    const describedBy = [helper ? `contest-${key}-help` : '', error ? `contest-${key}-error` : '']
      .filter(Boolean)
      .join(' ')
    return (
      <label className="contest-wizard-field">
        {cms(['labels', key], block.labels[key])}
        <input
          ref={fieldRef}
          id={`contest-${key}`}
          name={key}
          type={spec.type}
          required
          autoComplete={spec.autoComplete}
          {...(spec.inputMode ? { inputMode: spec.inputMode } : {})}
          {...(placeholder ? { placeholder } : {})}
          {...(describedBy ? { 'aria-describedby': describedBy } : {})}
          aria-invalid={error ? true : undefined}
          value={data[key]}
          onChange={setText(key)}
        />
        {helper ? (
          <span id={`contest-${key}-help`} className="contest-wizard-note">
            {helper}
          </span>
        ) : null}
        {error ? (
          <span
            id={`contest-${key}-error`}
            className="contest-wizard-error"
            data-testid={`contest-${key}-error`}
          >
            {error}
          </span>
        ) : null}
      </label>
    )
  }

  const box = (key: BoxKey) => {
    const cmsKey = BOX_TO_CMS[key]
    const error = errorText(key)
    return (
      <Box
        key={key}
        id={`contest-${key}`}
        name={key}
        checked={data[key]}
        invalid={Boolean(error)}
        error={error}
        onCheckedChange={setBox(key)}
      >
        <LinkedText
          text={cms(['boxes', cmsKey], block.boxes[cmsKey])}
          href={termsHref}
          label={cms(['boxes', `${cmsKey}LinkLabel`], block.boxes[`${cmsKey}LinkLabel`])}
        />
      </Box>
    )
  }

  const panel = (
    <div
      ref={rootRef}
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
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="contest-wizard-title"
        className="contest-wizard"
        data-testid="contest-wizard"
      >
        <button
          type="button"
          className="contest-wizard-close"
          onClick={close}
          aria-label={copy.close}
        >
          ×
        </button>
        <ContestWizardArt kind={art} />
        {done ? (
          <div role="status" className="contest-wizard-done">
            <h2 id="contest-wizard-title">{copy.done}</h2>
            <p className="contest-wizard-lead">{clean(block.messages.verifySent.title)}</p>
            <p className="whitespace-pre-line">{clean(block.messages.verifySent.text)}</p>
            {clean(block.messages.verifySent.noMail) ? (
              <p className="contest-wizard-note" data-testid="contest-no-mail">
                {clean(block.messages.verifySent.noMail)}
              </p>
            ) : null}
            {shareButton}
          </div>
        ) : gate ? (
          <ContestClosedView
            gate={gate}
            title={copy.closed}
            message={clean(gate === 'soon' ? block.messages.notYetOpen : block.messages.closed)}
            termsHref={termsHref}
            termsLabel={termsLabel}
          />
        ) : (
          <form
            onSubmit={(event) => void submit(event)}
            noValidate
            data-testid="contest-form"
            className="contest-wizard-form"
          >
            <p className="contest-wizard-progress">{copy.stepOf(step + 1)}</p>
            <h2 id="contest-wizard-title">{copy.steps[step]}</h2>
            {/* Honeypot: hidden from real visitors; a filled value is dropped server-side. */}
            <input
              type="text"
              name="homepage"
              value={data.homepage}
              onChange={(event) => {
                const value = event.target.value
                setData((current) => ({ ...current, homepage: value }))
              }}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="hidden"
            />
            {step === 0 ? textField('email') : null}
            {step === 1 ? textField('kvkNummer') : null}
            {step === 2 ? (
              <>
                {textField('website')}
                <div className="contest-wizard-boxes" role="group">
                  {box('terms')}
                  {box('publicityAcknowledged')}
                </div>
              </>
            ) : null}
            {showMissing && status !== 'submitting' ? (
              <p className="contest-wizard-alert" role="alert">
                {clean(block.messages.missing)}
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
                <button
                  type="button"
                  className="contest-wizard-back"
                  onClick={goBack}
                  disabled={status === 'submitting'}
                >
                  {copy.back}
                </button>
              ) : null}
              {step < 2 ? (
                <button
                  type="submit"
                  className="contest-wizard-next"
                  disabled={status === 'submitting'}
                >
                  {copy.next}
                </button>
              ) : (
                <button
                  type="submit"
                  className="contest-wizard-next"
                  disabled={
                    status === 'submitting' ||
                    windowState !== 'open' ||
                    (TURNSTILE_REQUIRED && !turnstileToken)
                  }
                >
                  {status === 'submitting' ? '…' : cms(['submitLabel'], block.submitLabel)}
                </button>
              )}
            </div>
            {step === 2 ? (
              <>
                <p className="contest-wizard-privacy" data-testid="contest-privacy-line">
                  <LinkedText
                    text={cms(['privacyLine'], block.privacyLine)}
                    href={contestPrivacyHref(formLocale)}
                    label={cms(['privacyLineLinkLabel'], block.privacyLineLinkLabel)}
                  />
                </p>
                {clean(block.declineNote) ? (
                  <p className="contest-wizard-note">{clean(block.declineNote)}</p>
                ) : null}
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

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]):not([tabindex="-1"]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'

/** Slide a focused control inside the dialog scroller, without scrolling the page under it. */
function keepInDialog(dialog: HTMLElement | null, active: HTMLElement | null) {
  if (!dialog || !active || !dialog.contains(active)) return
  const fieldBox = active.getBoundingClientRect()
  const dialogBox = dialog.getBoundingClientRect()
  const margin = 12
  if (fieldBox.bottom > dialogBox.bottom - margin) {
    dialog.scrollTop += fieldBox.bottom - (dialogBox.bottom - margin)
  } else if (fieldBox.top < dialogBox.top + margin) {
    dialog.scrollTop -= dialogBox.top + margin - fieldBox.top
  }
}

/** Keep Tab inside the dialog: from the last focusable go to the first, and back. */
function trapTab(event: KeyboardEvent, dialog: HTMLElement | null) {
  if (!dialog) return
  const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.closest('[aria-hidden="true"], .hidden'),
  )
  const first = items.at(0)
  const last = items.at(-1)
  if (!first || !last) return
  const active = document.activeElement
  if (event.shiftKey && (active === first || !dialog.contains(active))) {
    event.preventDefault()
    last.focus({ preventScroll: true })
  } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
    event.preventDefault()
    first.focus({ preventScroll: true })
  }
}

function Box({
  id,
  name,
  checked,
  invalid,
  error,
  onCheckedChange,
  children,
}: {
  id: string
  name: string
  checked: boolean
  invalid: boolean
  error: string
  onCheckedChange: (checked: boolean) => void
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      <div
        className={['contest-wizard-box', checked ? 'is-on' : '', invalid ? 'is-invalid' : ''].join(
          ' ',
        )}
      >
        <Checkbox.Root
          id={id}
          name={name}
          nativeButton
          checked={checked}
          aria-required="true"
          aria-invalid={invalid || undefined}
          aria-labelledby={`${id}-label`}
          {...(error ? { 'aria-describedby': `${id}-error` } : {})}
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
      {error ? (
        <span id={`${id}-error`} className="contest-wizard-error" data-testid={`${id}-error`}>
          {error}
        </span>
      ) : null}
    </div>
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
  for (const [field, keys] of Object.entries(allowed) as Array<
    [ContestEntryField, readonly ContestFieldErrorKey[]]
  >) {
    const value: unknown = (errors as Record<string, unknown>)[field]
    const match = keys.find((key) => key === value)
    if (match) out[field] = match
  }
  return out
}
