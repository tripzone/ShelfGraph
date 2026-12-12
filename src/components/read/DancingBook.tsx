import { useState } from 'react'

const SPRINKLE_COLORS = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#007aff', '#5856d6', '#af52de']
/** A handful of DOM nodes with CSS animations, unlike the full-screen canvas Confetti — cheap
 *  even at a much higher count since there's no per-frame redraw cost to worry about here. */
const SPRINKLE_COUNT = 60

/**
 * The picked book's cover, dancing on stick arms and legs while the mission is generated —
 * spouting confetti out of the top of the cover like a whale's blowhole the whole time. Purely decorative, so
 * `prefers-reduced-motion` turns every animation off via the `.dancing-book-*` rules in index.css.
 */
export function DancingBook({ coverUrl }: { coverUrl: string | null }) {
  const [sprinkles] = useState(() =>
    Array.from({ length: SPRINKLE_COUNT }, (_, i) => ({
      color: SPRINKLE_COLORS[i % SPRINKLE_COLORS.length],
      // A narrow nozzle at the top-center of the cover, like a whale's blowhole.
      left: 44 + Math.random() * 10,
      size: 5 + Math.random() * 5,
      delay: Math.random() * 1.8,
      duration: 1.5 + Math.random() * 0.6,
      drift: Math.round((Math.random() - 0.5) * 160),
      rise: Math.round(90 + Math.random() * 60),
    })),
  )

  return (
    <div className="relative mx-auto h-40 w-28" aria-hidden="true">
      {sprinkles.map((s, i) => (
        <span
          key={i}
          // Above the book (z-10) and spawned right at its top edge (top: 15%, matching the
          // cover's own mt-6 offset) — spawned higher or layered below, it either reads as
          // falling from empty air above the book or gets hidden behind the opaque cover as it
          // descends, which is why this was barely noticeable before.
          className="dancing-book-sprinkle z-10"
          style={
            {
              left: `${s.left}%`,
              top: '15%',
              width: s.size,
              height: s.size,
              backgroundColor: s.color,
              animationDelay: `${s.delay}s`,
              animationDuration: `${s.duration}s`,
              '--dancing-book-drift': `${s.drift}px`,
              '--dancing-book-rise': `${s.rise}px`,
            } as React.CSSProperties
          }
        />
      ))}

      <div className="dancing-book-body relative mx-auto mt-6 h-28 w-20">
        <span className="dancing-book-arm dancing-book-arm-left" />
        <span className="dancing-book-arm dancing-book-arm-right" />
        <div className="h-full w-full overflow-hidden rounded-md bg-hairline shadow-md">
          {coverUrl && <img src={coverUrl} alt="" className="h-full w-full object-cover" />}
        </div>
        <span className="dancing-book-leg dancing-book-leg-left" />
        <span className="dancing-book-leg dancing-book-leg-right" />
      </div>
    </div>
  )
}
