import type { Mission } from '../../types/mission'

/**
 * The homepage banner for an accepted-but-not-yet-completed mission. Shows on both the owner's
 * own shelf and a visitor's read-only view of it, like any other badge — only the checkmark
 * (owner-only) actually does anything.
 */
export function MissionBanner({
  mission,
  onComplete,
}: {
  mission: Mission
  onComplete?: () => void
}) {
  return (
    <div className="mx-auto mb-2 flex max-w-3xl items-center gap-3 rounded-xl border border-hairline bg-accent-soft px-3 py-2">
      <div className="h-12 w-8 shrink-0 overflow-hidden rounded-sm bg-hairline">
        {mission.coverUrl && <img src={mission.coverUrl} alt="" className="h-full w-full object-cover" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-accent">Mission of the Month</p>
        <p className="truncate text-sm font-semibold text-ink">{mission.title}</p>
        <p className="truncate text-xs text-muted">{mission.authors.join(', ') || 'Unknown author'}</p>
      </div>
      {onComplete && (
        <button
          type="button"
          onClick={onComplete}
          aria-label="Mark mission accomplished"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-accent text-accent"
        >
          ✓
        </button>
      )}
    </div>
  )
}
