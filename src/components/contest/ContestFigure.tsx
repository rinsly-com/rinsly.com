/** Pictures for the contest sections. No words. Both skins share these boxes. */

export type ContestFigureKind = 'steps' | 'prize' | 'rules' | 'jury' | 'dates' | 'enter'

const frame = 'contest-figure border-[3px] border-ink bg-card'

export function ContestFigure({ kind }: { kind: ContestFigureKind }) {
  if (kind === 'steps') {
    return (
      <div aria-hidden className={`${frame} w-full max-w-[260px] p-2`}>
        {[88, 70, 52].map((width) => (
          <div key={width} className="mb-2 border-[3px] border-ink bg-paper last:mb-0">
            <div className="flex gap-1 border-b-[3px] border-ink px-2 py-1.5">
              <i className="contest-hot block size-2.5" />
              <i className="contest-hot block size-2.5" />
              <i className="contest-hot block size-2.5" />
            </div>
            <div className="space-y-1.5 p-2.5">
              <span className="contest-swatch block h-2.5" style={{ width: `${width}%` }} />
              <span className="contest-line block h-1.5" style={{ width: `${width - 18}%` }} />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (kind === 'prize') {
    return (
      <div aria-hidden className={`${frame} relative size-[220px] max-w-full`}>
        <div
          className="contest-hot absolute inset-5"
          style={{
            clipPath:
              'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
          }}
        />
        <div className="contest-swatch absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2" />
      </div>
    )
  }

  if (kind === 'rules') {
    return (
      <div aria-hidden className={`${frame} w-full max-w-[280px] p-3`}>
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="mb-2.5 flex items-center gap-2.5 last:mb-0">
            <i className="contest-hot block size-5 shrink-0 border-[3px] border-ink" />
            <i className="contest-line block h-2.5 flex-1" />
          </div>
        ))}
      </div>
    )
  }

  if (kind === 'jury') {
    return (
      <div aria-hidden className={`${frame} flex h-[168px] w-full max-w-[300px] items-end justify-center gap-3 px-4 pt-4 pb-5`}>
        <i className="contest-swatch block size-16 rounded-full" />
        <i className="contest-hot block size-24 rounded-full" />
        <i className="contest-line block size-14 rounded-full" />
      </div>
    )
  }

  if (kind === 'dates') {
    return (
      <div aria-hidden className={`${frame} w-[248px] max-w-full p-3`}>
        <div className="mb-2 h-3 w-1/2 contest-swatch" />
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: 28 }, (_, cell) => (
            <i key={cell} className={cell === 16 ? 'contest-hot block h-5' : 'contest-line block h-5'} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div aria-hidden className={`${frame} grid size-[200px] max-w-full place-items-center`}>
      <div
        className="contest-hot h-28 w-28"
        style={{ clipPath: 'polygon(8% 0, 100% 42%, 58% 50%, 78% 100%, 46% 62%, 18% 96%, 34% 50%)' }}
      />
    </div>
  )
}
