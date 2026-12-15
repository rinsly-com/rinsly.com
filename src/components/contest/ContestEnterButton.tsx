'use client'

import { useSyncExternalStore } from 'react'

import { type ContestEntryGate, contestEntryGate, contestWindowState } from '@/lib/contestSlugs'

import { useContestEntriesOpen } from './ContestEntriesFlag'
import { openContestEntry } from './contestEntryOpen'

const noSubscribe = () => () => undefined

/**
 * Hero "Doe mee". Same class the lens parks on. Opens the wizard, it does not scroll.
 * One label per state, the same states as the dialog (contestEntryGate): "Opens soon" while the
 * entries flag is off (K3), "Enter" while it is on, "Closed" from closesAt on, whatever the flag
 * says (Bugbot on #193: the hero must not say "opens soon" after the close). The flag arrives from
 * the server; the close is read from the visitor's clock after mount, so a static page that was
 * built before 12 Apr 17:00 still turns to "Closed" on time. `serverClosed` is the server's
 * reading, used for the server HTML and for hydration.
 */
export function ContestEnterButton({
  entriesOpen: entriesOpenProp,
  labels,
  serverClosed,
}: {
  /** Overrides the provider value (tests). Normally absent: the flag comes from ContestEntriesFlagProvider. */
  entriesOpen?: boolean
  labels: Record<ContestEntryGate, string>
  serverClosed: boolean
}) {
  // The server resolved the flag (template.tsx); this component also runs in the admin live preview
  // (client, no env), so it never reads the env itself. No provider = closed.
  const entriesFlag = useContestEntriesOpen()
  const entriesOpen = entriesOpenProp ?? entriesFlag
  const closed = useSyncExternalStore(
    noSubscribe,
    () => contestWindowState(new Date()) === 'closed',
    () => serverClosed,
  )
  const gate = contestEntryGate({
    entriesOpen,
    windowState: closed ? 'closed' : 'open',
    apiClosed: false,
  })
  const label = labels[gate]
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
