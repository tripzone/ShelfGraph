import { useEffect, useState } from 'react'
import { getCreditsBooks, type CreditsBook } from '../../firebase/functions'

/** A randomly placed, randomly timed book, so the shared `credits-book-dance` CSS loop still
 *  reads as many books dancing independently rather than one row moving in lockstep. */
interface PlacedBook extends CreditsBook {
  top: number
  left: number
  size: number
  duration: number
  delay: number
}

/** `lean` is which way this figure's head bumps — toward its neighbor, so the pair headbutts
 *  in sync rather than each just bobbing in place. */
function StickFigure({ lean }: { lean: 'left' | 'right' }) {
  return (
    <div aria-hidden="true">
      <div className={`credits-figure-head credits-figure-head-${lean}`} />
      <div className="credits-figure-body">
        <span className="credits-figure-arm credits-figure-arm-left" />
        <span className="credits-figure-arm credits-figure-arm-right" />
        <span className="credits-figure-leg credits-figure-leg-left" />
        <span className="credits-figure-leg credits-figure-leg-right" />
      </div>
    </div>
  )
}

/**
 * The secret 4-4-3-3 "credits" easter egg, reached via the rating filter chips (see
 * LibraryToolbar). "Zahir Bros" zooms in then settles small at the top; every one of the two
 * creators' read books dances around the screen; two stick figures stand close together at the
 * bottom, headbutting each other in sync. Tap anywhere (or Escape) to close.
 */
export function CreditsOverlay({ onClose }: { onClose: () => void }) {
  const [placed, setPlaced] = useState<PlacedBook[] | null>(null)

  useEffect(() => {
    let cancelled = false
    getCreditsBooks().then((books) => {
      if (cancelled) return
      setPlaced(
        books.map((book) => ({
          ...book,
          top: 12 + Math.random() * 62,
          left: 4 + Math.random() * 80,
          size: 34 + Math.random() * 26,
          duration: 4 + Math.random() * 4,
          delay: Math.random() * -4,
        })),
      )
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[200] overflow-hidden bg-black">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close credits"
        className="absolute inset-0"
      />

      <p className="credits-title whitespace-nowrap text-center text-4xl font-black text-white sm:text-6xl">
        Zahir Bros
      </p>

      {placed?.map((book, i) => (
        <div
          key={i}
          className="credits-book absolute overflow-hidden rounded-md shadow-xl"
          style={{
            top: `${book.top}%`,
            left: `${book.left}%`,
            width: book.size,
            height: book.size * 1.5,
            animationDuration: `${book.duration}s`,
            animationDelay: `${book.delay}s`,
          }}
          aria-hidden="true"
        >
          {book.coverUrl && <img src={book.coverUrl} alt="" className="h-full w-full object-cover" />}
        </div>
      ))}

      <div className="absolute bottom-10 left-1/2 flex -translate-x-1/2 items-end gap-0.5">
        <StickFigure lean="right" />
        <StickFigure lean="left" />
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white"
      >
        ✕
      </button>
    </div>
  )
}
