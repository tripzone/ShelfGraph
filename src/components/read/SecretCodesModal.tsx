/** Every secret rating-chip code (see LibraryToolbar), reached via the 1-1-1-1 code itself. */
const CODES = [
  { code: [1, 1, 1, 1], icon: '🗝️', title: 'Secret codes', what: 'This list.' },
  { code: [2, 2, 1, 1], icon: '🏆', title: 'Legends', what: 'The Hall of Fame: every sticker, gold-star and medal book, rankable.' },
  { code: [5, 5, 4, 4], icon: '🎯', title: 'Mission of the month', what: 'Start (or view) your Gemini-picked mission book. Comes with a confetti spout.' },
  { code: [5, 5, 3, 3], icon: '✅', title: 'Accomplishments', what: 'Every mission you’ve completed.' },
  { code: [4, 4, 3, 3], icon: '🎬', title: 'Credits', what: 'Zahir Bros roll the credits with dancing books.' },
  { code: [5, 5, 1, 1], icon: '🎰', title: 'Game arena', what: 'Spin a wheel of 9,999,…,999 (fifty-eight nines) games across 31 game types.', requirement: 'Only works when the book size setting is XXXS.' },
]

export function SecretCodesModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40" />

      <div className="relative flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-hairline px-4 py-3">
          <h2 className="text-base font-semibold text-ink">🗝️ Secret codes</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-full text-ink"
          >
            ✕
          </button>
        </div>

        <p className="px-4 pt-3 text-xs text-muted">Tap the star-rating filter chips in this order.</p>

        <div className="flex-1 overflow-y-auto px-4 pb-2">
          {CODES.map((c) => (
            <div key={c.title} className="flex items-start gap-3 border-b border-hairline py-3 last:border-b-0">
              <span className="text-2xl leading-none">{c.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">{c.title}</p>
                  <div className="flex shrink-0 gap-1">
                    {c.code.map((n, i) => (
                      <span
                        key={i}
                        className="rounded-md border border-hairline px-1.5 py-0.5 text-xs font-semibold text-ink"
                      >
                        {n}★
                      </span>
                    ))}
                  </div>
                </div>
                <p className="mt-0.5 text-xs text-muted">{c.what}</p>
                {c.requirement && (
                  <p className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-400">⚠️ {c.requirement}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
