import type { Accomplishment } from '../../types/mission'

/**
 * The completed-missions log, reached via the 5-5-3-3 code on the rating filter chips (see
 * LibraryToolbar). Always read-only — accomplishments are logged automatically when a mission
 * is checked off, never edited here.
 */
export function AccomplishmentsModal({
  accomplishments,
  onClose,
}: {
  accomplishments: Accomplishment[]
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40" />

      <div className="relative flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-hairline px-4 py-3">
          <h2 className="text-base font-semibold text-ink">✅ Accomplishments</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-full text-ink"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4">
          {accomplishments.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No completed missions yet.</p>
          ) : (
            accomplishments.map((a) => (
              <div key={a.id} className="flex items-center gap-2 border-b border-hairline py-2 last:border-b-0">
                <div className="h-10 w-7 shrink-0 overflow-hidden rounded-sm bg-hairline">
                  {a.coverUrl && <img src={a.coverUrl} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{a.title}</p>
                  <p className="truncate text-xs text-muted">{a.authors.join(', ') || 'Unknown author'}</p>
                </div>
                <span className="shrink-0 text-[11px] text-muted">
                  {new Date(a.completedAt).toLocaleDateString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
