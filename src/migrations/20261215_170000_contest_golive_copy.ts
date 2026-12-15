import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runContestGoLive } from '../lib/contentRefactor/contestGoLive'

/**
 * Content-only migration (no schema change; the snapshot is a copy of 20261215_160738's, the migration
 * before it, which adds the contestEntry entriesOpen column this config needs).
 * Contest go-live copy (Lawyer · Legal fix list of 15 Dec 2026, G5 to G12; Yaron 15 Dec 16:58
 * "Builder preps them as drafts, I review and publish"): writes the new Bekendmaking / publicity
 * wording, the announcement date line, the start-of-entries wording, "owner" instead of "bevoegd"
 * and the "Hoe meedoen" fields + e-mail domain paragraph into new DRAFTS of prijsvraag and
 * prijsvraag-actievoorwaarden, NL and EN, with the guarded runner in
 * src/lib/contentRefactor/contestGoLive.ts. A page where any text is not exactly the expected old
 * text (for example edited by hand) is skipped as a whole and logged. Idempotent. Never publishes.
 *
 * Closed state (Lawyer closed-state-2026-12-15, entries stay closed until Johan's KSB opinion): the
 * same drafts also carry K5 (notYetOpen), K6 (landing lead, replacing G11), K7 to K9 (date wording),
 * and K1/K2 (home bar line and button, NL; the bar must NOT get the open-state G4 text). The home
 * bar is only replaced when it was never set or holds a known earlier text; any other value
 * (a hand edit, a cleared field) skips the home page and is logged. The open-state texts (G11, G4)
 * are kept in contestGoLiveEdits.ts (CONTEST_FORM_LEAD, CONTEST_HOME_BAR) for the swap-back.
 *
 * DO NOT PUBLISH from code: Yaron reviews the drafts in the admin and publishes them. down() is a
 * deliberate no-op: a schema rollback must not write the outdated publicity text back.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runContestGoLive({ payload, req })
}

/** Nothing to undo automatically: discard the drafts in the CMS. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
