'use client'

import { useRef, useState } from 'react'

import type { Locale } from '@rinsly-com/site-core'
import { Turnstile, type TurnstileHandle } from '@rinsly-com/site-core/ui'

import { B2bConfirmCheckbox } from '@/components/B2bConfirmCheckbox'
import { EmailConsentCheckbox } from '@/components/EmailConsentCheckbox'
import { OfferteStepBar } from '@/components/OfferteStepBar'
import { b2bQuoteRequiredText, KVK_FIELD_LABEL, normalizeKvk } from '@/lib/b2bConfirmation'
import { CALLBACK_WINDOWS, type CallbackWindow } from '@/lib/callbackRequest'
import { publicString } from '@/lib/publicEnv'
import { turnstileHeaderRecord } from '@/lib/turnstileHeaders'
import { formAckSchema, readJsonResponse } from '@/lib/json'
import { logCaught } from '@/lib/logCaught'
import { configuratorTierToOfferteSubscription, parseConfiguratorParams } from '@/lib/pricingConfigurator'
import { Button } from '@rinsly-com/ui/button'
import { Checkbox } from '@rinsly-com/ui/checkbox'
import { Field } from '@rinsly-com/ui/field'
import { Input } from '@rinsly-com/ui/input'

type Status = 'idle' | 'submitting' | 'success' | 'error'

/** Which of the two audiences is filling this in. Chosen on the first step. */
type Audience = '' | 'client' | 'partner'

type Data = {
  // Shared
  bedrijf: string
  naam: string
  email: string
  bericht: string
  // Client path
  subscription: string
  additions: string[]
  additionsOther: string
  callbackRequested: boolean
  callbackPhone: string
  callbackWindow: CallbackWindow
  // Partner path
  domein: string
  telefoon: string
  bouwtZelf: boolean
  verkooptHosting: boolean
  emailConsent: boolean
  b2bConfirmed: boolean
  kvkNummer: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// On the dynamic accp site this is same-origin (empty base). On the static prod
// site (rinsly.com) there is no API, so the build inlines the accp origin here
// (NEXT_PUBLIC_API_URL) and the form posts cross-origin to accp (CORS-allowed).
const API_BASE = publicString(process.env.NEXT_PUBLIC_API_URL).replace(/\/+$/, '')

const COPY = {
  nl: {
    // C-01 (plan 003, Lawyer X8): u-form, no "geen enkele overbodige".
    who: 'Waarvoor neemt u contact op?',
    clientCard: 'Ik wil een website',
    clientCardSub: 'Een bedrijf dat een site wil laten bouwen en hosten.',
    partnerCard: 'Ik ben een ontwerpstudio',
    partnerCardSub: 'Ik ontwerp websites en wil ze door Rinsly laten bouwen en hosten.',
    stepsClient: ['Wie', 'Gegevens', 'Abonnement', 'Wensen', 'Verzenden'],
    stepsPartner: ['Wie', 'Studio', 'Werkwijze', 'Verzenden'],
    bedrijf: 'Bedrijf',
    studio: 'Naam van je studio',
    naam: 'Contactpersoon',
    email: 'E-mail',
    telefoon: 'Telefoon (optioneel)',
    callbackToggle: 'Bel mij terug',
    callbackPhone: 'Telefoonnummer (optioneel)',
    callbackWindowLabel: 'Voorkeurstijd (optioneel)',
    callbackWindows: {
      any: 'Geen voorkeur',
      morning: 'Ochtend (09:00–12:00)',
      afternoon: 'Middag (13:00–17:00)',
    },
    callbackSummary: 'Terugbelverzoek',
    domein: 'Je eigen website',
    additionsHint: 'Wat wilt u nog meer? (optioneel)',
    other: 'Anders, namelijk…',
    bericht: 'Aanvullende toelichting (optioneel)',
    partnerBericht: 'Waar werk je aan, en wat wil je weten? (optioneel)',
    qualHint: 'Twee vragen die bepalen of dit voor jou werkt. Eerlijk antwoorden helpt jou het meest.',
    bouwtZelf: 'We bouwen onze websites zelf',
    verkooptHosting: 'We verkopen zelf al hosting',
    buildWarn:
      'Dan is dit misschien niets voor je, en dat zeggen we liever nu. Dit werkt als bouwen het deel is dat je week opeet en niet betaalt zoals ontwerpen betaalt. Bouw je graag, blijf dan bouwen: je mag het gesprek natuurlijk nog steeds aangaan.',
    hostingWarn:
      'Verkoop je al hosting, dan levert ons programma je waarschijnlijk weinig op. Stuur het gerust toch in, dan kijken we ernaar.',
    back: 'Terug',
    next: 'Volgende',
    submit: 'Aanvraag versturen',
    sending: 'Versturen…',
    summary: 'Controleer uw aanvraag',
    none: 'Geen',
    yes: 'Ja',
    no: 'Nee',
    success: 'Bedankt! We hebben uw aanvraag ontvangen en nemen zo snel mogelijk contact met u op.',
    partnerSuccess: 'Bedankt! We hebben je aanmelding ontvangen en nemen snel contact op: meestal binnen een paar werkdagen.',
    error: 'Er ging iets mis. Probeer het later opnieuw of mail ons direct.',
  },
  en: {
    who: 'What are you contacting us about?',
    clientCard: 'I want a website',
    clientCardSub: 'A business looking to have a site built and hosted.',
    partnerCard: 'I’m a design studio',
    partnerCardSub: 'I design websites and want Rinsly to build and host them.',
    stepsClient: ['Who', 'Details', 'Subscription', 'Needs', 'Confirm'],
    stepsPartner: ['Who', 'Studio', 'How you work', 'Confirm'],
    bedrijf: 'Company',
    studio: 'Your studio’s name',
    naam: 'Contact person',
    email: 'Email',
    telefoon: 'Phone (optional)',
    callbackToggle: 'Request a callback',
    callbackPhone: 'Phone number (optional)',
    callbackWindowLabel: 'Preferred time (optional)',
    callbackWindows: {
      any: 'No preference',
      morning: 'Morning (09:00–12:00)',
      afternoon: 'Afternoon (13:00–17:00)',
    },
    callbackSummary: 'Callback request',
    domein: 'Your own website',
    additionsHint: 'Anything else you need? (optional)',
    other: 'Other, namely…',
    bericht: 'Additional notes (optional)',
    partnerBericht: 'What are you working on, and what would you like to know? (optional)',
    qualHint: 'Two questions that decide whether this works for you. Answering honestly helps you most.',
    bouwtZelf: 'We build our websites ourselves',
    verkooptHosting: 'We already sell hosting',
    buildWarn:
      'Then this may not be for you, and we’d rather say so now. It works when building is the part that eats your week and doesn’t pay like design does. If you like building, keep building: you’re still welcome to talk, of course.',
    hostingWarn:
      'If you already sell hosting, our programme probably has little to offer you. Send it anyway and we’ll take a look.',
    back: 'Back',
    next: 'Next',
    submit: 'Send request',
    sending: 'Sending…',
    summary: 'Check your request',
    none: 'None',
    yes: 'Yes',
    no: 'No',
    success: 'Thanks! We’ve received your request and will get back to you as soon as possible.',
    partnerSuccess: 'Thanks! We’ve received your application and will be in touch soon: usually within a few working days.',
    error: 'Something went wrong. Please try again later or email us directly.',
  },
} as const

// The `value`s are the stored Offertes enum and stay as they are; only the labels
// track the tier names. `partner` is displayed as **Growth** — "Partner" now means
// a design studio, never a subscription tier. Renaming the stored value needs a
// migration; see FACILITATOR-MIGRATION.md in the repo root.
const CONTRACT36_NOTE: Record<Locale, string> = {
  nl: 'Voorkeur: 36-maandencontract (€0 Rinsly-bouw)',
  en: 'Preference: 36-month hosting term (€0 Rinsly build)',
}

const SUBSCRIPTIONS = [
  // Pricelist v2 (Yaron, 9 Dec 2026): One-pager added, Managed (`beheerd`) no longer offered,
  // Care recommended, Op maat without a price.
  { value: 'onepager', nl: 'One-pager', en: 'One-pager', price: '€19,95 / mnd', priceEn: '€19.95 / mo', recommended: false },
  { value: 'care', nl: 'Care', en: 'Care', price: '€39,95 / mnd', priceEn: '€39.95 / mo', recommended: true },
  { value: 'partner', nl: 'Growth', en: 'Growth', price: '€99,95 / mnd', priceEn: '€99.95 / mo', recommended: false },
  // C-02: "Weet ik nog niet" lets a visitor go on without choosing. Op maat has no price (v2).
  { value: 'opmaat', nl: 'Op maat', en: 'Custom', price: '', priceEn: '', recommended: false },
  { value: 'onbekend', nl: 'Weet ik nog niet', en: 'Not sure yet', price: '', priceEn: '', recommended: false },
] as const

const ADDITIONS = [
  { value: 'localization', nl: 'Meertaligheid', en: 'Localization' },
  // C-02: labels only; the stored values stay. Email routing is offered (Yaron, 27 Nov).
  { value: 'email', nl: 'E-mailroutering op eigen domein', en: 'Email routing on your own domain' },
  { value: 'design', nl: 'Ik zoek nog een ontwerper', en: 'I still need a designer' },
  { value: 'seo', nl: 'SEO & vindbaarheid', en: 'SEO' },
  { value: 'content', nl: 'Content & teksten', en: 'Content & copy' },
  { value: 'other', nl: 'Anders', en: 'Other' },
] as const

const inputClass =
  'w-full rounded-lg border border-hair bg-paper px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent'

// Base UI has no Textarea part; Field.Control renders one.
const Textarea = (props: React.ComponentProps<'textarea'>) => <Field.Control render={<textarea />} {...(props as object)} />

/** Placeholder stays the visible label. The sr-only label keeps `for` wired to an explicit id. */
function TextField({
  id,
  label,
  value,
  onValue,
  type = 'text',
  autoComplete,
}: {
  id: string
  label: string
  value: string
  onValue: (value: string) => void
  type?: string
  /** C-04: browser autofill hint (`organization`, `name`, `email`, `tel`, `url`). */
  autoComplete?: string
}) {
  return (
    <Field.Root>
      <Field.Label className="sr-only">{label}</Field.Label>
      <Input
        id={id}
        type={type}
        {...(autoComplete ? { autoComplete } : {})}
        value={value}
        onChange={(e) => { onValue(e.target.value); }}
        placeholder={label}
        className={inputClass}
      />
    </Field.Root>
  )
}

function NoteField({
  id,
  label,
  value,
  onValue,
}: {
  id: string
  label: string
  value: string
  onValue: (value: string) => void
}) {
  return (
    <Field.Root>
      <Field.Label className="sr-only">{label}</Field.Label>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => { onValue(e.target.value); }}
        rows={3}
        placeholder={label}
        className={`${inputClass} block resize-y`}
      />
    </Field.Root>
  )
}

const EMPTY: Data = {
  bedrijf: '',
  naam: '',
  email: '',
  bericht: '',
  subscription: '',
  additions: [],
  additionsOther: '',
  callbackRequested: false,
  callbackPhone: '',
  callbackWindow: 'any',
  domein: '',
  telefoon: '',
  bouwtZelf: false,
  verkooptHosting: false,
  emailConsent: false,
  b2bConfirmed: false,
  kvkNummer: '',
}

/**
 * The contact wizard, for both audiences.
 *
 * Step 0 asks which one you are, and the rest of the form follows from that:
 *
 *   client  → subscription + wishes  → POST /api/offerte          (Offertes)
 *   partner → studio + qualification → POST /api/partner-interesse (PartnerAanvragen)
 *
 * The partner branch cannot use `/api/partner-aanvraag`: that one is token-gated
 * on purpose, because it is the configurator a *recruited* studio fills in from a
 * signed invite link. A studio arriving here has no token, hence the separate
 * public endpoint.
 */
export function OfferteForm({
  locale,
  kvkCollectionEnabled = false,
}: {
  locale: Locale
  kvkCollectionEnabled?: boolean
}) {
  const c = COPY[locale]
  const [audience, setAudience] = useState<Audience>('')
  const [step, setStep] = useState(0)
  const [data, setData] = useState<Data>(EMPTY)
  const [status, setStatus] = useState<Status>('idle')
  const [trap, setTrap] = useState('')
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [quoteBlocked, setQuoteBlocked] = useState(false)
  const turnstileRef = useRef<TurnstileHandle | null>(null)

  const isPartner = audience === 'partner'
  const steps = isPartner ? c.stepsPartner : c.stepsClient
  const lastStep = audience === '' ? 0 : steps.length - 1

  const set = <K extends keyof Data>(key: K, value: Data[K]) => { setData((d) => ({ ...d, [key]: value })); }

  const toggleAddition = (value: string) => { setData((d) => ({
      ...d,
      additions: d.additions.includes(value)
        ? d.additions.filter((v) => v !== value)
        : [...d.additions, value],
    })); }

  /** Picking an audience is itself the first step's answer, so advance with it. */
  const choose = (next: Audience) => {
    setAudience(next)
    if (next !== 'client') {
      setData((prev) => (prev.bericht === CONTRACT36_NOTE[locale] ? { ...prev, bericht: '' } : prev))
    }
    if (next === 'client' && typeof window !== 'undefined') {
      const parsed = parseConfiguratorParams(new URLSearchParams(window.location.search))
      if (parsed.tier || parsed.designMode || parsed.buildPaymentMode) {
        setData((prev) => {
          const nextSubscription =
            !prev.subscription && parsed.tier
              ? configuratorTierToOfferteSubscription(parsed.tier)
              : prev.subscription
          const nextAdditions =
            parsed.designMode === 'partner' && !prev.additions.includes('design')
              ? [...prev.additions, 'design']
              : prev.additions
          const buildNote = parsed.buildPaymentMode === 'contract36' ? CONTRACT36_NOTE[locale] : ''
          const nextBericht = !prev.bericht && buildNote ? buildNote : prev.bericht
          return {
            ...prev,
            subscription: nextSubscription,
            additions: nextAdditions,
            bericht: nextBericht,
          }
        })
      }
    }
    setStep(1)
  }

  const stepValid = (s: number): boolean => {
    if (s === 0) return audience !== ''
    if (isPartner) {
      if (s === 1) {
        return data.bedrijf.trim() !== '' && EMAIL_RE.test(data.email) && data.domein.trim() !== ''
      }
      return true
    }
    if (s === 1) return data.bedrijf.trim() !== '' && data.naam.trim() !== '' && EMAIL_RE.test(data.email)
    if (s === 2) return data.subscription !== ''
    return true
  }

  const subLabel = (value: string) => {
    const sub = SUBSCRIPTIONS.find((s) => s.value === value)
    return sub ? (locale === 'nl' ? sub.nl : sub.en) : value
  }
  const addLabel = (value: string) => {
    const add = ADDITIONS.find((a) => a.value === value)
    return add ? (locale === 'nl' ? add.nl : add.en) : value
  }
  const yn = (v: boolean) => (v ? c.yes : c.no)
  const quoteReady =
    isPartner || (data.b2bConfirmed && (!kvkCollectionEnabled || normalizeKvk(data.kvkNummer) !== null))
  const showQuoteRequired =
    audience === 'client' && step === lastStep && (!quoteReady || quoteBlocked)

  async function submit() {
    if (status === 'submitting') return
    if (!isPartner && !quoteReady) {
      setQuoteBlocked(false)
      return
    }
    setStatus('submitting')
    const tokenToSend = turnstileToken
    setTurnstileToken(null)

    const url = isPartner ? '/api/partner-interesse' : '/api/offerte'
    const payload = isPartner
      ? {
          honeypot: trap,
          bedrijfsnaam: data.bedrijf,
          contactpersoon: data.naam,
          email: data.email,
          telefoon: data.telefoon,
          domein: data.domein,
          bouwtZelf: data.bouwtZelf,
          verkooptHosting: data.verkooptHosting,
          opmerking: data.bericht,
        }
      : {
          website: trap,
          bedrijf: data.bedrijf,
          naam: data.naam,
          email: data.email,
          subscription: data.subscription,
          additions: data.additions,
          additionsOther: data.additionsOther,
          bericht: data.bericht,
          callbackRequested: data.callbackRequested,
          ...(data.callbackRequested
            ? {
                callbackPhone: data.callbackPhone,
                callbackWindow: data.callbackWindow,
              }
            : {}),
          emailConsent: data.emailConsent,
          b2bConfirmed: data.b2bConfirmed,
          ...(kvkCollectionEnabled ? { kvkNummer: data.kvkNummer } : {}),
          locale,
        }

    try {
      const res = await fetch(`${API_BASE}${url}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...turnstileHeaderRecord(tokenToSend),
        },
        body: JSON.stringify(payload),
      })
      const parsed = formAckSchema.safeParse(await readJsonResponse(res, '[offerte] response was not JSON'))
      if (!parsed.success) logCaught('[offerte] response failed validation', parsed.error)
      const accepted = res.ok && parsed.success && parsed.data.ok
      if (accepted) {
        setQuoteBlocked(false)
        setStatus('success')
      } else if (!isPartner && parsed.success && parsed.data.error === 'b2b') {
        setQuoteBlocked(true)
        setStatus('error')
      } else {
        setQuoteBlocked(false)
        setStatus('error')
      }
    } catch (err) {
      logCaught('[offerte] submit failed', err)
      setQuoteBlocked(false)
      setStatus('error')
    } finally {
      turnstileRef.current?.reset()
    }
  }

  if (status === 'success') {
    return (
      <div className="shadow-card flex min-h-[420px] flex-col items-center justify-center gap-4 rounded-2xl border border-good/40 bg-card p-8 text-center">
        <span className="rinsly-check-circle mx-auto flex size-16 items-center justify-center rounded-full bg-good text-white">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
        <p className="max-w-sm text-sm text-ink">{isPartner ? c.partnerSuccess : c.success}</p>
      </div>
    )
  }

  return (
    <div className="shadow-card rounded-2xl border border-hair bg-card p-6">
      <OfferteStepBar steps={steps} currentStep={step} />

      {/* Honeypot. Sent as `website` for the client path and `honeypot` for the
          partner path, because on the partner form a website is a real answer. */}
      <input
        type="text"
        value={trap}
        onChange={(e) => { setTrap(e.target.value); }}
        name="contact-extra"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      {/* Step 1: who are you */}
      {step === 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold text-ink">{c.who}</p>
          {(
            [
              { key: 'partner', title: c.partnerCard, sub: c.partnerCardSub },
              { key: 'client', title: c.clientCard, sub: c.clientCardSub },
            ] as const
          ).map((option) => (
            <Button
              key={option.key}
              type="button"
              onClick={() => { choose(option.key); }}
              className="flex flex-col gap-1 rounded-xl border border-hair px-4 py-3.5 text-left transition-colors hover:border-accent/60 hover:bg-accent-soft"
            >
              <span className="text-sm font-semibold text-ink">{option.title}</span>
              <span className="text-xs text-muted">{option.sub}</span>
            </Button>
          ))}
        </div>
      )}

      {/* ---------------------------- partner path ---------------------------- */}

      {isPartner && step === 1 && (
        <div className="flex flex-col gap-3">
          <TextField id="offerte-studio" label={c.studio} value={data.bedrijf} onValue={(v) => { set('bedrijf', v); }} autoComplete="organization" />
          <TextField id="offerte-domein" label={c.domein} value={data.domein} onValue={(v) => { set('domein', v); }} type="url" autoComplete="url" />
          <TextField id="offerte-partner-naam" label={c.naam} value={data.naam} onValue={(v) => { set('naam', v); }} autoComplete="name" />
          <TextField
            id="offerte-partner-email"
            label={c.email}
            value={data.email}
            onValue={(v) => { set('email', v); }}
            type="email"
            autoComplete="email"
          />
          <TextField
            id="offerte-partner-telefoon"
            label={c.telefoon}
            value={data.telefoon}
            onValue={(v) => { set('telefoon', v); }}
            type="tel"
            autoComplete="tel"
          />
        </div>
      )}

      {isPartner && step === 2 && (
        <div className="flex flex-col gap-2.5">
          <p className="text-sm text-muted">{c.qualHint}</p>
          <Check
            id="offerte-bouwt"
            label={c.bouwtZelf}
            checked={data.bouwtZelf}
            onChange={(v) => { set('bouwtZelf', v); }}
          />
          {data.bouwtZelf && <Warn text={c.buildWarn} />}
          <Check
            id="offerte-hosting"
            label={c.verkooptHosting}
            checked={data.verkooptHosting}
            onChange={(v) => { set('verkooptHosting', v); }}
          />
          {data.verkooptHosting && <Warn text={c.hostingWarn} />}
        </div>
      )}

      {isPartner && step === 3 && (
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold text-ink">{c.summary}</p>
          <dl className="flex flex-col gap-2 rounded-xl border border-hair bg-paper p-4 text-sm">
            <Row label={c.studio} value={data.bedrijf} />
            <Row label={c.domein} value={data.domein} />
            <Row label={c.naam} value={data.naam} />
            <Row label={c.email} value={data.email} />
            <Row label={c.bouwtZelf} value={yn(data.bouwtZelf)} />
            <Row label={c.verkooptHosting} value={yn(data.verkooptHosting)} />
          </dl>
          <NoteField
            id="offerte-partner-bericht"
            label={c.partnerBericht}
            value={data.bericht}
            onValue={(v) => { set('bericht', v); }}
          />
          {status === 'error' && <p className="text-sm text-red-600">{c.error}</p>}
        </div>
      )}

      {/* ---------------------------- client path ----------------------------- */}

      {!isPartner && step === 1 && (
        <div className="flex flex-col gap-3">
          <TextField id="offerte-bedrijf" label={c.bedrijf} value={data.bedrijf} onValue={(v) => { set('bedrijf', v); }} autoComplete="organization" />
          <TextField id="offerte-naam" label={c.naam} value={data.naam} onValue={(v) => { set('naam', v); }} autoComplete="name" />
          <TextField
            id="offerte-email"
            label={c.email}
            value={data.email}
            onValue={(v) => { set('email', v); }}
            type="email"
            autoComplete="email"
          />
          <Check
            id="offerte-callback"
            label={c.callbackToggle}
            checked={data.callbackRequested}
            onChange={(checked) => { set('callbackRequested', checked); }}
          />
          {data.callbackRequested && (
            <div className="flex flex-col gap-3 rounded-xl border border-hair bg-paper p-3.5">
              <TextField
                id="offerte-callback-phone"
                label={c.callbackPhone}
                value={data.callbackPhone}
                onValue={(v) => { set('callbackPhone', v); }}
                type="tel"
                autoComplete="tel"
              />
              <label htmlFor="offerte-callback-window" className="flex flex-col gap-1 text-xs font-medium text-muted">
                <span>{c.callbackWindowLabel}</span>
                <select
                  id="offerte-callback-window"
                  value={data.callbackWindow}
                  onChange={(e) => {
                    const next = CALLBACK_WINDOWS.find((w) => w === e.target.value)
                    if (next) set('callbackWindow', next)
                  }}
                  className={inputClass}
                >
                  {CALLBACK_WINDOWS.map((w) => (
                    <option key={w} value={w}>
                      {c.callbackWindows[w]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>
      )}

      {!isPartner && step === 2 && (
        <div className="flex flex-col gap-2.5">
          {SUBSCRIPTIONS.map((s) => {
            const selected = data.subscription === s.value
            return (
              <Button
                key={s.value}
                type="button"
                onClick={() => { set('subscription', s.value); }}
                className={[
                  'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
                  selected ? 'border-accent bg-accent-soft' : 'border-hair hover:border-accent/50',
                ].join(' ')}
              >
                <span className="flex flex-col">
                  <span className="text-sm font-semibold text-ink">
                    {locale === 'nl' ? s.nl : s.en}
                    {s.recommended && (
                      <span className="ml-2 rounded-pill bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
                        {locale === 'nl' ? 'Aanbevolen' : 'Recommended'}
                      </span>
                    )}
                  </span>
                  {(locale === 'nl' ? s.price : s.priceEn) && (
                    <span className="text-xs text-muted">{locale === 'nl' ? s.price : s.priceEn}</span>
                  )}
                </span>
                <span
                  className={[
                    'flex size-5 shrink-0 items-center justify-center rounded-full border',
                    selected ? 'border-accent bg-accent text-white' : 'border-hair',
                  ].join(' ')}
                >
                  {selected ? '✓' : ''}
                </span>
              </Button>
            )
          })}
        </div>
      )}

      {!isPartner && step === 3 && (
        <div className="flex flex-col gap-2.5">
          <p className="text-sm text-muted">{c.additionsHint}</p>
          {ADDITIONS.map((a) => (
            <Check
              key={a.value}
              id={`offerte-add-${a.value}`}
              label={locale === 'nl' ? a.nl : a.en}
              checked={data.additions.includes(a.value)}
              onChange={() => { toggleAddition(a.value); }}
            />
          ))}
          {data.additions.includes('other') && (
            <TextField
              id="offerte-other"
              label={c.other}
              value={data.additionsOther}
              onValue={(v) => { set('additionsOther', v); }}
            />
          )}

        </div>
      )}

      {!isPartner && step === 4 && (
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold text-ink">{c.summary}</p>
          <dl className="flex flex-col gap-2 rounded-xl border border-hair bg-paper p-4 text-sm">
            <Row label={c.bedrijf} value={data.bedrijf} />
            <Row label={c.naam} value={data.naam} />
            <Row label={c.email} value={data.email} />
            {data.callbackRequested && (
              <Row
                label={c.callbackSummary}
                value={[
                  data.callbackPhone.trim() || c.yes,
                  c.callbackWindows[data.callbackWindow],
                ].join(' · ')}
              />
            )}
            <Row label={steps[2]} value={subLabel(data.subscription)} />
            <Row
              label={steps[3]}
              value={
                data.additions
                  .map((v) =>
                    v === 'other' && data.additionsOther ? data.additionsOther : addLabel(v),
                  )
                  .join(', ') || c.none
              }
            />
          </dl>
          <NoteField id="offerte-bericht" label={c.bericht} value={data.bericht} onValue={(v) => { set('bericht', v); }} />
          {kvkCollectionEnabled ? (
            <TextField
              id="offerte-kvk"
              label={KVK_FIELD_LABEL[locale]}
              value={data.kvkNummer}
              onValue={(v) => { set('kvkNummer', v); }}
            />
          ) : null}
          <B2bConfirmCheckbox
            id="offerte-b2b"
            locale={locale}
            checked={data.b2bConfirmed}
            onCheckedChange={(b2bConfirmed) => { set('b2bConfirmed', b2bConfirmed); }}
          />
          <EmailConsentCheckbox
            id="offerte-email-consent"
            locale={locale}
            checked={data.emailConsent}
            onCheckedChange={(emailConsent) => { set('emailConsent', emailConsent); }}
          />
          {status === 'error' && !showQuoteRequired && (
            <p className="text-sm text-red-600">{c.error}</p>
          )}
        </div>
      )}

      {/* Bot check on the last step, in its own full-width row so the 300px
          widget never squeezes into the button row or overflows the card. */}
      {step !== 0 && step === lastStep && (
        <div className="mt-6 flex min-w-0 justify-center overflow-hidden">
          <Turnstile
            className="max-w-full [&_iframe]:max-w-full"
            action={isPartner ? 'partner-interesse' : 'offerte'}
            locale={locale}
            onToken={setTurnstileToken}
            onReady={(h) => {
              turnstileRef.current = h
            }}
          />
        </div>
      )}

      {showQuoteRequired && (
        <p className="mt-4 text-sm text-ink" role="status">
          {b2bQuoteRequiredText(locale, kvkCollectionEnabled)}
        </p>
      )}

      {/* Navigation. Step 0 has no Next: choosing an audience advances it. */}
      <div className="mt-6 flex items-center justify-between gap-3">
        <Button
          type="button"
          onClick={() => {
            if (step === 1) setAudience('')
            setStep((s) => Math.max(0, s - 1))
          }}
          disabled={step === 0}
          className="rounded-pill px-4 py-2.5 text-sm font-semibold text-muted transition-colors hover:text-ink disabled:invisible"
        >
          {c.back}
        </Button>
        {step === 0 ? (
          <span />
        ) : step < lastStep ? (
          <Button
            type="button"
            onClick={() => {
              if (stepValid(step)) setStep((s) => s + 1)
            }}
            disabled={!stepValid(step)}
            className="rounded-pill bg-accent px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {c.next}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => {
              void submit()
            }}
            disabled={
              status === 'submitting' ||
              (Boolean(publicString(process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY)) && !turnstileToken)
            }
            className="rounded-pill bg-accent px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {status === 'submitting' ? c.sending : c.submit}
          </Button>
        )}
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium text-ink">{value}</dd>
    </div>
  )
}

/** A checkbox styled as a card row, with an optional explanatory line. */
function Check({
  id,
  label,
  checked,
  onChange,
  hint,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  hint?: string
}) {
  const hintId = hint ? `${id}-hint` : undefined
  return (
    <Field.Root>
      <Field.Label
        className={[
          'flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm transition-colors',
          checked ? 'border-accent bg-accent-soft' : 'border-hair hover:border-accent/50',
        ].join(' ')}
      >
        <Checkbox.Root
          id={id}
          // Keep the native button. `nativeButton={false}` puts the id on the hidden
          // input, and the visible control's generated id no longer matches the label.
          nativeButton
          checked={checked}
          onCheckedChange={onChange}
          render={<button type="button" />}
          aria-describedby={hintId}
          className={[
            'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border p-0 transition-all',
            checked ? 'border-accent bg-accent text-white' : 'border-hair bg-paper text-transparent',
          ].join(' ')}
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
        <span className="flex flex-col gap-0.5">
          <span className="text-ink">{label}</span>
          {hint ? (
            <Field.Description id={hintId} className="m-0 text-xs text-muted">
              {hint}
            </Field.Description>
          ) : null}
        </span>
      </Field.Label>
    </Field.Root>
  )
}

/** An honest heads-up when an answer makes the partnership a poor fit. */
function Warn({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-hair bg-paper px-4 py-3 text-xs leading-relaxed text-muted">
      {text}
    </p>
  )
}
