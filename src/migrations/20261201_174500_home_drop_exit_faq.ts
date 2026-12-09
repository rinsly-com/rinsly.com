import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runHomeExitFaq } from '../lib/contentRefactor/homeExitFaq'

/**
 * Content-only migration (no schema change). Lawyer said NO (1 Dec 2026) to
 * the home FAQ item A4 ("Krijg ik mijn gegevens mee als ik stop?" / "Do I get
 * my data if I stop?", whose answer names the "uitstapbedrag (als dat
 * geldt)" / "exit amount (if any)"). This removes that one item from the home
 * draft, NL + EN. Nothing else changes.
 *
 * Writes drafts only, and only where the latest home draft is still exactly
 * the v8 draft (20261127_225300_redesign_v8_content). down() puts the item
 * back only where the draft is untouched and was never published. Never
 * publishes. See src/lib/contentRefactor/homeExitFaq.ts.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runHomeExitFaq({ payload, req, direction: 'up' })
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  await runHomeExitFaq({ payload, req, direction: 'down' })
}
