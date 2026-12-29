import type { Metadata } from 'next'

import type { CheckGradeKey } from '@/lib/checkPreview'

export type CheckLocale = 'nl' | 'en'

export function resolveCheckLocale(locale: string | null | undefined): CheckLocale {
  return locale === 'en' ? 'en' : 'nl'
}

export const CHECK_COPY = {
  nl: {
    meta: {
      title: 'Gratis websitecheck | Rinsly',
      description:
        'Test uw website gratis op moderniteit, snelheid, mobiel gebruik, vindbaarheid en veiligheid, met direct resultaat en een Rinsly Preview.',
      ogLocale: 'nl_NL',
    },
    page: {
      eyebrow: 'Voor u beslist',
      heading: 'Test uw website, gratis en direct',
      intro:
        'Vul uw websiteadres in en ontvang binnen een halve minuut een persoonlijke scorecard én een interactieve Rinsly Preview: vijf rapportcijfers, concrete bevindingen en hoe uw site er op Rinsly uit kan zien. Vrijblijvend, u zit nergens aan vast.',
      whatWeTest: 'Wat we testen',
      checks: [
        { icon: 'IconSparkles', label: 'Moderniteit' },
        { icon: 'IconBolt', label: 'Snelheid' },
        { icon: 'IconDeviceMobile', label: 'Mobiel' },
        { icon: 'IconSearch', label: 'Vindbaarheid' },
        { icon: 'IconShieldCheck', label: 'Veiligheid' },
      ] as const,
      honestNote:
        'U krijgt het rapport meteen te zien, met een eerlijk advies, ook als dat advies is om niets te doen.',
      manualEyebrow: 'Liever persoonlijk?',
      manualTitle: 'Wij kijken graag met u mee',
      manualIntro:
        'Laat uw gegevens achter en we nemen binnen één werkdag contact op, met een uitgebreidere beoordeling en concreet advies.',
    },
    runner: {
      startFailed:
        'De check kon niet worden gestart. Probeer het nog eens, of gebruik het formulier hieronder.',
      rateLimited:
        'U heeft het maximum aantal gratis checks voor vandaag bereikt. Probeer het morgen opnieuw, of laat uw gegevens achter via het formulier hieronder, dan kijken wij persoonlijk mee.',
      invalidUrl:
        'Dat lijkt geen geldig websiteadres. Controleer de spelling (bijv. www.uwbedrijf.nl).',
      timedOut:
        'De check duurt langer dan verwacht. Laat uw gegevens achter via het formulier hieronder, dan kijken wij er persoonlijk naar.',
      runFailed:
        'We konden de site niet volledig beoordelen. Laat uw gegevens achter via het formulier hieronder, dan kijken wij er persoonlijk naar.',
      steps: [
        { key: 'probe', label: 'Bereikbaarheid & beveiliging controleren' },
        { key: 'psi', label: 'Snelheid en mobiel meten (via Google)' },
        { key: 'compose', label: 'Uw persoonlijke rapport samenstellen' },
      ] as const,
      runningHeading: (host: string) => `We testen ${host}…`,
      runningSubtitle: 'Dit duurt meestal een halve minuut.',
      doneHeading: (host: string) => `Resultaat voor ${host} staat klaar`,
      doneRedirect: 'Uw resultaten en Rinsly Preview staan hieronder klaar.',
      openScorecardButton: 'Open volledige scorecard',
      runAnotherButton: 'Nog een website testen',
      urlLabel: 'Uw websiteadres',
      urlPlaceholder: 'bijv. www.uwbedrijf.nl',
      submitButton: 'Test mijn website nu',
      privacyNote:
        'Direct resultaat, geen gegevens nodig. We bewaren alleen het domein en het rapport.',
    },
    preview: {
      eyebrow: 'Rinsly Preview',
      heading: 'Zo kan uw site eruitzien op Rinsly',
      placeholderNote:
        'Vul hierboven uw websiteadres in en start de check om echte meetresultaten van uw huidige site naast deze preview te zien.',
      liveDataBadge: 'Gebaseerd op uw checkresultaten',
      structuralBadge: 'Interactief voorbeeld',
      viewportGroupLabel: 'Kies weergave voor de Rinsly Preview',
      desktopLabel: 'Desktop',
      mobileLabel: 'Mobiel',
      mockupNav: ['Diensten', 'Over ons', 'Contact'] as const,
      mockupHeroEyebrow: 'Snel, helder en altijd up-to-date',
      mockupHeroSummary: (brand: string) =>
        `Een overzichtelijke, snelle website voor ${brand} die bezoekers direct vertrouwen geeft op mobiel én desktop.`,
      mockupPrimaryCta: 'Neem contact op',
      mockupSecondaryCta: 'Bekijk diensten',
      mockupCardLabels: [
        { title: 'Direct vindbaar', body: 'Heldere structuur voor bezoekers en zoekmachines.' },
        { title: 'Zonder plug-in-gedoe', body: 'U past teksten zelf aan via een overzichtelijk beheerscherm.' },
        { title: 'Volledig beheerd', body: 'Elke nacht een kopie van uw foto’s; inhoud kunt u terugzetten.' },
      ] as const,
      gradesHeading: 'Gemeten rapportcijfers',
      unreachableHeading: 'Site niet bereikbaar',
      unreachableBody:
        'We konden uw site tijdens de controle niet bereiken via HTTPS, dus er zijn geen cijfers gemeten.',
      gradeLabels: {
        moderniteit: 'Moderniteit',
        snelheid: 'Snelheid',
        mobiel: 'Mobiel',
        vindbaarheid: 'Vindbaarheid',
        veiligheid: 'Veiligheid',
      } satisfies Record<CheckGradeKey, string>,
      findingsHeading: 'Belangrijkste bevindingen',
      comparisonHeading: 'Uw huidige site vs. op Rinsly',
      currentColumnLabel: 'Nu gedetecteerd',
      rinslyColumnLabel: 'Op Rinsly',
      statusIssue: 'Verbeterpunt',
      statusGood: 'In orde',
      platformHeading: 'Standaard inbegrepen op Rinsly',
      ctaButton: (domain: string) => `Vraag een persoonlijk voorstel aan voor ${domain}`,
      ctaButtonGeneric: 'Vraag een persoonlijk voorstel aan',
      ctaHint: 'Vult uw websiteadres direct in bij het aanvraagformulier hieronder.',
    },
    form: {
      expiredNotice:
        'Deze persoonlijke link is verlopen. Vraag hieronder een nieuwe gratis beoordeling aan. We sturen u binnen één werkdag een verse scorecard.',
      successHeading: 'Aanvraag ontvangen',
      successBody:
        'Bedankt! We bekijken uw website en nemen binnen één werkdag contact met u op.',
      urlLabel: 'Uw website',
      urlPlaceholder: 'bijv. www.uwbedrijf.nl',
      nameLabel: 'Uw naam',
      namePlaceholder: 'Voor- en achternaam',
      phoneLabel: 'Telefoonnummer',
      phonePlaceholder: 'bijv. 06 12 34 56 78',
      validationError:
        'Vul uw websiteadres, naam en telefoonnummer in, dan kunnen we u bereiken.',
      submitErrorPrefix: 'Er ging iets mis bij het versturen. Probeer het nog eens, of mail ons op ',
      submittingButton: 'Versturen…',
      submitButton: 'Vraag de gratis check aan',
      privacyNote:
        'We gebruiken uw gegevens alleen om contact op te nemen over uw websitecheck.',
    },
  },
  en: {
    meta: {
      title: 'Free website check | Rinsly',
      description:
        'Test your website for free on design, speed, mobile usability, search visibility, and security, with instant results and a Rinsly Preview.',
      ogLocale: 'en_US',
    },
    page: {
      eyebrow: 'Before you decide',
      heading: 'Test your website, free and instant',
      intro:
        'Enter your website address and receive a personal scorecard plus an interactive Rinsly Preview within half a minute: five scores, concrete findings, and how your site can look on Rinsly. No obligations attached.',
      whatWeTest: 'What we test',
      checks: [
        { icon: 'IconSparkles', label: 'Modernity' },
        { icon: 'IconBolt', label: 'Speed' },
        { icon: 'IconDeviceMobile', label: 'Mobile' },
        { icon: 'IconSearch', label: 'Visibility' },
        { icon: 'IconShieldCheck', label: 'Security' },
      ] as const,
      honestNote:
        'You get the report right away, with honest advice, even if that advice is to change nothing.',
      manualEyebrow: 'Prefer a personal review?',
      manualTitle: 'We are happy to take a look with you',
      manualIntro:
        'Leave your details and we will get back to you within one business day with a deeper review and practical advice.',
    },
    runner: {
      startFailed:
        'The check could not be started. Please try again, or use the form below.',
      rateLimited:
        'You have reached the maximum number of free checks for today. Try again tomorrow, or leave your details in the form below and we will review it personally.',
      invalidUrl:
        'That does not look like a valid website address. Check the spelling (e.g. www.yourcompany.com).',
      timedOut:
        'The check is taking longer than expected. Leave your details in the form below and we will review it personally.',
      runFailed:
        'We could not complete the full review for this site. Leave your details in the form below and we will review it personally.',
      steps: [
        { key: 'probe', label: 'Checking availability & security' },
        { key: 'psi', label: 'Measuring speed and mobile (via Google)' },
        { key: 'compose', label: 'Building your personal report' },
      ] as const,
      runningHeading: (host: string) => `Testing ${host}…`,
      runningSubtitle: 'This usually takes about half a minute.',
      doneHeading: (host: string) => `Results for ${host} are ready`,
      doneRedirect: 'Your results and Rinsly Preview are ready below.',
      openScorecardButton: 'Open full scorecard',
      runAnotherButton: 'Check another website',
      urlLabel: 'Your website address',
      urlPlaceholder: 'e.g. www.yourcompany.com',
      submitButton: 'Test my website now',
      privacyNote:
        'Instant results, no personal details required. We only store the domain and the report.',
    },
    preview: {
      eyebrow: 'URL-to-Preview',
      heading: 'Rinsly Preview',
      placeholderNote:
        'Enter your website address above and run the check to compare real findings from your current site alongside this preview.',
      liveDataBadge: 'Based on your check results',
      structuralBadge: 'Interactive preview',
      viewportGroupLabel: 'Choose viewport for Rinsly Preview',
      desktopLabel: 'Desktop',
      mobileLabel: 'Mobile',
      mockupNav: ['Services', 'About', 'Contact'] as const,
      mockupHeroEyebrow: 'Fast, clear, and always up to date',
      mockupHeroSummary: (brand: string) =>
        `A crisp, fast website for ${brand} designed to earn visitor trust on both mobile and desktop.`,
      mockupPrimaryCta: 'Get in touch',
      mockupSecondaryCta: 'View services',
      mockupCardLabels: [
        { title: 'Built to be found', body: 'Clean structure for both visitors and search engines.' },
        { title: 'No plug-in hassle', body: 'Edit text and images yourself in a clear dashboard.' },
        { title: 'Fully managed', body: 'Your photos are copied every night; you can restore your content.' },
      ] as const,
      gradesHeading: 'Measured scores',
      unreachableHeading: 'Site not reachable',
      unreachableBody:
        'We could not reach your site over HTTPS during the check, so no scores were measured.',
      gradeLabels: {
        moderniteit: 'Modernity',
        snelheid: 'Speed',
        mobiel: 'Mobile',
        vindbaarheid: 'Visibility',
        veiligheid: 'Security',
      } satisfies Record<CheckGradeKey, string>,
      findingsHeading: 'Key findings',
      comparisonHeading: 'Your current site vs. on Rinsly',
      currentColumnLabel: 'Detected now',
      rinslyColumnLabel: 'On Rinsly',
      statusIssue: 'To improve',
      statusGood: 'Solid',
      platformHeading: 'Included by default on Rinsly',
      ctaButton: (domain: string) => `Request a custom preview for ${domain}`,
      ctaButtonGeneric: 'Request a custom preview',
      ctaHint: 'Prefills your website address in the request form below.',
    },
    form: {
      expiredNotice:
        'This personal link has expired. Request a new free review below and we will send you a fresh scorecard within one business day.',
      successHeading: 'Request received',
      successBody:
        'Thank you! We will review your website and get back to you within one business day.',
      urlLabel: 'Your website',
      urlPlaceholder: 'e.g. www.yourcompany.com',
      nameLabel: 'Your name',
      namePlaceholder: 'Full name',
      phoneLabel: 'Phone number',
      phonePlaceholder: 'e.g. +31 6 12 34 56 78',
      validationError:
        'Enter your website address, name, and phone number so we can reach you.',
      submitErrorPrefix: 'Something went wrong while sending your request. Please try again, or email us at ',
      submittingButton: 'Sending…',
      submitButton: 'Request the free check',
      privacyNote:
        'We only use your details to contact you about your website check.',
    },
  },
} as const

export function checkMetadata(locale: CheckLocale, urlPath: string): Metadata {
  const { title, description, ogLocale } = CHECK_COPY[locale].meta
  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: 'website',
      siteName: 'Rinsly',
      locale: ogLocale,
      url: urlPath,
      title,
      description,
    },
    twitter: { card: 'summary_large_image', title, description },
  }
}
