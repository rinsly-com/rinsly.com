/**
 * Prose nodes (the shape of scripts/seed-contest-copy.ts) to Lexical nodes. A copy of the
 * builders in scripts/seed-contestPages.ts, which seeded the contest pages: a migration
 * must not import from scripts/. tests/unit/contestC1v3.unit.spec.ts checks both give the
 * same nodes.
 */
export type ProseNode =
  | { h: string }
  | { p: string }
  | { ul: readonly string[] }
  | { ol: readonly string[] }

const base = { format: '', indent: 0, version: 1, direction: 'ltr' as const }
const textNode = (text: string, bold: boolean) => ({
  type: 'text',
  text,
  format: bold ? 1 : 0,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})

/** `**bold**` and `[label](url)` only, as in the seed copy. */
function inline(text: string): object[] {
  return text
    .split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g)
    .filter(Boolean)
    .map((part): object => {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
      if (link) {
        return {
          type: 'link',
          fields: { linkType: 'custom', url: link[2], newTab: false },
          children: [textNode(link[1], false)],
          direction: 'ltr',
          format: '',
          indent: 0,
          version: 3,
        }
      }
      const bold = part.startsWith('**') && part.endsWith('**')
      return textNode(bold ? part.slice(2, -2) : part, bold)
    })
}

export function proseNodesToLexical(nodes: readonly ProseNode[]): object[] {
  return nodes.map((node) => {
    if ('h' in node) return { type: 'heading', tag: 'h3', ...base, children: inline(node.h) }
    if ('ul' in node || 'ol' in node) {
      const ordered = 'ol' in node
      const items = 'ol' in node ? node.ol : node.ul
      return {
        type: 'list',
        listType: ordered ? 'number' : 'bullet',
        tag: ordered ? 'ol' : 'ul',
        start: 1,
        ...base,
        children: items.map((item, index) => ({
          type: 'listitem',
          value: index + 1,
          ...base,
          children: inline(item),
        })),
      }
    }
    return {
      type: 'paragraph',
      ...base,
      textFormat: 0,
      textStyle: '',
      children: inline(node.p),
    }
  })
}
