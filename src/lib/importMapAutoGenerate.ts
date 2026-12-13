/**
 * Payload regenerates `admin/importMap.js` whenever a dev server loads or
 * reloads the config (`admin.importMap.autoGenerate` defaults to true). Outside
 * production this config turns TOTP off, so that rewrite drops the TOTP admin
 * components and brings back the blank accp login (commit 627d144). With
 * auto-generation off, `pnpm generate:importmap` is the only writer, and it
 * generates with the accp components (scripts/generate-importmap-accp.mjs).
 */
export function disableImportMapAutoGenerate<
  T extends { admin: { importMap?: { autoGenerate?: boolean; baseDir?: string } } },
>(config: T): T {
  config.admin.importMap = { ...config.admin.importMap, autoGenerate: false }
  return config
}
