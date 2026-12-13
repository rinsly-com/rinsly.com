import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-d1-sqlite'

import { runNichePages } from '../lib/contentRefactor/nichePages'

/**
 * Content-only migration (no schema change). Creates the four niche landing pages
 * (/website-voor-cultuur, /website-voor-praktijken, /website-voor-kantoren,
 * /voor-ontwerpstudios; NL and EN) as drafts with meta.noindex, never published. Guarded and
 * idempotent: a slug that already exists is never written, and nothing is created when the
 * contact/prijzen/partnerprogramma link targets are missing. See runNichePages in
 * src/lib/contentRefactor/nichePages.ts.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await runNichePages({ payload, req })
}

/**
 * Nothing to undo automatically: the pages are content. Delete the drafts in the CMS if they
 * must go (a person's call; never automatic).
 */
export async function down(_args: MigrateDownArgs): Promise<void> {}
