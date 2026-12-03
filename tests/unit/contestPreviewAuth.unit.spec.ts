/* eslint-disable @typescript-eslint/no-unsafe-return -- test file */
import { describe, expect, it, vi } from 'vitest'

const resolvePreview = vi.fn()

vi.mock('@/lib/siteCorePreview', () => ({
  resolvePreview: (...args: unknown[]) => resolvePreview(...args),
}))

import { isContestPreviewAdmin, resolveContestPreview } from '@/lib/contestPreviewAuth'

describe('isContestPreviewAdmin matches the repo admin role', () => {
  it('is true only when the user has the admin role', () => {
    expect(isContestPreviewAdmin({ roles: ['admin'] })).toBe(true)
    expect(isContestPreviewAdmin({ roles: ['admin', 'editor'] })).toBe(true)
    expect(isContestPreviewAdmin({ roles: ['editor'] })).toBe(false)
    expect(isContestPreviewAdmin({ roles: [] })).toBe(false)
    expect(isContestPreviewAdmin({})).toBe(false)
    expect(isContestPreviewAdmin(null)).toBe(false)
    expect(isContestPreviewAdmin(undefined)).toBe(false)
  })
})

describe('resolveContestPreview requires ?preview=1, a valid session, and admin', () => {
  it('stays not-previewing when resolvePreview already said no', async () => {
    resolvePreview.mockResolvedValue({ isPreview: false, serverURL: '' })
    const getUser = vi.fn()
    await expect(
      resolveContestPreview({ config: {} as never, searchParams: Promise.resolve({ preview: '1' }), getUser }),
    ).resolves.toEqual({ isPreview: false, serverURL: '' })
    expect(getUser).not.toHaveBeenCalled()
  })

  it('allows an admin when resolvePreview authenticated the request', async () => {
    resolvePreview.mockResolvedValue({ isPreview: true, serverURL: 'http://localhost:3000' })
    const getUser = vi.fn().mockResolvedValue({ roles: ['admin'] })
    await expect(
      resolveContestPreview({ config: {} as never, searchParams: Promise.resolve({ preview: '1' }), getUser }),
    ).resolves.toEqual({ isPreview: true, serverURL: 'http://localhost:3000' })
  })

  it('returns isPreview: false for a signed-in editor, so the route 404s a draft-only page', async () => {
    resolvePreview.mockResolvedValue({ isPreview: true, serverURL: 'http://localhost:3000' })
    const getUser = vi.fn().mockResolvedValue({ roles: ['editor'] })
    await expect(
      resolveContestPreview({ config: {} as never, searchParams: Promise.resolve({ preview: '1' }), getUser }),
    ).resolves.toEqual({ isPreview: false, serverURL: 'http://localhost:3000' })
  })

  it('returns isPreview: false when auth yields no user', async () => {
    resolvePreview.mockResolvedValue({ isPreview: true, serverURL: 'http://localhost:3000' })
    const getUser = vi.fn().mockResolvedValue(null)
    await expect(
      resolveContestPreview({ config: {} as never, getUser }),
    ).resolves.toEqual({ isPreview: false, serverURL: 'http://localhost:3000' })
  })
})
