/**
 * Copy of the four niche landing pages, word for word from Marketeer's drafts in
 * /home/box/Rinsly/marketing/copy-niche-*.md (section 2 meta, 3a NL, 3b EN; state of
 * 13 Dec 2026 ~00:00 Amsterdam: final, Lawyer-approved je versions; footnote ¹ = AV art. 9 lid 2).
 * Build spec: niche-pages-spec-2026-12-12.md. Generated from those files; do not edit
 * copy here without the same change in the source file. After publish, plain-text
 * fields change through the content endpoint, not here.
 *
 * NL client copy uses je/jij; the studios footnote uses the klant/client form.
 */
import type { Locale } from './pages'

type NicheCopy = {
  metaTitle: string
  metaDescription: string
  eyebrow: string
  title: string
  intro: string
  /** Primary (to /contact) and secondary hero button labels. */
  buttons: readonly [string, string]
  cards: readonly { title: string; description: string }[]
  /** Footnote ¹, plain text in a note block. */
  note: string
  /** FAQ question (plain text) and answer (one rich-text paragraph). */
  faq: readonly { q: string; a: string }[]
  ctaEyebrow: string
  ctaTitle: string
  ctaText: string
  ctaButton: string
}

export type NicheKey = 'cultuur' | 'praktijken' | 'kantoren' | 'ontwerpstudios'

export type NichePageDef = {
  key: NicheKey
  /** PROPOSED slug, NL and EN alike (Yaron decides in the PR). */
  slug: string
  source: string
  pageTitle: Record<Locale, string>
  /** Secondary hero button: a page slug (internal link) or a path that has no CMS page. */
  secondary: { page: string } | { url: string }
  copy: Record<Locale, NicheCopy>
}

export const NICHE_PAGES: readonly NichePageDef[] = [
  {
    key: 'cultuur',
    slug: 'website-voor-cultuur',
    source: 'copy-niche-culture.md',
    pageTitle: { nl: 'Website voor cultuur', en: 'Website for culture' },
    secondary: { page: 'prijzen' },
    copy: {
      nl: {
        metaTitle: 'Website voor podia, festivals en ensembles · Rinsly',
        metaDescription:
          'Rinsly bouwt en host de website van je organisatie vanuit het ontwerp van je ontwerper. Teksten en media pas je zelf aan. Prijzen in getallen.',
        eyebrow: 'Voor podia, festivals en creatieve organisaties',
        title: 'Een website die meebeweegt met je programma.',
        intro:
          'Een nieuw seizoen, een nieuwe editie, een nieuwe huisstijl: de website moet mee. Rinsly bouwt de site vanuit het ontwerp van je ontwerper, host hem en houdt de techniek bij. Je team past teksten, pagina’s en beeld zelf aan in het CMS. Alleen voor zakelijke opdrachtgevers.',
        buttons: ['Vraag een offerte aan', 'Bekijk de prijzen'],
        cards: [
          {
            title: 'Het ontwerp blijft zoals het bedacht is',
            description:
              'We bouwen vanuit het ontwerp van je ontwerper. Onze software legt lettergroottes, tussenruimte en de weergave op mobiel vast, zodat je website eruitziet zoals hij is ontworpen.',
          },
          {
            title: 'Teksten, pagina’s en beeld zelf beheren',
            description:
              'Je beheert teksten, pagina’s en media zelf in een volwaardig CMS. Wijzigingen bekijk je eerst in de staging-omgeving, vóór ze live gaan.',
          },
          {
            title: 'Kosten in getallen, vooraf in de offerte',
            description:
              'Hosting vanaf €19,95 per maand excl. btw, met vaste limieten voor opslag en verkeer. De bouw kost vanaf €500 excl. btw en kan in overleg gespreid worden over het eerste jaar. Kies je voor minimaal 36 maanden hosting, dan betaal je €0 voor de bouw. Dat kan bij elk pakket.¹ Extra functies of koppelingen op maat zetten we vooraf in je offerte.',
          },
          {
            title: 'Je eigen ontwerper kan blijven',
            description:
              'Werk je met een ontwerper of studio? Dan bouwen wij hun ontwerp. Zij kunnen als partner met ons samenwerken. De overeenkomst voor bouw en hosting loopt tussen Rinsly en je organisatie.',
          },
          {
            title: 'Alle websites op dezelfde software',
            description:
              'We bouwen elke website met dezelfde software van Rinsly, zonder WordPress-plug-ins. Een beveiligingsprobleem lossen we één keer op voor alle websites.',
          },
        ],
        note: '¹ Stop je binnen de 36 maanden (gerekend vanaf de startdatum in je offerte), dan betaal je een uitstapbedrag: de bouwwaarde uit je offerte × het aantal resterende maanden van de minimumlooptijd ÷ 36, met een maximum van de abonnementsvergoedingen voor die resterende maanden (artikel 9 lid 3 van de algemene voorwaarden). We dragen de website en de code die we speciaal voor jou maakten aan je over zodra je alle openstaande facturen en het uitstapbedrag hebt betaald. Je gegevens krijg je altijd mee. Zie de algemene voorwaarden en je offerte.',
        faq: [
          {
            q: 'Wat kost het, en kunnen we de bouw spreiden?',
            a: 'De bouw kost vanaf €500 excl. btw. In overleg kun je een betaalde bouw gespreid betalen over het eerste jaar. Betaal je voor de bouw en betaal je per maand, dan kun je opzeggen met één maand opzegtermijn. Betaal je per jaar, dan loopt je abonnement een jaar. Zeg je niet uiterlijk één maand voor de verlenging schriftelijk op, dan wordt het met een jaar verlengd. Kies je voor minimaal 36 maanden hosting, dan betaal je €0 voor de bouw. Dat kan bij elk pakket.¹ Extra functies of koppelingen op maat zetten we vooraf in je offerte. Hosting kost vanaf €19,95 per maand excl. btw.',
          },
          {
            q: 'Kunnen meerdere mensen de site bijhouden?',
            a: 'Je beheerscherm is bedoeld voor wie teksten en foto’s bijhoudt zonder technische kennis. Hoeveel mensen toegang krijgen, leggen we vast in de offerte.',
          },
          {
            q: 'We hebben al een ontwerper. Kunnen jullie dat bouwen?',
            a: 'Ja. Je ontwerper levert het ontwerp aan. Wij bouwen en hosten de website. Welke bestanden en formaten we aankunnen, bespreken we in het eerste gesprek. Heb je nog geen ontwerp, dan kunnen we je in contact brengen met een ontwerpstudio: je kiest zelf.',
          },
          {
            q: 'Wat krijgen we mee als we stoppen?',
            a: 'Je gegevens krijg je altijd mee. De website en de code die we speciaal voor jou maakten, dragen we aan je over zodra je alle openstaande facturen en een eventueel uitstapbedrag hebt betaald. Algemene onderdelen van Rinsly mag je daarna blijven gebruiken voor je website. Zie de algemene voorwaarden en je offerte.',
          },
        ],
        ctaEyebrow: 'Aan de slag',
        ctaTitle: 'Een heldere offerte, geen verrassingen achteraf',
        ctaText:
          'Vertel wat je organisatie nodig heeft en wie het ontwerp maakt, dan komen we terug met een offerte waarin de kosten en voorwaarden staan.',
        ctaButton: 'Vraag een offerte aan',
      },
      en: {
        metaTitle: 'Website for venues, festivals and ensembles · Rinsly',
        metaDescription:
          'Rinsly builds and hosts your organisation’s website from your designer’s design. You edit texts and media yourself. Prices in numbers.',
        eyebrow: 'For venues, festivals and creative organisations',
        title: 'A website that moves with your programme.',
        intro:
          'A new season, a new edition, a new visual identity: the website has to follow. Rinsly builds the site from your designer’s design, hosts it and looks after the technology. Your team edits texts, pages and images itself in the CMS. For business clients only.',
        buttons: ['Request a quote', 'See the pricing'],
        cards: [
          {
            title: 'The design stays as it was conceived',
            description:
              'We build from your designer’s work. Our software sets the font sizes, spacing and mobile layout, so your website looks the way it was designed.',
          },
          {
            title: 'Manage texts, pages and images yourself',
            description:
              'You manage texts, pages and media yourself in a full CMS. You review changes in the staging environment first, before they go live.',
          },
          {
            title: 'Costs in numbers, in the quote up front',
            description:
              'Hosting from €19.95 a month excl. VAT, with fixed limits for storage and traffic. The build costs from €500 excl. VAT and can be spread over the first year by arrangement. If you choose hosting for at least 36 months, you pay €0 for the build. This is available on every plan.¹ We list additional features or custom integrations in your quote in advance.',
          },
          {
            title: 'Your own designer can stay',
            description:
              'Do you work with a designer or a studio? Then we build their design. They can work with us as a partner. The agreement for build and hosting is between Rinsly and your organisation.',
          },
          {
            title: 'All websites on the same software',
            description:
              'We build every website with the same Rinsly software, without WordPress plug-ins. We fix a security problem once for every website.',
          },
        ],
        note: '¹ If you stop within the 36 months (counted from the start date in your quote), you pay an exit amount: the build value in your quote × the number of remaining months of the minimum term ÷ 36, up to a maximum of the subscription fees for those remaining months (article 9(3) of the general terms). We transfer the website and the code we made specifically for you once you have paid all outstanding invoices and the exit amount. You always receive your data. See the general terms and your quote.',
        faq: [
          {
            q: 'What does it cost, and can we spread the build?',
            a: "The build costs from €500 excl. VAT. By arrangement, you can spread payment for the build over the first year. If you pay for the build and pay monthly, you can cancel with one month’s notice. If you pay yearly, your subscription runs for one year. Unless you cancel in writing at least one month before renewal, it renews for another year. If you choose hosting for at least 36 months, you pay €0 for the build. This is available on every plan.¹ We list additional features or custom integrations in your quote in advance. Hosting costs from €19.95 a month excl. VAT.",
          },
          {
            q: 'Can several people maintain the site?',
            a: 'Your dashboard is meant for people who maintain texts and media without technical knowledge. How many people get access, we put in the quote.',
          },
          {
            q: 'We already have a designer. Can you build that?',
            a: 'Yes. Your designer supplies the design. We build and host the website. We go through which files and formats we can work with in the first conversation. No design yet? We can introduce you to a design studio: you choose.',
          },
          {
            q: 'What do we receive if we stop?',
            a: 'You always receive your data. We transfer the website and the code we made specifically for you once you have paid all outstanding invoices and any exit amount. You can then keep using Rinsly’s general components for your website. See the general terms and your quote.',
          },
        ],
        ctaEyebrow: 'Get started',
        ctaTitle: 'A clear quote, no surprises later',
        ctaText:
          'Tell us what your organisation needs and who makes the design, and we will come back with a quote that states the costs and terms.',
        ctaButton: 'Request a quote',
      },
    },
  },
  {
    key: 'praktijken',
    slug: 'website-voor-praktijken',
    source: 'copy-niche-health.md',
    pageTitle: { nl: 'Website voor praktijken', en: 'Website for practices' },
    secondary: { page: 'prijzen' },
    copy: {
      nl: {
        metaTitle: 'Website laten bouwen voor je praktijk · Rinsly',
        metaDescription:
          'Rinsly bouwt en host de website van je praktijk en houdt de techniek bij. Prijzen in getallen. Alleen voor zakelijke opdrachtgevers.',
        eyebrow: 'Voor praktijken en zorgondernemers',
        title: 'De website van je praktijk, gebouwd, gehost en bijgehouden.',
        intro:
          'Patiënten zoeken, vergelijken en maken een afspraak. Je website is dan vaak het eerste contact met je praktijk. Rinsly bouwt de site vanuit je eigen ontwerp, host hem en houdt de techniek bij, zodat je je op je praktijk richt. Heb je nog geen ontwerp, dan kunnen we je in contact brengen met een ontwerpstudio: je kiest zelf. Alleen voor zakelijke opdrachtgevers.',
        buttons: ['Vraag een offerte aan', 'Bekijk de prijzen'],
        cards: [
          {
            title: 'Je richt je op je praktijk, wij op de techniek',
            description:
              'Hosting, een beveiligde verbinding (het slotje in de adresbalk) en software-updates zitten in één maandbedrag, vanaf €19,95 per maand excl. btw. Updates van onze software zitten in het maandbedrag. Werk buiten het abonnement is meerwerk, vooraf afgestemd.',
          },
          {
            title: 'Teksten, tarieven en team zelf aanpassen',
            description:
              'Nieuwe behandelaar, nieuwe locatie of andere openingstijden? Je beheert teksten, pagina’s en media zelf in het CMS. Wijzigingen bekijk je eerst in de staging-omgeving, vóór ze live gaan.',
          },
          {
            title: 'Het ontwerp blijft zoals het bedacht is',
            description:
              'Wij bouwen vanuit je ontwerp. Type-scale, spacing en responsive gedrag zitten in de engine, dus het ontwerp overleeft de bouw.',
          },
          {
            title: 'Hulp bij wijzigingen, als je dat wilt',
            description:
              'Growth (€99,95 per maand excl. btw) bevat tot 1 uur wijzigingen per maand en één vast aanspreekpunt. Overig werk is meerwerk tegen €95 per uur excl. btw, vooraf afgestemd.',
          },
          {
            title: 'Prijzen in getallen, vooraf bekend',
            description:
              'De bouw kost vanaf €500 excl. btw. Kies je voor minimaal 36 maanden hosting, dan betaal je €0 voor de bouw. Dat kan bij elk pakket.¹ Extra functies of koppelingen op maat zetten we vooraf in je offerte. Het pakket volgt niet het aantal pagina’s, maar hoeveel de site opslaat en hoeveel verkeer die trekt.',
          },
        ],
        note: '¹ Stop je binnen de 36 maanden (gerekend vanaf de startdatum in je offerte), dan betaal je een uitstapbedrag: de bouwwaarde uit je offerte × het aantal resterende maanden van de minimumlooptijd ÷ 36, met een maximum van de abonnementsvergoedingen voor die resterende maanden (artikel 9 lid 3 van de algemene voorwaarden). We dragen de website en de code die we speciaal voor jou maakten aan je over zodra je alle openstaande facturen en het uitstapbedrag hebt betaald. Je gegevens krijg je altijd mee. Zie de algemene voorwaarden en je offerte.',
        faq: [
          {
            q: 'Wat kost een website voor een praktijk?',
            a: 'De bouw kost vanaf €500 excl. btw en de eindprijs staat in je offerte. Betaal je voor de bouw en betaal je per maand, dan kun je opzeggen met één maand opzegtermijn. Betaal je per jaar, dan loopt je abonnement een jaar. Zeg je niet uiterlijk één maand voor de verlenging schriftelijk op, dan wordt het met een jaar verlengd. Kies je voor minimaal 36 maanden hosting, dan betaal je €0 voor de bouw. Dat kan bij elk pakket.¹ Extra functies of koppelingen op maat zetten we vooraf in je offerte. Hosting kost vanaf €19,95 per maand excl. btw.',
          },
          {
            q: 'Kunnen jullie een afsprakenmodule of boekingssysteem koppelen?',
            a: 'Dat bekijken we per situatie. Een koppeling beloven we niet vooraf: in het gesprek zeggen we eerlijk of het kan en wat dat voor de offerte betekent.',
          },
          {
            q: 'Kan de website patiëntgegevens verwerken?',
            a: 'De website is bedoeld als informatiewebsite: wie je bent, wat je doet, tarieven, openingstijden en contact. Een patiëntdossier of patiëntportaal bouwen we alleen als dat vooraf in de offerte is afgesproken. Een contactformulier verzamelt wel persoonsgegevens, en wat bezoekers in een tekstveld typen kun je niet altijd sturen. Gaat het om gezondheidsgegevens, dan gelden strengere regels (AVG, artikel 9) en bespreken we vooraf wat nodig is. Voor persoonsgegevens die wij voor je verwerken sluiten we een verwerkersovereenkomst met je af, bij elk pakket.',
          },
          {
            q: 'Moet ik zelf een ontwerp hebben?',
            a: 'Nee. Heb je geen ontwerper, dan kunnen we je in contact brengen met een ontwerpstudio. Je kiest zelf. Wij verkopen zelf geen ontwerp.',
          },
        ],
        ctaEyebrow: 'Aan de slag',
        ctaTitle: 'Een heldere offerte, geen verrassingen achteraf',
        ctaText:
          'Vertel wat je praktijk nodig heeft, dan komen we terug met een offerte waarin de kosten en voorwaarden staan.',
        ctaButton: 'Vraag een offerte aan',
      },
      en: {
        metaTitle: 'Website for your practice · Rinsly',
        metaDescription:
          'Rinsly builds and hosts your practice’s website and looks after the technology, from your own design. Prices in numbers. For business clients only.',
        eyebrow: 'For practices and healthcare entrepreneurs',
        title: 'Your practice’s website, built, hosted and maintained.',
        intro:
          'Patients search, compare and book an appointment. Your website is often their first contact with your practice. Rinsly builds the site from your own design, hosts it and looks after the technology, so you can focus on your practice. No design yet? We can introduce you to a design studio: you choose. For business clients only.',
        buttons: ['Request a quote', 'See the pricing'],
        cards: [
          {
            title: 'You focus on your practice, we on the technology',
            description:
              'Hosting, a secure connection (the padlock in the address bar) and software updates are in one monthly fee, from €19.95 a month excl. VAT. Updates to our software are included in the monthly fee. Work outside the plan is extra work, agreed in advance.',
          },
          {
            title: 'Edit texts, rates and team yourself',
            description:
              'A new practitioner, a new location or different opening hours? You manage texts, pages and media yourself in the CMS. You review changes in the staging environment first, before they go live.',
          },
          {
            title: 'The design stays as it was conceived',
            description:
              'We build from your design. Type scale, spacing and responsive behaviour live in the engine, so the design survives the build.',
          },
          {
            title: 'Help with changes, if you want it',
            description:
              'Growth (€99.95 a month excl. VAT) includes up to 1 hour of changes a month and one dedicated point of contact. Other work is billed as extra work at €95 an hour excl. VAT, agreed in advance.',
          },
          {
            title: 'Prices in numbers, known up front',
            description:
              'The build costs from €500 excl. VAT. If you choose hosting for at least 36 months, you pay €0 for the build. This is available on every plan.¹ We list additional features or custom integrations in your quote in advance. The plan does not follow the number of pages, but how much the site stores and how much traffic it draws.',
          },
        ],
        note: '¹ If you stop within the 36 months (counted from the start date in your quote), you pay an exit amount: the build value in your quote × the number of remaining months of the minimum term ÷ 36, up to a maximum of the subscription fees for those remaining months (article 9(3) of the general terms). We transfer the website and the code we made specifically for you once you have paid all outstanding invoices and the exit amount. You always receive your data. See the general terms and your quote.',
        faq: [
          {
            q: 'What does a website for a practice cost?',
            a: "The build costs from €500 excl. VAT and the final price is stated in your quote. If you pay for the build and pay monthly, you can cancel with one month’s notice. If you pay yearly, your subscription runs for one year. Unless you cancel in writing at least one month before renewal, it renews for another year. If you choose hosting for at least 36 months, you pay €0 for the build. This is available on every plan.¹ We list additional features or custom integrations in your quote in advance. Hosting costs from €19.95 a month excl. VAT.",
          },
          {
            q: 'Can you connect an appointment module or booking system?',
            a: 'We look at that case by case. We do not promise a connection in advance: in the conversation we tell you honestly whether it is possible and what it means for the quote.',
          },
          {
            q: 'Can the website handle patient data?',
            a: 'The website is meant as an information website: who you are, what you do, rates, opening hours and contact. We only build a patient file or patient portal if it is agreed in the quote beforehand. A contact form does collect personal data, and you cannot always control what visitors type in a text field. If health data are involved, stricter rules apply (GDPR, article 9) and we discuss up front what is needed. For personal data we process for you we sign a data processing agreement with you, on every plan.',
          },
          {
            q: 'Do I need a design of my own?',
            a: 'No. If you have no designer, we can introduce you to a design studio. You choose. We do not sell design ourselves.',
          },
        ],
        ctaEyebrow: 'Get started',
        ctaTitle: 'A clear quote, no surprises later',
        ctaText:
          'Tell us what your practice needs and we will come back with a quote that states the costs and terms.',
        ctaButton: 'Request a quote',
      },
    },
  },
  {
    key: 'kantoren',
    slug: 'website-voor-kantoren',
    source: 'copy-niche-professional-services.md',
    pageTitle: { nl: 'Website voor kantoren', en: 'Website for firms' },
    secondary: { url: '/check' },
    copy: {
      nl: {
        metaTitle: 'Website laten bouwen voor kantoren en adviesbureaus · Rinsly',
        metaDescription:
          'Rinsly bouwt en host de website van je kantoor of adviesbureau, voor een maandbedrag dat in de offerte staat. Alleen voor zakelijke opdrachtgevers.',
        eyebrow: 'Voor kantoren en adviesbureaus',
        title: 'De website van je kantoor, gebouwd en bijgehouden door één partij.',
        intro:
          'Je website is je visitekaartje bij nieuwe klanten, maar niemand in huis wil de techniek bijhouden. Rinsly bouwt de site vanuit je eigen ontwerp, host hem en onderhoudt hem, voor een maandbedrag dat in de offerte staat. Heb je nog geen ontwerp, dan kunnen we je in contact brengen met een ontwerpstudio: je kiest zelf. Alleen voor zakelijke opdrachtgevers.',
        buttons: ['Vraag een offerte aan', 'Gratis websitecheck'],
        cards: [
          {
            title: 'Eén partij, één maandbedrag',
            description:
              'Hosting, een beveiligde verbinding (het slotje in de adresbalk) en updates zitten in één maandbedrag, vanaf €19,95 per maand excl. btw. Updates van onze software zitten in het maandbedrag. Werk buiten het abonnement is meerwerk, vooraf afgestemd. De limieten voor opslag en verkeer staan vooraf in cijfers op de pagina met prijzen.',
          },
          {
            title: 'Geen WordPress-plug-ins',
            description:
              'Onze sites draaien niet op WordPress en gebruiken geen WordPress-plug-ins. Kwetsbaarheden in zulke plug-ins zijn dus niet van toepassing op je site. Een website zonder enig risico bestaat niet: ook onze eigen software krijgt beveiligingsupdates. In 2025 telde Patchstack 11.334 nieuwe kwetsbaarheden in het WordPress-ecosysteem, 91% daarvan in plug-ins. Een beveiligingsprobleem lossen we één keer op voor alle websites. (Bron: Patchstack, State of WordPress Security in 2026, bijgewerkt 25 februari 2026, patchstack.com/whitepaper/state-of-wordpress-security-in-2026/.)',
          },
          {
            title: 'Teksten zelf aanpassen, vóór je live gaat',
            description:
              'Je site heeft een volwaardig CMS: je beheert teksten, pagina’s en media zelf. Elke site krijgt een staging-omgeving, zodat je wijzigingen kunt bekijken vóór ze live gaan.',
          },
          {
            title: 'Wijzigingen: in het pakket of per uur',
            description:
              'Growth (€99,95 per maand excl. btw) bevat tot 1 uur wijzigingen per maand en één vast aanspreekpunt. Overig werk is meerwerk tegen €95 per uur excl. btw, vooraf afgestemd.',
          },
          {
            title: 'Jouw gegevens zijn van jou',
            description:
              'Je gegevens krijg je altijd mee. De website en de code die we speciaal voor jou maakten, dragen we aan je over zodra je alle openstaande facturen en een eventueel uitstapbedrag hebt betaald. Algemene onderdelen van Rinsly mag je daarna blijven gebruiken voor je website. Zie de algemene voorwaarden en je offerte.',
          },
        ],
        note: '¹ Stop je binnen de 36 maanden (gerekend vanaf de startdatum in je offerte), dan betaal je een uitstapbedrag: de bouwwaarde uit je offerte × het aantal resterende maanden van de minimumlooptijd ÷ 36, met een maximum van de abonnementsvergoedingen voor die resterende maanden (artikel 9 lid 3 van de algemene voorwaarden). We dragen de website en de code die we speciaal voor jou maakten aan je over zodra je alle openstaande facturen en het uitstapbedrag hebt betaald. Je gegevens krijg je altijd mee. Zie de algemene voorwaarden en je offerte.',
        faq: [
          {
            q: 'Is 36 maanden niet lang?',
            a: 'Het is een keuze, geen verplichting. Kies je voor minimaal 36 maanden hosting, dan betaal je €0 voor de bouw. Dat kan bij elk pakket.¹ Extra functies of koppelingen op maat zetten we vooraf in je offerte. Kies je liever voor betaalde bouw, dan kost de bouw vanaf €500 excl. btw. Betaal je voor de bouw en betaal je per maand, dan kun je opzeggen met één maand opzegtermijn. Betaal je per jaar, dan loopt je abonnement een jaar. Zeg je niet uiterlijk één maand voor de verlenging schriftelijk op, dan wordt het met een jaar verlengd.',
          },
          {
            q: 'Wat krijg ik voor €39,95, en wat voor €99,95?',
            a: 'Care (€39,95 per maand excl. btw) is hosting met updates voor de beveiliging en je beheerscherm voor sites die wij bouwden. Wijzigingen zijn daarbij niet inbegrepen. Growth (€99,95) voegt tot 1 uur wijzigingen per maand en één vast aanspreekpunt toe.',
          },
          {
            q: 'Zit ik vast aan Rinsly?',
            a: 'Dat hangt af van je route. Kies je geen bouwkosten bij 36 maanden hosting, dan geldt een minimumlooptijd van 36 maanden; stop je eerder, dan betaal je een uitstapbedrag. Je betaalt een deel van de bouwwaarde uit je offerte, naar verhouding van de maanden die nog over zijn, en nooit meer dan de hosting voor die maanden (zie ¹). Betaal je voor de bouw en betaal je per maand, dan kun je opzeggen met één maand opzegtermijn. Betaal je per jaar, dan loopt je abonnement een jaar. Zeg je niet uiterlijk één maand voor de verlenging schriftelijk op, dan wordt het met een jaar verlengd. Je gegevens krijg je altijd mee. De website en de code die we speciaal voor jou maakten, dragen we aan je over zodra je alle openstaande facturen en een eventueel uitstapbedrag hebt betaald. Algemene onderdelen van Rinsly mag je daarna blijven gebruiken voor je website. Zie de algemene voorwaarden en je offerte.',
          },
          {
            q: 'Kunnen we een verwerkersovereenkomst afsluiten?',
            a: 'Ja. Verwerken wij persoonsgegevens voor je, bijvoorbeeld via je beheerscherm of een formulier, dan sluiten we een verwerkersovereenkomst (AVG) met je af, bij elk pakket. Wat daar precies in moet staan, bespreken we in een gesprek.',
          },
        ],
        ctaEyebrow: 'Aan de slag',
        ctaTitle: 'Een heldere offerte, geen verrassingen achteraf',
        ctaText:
          'Vertel wat je nodig hebt, dan komen we terug met een offerte waarin de kosten en voorwaarden staan. Wil je eerst weten hoe je huidige site ervoor staat? Laat hem gratis meten.',
        ctaButton: 'Vraag een offerte aan',
      },
      en: {
        metaTitle: 'Website for firms and advisory practices · Rinsly',
        metaDescription:
          'Rinsly builds and hosts the website of your firm or advisory practice, for a monthly fee stated in your quote. For business clients only.',
        eyebrow: 'For firms and advisory practices',
        title: 'Your firm’s website, built and maintained by one party.',
        intro:
          'Your website is your calling card with new clients, but nobody in-house wants to look after the technology. Rinsly builds the site from your own design, hosts it and maintains it, for a monthly fee stated in your quote. No design yet? We can introduce you to a design studio: you choose. For business clients only.',
        buttons: ['Request a quote', 'Free website check'],
        cards: [
          {
            title: 'One party, one monthly fee',
            description:
              'Hosting, a secure connection (the padlock in the address bar) and updates are in one monthly fee, from €19.95 a month excl. VAT. Updates to our software are included in the monthly fee. Work outside the plan is extra work, agreed in advance. The storage and traffic limits are stated up front in figures on the pricing page.',
          },
          {
            title: 'No WordPress plug-ins',
            description:
              'Our sites do not run on WordPress and use no WordPress plug-ins. Vulnerabilities in such plug-ins therefore do not apply to your site. A website with no risk at all does not exist: our own software also receives security updates. In 2025 Patchstack counted 11,334 new vulnerabilities in the WordPress ecosystem, 91% of them in plug-ins. We fix a security problem once for every website. (Source: Patchstack, State of WordPress Security in 2026, updated 25 February 2026, patchstack.com/whitepaper/state-of-wordpress-security-in-2026/.)',
          },
          {
            title: 'Edit your texts yourself, before you go live',
            description:
              'Your site has a full CMS: you manage texts, pages and media yourself. Every site gets a staging environment, so you can review changes before they go live.',
          },
          {
            title: 'Changes: in the plan or by the hour',
            description:
              'Growth (€99.95 a month excl. VAT) includes up to 1 hour of changes a month and one dedicated point of contact. Other work is billed as extra work at €95 an hour excl. VAT, agreed in advance.',
          },
          {
            title: 'Your data is yours',
            description:
              'You always receive your data. We transfer the website and the code we made specifically for you once you have paid all outstanding invoices and any exit amount. You can then keep using Rinsly’s general components for your website. See the general terms and your quote.',
          },
        ],
        note: '¹ If you stop within the 36 months (counted from the start date in your quote), you pay an exit amount: the build value in your quote × the number of remaining months of the minimum term ÷ 36, up to a maximum of the subscription fees for those remaining months (article 9(3) of the general terms). We transfer the website and the code we made specifically for you once you have paid all outstanding invoices and the exit amount. You always receive your data. See the general terms and your quote.',
        faq: [
          {
            q: 'Isn’t 36 months long?',
            a: 'It is a choice, not an obligation. If you choose hosting for at least 36 months, you pay €0 for the build. This is available on every plan.¹ We list additional features or custom integrations in your quote in advance. If you prefer to pay for the build, it costs from €500 excl. VAT. If you pay for the build and pay monthly, you can cancel with one month’s notice. If you pay yearly, your subscription runs for one year. Unless you cancel in writing at least one month before renewal, it renews for another year.',
          },
          {
            q: 'What do I get for €39.95, and what for €99.95?',
            a: 'Care (€39.95 a month excl. VAT) is hosting with updates to security and your dashboard for sites we built. Changes are not included. Growth (€99.95) adds up to 1 hour of changes a month and one dedicated point of contact.',
          },
          {
            q: 'Am I locked in to Rinsly?',
            a: "That depends on your route. If you choose no build fee on 36 months of hosting, a minimum term of 36 months applies; if you stop earlier, you pay an exit amount. You pay part of the build value in your quote, in proportion to the months remaining, and never more than the hosting for those months (see ¹). If you pay for the build and pay monthly, you can cancel with one month’s notice. If you pay yearly, your subscription runs for one year. Unless you cancel in writing at least one month before renewal, it renews for another year. You always receive your data. We transfer the website and the code we made specifically for you once you have paid all outstanding invoices and any exit amount. You can then keep using Rinsly’s general components for your website. See the general terms and your quote.",
          },
          {
            q: 'Can we sign a data processing agreement?',
            a: 'Yes. If we process personal data for you, for example through your dashboard or a form, we sign a data processing agreement (GDPR) with you, on every plan. We discuss what exactly it needs to cover in a conversation.',
          },
        ],
        ctaEyebrow: 'Get started',
        ctaTitle: 'A clear quote, no surprises later',
        ctaText:
          'Tell us what you need and we will come back with a quote that states the costs and terms. Want to know first how your current site is doing? Have it measured for free.',
        ctaButton: 'Request a quote',
      },
    },
  },
  {
    key: 'ontwerpstudios',
    slug: 'voor-ontwerpstudios',
    source: 'copy-niche-studios.md',
    pageTitle: { nl: 'Voor ontwerpstudio’s', en: 'For design studios' },
    secondary: { page: 'partnerprogramma' },
    copy: {
      nl: {
        metaTitle: 'Bouw en hosting voor ontwerpstudio’s en ontwerpers · Rinsly',
        metaDescription:
          'Jij ontwerpt, Rinsly bouwt het ontwerp als applicatie en host het. Jij kunt meeverdienen aan het abonnement, volgens de partnervoorwaarden.',
        eyebrow: 'Voor ontwerpstudio’s en freelance ontwerpers',
        title: 'Jij ontwerpt. Wij bouwen en hosten de website van je klant.',
        intro:
          'Vraagt een klant wie de website bouwt en host? Dan hoef jij geen developer te zoeken en geen hosting te regelen. Jij levert je ontwerp aan, in elk programma dat je gebruikt. Rinsly bouwt de website, houdt hem online en voert de updates uit. Jij kunt meeverdienen aan het abonnement, volgens de partnervoorwaarden.',
        buttons: ['Vraag een partnergesprek aan', 'Bekijk het partnerprogramma'],
        cards: [
          {
            title: 'Jij blijft ontwerpen',
            description:
              'Bouw, hosting en updates zijn ons werk. Je hoeft geen developer te zoeken en geen hosting of updates zelf te regelen.',
          },
          {
            title: 'Van jouw ontwerp naar een werkende website',
            description:
              'We bouwen vanuit je ontwerp. Onze software legt lettergroottes, tussenruimte en de weergave op mobiel vast, zodat de website eruitziet zoals hij is ontworpen.',
          },
          {
            title: 'Alle websites op dezelfde software',
            description:
              'We bouwen elke website met dezelfde software van Rinsly, zonder WordPress-plug-ins. Een beveiligingsprobleem lossen we één keer op voor alle websites.',
          },
          {
            title: 'Rinsly factureert je klant rechtstreeks',
            description:
              'Rinsly factureert je klant altijd rechtstreeks en betaalt jouw aandeel uit zodra die factuur betaald is. De overeenkomst voor bouw en hosting loopt tussen Rinsly en de eindklant. Het aandeel en de voorwaarden staan op de partnerpagina.',
          },
          {
            title: 'Prijzen in getallen, vooraf bekend',
            description:
              'Je klant betaalt voor hosting vanaf €19,95 per maand (One-pager), €39,95 (Care) of €99,95 (Growth), excl. btw. De bouw kost vanaf €500 excl. btw. Kiest de klant voor minimaal 36 maanden hosting, dan betaalt de klant €0 voor de bouw. Dat kan bij elk pakket.¹ Extra functies of koppelingen op maat zetten we vooraf in de offerte. Elk pakket vermeldt hoeveel de website kan opslaan en hoeveel verkeer is inbegrepen.',
          },
        ],
        note: '¹ Stopt de klant binnen de 36 maanden (gerekend vanaf de startdatum in de offerte), dan betaalt de klant een uitstapbedrag: de bouwwaarde uit de offerte × het aantal resterende maanden van de minimumlooptijd ÷ 36, met een maximum van de abonnementsvergoedingen voor die resterende maanden (artikel 9 lid 3 van de algemene voorwaarden). We dragen de website en de code die we speciaal voor de klant maakten over zodra de klant alle openstaande facturen en het uitstapbedrag heeft betaald. De gegevens krijgt de klant altijd mee. Zie de algemene voorwaarden en de offerte.',
        faq: [
          {
            q: 'Neemt Rinsly mijn klant over?',
            a: 'Nee. Rinsly ontwerpt niet en verkoopt geen ontwerp. In de partnervoorwaarden staat dat Rinsly de klanten van een partner niet achter zijn rug om benadert voor ontwerpwerk. De overeenkomst voor bouw en hosting loopt tussen Rinsly en de eindklant. Dat is de standaard.',
          },
          {
            q: 'Wat moet ik aanleveren?',
            a: 'Je kunt je ontwerp aanleveren uit elk programma dat je gebruikt. Welke bestanden en formaten we aankunnen, bespreken we in het eerste gesprek.',
          },
          {
            q: 'Wat betaalt mijn klant?',
            a: 'Hosting vanaf €19,95 per maand (excl. btw). De bouw kost vanaf €500 excl. btw. Betaalt de klant voor de bouw en per maand, dan kan de klant opzeggen met één maand opzegtermijn. Betaalt de klant per jaar, dan loopt het abonnement een jaar. Zegt de klant niet uiterlijk één maand voor de verlenging schriftelijk op, dan wordt het abonnement met een jaar verlengd. Kiest de klant voor minimaal 36 maanden hosting, dan betaalt de klant €0 voor de bouw. Dat kan bij elk pakket.¹ Extra functies of koppelingen op maat zetten we vooraf in de offerte. Wijzigingen buiten de inbegrepen uren zijn meerwerk tegen €95 per uur (excl. btw), vooraf afgestemd.',
          },
          {
            q: 'Wat krijgt mijn klant mee als het stopt?',
            a: 'De klant krijgt de gegevens altijd mee. De website en de code die we speciaal voor de klant maakten, dragen we over zodra de klant alle openstaande facturen en een eventueel uitstapbedrag heeft betaald. Algemene onderdelen van Rinsly mag de klant daarna blijven gebruiken voor zijn website. Zie de algemene voorwaarden en de offerte.',
          },
        ],
        ctaEyebrow: 'Aan de slag',
        ctaTitle: 'Zullen we het gewoon bespreken?',
        ctaText:
          'Vertel wat je maakt en hoe je het nu oplevert. Past het niet, dan zeggen we dat. Bouw je zelf websites en wil je dat blijven doen? Dan is dit eerlijk gezegd minder iets voor jou.',
        ctaButton: 'Vraag een partnergesprek aan',
      },
      en: {
        metaTitle: 'Build and hosting for design studios and designers · Rinsly',
        metaDescription:
          'You design, Rinsly builds the design as an application and hosts it. You can earn a share of the subscription, under the partner terms.',
        eyebrow: 'For design studios and freelance designers',
        title: 'You design. We build and host your client’s website.',
        intro:
          'Does a client ask who builds and hosts the website? Then you do not have to find a developer or arrange hosting. You supply your design, made in any tool you use. Rinsly builds the website, keeps it online and carries out the updates. You can earn a share of the subscription, under the partner terms.',
        buttons: ['Request a partner conversation', 'See the partner programme'],
        cards: [
          {
            title: 'You keep designing',
            description:
              'Build, hosting and updates are our job. You do not have to find a developer or arrange hosting or updates yourself.',
          },
          {
            title: 'From your design to a working website',
            description:
              'We build from your design. Our software sets the font sizes, spacing and mobile layout, so the website looks the way it was designed.',
          },
          {
            title: 'All websites on the same software',
            description:
              'We build every website with the same Rinsly software, without WordPress plug-ins. We fix a security problem once for every website.',
          },
          {
            title: 'Rinsly invoices your client directly',
            description:
              'Rinsly always invoices your client directly and pays your share once that invoice is settled. The agreement for build and hosting is between Rinsly and the end client. The share and the terms are on the partner page.',
          },
          {
            title: 'Prices in numbers, known up front',
            description:
              'Your client pays for hosting from €19.95 a month (One-pager), €39.95 (Care) or €99.95 (Growth), excl. VAT. The build costs from €500 excl. VAT. If the client chooses hosting for at least 36 months, the client pays €0 for the build. This is available on every plan.¹ We list additional features or custom integrations in the quote in advance. Each plan lists how much the website can store and how much traffic is included.',
          },
        ],
        note: '¹ If the client stops within the 36 months (counted from the start date in the quote), the client pays an exit amount: the build value in the quote × the number of remaining months of the minimum term ÷ 36, up to a maximum of the subscription fees for those remaining months (article 9(3) of the general terms). We transfer the website and the code we made specifically for the client once the client has paid all outstanding invoices and the exit amount. The client always receives the data. See the general terms and the quote.',
        faq: [
          {
            q: 'Does Rinsly take over my client?',
            a: "No. Rinsly does not design and does not sell design. The partner terms say Rinsly does not approach a partner's clients behind his back for design work. The agreement for build and hosting is between Rinsly and the end client. That is the standard.",
          },
          {
            q: 'What do I have to supply?',
            a: 'You can supply your design from any tool you use. We go through which files and formats we can work with in the first conversation.',
          },
          {
            q: 'What does my client pay?',
            a: "Hosting from €19.95 a month (excl. VAT). The build costs from €500 excl. VAT. If the client pays for the build and pays monthly, the client can cancel with one month’s notice. If the client pays yearly, the subscription runs for one year. Unless the client cancels in writing at least one month before renewal, the subscription renews for another year. If the client chooses hosting for at least 36 months, the client pays €0 for the build. This is available on every plan.¹ We list additional features or custom integrations in the quote in advance. Changes beyond the included hours are billed as extra work at €95 an hour (excl. VAT), agreed in advance.",
          },
          {
            q: 'What does my client receive if it stops?',
            a: 'The client always receives the data. We transfer the website and the code we made specifically for the client once the client has paid all outstanding invoices and any exit amount. The client can then keep using Rinsly’s general components for that website. See the general terms and the quote.',
          },
        ],
        ctaEyebrow: 'Get started',
        ctaTitle: 'Shall we just talk it through?',
        ctaText:
          'Tell us what you make and how you deliver it today. If it doesn’t fit, we’ll say so. Do you build websites yourself and want to keep doing that? Then, honestly, this is less for you.',
        ctaButton: 'Request a partner conversation',
      },
    },
  },
]
