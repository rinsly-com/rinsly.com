'use client'

import { openContestEntry } from './contestEntryOpen'

/**
 * Hero "Doe mee". Same class the lens parks on. Opens the wizard, it does not scroll.
 * Two labels, one visible: "Opens soon" until the contestEntry block on the same page is
 * ticked open (K3). The block renders a [data-contest-entries="open"] marker; the CSS in
 * globals.css swaps the labels from it, so the static page needs no script and a page without
 * the marker stays closed.
 */
export function ContestEnterButton({ label, closedLabel }: { label: string; closedLabel: string }) {
  return (
    <button
      type="button"
      className="contest-cta inline-flex w-full items-center justify-center border-[3px] border-accent bg-accent px-6 py-5 text-center text-[clamp(28px,8vw,52px)] leading-none font-extrabold tracking-[-0.03em] whitespace-nowrap text-accent-ink lg:col-span-2 lg:row-start-2"
      onClick={openContestEntry}
    >
      <span className="contest-enter-closed">{closedLabel}</span>
      <span className="contest-enter-open">{label}</span>
    </button>
  )
}
