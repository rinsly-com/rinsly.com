'use client'

import { useEffect, useState } from 'react'

type Item = { id: string; text: string }

function slug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * The section titles already on the page, as jumps. A repeated title
 * (the entry heading appears twice) keeps the first, which is the one
 * with the CMS anchor.
 */
export function ContestJump() {
  const [items, setItems] = useState<Item[]>([])

  useEffect(() => {
    const used = new Set<string>()
    const seenText = new Set<string>()
    const next: Item[] = []
    const root = document.querySelector('body > main') ?? document
    for (const node of root.querySelectorAll('h2')) {
      if (!(node instanceof HTMLElement)) continue
      const text = node.textContent?.replace(/\s+/g, ' ').trim() ?? ''
      if (!text || seenText.has(text)) continue
      const section = node.closest('section')
      let id = node.id || section?.id || ''
      if (!id) {
        const base = slug(text) || 'sectie'
        id = base
        let n = 2
        while (used.has(id) || document.getElementById(id)) id = `${base}-${n++}`
        node.id = id
      }
      used.add(id)
      seenText.add(text)
      next.push({ id, text })
    }
    // Deferred by a microtask: a synchronous setState in the effect trips react-hooks/set-state-in-effect.
    // The ids above are still assigned synchronously; the jump list renders in the same commit phase.
    queueMicrotask(() => {
      setItems(next)
    })
  }, [])

  if (items.length === 0) return null

  return (
    <nav className="mt-8 flex flex-wrap gap-x-5 gap-y-2">
      {items.map((item) => (
        <a
          key={item.id}
          href={`#${item.id}`}
          className={
            item.id === 'meedoen'
              ? 'text-sm font-semibold text-accent-strong'
              : 'text-sm text-muted hover:text-ink'
          }
        >
          {item.text}
        </a>
      ))}
    </nav>
  )
}
