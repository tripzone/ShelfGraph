import { useState } from 'react'
import { RecCard } from './RecCard'
import { DetailModal } from '../shared/DetailModal'
import { GenreCombobox } from '../shared/GenreCombobox'
import { useDiscover } from '../../hooks/useDiscover'
import { useSavedBooks } from '../../hooks/useSavedBooks'
import { useLibraryActions } from '../../hooks/useLibraryActions'
import { useCatalogueGenres } from '../../hooks/useCatalogueGenres'
import { MIN_RATED_FOR_SCORING } from '../../hooks/useQueueScoring'
import { useUiStore } from '../../store/uiStore'
import {
  DEFAULT_DISCOVER_FILTERS,
  type DiscoverEra,
  type DiscoverLength,
  type DiscoverMood,
  type DiscoverType,
} from '../../firebase/functions'

const ERAS: { value: DiscoverEra; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'new', label: 'New releases' },
  { value: 'classic', label: 'Classics' },
]

const TYPES: { value: DiscoverType; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'fiction', label: 'Fiction' },
  { value: 'nonfiction', label: 'Non-fiction' },
]

const LENGTHS: { value: DiscoverLength; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'short', label: 'Short' },
  { value: 'medium', label: 'Medium' },
  { value: 'long', label: 'Long' },
]

const MOODS: { value: DiscoverMood; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'light', label: 'Light & funny' },
  { value: 'dark', label: 'Dark & intense' },
  { value: 'thoughtful', label: 'Thought-provoking' },
  { value: 'fast', label: 'Fast-paced' },
  { value: 'heartwarming', label: 'Heartwarming' },
]

function ChevronIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-14 text-xs text-muted">{label}</span>
      {options.map((option) => (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full border px-3 py-1 text-xs ${
            value === option.value ? 'border-ink bg-ink text-ink-inverse' : 'border-hairline text-ink'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function RecommendationGrid({ uid }: { uid: string | undefined }) {
  const {
    books,
    filters,
    appliedFilters,
    setFilters,
    loading,
    error,
    ready,
    ratedCount,
    refresh,
    dismiss,
    save,
    unsave,
  } = useDiscover(uid)
  const saved = useSavedBooks(uid)
  const { addToQueue } = useLibraryActions(uid)
  const catalogueGenres = useCatalogueGenres(uid)
  const pushToast = useUiStore((s) => s.pushToast)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [savedOpen, setSavedOpen] = useState(true)
  const selectedIsSaved = saved.some((b) => b.googleVolumeId === selectedId)
  const selected =
    books.find((b) => b.googleVolumeId === selectedId) ??
    saved.find((b) => b.googleVolumeId === selectedId) ??
    null
  const remaining = MIN_RATED_FOR_SCORING - ratedCount
  const activeFilters = [
    filters.era !== 'any',
    filters.type !== 'any',
    filters.length !== 'any',
    filters.mood !== 'any',
    filters.genre.trim() !== '',
  ].filter(Boolean).length

  // Filters changed since the list on screen was fetched — the list itself won't change until refresh.
  const filtersChanged =
    books.length > 0 && JSON.stringify(filters) !== JSON.stringify(appliedFilters ?? filters)

  // Adding to the library must carry only book metadata, not the suggestion's score fields.
  const metadata = selected && (({ score: _s, rationale: _r, ...rest }) => rest)(selected)

  return (
    <div className="mx-auto max-w-3xl px-1 sm:px-4">
      <div className="flex items-center justify-between gap-2 px-2 pt-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">Discover</h2>
          <p className="truncate text-xs text-muted">Based on your ratings</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            className="flex items-center gap-1.5 rounded-full border border-hairline px-3 py-1.5 text-xs font-semibold text-ink"
          >
            Filters
            {activeFilters > 0 && (
              <span className="rounded-full bg-ink px-1.5 text-[10px] leading-4 text-ink-inverse">
                {activeFilters}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setFiltersOpen(false)
              void refresh()
            }}
            disabled={loading || !ready}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${
              filtersChanged && !loading
                ? 'border-ink bg-ink text-ink-inverse'
                : 'border-hairline text-ink'
            }`}
          >
            {loading && (
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-ink/30 border-t-ink" />
            )}
            {loading ? 'Finding…' : books.length ? 'Refresh' : 'Find books'}
          </button>
        </div>
      </div>

      {loading && (
        <div className="px-2 pt-2" role="status">
          <div className="h-[3px] overflow-hidden rounded-full bg-hairline">
            <div className="h-full w-1/4 animate-[progress-slide_1.2s_ease-in-out_infinite] rounded-full bg-ink" />
          </div>
          <p className="mt-1.5 text-center text-xs text-muted">
            Finding new books for you
          </p>
        </div>
      )}

      {filtersOpen && (
        <div className="flex flex-col gap-2 px-2 pt-3">
          <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-muted">
            Filters don't change the books you're already looking at. Hit{' '}
            <span className="font-semibold text-ink">{books.length ? 'Refresh' : 'Find books'}</span>{' '}
            to get a new set with these filters.
          </p>
          <ChipGroup
            label="Era"
            options={ERAS}
            value={filters.era}
            onChange={(era) => setFilters({ ...filters, era })}
          />
          <ChipGroup
            label="Type"
            options={TYPES}
            value={filters.type}
            onChange={(type) => setFilters({ ...filters, type })}
          />
          <ChipGroup
            label="Length"
            options={LENGTHS}
            value={filters.length}
            onChange={(length) => setFilters({ ...filters, length })}
          />
          <ChipGroup
            label="Mood"
            options={MOODS}
            value={filters.mood}
            onChange={(mood) => setFilters({ ...filters, mood })}
          />
          <div className="flex items-center gap-1.5">
            <span className="w-14 text-xs text-muted">Genre</span>
            <GenreCombobox
              value={filters.genre}
              genres={catalogueGenres}
              onChange={(genre) => setFilters({ ...filters, genre })}
              placeholder="Any genre"
              className="w-44"
              inputClassName="w-full rounded-full border border-hairline bg-canvas px-3 py-1 text-xs text-ink placeholder:text-muted focus:border-ink focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-between">
            {activeFilters > 0 ? (
              <button
                onClick={() => setFilters(DEFAULT_DISCOVER_FILTERS)}
                className="text-xs text-muted underline"
              >
                Clear filters
              </button>
            ) : (
              <span />
            )}
          </div>
        </div>
      )}

      {!ready ? (
        <p className="px-4 py-8 text-center text-sm text-muted">
          Rate {remaining} more book{remaining === 1 ? '' : 's'} you've read to unlock
          recommendations ({ratedCount}/{MIN_RATED_FOR_SCORING}).
        </p>
      ) : books.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted">
          {loading ? 'Looking through thousands of books…' : 'Hit "Find books" and we\'ll suggest some you haven\'t read.'}
        </p>
      ) : (
        <div
          className={`flex snap-x gap-3 overflow-x-auto px-2 pb-3 transition-opacity ${
            loading ? 'opacity-50' : ''
          }`}
        >
          {books.map((book) => (
            <RecCard
              key={book.googleVolumeId}
              book={book}
              onClick={() => setSelectedId(book.googleVolumeId)}
            />
          ))}
        </div>
      )}

      {error && <p className="px-4 pb-3 text-center text-xs text-red-600">{error}</p>}

      {saved.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setSavedOpen((open) => !open)}
            aria-expanded={savedOpen}
            className="flex w-full items-center gap-1.5 px-2 pb-2 text-left"
          >
            <h3 className="text-sm font-semibold text-ink">Saved for later</h3>
            <span className="text-xs text-muted">{saved.length}</span>
            <ChevronIcon expanded={savedOpen} />
          </button>
          {savedOpen && (
            <div className="flex snap-x gap-3 overflow-x-auto px-2 pb-3">
              {saved.map((book) => (
                <RecCard
                  key={book.googleVolumeId}
                  book={book}
                  onClick={() => setSelectedId(book.googleVolumeId)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {selected && metadata && (
        <DetailModal
          book={{ ...selected, propensityScore: selected.score, propensityRationale: selected.rationale }}
          onClose={() => setSelectedId(null)}
          primaryAction={
            <button
              onClick={async () => {
                await addToQueue(metadata)
                // Once it's in the queue it no longer belongs in the saved list.
                if (selectedIsSaved) await unsave(selected.googleVolumeId)
                setSelectedId(null)
                pushToast('Added to Queue')
              }}
              className="w-full rounded-full border border-hairline py-3 text-sm font-semibold text-ink"
            >
              + Add to Queue
            </button>
          }
          footer={
            selectedIsSaved ? (
              <button
                onClick={async () => {
                  setSelectedId(null)
                  await unsave(selected.googleVolumeId)
                  pushToast('Removed from saved')
                }}
                className="px-2 py-2 text-xs text-muted underline"
              >
                Remove from saved
              </button>
            ) : (
              <>
                <button
                  onClick={async () => {
                    setSelectedId(null)
                    await save(selected)
                    pushToast('Saved for later')
                  }}
                  className="px-2 py-2 text-xs text-muted underline"
                >
                  Save for later
                </button>
                <button
                  onClick={async () => {
                    setSelectedId(null)
                    await dismiss(selected)
                    pushToast("Won't suggest this again")
                  }}
                  className="px-2 py-2 text-xs text-muted underline"
                >
                  Not interested
                </button>
              </>
            )
          }
        />
      )}
    </div>
  )
}
