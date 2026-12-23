import type { Metadata } from 'next'

import type { ModulesLocale, PaymentProvider, QuoteScope } from '@/lib/modulesDemo'
import { siteConfig } from '@/site.config'

export interface ModulesCopy {
  meta: {
    title: string
    description: string
    ogLocale: string
    breadcrumbName: string
  }
  hero: {
    eyebrow: string
    heading: string
    intro: string
    note: string
    jumpLinks: readonly { id: string; label: string }[]
  }
  booking: {
    id: string
    eyebrow: string
    title: string
    intro: string
    regionLabel: string
    modeLabel: string
    modes: {
      direct: string
      sandboxed: string
    }
    urlLabel: string
    urlPlaceholder: string
    presetsLabel: string
    presets: readonly { label: string; url: string }[]
    statusValidPrefix: string
    statusBlockedPrefix: string
    reasons: {
      empty: string
      malformed: string
      unsafeProtocol: string
      missingHost: string
    }
    providerNames: {
      cal: string
      calendly: string
      otherHttps: string
    }
    directPreviewTitle: string
    directPreviewBody: string
    directPreviewButton: string
    directPreviewSimulatedNote: string
    sandboxPreviewTitle: string
    sandboxPreviewBody: string
    sandboxBadge: string
    zeroPhiTitle: string
    zeroPhiBody: string
  }
  calculator: {
    id: string
    eyebrow: string
    title: string
    intro: string
    regionLabel: string
    stepPrefix: string
    steps: readonly [string, string, string]
    demoNotice: string
    scopeLegend: string
    scopes: Record<QuoteScope, { label: string; detail: string }>
    extraPagesLabel: string
    extraPagesHint: string
    visitorsLabel: string
    visitorsHint: string
    optionsLegend: string
    options: {
      multilingual: { label: string; detail: string }
      bookingModule: { label: string; detail: string }
      analyticsSetup: { label: string; detail: string }
    }
    summaryTitle: string
    summaryOneTimeLabel: string
    summaryCareLabel: string
    summaryLeadsLabel: string
    summaryTimelineLabel: string
    weeksUnit: string
    perMonth: string
    backButton: string
    nextButton: string
    resetButton: string
  }
  payments: {
    id: string
    eyebrow: string
    title: string
    intro: string
    regionLabel: string
    securityBadges: readonly string[]
    cards: readonly {
      provider: PaymentProvider
      name: string
      hostRule: string
      summary: string
      demoUrl: string
      sampleItem: string
      samplePrice: string
    }[]
    previewButton: string
    testerLabel: string
    testerPlaceholder: string
    testerPresets: readonly { label: string; url: string }[]
    validBadge: string
    blockedBadge: string
    reasons: {
      empty: string
      malformed: string
      unsafeProtocol: string
      hostNotAllowed: string
    }
    handoffTitle: string
    handoffBody: string
    handoffDestinationLabel: string
    handoffCloseButton: string
  }
  consent: {
    id: string
    eyebrow: string
    title: string
    intro: string
    regionLabel: string
    hubspotCardTitle: string
    hubspotCardIntro: string
    requestsLabel: string
    zeroRequestsText: string
    grantedStatusText: string
    deniedStatusText: string
    allowButton: string
    resetButton: string
    simulatedLoadedTitle: string
    simulatedLoadedBody: string
    placeholderBody: string
    plausibleCardTitle: string
    plausibleCardIntro: string
    plausibleBadges: readonly string[]
    plausibleDemoHeading: string
    plausibleRows: readonly { page: string; visitors: string }[]
    plausibleDemoNote: string
  }
  cta: {
    eyebrow: string
    title: string
    body: string
    buttonLabel: string
    href: string
  }
}

export const MODULES_COPY: Record<ModulesLocale, ModulesCopy> = {
  nl: {
    meta: {
      title: 'Interactieve modules voor je website · Rinsly',
      description:
        'Test vier opt-in Rinsly-modules live: Zero-PHI boekingswrapper, offerterekenmodule, Stripe/Mollie/Shopify betaallinks en toestemmingsvriendelijke embeds.',
      ogLocale: 'nl_NL',
      breadcrumbName: 'Modules',
    },
    hero: {
      eyebrow: 'Opt-in modules',
      heading: 'Klaar-voor-gebruik modules, zonder rommel in je site',
      intro:
        'Heb je een afsprakenmodule, prijscalculator, betaallink of analytics nodig? Je schakelt alleen in wat je echt gebruikt. Probeer alle vier de modules hieronder zelf uit.',
      note: 'Alles op deze pagina draait veilig in je browser. Er worden geen externe scripts geladen en geen echte betalingen of aanvragen verstuurd.',
      jumpLinks: [
        { id: 'module-booking', label: '1. Zero-PHI boeking' },
        { id: 'module-calculator', label: '2. Offertecalculator' },
        { id: 'module-payments', label: '3. Betaallinks' },
        { id: 'module-consent', label: '4. HubSpot & Plausible' },
      ],
    },
    booking: {
      id: 'module-booking',
      eyebrow: 'Module 1',
      title: 'Zero-PHI boekings- en intakewrapper',
      intro:
        'Laat bezoekers een afspraak plannen via Cal.com of Calendly zonder gevoelige gegevens via jouw eigen website te sturen.',
      regionLabel: 'Zero-PHI boekingswrapper demo',
      modeLabel: 'Weergavemodus',
      modes: {
        direct: 'Directe externe link',
        sandboxed: 'Gesandboxte preview',
      },
      urlLabel: 'Boekings-URL testen',
      urlPlaceholder: 'https://cal.com/praktijk/intake',
      presetsLabel: 'Probeer een voorbeeld:',
      presets: [
        { label: 'Cal.com (veilig)', url: 'https://cal.com/praktijk-voorbeeld/intake' },
        { label: 'Calendly (veilig)', url: 'https://calendly.com/studio-voorbeeld/kennismaking' },
        { label: 'javascript: (geblokkeerd)', url: 'javascript:alert(1)' },
        { label: 'http: (geblokkeerd)', url: 'http://onveilig.example/intake' },
      ],
      statusValidPrefix: 'Geaccepteerd',
      statusBlockedPrefix: 'Geblokkeerd',
      reasons: {
        empty: 'Vul een HTTPS-adres in om te controleren.',
        malformed: 'Dit is geen geldig webadres (of het bevat inloggegevens in de URL).',
        unsafeProtocol: 'Alleen HTTPS-adressen zijn toegestaan. Onveilige protocollen worden geweigerd.',
        missingHost: 'Het adres mist een geldig domein.',
      },
      providerNames: {
        cal: 'Cal.com',
        calendly: 'Calendly',
        otherHttps: 'Externe HTTPS-planner',
      },
      directPreviewTitle: 'Directe overdracht naar je planner',
      directPreviewBody:
        'De knop opent de geverifieerde HTTPS-planner in een nieuw tabblad met rel="noopener noreferrer". Jouw website verwerkt geen intake-antwoorden.',
      directPreviewButton: 'Plan een intake (veilige demo)',
      directPreviewSimulatedNote:
        'Demo-actie: in productie opent deze knop de gevalideerde HTTPS-planner in een nieuw tabblad.',
      sandboxPreviewTitle: 'Gesandboxte preview-weergave',
      sandboxPreviewBody:
        'Wanneer je kiest voor een ingesloten weergave, krijgt het frame strikte sandbox-beperkingen en wordt de URL vooraf gevalideerd.',
      sandboxBadge: 'sandbox="allow-scripts allow-forms allow-same-origin" · referrerPolicy="no-referrer"',
      zeroPhiTitle: 'Zero-PHI privacygarantie',
      zeroPhiBody:
        'Er komen nooit patiënt- of medische gegevens op Rinsly-servers terecht. De bezoeker vult gevoelige intake-informatie rechtstreeks in bij de gekozen boekingsprovider.',
    },
    calculator: {
      id: 'module-calculator',
      eyebrow: 'Module 2',
      title: 'Meertraps offerte- en ROI-calculator',
      intro:
        'Geef bezoekers in drie korte stappen direct een richtprijs, zonder een logge formulierenplugin of externe scriptbundel.',
      regionLabel: 'Offerte- en ROI-calculator demo',
      stepPrefix: 'Stap',
      steps: ['1. Scope', '2. Opties', '3. Overzicht'],
      demoNotice: 'Voorbeeldwaarden voor deze demo — alle bedragen en opties passen we aan op jouw aanbod.',
      scopeLegend: 'Wat voor website wil je laten bouwen?',
      scopes: {
        'one-pager': {
          label: 'One-pager',
          detail: 'Compacte landingspagina met duidelijke structuur en snelle laadtijd.',
        },
        'company-site': {
          label: 'Bedrijfswebsite',
          detail: 'Meerdere pagina’s voor diensten, cases en contact.',
        },
        'custom-app': {
          label: 'Maatwerk webapplicatie',
          detail: 'Uitgebreide functionaliteit, koppelingen of klantportaal.',
        },
      },
      extraPagesLabel: 'Extra pagina’s (0 tot 20)',
      extraPagesHint: 'Waarden buiten 0–20 worden automatisch veilig begrensd.',
      visitorsLabel: 'Geschatte maandelijkse bezoekers (100 tot 100.000)',
      visitorsHint: 'Gebruikt voor de indicatieve aanvraag-inschatting in stap 3.',
      optionsLegend: 'Kies extra opties',
      options: {
        multilingual: {
          label: 'Meertalig (NL + EN)',
          detail: 'Gescheiden taalroutes met nette hreflang-tags.',
        },
        bookingModule: {
          label: 'Boekingsmodule',
          detail: 'Direct afspraken plannen via je eigen planner.',
        },
        analyticsSetup: {
          label: 'Privacyvriendelijke analytics',
          detail: 'Inzicht in verkeer en conversies zonder cookiemelding.',
        },
      },
      summaryTitle: 'Indicatieve schatting (voorbeeld)',
      summaryOneTimeLabel: 'Eenmalige bouw (bandbreedte)',
      summaryCareLabel: 'Beheer & hosting vanaf',
      summaryLeadsLabel: 'Indicatief aantal aanvragen per maand',
      summaryTimelineLabel: 'Verwachte doorlooptijd',
      weeksUnit: 'weken',
      perMonth: '/ maand',
      backButton: 'Vorige',
      nextButton: 'Volgende',
      resetButton: 'Opnieuw instellen',
    },
    payments: {
      id: 'module-payments',
      eyebrow: 'Module 3',
      title: 'Stripe, Mollie en Shopify betaallinks',
      intro:
        'Verkoop een sessie, product of pakket zonder zware webshop. Alleen goedgekeurde betaaldomeinen komen door de controle.',
      regionLabel: 'Stripe, Mollie en Shopify betaallinks demo',
      securityBadges: [
        '0 geheime sleutels in de browser',
        '0 willekeurige checkout-scripts',
        'Strikte domein-allowlist',
      ],
      cards: [
        {
          provider: 'stripe',
          name: 'Stripe Payment Link',
          hostRule: 'Alleen buy.stripe.com',
          summary: 'Direct afrekenen op Stripe’s eigen betaalpagina met iDEAL of kaart.',
          demoUrl: 'https://buy.stripe.com/test_rinsly_demo',
          sampleItem: 'Voorbeeld: Adviesgesprek (60 min)',
          samplePrice: '€ 145',
        },
        {
          provider: 'mollie',
          name: 'Mollie Payment Link',
          hostRule: 'Alleen payment-link.mollie.com',
          summary: 'Bekende Nederlandse betaalmethoden zoals iDEAL en Bancontact.',
          demoUrl: 'https://payment-link.mollie.com/payment/rinsly-demo',
          sampleItem: 'Voorbeeld: Strippenkaart (5 uur)',
          samplePrice: '€ 495',
        },
        {
          provider: 'shopify',
          name: 'Shopify Buy-Button',
          hostRule: 'Alleen *.myshopify.com',
          summary: 'Koppel een los product aan een Shopify-winkel zonder volledige shop-embed.',
          demoUrl: 'https://voorbeeld-studio.myshopify.com/cart/42001:1',
          sampleItem: 'Voorbeeld: Print-editie handboek',
          samplePrice: '€ 39',
        },
      ],
      previewButton: 'Bekijk veilige handoff',
      testerLabel: 'Test zelf een betaal-URL tegen de allowlist',
      testerPlaceholder: 'https://payment-link.mollie.com/payment/voorbeeld',
      testerPresets: [
        { label: 'Stripe (toegestaan)', url: 'https://buy.stripe.com/test_rinsly_demo' },
        { label: 'Mollie (toegestaan)', url: 'https://payment-link.mollie.com/payment/rinsly-demo' },
        { label: 'Shopify (toegestaan)', url: 'https://voorbeeld-studio.myshopify.com/cart/42001:1' },
        { label: 'Nep-domein (geblokkeerd)', url: 'https://buy.stripe.com.evil.example/pay' },
      ],
      validBadge: 'Toegestaan domein',
      blockedBadge: 'Niet op de allowlist',
      reasons: {
        empty: 'Vul een HTTPS-betaallink in om te testen.',
        malformed: 'Dit is geen geldig webadres.',
        unsafeProtocol: 'Alleen HTTPS-adressen worden toegestaan.',
        hostNotAllowed:
          'Dit domein staat niet op de allowlist (alleen buy.stripe.com, payment-link.mollie.com en *.myshopify.com).',
      },
      handoffTitle: 'Gesimuleerde handoff-preview',
      handoffBody:
        'De knop heeft het adres gecontroleerd tegen de allowlist. In deze demo blijf je op deze pagina en wordt er niets afgeschreven.',
      handoffDestinationLabel: 'Gevalideerde bestemming',
      handoffCloseButton: 'Sluit preview',
    },
    consent: {
      id: 'module-consent',
      eyebrow: 'Module 4',
      title: 'Toestemmingsvriendelijke HubSpot- en Plausible-embeds',
      intro:
        'Marketingscripts laden pas nadat de bezoeker daar zelf op klikt. Basisstatistieken draaien standaard zonder cookies.',
      regionLabel: 'Toestemmingsvriendelijke HubSpot en Plausible demo',
      hubspotCardTitle: 'HubSpot click-to-consent gate',
      hubspotCardIntro:
        'Vooraf worden er nul externe verzoeken naar HubSpot verstuurd. Pas na een expliciete klik laadt het formulier.',
      requestsLabel: 'Externe HubSpot-verzoeken',
      zeroRequestsText: '0 externe verzoeken · nog geen toestemming gegeven',
      grantedStatusText: 'Toestemming gegeven (simulatie) · 1 extern verzoek toegestaan',
      deniedStatusText: 'Geblokkeerd tot bezoeker klikt',
      allowButton: 'Sta HubSpot-demo toe',
      resetButton: 'Reset toestemming',
      simulatedLoadedTitle: 'HubSpot-formulier vrijgegeven (gesimuleerd)',
      simulatedLoadedBody:
        'In productie wordt nu pas het HubSpot-formulier geladen. Op deze demopagina blijft het netwerkverkeer op nul.',
      placeholderBody:
        'Dit formulier is van HubSpot. Klik op de knop hierboven om het formulier te laden. Voor die tijd sturen we geen gegevens door.',
      plausibleCardTitle: 'Plausible Analytics (cookieloos)',
      plausibleCardIntro:
        'Meet paginabezoeken en herkomst zonder cookies en zonder persoonlijke profielen. Daarom is er meestal geen cookiebanner nodig.',
      plausibleBadges: ['0 cookies', 'Geen cross-site tracking', 'EU-hosted'],
      plausibleDemoHeading: 'Voorbeeldoverzicht (demodata)',
      plausibleRows: [
        { page: '/nl', visitors: '1.240' },
        { page: '/nl/prijzen', visitors: '480' },
        { page: '/nl/modules', visitors: '310' },
        { page: '/nl/offerte', visitors: '145' },
      ],
      plausibleDemoNote: 'Fictieve voorbeeldcijfers om de opbouw van het dashboard te tonen.',
    },
    cta: {
      eyebrow: 'Klaar om te kiezen?',
      title: 'Wil je een van deze modules op jouw site?',
      body: 'Vertel ons kort wat je nodig hebt. We schakelen alleen de modules in die bij jouw website passen en houden de rest schoon en snel.',
      buttonLabel: 'Vraag een offerte aan',
      href: '/nl/offerte',
    },
  },
  en: {
    meta: {
      title: 'Interactive website modules · Rinsly',
      description:
        'Try four opt-in Rinsly modules live: Zero-PHI booking wrapper, multi-step quote calculator, Stripe/Mollie/Shopify payment links, and consent-aware embeds.',
      ogLocale: 'en_GB',
      breadcrumbName: 'Modules',
    },
    hero: {
      eyebrow: 'Opt-in modules',
      heading: 'Drop-in modules without bloating your site',
      intro:
        'Need a booking flow, quote calculator, payment link, or privacy-first analytics? You turn on only what you actually use. Try all four modules below.',
      note: 'Everything on this page runs safely in your browser. Zero third-party scripts load and no real payments or submissions are sent.',
      jumpLinks: [
        { id: 'module-booking', label: '1. Zero-PHI booking' },
        { id: 'module-calculator', label: '2. Quote calculator' },
        { id: 'module-payments', label: '3. Payment links' },
        { id: 'module-consent', label: '4. HubSpot & Plausible' },
      ],
    },
    booking: {
      id: 'module-booking',
      eyebrow: 'Module 1',
      title: 'Zero-PHI booking & intake wrapper',
      intro:
        'Let visitors book a session through Cal.com or Calendly without routing sensitive intake details through your website.',
      regionLabel: 'Zero-PHI booking wrapper demo',
      modeLabel: 'Display mode',
      modes: {
        direct: 'Direct external handoff',
        sandboxed: 'Sandboxed preview',
      },
      urlLabel: 'Test a booking URL',
      urlPlaceholder: 'https://cal.com/clinic/intake',
      presetsLabel: 'Try an example:',
      presets: [
        { label: 'Cal.com (safe)', url: 'https://cal.com/clinic-example/intake' },
        { label: 'Calendly (safe)', url: 'https://calendly.com/studio-example/intro' },
        { label: 'javascript: (blocked)', url: 'javascript:alert(1)' },
        { label: 'http: (blocked)', url: 'http://unsafe.example/intake' },
      ],
      statusValidPrefix: 'Accepted',
      statusBlockedPrefix: 'Blocked',
      reasons: {
        empty: 'Enter an HTTPS URL to validate.',
        malformed: 'That is not a valid URL (or it contains credentials in the URL).',
        unsafeProtocol: 'Only HTTPS URLs are allowed. Unsafe protocols are rejected.',
        missingHost: 'The URL is missing a valid domain.',
      },
      providerNames: {
        cal: 'Cal.com',
        calendly: 'Calendly',
        otherHttps: 'External HTTPS scheduler',
      },
      directPreviewTitle: 'Direct external handoff CTA',
      directPreviewBody:
        'The button opens the validated HTTPS scheduler in a new tab with rel="noopener noreferrer". Your site never touches intake answers.',
      directPreviewButton: 'Book an intake (safe demo)',
      directPreviewSimulatedNote:
        'Demo action: in production this button opens the validated HTTPS scheduler in a new tab.',
      sandboxPreviewTitle: 'Sandboxed preview frame state',
      sandboxPreviewBody:
        'When embedded preview mode is selected, the frame applies strict sandbox attributes and validates the URL before rendering.',
      sandboxBadge: 'sandbox="allow-scripts allow-forms allow-same-origin" · referrerPolicy="no-referrer"',
      zeroPhiTitle: 'Zero-PHI privacy notice',
      zeroPhiBody:
        'No patient or medical data ever touches Rinsly servers. Visitors submit sensitive intake details directly to the chosen booking provider.',
    },
    calculator: {
      id: 'module-calculator',
      eyebrow: 'Module 2',
      title: 'Multi-step quote & ROI calculator',
      intro:
        'Give visitors a clear ballpark estimate in three short steps, with keyboard navigation and zero heavy third-party form plugins.',
      regionLabel: 'Multi-step quote and ROI calculator demo',
      stepPrefix: 'Step',
      steps: ['1. Scope', '2. Options', '3. Summary'],
      demoNotice: 'Demo values only — every tier, option, and price range is tailored to your business.',
      scopeLegend: 'What kind of site do you want to build?',
      scopes: {
        'one-pager': {
          label: 'One-pager',
          detail: 'Focused landing page with clean structure and fast load times.',
        },
        'company-site': {
          label: 'Company website',
          detail: 'Multiple pages for services, case studies, and contact.',
        },
        'custom-app': {
          label: 'Custom web application',
          detail: 'Tailored workflows, integrations, or a client portal.',
        },
      },
      extraPagesLabel: 'Extra pages (0 to 20)',
      extraPagesHint: 'Values outside 0–20 are clamped safely.',
      visitorsLabel: 'Estimated monthly visitors (100 to 100,000)',
      visitorsHint: 'Used for the illustrative lead estimate in step 3.',
      optionsLegend: 'Choose optional add-ons',
      options: {
        multilingual: {
          label: 'Multilingual (NL + EN)',
          detail: 'Separate locale routes with clean hreflang tags.',
        },
        bookingModule: {
          label: 'Booking module',
          detail: 'Direct appointment scheduling with your own provider.',
        },
        analyticsSetup: {
          label: 'Privacy-first analytics',
          detail: 'Traffic and conversion insights without a cookie banner.',
        },
      },
      summaryTitle: 'Indicative estimate (demo values)',
      summaryOneTimeLabel: 'One-time build range',
      summaryCareLabel: 'Care & hosting from',
      summaryLeadsLabel: 'Illustrative monthly enquiries',
      summaryTimelineLabel: 'Estimated timeline',
      weeksUnit: 'weeks',
      perMonth: '/ month',
      backButton: 'Back',
      nextButton: 'Next',
      resetButton: 'Reset',
    },
    payments: {
      id: 'module-payments',
      eyebrow: 'Module 3',
      title: 'Lightweight Stripe, Mollie & Shopify links',
      intro:
        'Sell a session, package, or product without running a heavy webshop. Only allowlisted checkout hosts pass validation.',
      regionLabel: 'Stripe, Mollie and Shopify payment links demo',
      securityBadges: [
        '0 secret keys in the client bundle',
        '0 arbitrary checkout scripts',
        'Strict host allowlist',
      ],
      cards: [
        {
          provider: 'stripe',
          name: 'Stripe Payment Link',
          hostRule: 'buy.stripe.com only',
          summary: 'Hosted Stripe checkout with iDEAL, card, and Apple Pay.',
          demoUrl: 'https://buy.stripe.com/test_rinsly_demo',
          sampleItem: 'Sample: Strategy session (60 min)',
          samplePrice: '€145',
        },
        {
          provider: 'mollie',
          name: 'Mollie Payment Link',
          hostRule: 'payment-link.mollie.com only',
          summary: 'Familiar European payment methods including iDEAL and Bancontact.',
          demoUrl: 'https://payment-link.mollie.com/payment/rinsly-demo',
          sampleItem: 'Sample: Support bundle (5 hours)',
          samplePrice: '€495',
        },
        {
          provider: 'shopify',
          name: 'Shopify Buy-Button',
          hostRule: '*.myshopify.com only',
          summary: 'Connect a single product to a Shopify store without embedding a full storefront.',
          demoUrl: 'https://example-studio.myshopify.com/cart/42001:1',
          sampleItem: 'Sample: Printed handbook edition',
          samplePrice: '€39',
        },
      ],
      previewButton: 'Preview handoff',
      testerLabel: 'Test a checkout URL against the allowlist',
      testerPlaceholder: 'https://payment-link.mollie.com/payment/demo',
      testerPresets: [
        { label: 'Stripe (allowed)', url: 'https://buy.stripe.com/test_rinsly_demo' },
        { label: 'Mollie (allowed)', url: 'https://payment-link.mollie.com/payment/rinsly-demo' },
        { label: 'Shopify (allowed)', url: 'https://example-studio.myshopify.com/cart/42001:1' },
        { label: 'Lookalike host (blocked)', url: 'https://buy.stripe.com.evil.example/pay' },
      ],
      validBadge: 'Allowlisted host',
      blockedBadge: 'Not on the allowlist',
      reasons: {
        empty: 'Enter an HTTPS payment URL to validate.',
        malformed: 'That is not a valid URL.',
        unsafeProtocol: 'Only HTTPS URLs are allowed.',
        hostNotAllowed:
          'This host is not on the allowlist (only buy.stripe.com, payment-link.mollie.com, and *.myshopify.com).',
      },
      handoffTitle: 'Simulated handoff preview',
      handoffBody:
        'The button verified the destination against the host allowlist. In this demo you stay on this page and nothing is charged.',
      handoffDestinationLabel: 'Validated destination',
      handoffCloseButton: 'Close preview',
    },
    consent: {
      id: 'module-consent',
      eyebrow: 'Module 4',
      title: 'Consent-aware HubSpot & Plausible embeds',
      intro:
        'Third-party marketing embeds wait until the visitor clicks to allow them. Core analytics stay cookie-free by default.',
      regionLabel: 'Consent-aware HubSpot and Plausible embeds demo',
      hubspotCardTitle: 'HubSpot click-to-consent gate',
      hubspotCardIntro:
        'Zero external requests go to HubSpot before explicit consent. The embed mounts only when the visitor clicks allow.',
      requestsLabel: 'External HubSpot requests',
      zeroRequestsText: '0 external requests · waiting for explicit consent',
      grantedStatusText: 'Consent granted (simulation) · 1 external request allowed',
      deniedStatusText: 'Blocked until visitor clicks',
      allowButton: 'Allow HubSpot demo',
      resetButton: 'Reset consent',
      simulatedLoadedTitle: 'HubSpot embed unlocked (simulated)',
      simulatedLoadedBody:
        'In production the HubSpot form mounts at this point. On this demo page no third-party HubSpot script is ever fetched.',
      placeholderBody:
        'This form is hosted by HubSpot. Click the button above to load it. Until then, no data leaves your browser.',
      plausibleCardTitle: 'Plausible Analytics (cookie-free)',
      plausibleCardIntro:
        'Track pageviews and referrers with zero cookies and zero personal profiles, so most sites need no cookie banner at all.',
      plausibleBadges: ['0 cookies', 'No cross-site tracking', 'EU-hosted'],
      plausibleDemoHeading: 'Sample overview (demo data)',
      plausibleRows: [
        { page: '/en', visitors: '1,240' },
        { page: '/en/pricing', visitors: '480' },
        { page: '/en/modules', visitors: '310' },
        { page: '/en/offerte', visitors: '145' },
      ],
      plausibleDemoNote: 'Illustrative demo numbers showing the cookie-free report layout.',
    },
    cta: {
      eyebrow: 'Ready to pick?',
      title: 'Want one of these modules on your site?',
      body: 'Tell us what you need. We enable only the modules that fit your site and keep everything else fast and clean.',
      buttonLabel: 'Request a quote',
      href: '/en/offerte',
    },
  },
}

export function modulesMetadata(locale: ModulesLocale): Metadata {
  const { title, description, ogLocale } = MODULES_COPY[locale].meta
  const root = siteConfig.url.replace(/\/+$/, '')
  const nlUrl = `${root}/nl/modules`
  const enUrl = `${root}/en/modules`
  const canonical = locale === 'en' ? enUrl : nlUrl

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical,
      languages: {
        'nl-NL': nlUrl,
        en: enUrl,
        'x-default': nlUrl,
      },
    },
    openGraph: {
      type: 'website',
      siteName: siteConfig.name,
      locale: ogLocale,
      url: canonical,
      title,
      description,
    },
    twitter: { card: 'summary_large_image', title, description },
  }
}
