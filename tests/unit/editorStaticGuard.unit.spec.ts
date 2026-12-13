import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  assertNoEditorStaticOutput,
  editorMarkersInNext,
} from '../../scripts/editorStaticGuard.mjs'

const root = join(import.meta.dirname, '../..')

describe('assertNoEditorStaticOutput: the static export must not ship the editor chunk', () => {
  const makeOut = () => {
    const dir = mkdtempSync(join(tmpdir(), 'out-editor-guard-'))
    mkdirSync(join(dir, '_next/static/chunks'), { recursive: true })
    return { dir, cleanup: () => { rmSync(dir, { recursive: true, force: true }); } }
  }

  it('passes on a clean out/', () => {
    const { dir, cleanup } = makeOut()
    try {
      writeFileSync(join(dir, '_next/static/chunks/app.js'), 'console.log("hello")')
      expect(editorMarkersInNext(dir)).toEqual([])
      expect(() => { assertNoEditorStaticOutput(dir); }).not.toThrow()
    } finally {
      cleanup()
    }
  })

  it('fails when out/_next is missing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'out-editor-guard-'))
    try {
      writeFileSync(join(dir, 'index.html'), '<html></html>')
      expect(() => { assertNoEditorStaticOutput(dir); }).toThrow(/no out\/_next directory/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('fails when out/_next exists but contains no .js files', () => {
    const { dir, cleanup } = makeOut()
    try {
      writeFileSync(join(dir, '_next/static/chunks/app.css'), 'body{}')
      expect(() => { assertNoEditorStaticOutput(dir); }).toThrow(/no \.js files under out\/_next/)
    } finally {
      cleanup()
    }
  })

  it('fails on RINSLY_EDITOR_OVERLAY_CHUNK in any _next file, including nested ones', () => {
    const { dir, cleanup } = makeOut()
    try {
      mkdirSync(join(dir, '_next/static/media'), { recursive: true })
      writeFileSync(join(dir, '_next/static/media/x.js'), 'if(process.env.RINSLY_EDITOR_OVERLAY_CHUNK){}')
      expect(editorMarkersInNext(dir)).toEqual(['_next/static/media/x.js: RINSLY_EDITOR_OVERLAY_CHUNK'])
      expect(() => { assertNoEditorStaticOutput(dir); }).toThrow(/editor overlay chunk/)
    } finally {
      cleanup()
    }
  })

  it('fails on a /api/editor/ call in the bundle, and ignores files outside _next', () => {
    const { dir, cleanup } = makeOut()
    try {
      writeFileSync(join(dir, 'notes.txt'), '/api/editor/ is fine outside _next')
      writeFileSync(join(dir, '_next/static/chunks/app.js'), 'console.log("ok")')
      expect(() => { assertNoEditorStaticOutput(dir); }).not.toThrow()
      writeFileSync(join(dir, '_next/static/chunks/editor.js'), 'fetch("/api/editor/session")')
      expect(editorMarkersInNext(dir)).toEqual(['_next/static/chunks/editor.js: /api/editor/'])
      expect(() => { assertNoEditorStaticOutput(dir); }).toThrow(/api\/editor/)
    } finally {
      cleanup()
    }
  })

  it('build-static.mjs runs the guard next to the contest guard', () => {
    const build = readFileSync(join(root, 'scripts/build-static.mjs'), 'utf8')
    expect(build).toContain("assertNoEditorStaticOutput(path.join(root, 'out'))")
    expect(build.indexOf('assertNoContestStaticOutput(path.join')).toBeLessThan(
      build.indexOf('assertNoEditorStaticOutput(path.join'),
    )
  })
})
