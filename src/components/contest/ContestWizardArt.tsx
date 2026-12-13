/** Drawings for the entry wizard. No words. Colours are the contest page, not the page skin. */

const frame = 'border-[3px] border-[#000080] bg-white shadow-[5px_5px_0_#ff1493]'

export function ContestWizardArt({ kind }: { kind: 'mail' | 'kvk' | 'site' | 'done' }) {
  if (kind === 'mail') {
    return (
      <div aria-hidden className={`${frame} relative h-24 w-36`}>
        <div className="absolute inset-x-3 top-3 h-8 border-[3px] border-[#000080] bg-[#ffe14a]" />
        <div
          className="absolute inset-x-0 bottom-0 h-14 bg-[#000080]"
          style={{ clipPath: 'polygon(0 0, 50% 70%, 100% 0, 100% 100%, 0 100%)' }}
        />
      </div>
    )
  }

  if (kind === 'kvk') {
    return (
      <div aria-hidden className={`${frame} px-3 py-3`}>
        <span className="mb-2 block h-2 w-14 bg-[#000080]" />
        <span className="flex gap-1">
          {Array.from({ length: 8 }, (_, cell) => (
            <i key={cell} className="block h-8 w-4 border-[3px] border-[#000080] bg-[#ffe14a]" />
          ))}
        </span>
      </div>
    )
  }

  if (kind === 'site') {
    return (
      <div aria-hidden className={`${frame} w-40`}>
        <div className="flex gap-1 border-b-[3px] border-[#000080] px-2 py-1.5">
          <i className="block size-2.5 bg-[#ff1493]" />
          <i className="block size-2.5 bg-[#ffe14a]" />
          <i className="block size-2.5 bg-[#000080]" />
        </div>
        <div className="space-y-2 p-3">
          <span className="block h-2.5 w-4/5 bg-[#000080]" />
          <span className="block h-2 w-3/5 bg-[#8eb4e8]" />
          <span className="mt-1 flex items-center gap-2">
            <i className="block size-4 border-[3px] border-[#000080] bg-[#ffe14a]" />
            <i className="block h-2 flex-1 bg-[#8eb4e8]" />
          </span>
          <span className="flex items-center gap-2">
            <i className="block size-4 border-[3px] border-[#000080]" />
            <i className="block h-2 flex-1 bg-[#8eb4e8]" />
          </span>
        </div>
      </div>
    )
  }

  return (
    <div
      aria-hidden
      className="grid size-20 place-items-center border-[3px] border-[#000080] bg-[#ffe14a] shadow-[5px_5px_0_#ff1493]"
    >
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          stroke="#001a66"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}
