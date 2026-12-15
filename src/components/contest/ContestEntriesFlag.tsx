'use client'

import { createContext, useContext, type ReactNode } from 'react'

const ContestEntriesFlagContext = createContext<boolean | undefined>(undefined)

/**
 * Holds the server-resolved entries flag (RINSLY_CONTEST_WOERDEN_ENTRIES_ENABLED) for client
 * trees, including the admin live preview (PreviewShell is a client module and has no env). Same
 * pattern as KvkCollectionFlag: the server hands over a boolean, never the env, never a public build variable.
 */
export function ContestEntriesFlagProvider({
  open,
  children,
}: {
  open: boolean
  children: ReactNode
}) {
  return (
    <ContestEntriesFlagContext.Provider value={open}>{children}</ContestEntriesFlagContext.Provider>
  )
}

/** `false` when no provider is mounted, so a missing wrapper fails closed. */
export function useContestEntriesOpen(): boolean {
  return useContext(ContestEntriesFlagContext) ?? false
}
