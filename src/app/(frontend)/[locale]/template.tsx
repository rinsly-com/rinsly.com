import { KvkCollectionFlagProvider } from '@/components/KvkCollectionFlag'
import { ContestEntriesFlagProvider } from '@/components/contest/ContestEntriesFlag'
import { isKvkCollectionEnabled } from '@/lib/kvkCollectionFlag'
import { contestEntriesOpen } from '@/lib/contestWoerden'

/**
 * Resolves the KvK collection flag and the contest entries flag on the server (accp request,
 * or the static build) and hands the booleans to client trees, including live preview.
 * `Contact` and the contest entry form must not read the env themselves: PreviewShell is a
 * client module.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <KvkCollectionFlagProvider enabled={isKvkCollectionEnabled()}>
      <ContestEntriesFlagProvider open={contestEntriesOpen()}>
        {children}
      </ContestEntriesFlagProvider>
    </KvkCollectionFlagProvider>
  )
}
