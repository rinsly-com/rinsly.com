import type { Block } from 'payload'

import { anchor, t, text } from './product/fields'

/**
 * `contestBar` — a 2000s strip other pages can drop in to send visitors to
 * the prijsvraag. The link target is fixed in code (the contest landing).
 * Words come from the CMS. When a field was never set, the renderer uses the
 * card's own lines. Schema: migration 20261213_010000_contest_bar, plus
 * `detail` in 20261213_020000_contest_bar_detail.
 */
export const contestBarBlock: Block = {
  slug: 'contestBar',
  interfaceName: 'ContestBarBlock',
  labels: {
    singular: t('Contest bar', 'Prijsvraagbalk'),
    plural: t('Contest bars', 'Prijsvraagbalken'),
  },
  fields: [
    text('eyebrow', 'Eyebrow', 'Bovenlabel', {
      admin: {
        description: t(
          'Optional. When this has never been set, the contest eyebrow is used.',
          'Optioneel. Als dit nog nooit is ingevuld, komt het bovenlabel van de prijsvraag.',
        ),
      },
    }),
    text('title', 'Title', 'Titel', {
      admin: {
        description: t(
          'Optional. When this has never been set, the contest title is used.',
          'Optioneel. Als dit nog nooit is ingevuld, komt de titel van de prijsvraag.',
        ),
      },
    }),
    text('detail', 'Line', 'Regel', {
      admin: {
        description: t(
          'Optional line under the title. When this has never been set, the card uses its own line.',
          'Optionele regel onder de titel. Als dit nog nooit is ingevuld, gebruikt de balk zijn eigen regel.',
        ),
      },
    }),
    text('buttonLabel', 'Button', 'Knop', {
      admin: {
        description: t(
          'The yellow label. The bar always links to the contest page. When this has never been set, the label is Enter for free / Doe gratis mee.',
          'Het gele label. De balk linkt altijd naar de prijsvraagpagina. Als dit nog nooit is ingevuld, is het label Enter for free / Doe gratis mee.',
        ),
      },
    }),
    anchor(),
  ],
}
