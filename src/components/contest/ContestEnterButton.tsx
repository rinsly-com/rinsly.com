'use client'

import { openContestEntry } from './contestEntryOpen'

/** Hero "Doe mee". Same class the lens parks on. Opens the wizard, it does not scroll. */
export function ContestEnterButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      className="contest-cta inline-flex w-full items-center justify-center border-[3px] border-accent bg-accent px-6 py-5 text-center text-[clamp(28px,8vw,52px)] leading-none font-extrabold tracking-[-0.03em] whitespace-nowrap text-accent-ink lg:col-span-2 lg:row-start-2"
      onClick={openContestEntry}
    >
      {label}
    </button>
  )
}
