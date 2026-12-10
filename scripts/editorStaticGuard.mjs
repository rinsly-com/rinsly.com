// Guard for the static export (out/): the site-core editor overlay chunk and
// its API must never ship to the public site. build:static sets
// NEXT_PUBLIC_RINSLY_EDITOR_CHUNK=false so the chunk is not emitted
// (site-core >= 0.41.3, EditorOverlayLoader). This fails the build if it was.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

export const EDITOR_STATIC_FORBIDDEN_MARKERS = ['RINSLY_EDITOR_OVERLAY_CHUNK', '/api/editor/']

/** Files under outDir/_next that contain an editor marker, as `relative/path: marker`. */
export function editorMarkersInNext(outDir) {
  const nextDir = path.join(outDir, '_next')
  if (!existsSync(nextDir)) return []
  const hits = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
        continue
      }
      if (!entry.isFile()) continue
      const text = readFileSync(full, 'latin1')
      for (const marker of EDITOR_STATIC_FORBIDDEN_MARKERS) {
        if (text.includes(marker)) hits.push(`${path.relative(outDir, full)}: ${marker}`)
      }
    }
  }
  walk(nextDir)
  return hits.sort()
}

export function assertNoEditorStaticOutput(outDir) {
  const hits = editorMarkersInNext(outDir)
  if (hits.length > 0) {
    throw new Error(
      `static export contains the editor overlay chunk or its API (NEXT_PUBLIC_RINSLY_EDITOR_CHUNK must be false): ${hits.slice(0, 20).join(', ')}`,
    )
  }
}
