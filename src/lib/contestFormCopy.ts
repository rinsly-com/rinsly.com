import { stripEditorialMarkers } from './contestForm'

/**
 * Contest entry form v1213 (form spec 13 Dec 2026; Yaron 13 Dec 00:08 and 00:34; Lawyer GO 13 Dec):
 * the copy of the contestEntry block's new and changed fields, NL and EN, taken verbatim from
 * /home/box/Rinsly/marketing/contest-woerden/page-ui-copy.md ("Form copy, 13 Dec 2026", the share
 * block and "Field errors"). Editorial notes and "<!-- 13 Dec: Lawyer -->" markers are not
 * included (Lawyer A9). The privacy line's markdown link is written as {link} plus a link label;
 * the link target is fixed in code (contestPrivacyHref), like the box links.
 *
 * Used by the seed (scripts/seed-contest-copy.ts) and by the drafts-only content migration
 * 20261213_010100_contest_form_v1213_copy (src/lib/contentRefactor/contestFormV1213.ts).
 */
export type ContestFormLocale = 'nl' | 'en'

export type ContestFormV1213Copy = {
  labels: {
    email: string
    emailPlaceholder: string
    kvkNummer: string
    kvkNummerPlaceholder: string
    kvkNummerHelper: string
    website: string
    websitePlaceholder: string
  }
  boxes: { terms: string; termsLinkLabel: string; publicity: string; publicityLinkLabel: string }
  privacyLine: string
  privacyLineLinkLabel: string
  submitLabel: string
  errors: {
    emailRequired: string
    emailInvalid: string
    kvkRequired: string
    kvkFormat: string
    websiteRequired: string
    websiteInvalid: string
    termsRequired: string
    publicityRequired: string
  }
  share: { title: string; text: string; buttonLabel: string; shareText: string; copyLabel: string; copiedLabel: string }
}

type CopyPath = readonly [string] | readonly [string, string]

/** Payload column for a block field: labels.emailPlaceholder → labels_email_placeholder. */
function columnFor(path: CopyPath): string {
  return path
    .map((name) => name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`))
    .join('_')
}

function copyAt(locale: ContestFormLocale, path: CopyPath): string | undefined {
  const root = CONTEST_FORM_V1213_COPY[locale] as Record<string, unknown>
  const value = path.length === 1 ? root[path[0]] : (root[path[0]] as Record<string, unknown> | undefined)?.[path[1]]
  return typeof value === 'string' ? value : undefined
}

/**
 * Visitor copy for one CMS field. A published row can still hold the raw
 * column name (`labels_email_placeholder`) when the v1213 copy has not been
 * published into that field. That is not a placeholder. Use the approved text.
 * A real sentence is kept. A cleared field with no approved text stays empty.
 */
export function contestCmsText(
  locale: ContestFormLocale,
  path: CopyPath,
  cmsValue: string | null | undefined,
): string {
  const text = stripEditorialMarkers(cmsValue)
  if (text && text !== columnFor(path)) return text
  return copyAt(locale, path) ?? ''
}

export const CONTEST_FORM_V1213_COPY: Record<ContestFormLocale, ContestFormV1213Copy> = {
  nl: {
    labels: {
      email: 'E-mailadres',
      emailPlaceholder: 'jij@jouwbedrijf.nl',
      kvkNummer: 'KvK-nummer',
      kvkNummerPlaceholder: '8 cijfers',
      kvkNummerHelper: 'Het KvK-nummer van je eigen bedrijf, 8 cijfers.',
      website: 'Deelnemende website',
      websitePlaceholder: 'https://www.jouwbedrijf.nl',
    },
    boxes: {
      terms: 'Ik ben eigenaar van dit bedrijf en ik ga akkoord met de {link}.',
      termsLinkLabel: 'actievoorwaarden',
      publicity:
        'Ik begrijp dat de deelnemende website en de bedrijfsnaam openbaar worden getoond als ik een van de drie winnaars ben (zie de {link}).',
      publicityLinkLabel: 'actievoorwaarden',
    },
    privacyLine:
      'We gebruiken je gegevens alleen voor deze prijsvraag, inclusief de prijs en de deelnemerskorting. Lees hoe in de {link}.',
    privacyLineLinkLabel: 'privacyverklaring bij deze prijsvraag',
    submitLabel: 'Doe mee',
    errors: {
      emailRequired: 'Vul je e-mailadres in.',
      emailInvalid: 'Dit lijkt geen geldig e-mailadres. Controleer het adres, bijvoorbeeld jij@jouwbedrijf.nl.',
      kvkRequired: 'Vul je KvK-nummer in.',
      kvkFormat: 'Een KvK-nummer bestaat uit 8 cijfers. Controleer het nummer.',
      websiteRequired: 'Vul het adres van de deelnemende website in.',
      websiteInvalid:
        'Dit lijkt geen geldig websiteadres. Vul het volledige adres in, bijvoorbeeld https://www.jouwbedrijf.nl.',
      termsRequired: 'Vink aan dat je eigenaar bent en akkoord gaat met de actievoorwaarden.',
      publicityRequired:
        'Vink aan dat je begrijpt dat de website en de bedrijfsnaam van de winnaars openbaar worden getoond.',
    },
    share: {
      title: 'Tip een bedrijf',
      text: 'Ken je een ondernemer met een website die in aanmerking komt? Deel de link naar deze pagina. Alleen de ondernemer zelf kan zijn of haar eigen bedrijf inschrijven. Rinsly slaat bij het delen niets op en neemt zelf geen contact op.',
      buttonLabel: 'Tip een bedrijf',
      shareText: 'Kijk eens naar de prijsvraag ‘Ouderwetste bedrijfswebsite’ van Rinsly:',
      copyLabel: 'Kopieer de link',
      copiedLabel: 'Link gekopieerd',
    },
  },
  en: {
    labels: {
      email: 'E-mail address',
      emailPlaceholder: 'you@yourbusiness.com',
      kvkNummer: 'Chamber of Commerce (KvK) number',
      kvkNummerPlaceholder: '8 digits',
      kvkNummerHelper: 'The KvK number of your own business, 8 digits.',
      website: 'Participating website',
      websitePlaceholder: 'https://www.yourbusiness.com',
    },
    boxes: {
      terms: 'I am the owner of this business and I agree to the {link}.',
      termsLinkLabel: 'contest terms',
      publicity:
        'I understand that the participating website and the company name are shown publicly if I am one of the three winners (see the {link}).',
      publicityLinkLabel: 'contest terms',
    },
    privacyLine:
      'We use your data only for this contest, including the prize and the participant discount. Read how in the {link}.',
    privacyLineLinkLabel: 'privacy notice for this contest',
    submitLabel: 'Enter',
    errors: {
      emailRequired: 'Enter your e-mail address.',
      emailInvalid: 'This does not look like a valid e-mail address. Please check it, for example you@yourbusiness.com.',
      kvkRequired: 'Enter your KvK number.',
      kvkFormat: 'A KvK number has 8 digits. Please check the number.',
      websiteRequired: 'Enter the address of the participating website.',
      websiteInvalid:
        'This does not look like a valid website address. Enter the full address, for example https://www.yourbusiness.com.',
      termsRequired: 'Please tick that you are the owner and agree to the contest terms.',
      publicityRequired:
        'Please tick that you understand the website and company name of the winners are shown publicly.',
    },
    share: {
      title: 'Tip a business',
      text: 'Know a business owner whose website may qualify? Share the link to this page. Only the business owner can enter their own business. Rinsly stores nothing when the link is shared and will not make contact.',
      buttonLabel: 'Tip a business',
      shareText: 'Have a look at Rinsly’s ‘Most old-fashioned business website’ contest:',
      copyLabel: 'Copy the link',
      copiedLabel: 'Link copied',
    },
  },
}
