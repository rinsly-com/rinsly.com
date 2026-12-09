/**
 * Configuration for the /check funnel (LeadLens scorecard pages). These are
 * deliberate plain constants — edit and redeploy; no env plumbing needed.
 */
type CheckConfig = {
  bookingUrl: string
  phone: string
  email: string
  pricing: { title: string; lines: readonly string[]; note: string }
}

export const checkConfig: CheckConfig = {
  /**
   * DELIBERATELY empty (Yaron, 2026-07-30): no booking tool. The CTA mails
   * contact@rinsly.com with a prefilled subject and shows the address plainly.
   * Should a scheduling tool ever land, any public booking URL here switches
   * the CTA over; nothing else changes.
   */
  bookingUrl: '',
  /**
   * Phone number for callers, shown next to the CTA ("liever bellen?").
   * Display form + tel: href. Hidden while empty.
   * TODO(yaron): fill in or leave empty.
   */
  phone: '',
  /** Fallback contact address for the CTA and the /check lead form. */
  email: 'contact@rinsly.com',
  /**
   * Transparent price indication shown on the scorecard page. Kept in line
   * with the public pricing section (build from €2,500; One-pager from €19,95/mo,
   * pricelist v2, 9 Dec 2026; Lawyer's from-price wording).
   * TODO(yaron): confirm wording/amounts for this funnel (handoff §6.3).
   */
  pricing: {
    title: 'Transparant over de kosten',
    lines: [
      'Kiest u een hostingabonnement met een minimumlooptijd van 36 maanden? Dan rekenen we geen bouwkosten voor een bedrijfs- of brochuresite binnen de pakketgrenzen. Stopt u binnen die 36 maanden, dan geldt artikel 9 van de algemene voorwaarden: afkoop, of u betaalt de resterende maanden en behoudt de website. Alleen voor zakelijke opdrachtgevers.',
      'Liever niet vastzitten? Dan bouwen we vanaf €2.500 eenmalig (desgewenst in overleg gespreid over het eerste jaar) en kunt u maandelijks opzeggen.',
      'Het beheer: One-pager (website van één pagina) vanaf €19,95 per maand, excl. btw. Alles inbegrepen: hosting, beveiliging, updates en dagelijkse back-ups (doorlopend puntherstel van de database via Cloudflare D1 Time Travel en een nachtelijke mediaback-up).',
    ],
    note: 'Zakelijke tarieven, excl. 21% btw. Bij beëindiging krijgt u de gegevens, de website en de broncode mee, mits openstaande facturen zijn betaald (art. 10 algemene voorwaarden).',
  },
}
