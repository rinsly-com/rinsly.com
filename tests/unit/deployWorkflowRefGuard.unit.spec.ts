import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '../..')

function workflow(name: string): string {
  return readFileSync(join(root, '.github/workflows', name), 'utf8')
}

function jobIf(source: string): string | null {
  const match = source.match(/^    if: (.+)$/m)
  return match ? match[1].trim() : null
}

describe('deploy workflows refuse a manual run from the wrong branch', () => {
  it('runs the accp deploy only from develop', () => {
    expect(jobIf(workflow('deploy-accp.yml'))).toBe("github.ref == 'refs/heads/develop'")
  })

  it('runs a manual prod deploy only from main, and still allows push and repository_dispatch', () => {
    const source = workflow('deploy-prod.yml')
    expect(jobIf(source)).toBe(
      "github.event_name != 'workflow_dispatch' || github.ref == 'refs/heads/main'",
    )
    expect(source).toContain(
      "ref: ${{ github.event_name == 'repository_dispatch' && 'main' || github.ref }}",
    )
  })
})
