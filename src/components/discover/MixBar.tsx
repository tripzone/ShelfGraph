import { useState } from 'react'

export interface MixSlice {
  key: string
  label: string
  count: number
  percent: number
  colorVar: string
}

/**
 * A single bar split into a section per category — each section's width is that
 * category's share of the whole. Sections wide enough carry their own inline
 * label; hovering (or tapping, for touch) any section reveals its exact number
 * even when it's too thin to hold text.
 */
export function MixBar({ slices }: { slices: MixSlice[] }) {
  const [activeKey, setActiveKey] = useState<string | null>(null)
  if (slices.length === 0) return null

  // Each section's midpoint (for the tooltip's horizontal position) is where the
  // previous sections' widths end, plus half of its own.
  const positioned = slices.reduce<{ slice: MixSlice; start: number; midpoint: number }[]>(
    (acc, slice) => {
      const start = acc.length > 0 ? acc[acc.length - 1].start + acc[acc.length - 1].slice.percent : 0
      acc.push({ slice, start, midpoint: start + slice.percent / 2 })
      return acc
    },
    [],
  )
  const active = positioned.find((p) => p.slice.key === activeKey) ?? null

  return (
    <div className="relative">
      {active && (
        <div
          className="pointer-events-none absolute bottom-full z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg border border-hairline bg-surface px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: `${active.midpoint}%` }}
        >
          <span className="font-semibold text-ink">{active.slice.label}</span>{' '}
          <span className="text-muted">
            {Math.round(active.slice.percent)}% · {active.slice.count}{' '}
            {active.slice.count === 1 ? 'book' : 'books'}
          </span>
        </div>
      )}
      <div className="flex h-4 w-full overflow-hidden rounded-full bg-hairline">
        {positioned.map(({ slice }, i) => (
          <div
            key={slice.key}
            style={{
              width: `${slice.percent}%`,
              backgroundColor: `var(${slice.colorVar})`,
              borderRight: i < positioned.length - 1 ? '2px solid var(--color-surface)' : undefined,
            }}
            className="flex items-center justify-center overflow-hidden px-1"
            onPointerEnter={() => setActiveKey(slice.key)}
            onPointerLeave={() => setActiveKey((k) => (k === slice.key ? null : k))}
            onClick={() => setActiveKey((k) => (k === slice.key ? null : slice.key))}
          >
            {/* Below ~8% there's no room for even the number; below ~20% there's room for the
                number but not the label — drop pieces in that order as the section narrows. */}
            {slice.percent >= 8 && (
              <span className="truncate whitespace-nowrap text-[10px] font-semibold leading-none text-white">
                {slice.percent >= 20 ? `${slice.label} ` : ''}
                {Math.round(slice.percent)}%
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
