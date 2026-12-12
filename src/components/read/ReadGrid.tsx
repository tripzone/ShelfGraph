import { useEffect, useMemo, useState } from 'react'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy } from '@dnd-kit/sortable'
import { CoverTile } from './CoverTile'
import { SortableCoverTile } from './SortableCoverTile'
import { HallOfFameModal } from './HallOfFameModal'
import { MissionModal } from './MissionModal'
import { AccomplishmentsModal } from './AccomplishmentsModal'
import { MissionBanner } from './MissionBanner'
import { CreditsOverlay } from './CreditsOverlay'
import { GameArena } from './GameArena'
import { SecretCodesModal } from './SecretCodesModal'
import { Confetti, type ConfettiVariant } from '../shared/Confetti'
import {
  LibraryToolbar,
  FORMAT_ORDER,
  formatLabel,
  type SortDirection,
  type SortMode,
} from '../shared/LibraryToolbar'
import { DetailModal } from '../shared/DetailModal'
import { useLibrary } from '../../hooks/useLibrary'
import { useMission } from '../../hooks/useMission'
import { useAccomplishments } from '../../hooks/useAccomplishments'
import { useLibraryActions } from '../../hooks/useLibraryActions'
import { useCatalogueGenres } from '../../hooks/useCatalogueGenres'
import { useDisplayPrefs } from '../../hooks/useDisplayPrefs'
import { useGridSize, type GridSize } from '../../hooks/useGridSize'
import { useProfile } from '../../hooks/useProfile'
import { setSortPreference } from '../../firebase/profile'
import { MEDAL_RANKS, type BookFormat, type UserBook } from '../../types/book'

const READ_SORT_MODES: SortMode[] = ['custom', 'title', 'date', 'genre', 'format', 'rating']

const GRID_BASE_CLASSES = 'mx-auto grid max-w-3xl gap-1 px-1 pb-24 sm:gap-2 sm:px-4'
const GROUP_GRID_BASE_CLASSES = 'grid gap-1 sm:gap-2'

const GRID_SIZE_CLASSES: Record<GridSize, string> = {
  xxxs: 'grid-cols-8 sm:grid-cols-10',
  xxs: 'grid-cols-6 sm:grid-cols-8',
  xs: 'grid-cols-5 sm:grid-cols-7',
  s: 'grid-cols-4 sm:grid-cols-5',
  m: 'grid-cols-3 sm:grid-cols-4',
  l: 'grid-cols-2 sm:grid-cols-3',
  xl: 'grid-cols-1',
}

function dateKey(book: UserBook): number {
  if (!book.finishedYear) return -Infinity
  return book.finishedYear * 12 + (book.finishedMonth ?? 0)
}

export function ReadGrid({
  uid,
  readOnly = false,
}: {
  uid: string | undefined
  /** Viewing someone else's public profile — no edits, no drag, view/sort/filter only. */
  readOnly?: boolean
}) {
  const {
    books,
    loading,
    rateBook,
    toggleSticker,
    toggleGoldStar,
    setMedal,
    setDifficulty,
    reorder,
    reorderLegends,
  } = useLibrary(uid)
  const { changeCover, resetCover, setFinishedDate, setFormat, removeBook, updateDetails } =
    useLibraryActions(uid)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sortMode, setSortMode] = useState<SortMode>('custom')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  const [sortSeeded, setSortSeeded] = useState(false)
  const [genreFilter, setGenreFilter] = useState<Set<string>>(new Set())
  const [formatFilter, setFormatFilter] = useState<Set<BookFormat>>(new Set())
  const [ratingFilter, setRatingFilter] = useState<Set<number>>(new Set())
  const [stickerFilter, setStickerFilter] = useState(false)
  const [starFilter, setStarFilter] = useState(false)
  const [medalFilter, setMedalFilter] = useState(false)
  const [reorderMode, setReorderMode] = useState(false)
  const [legendsOpen, setLegendsOpen] = useState(false)
  const [missionOpen, setMissionOpen] = useState(false)
  const [accomplishmentsOpen, setAccomplishmentsOpen] = useState(false)
  const [creditsOpen, setCreditsOpen] = useState(false)
  const [arenaOpen, setArenaOpen] = useState(false)
  const [codesListOpen, setCodesListOpen] = useState(false)
  const [confettiKey, setConfettiKey] = useState(0)
  const [confettiVariant, setConfettiVariant] = useState<ConfettiVariant>('rain')
  const { mission, acceptMission, completeMission } = useMission(uid)
  const { accomplishments } = useAccomplishments(uid)

  function handleSecretCode() {
    setConfettiVariant('rain')
    setConfettiKey((k) => k + 1)
    setLegendsOpen(true)
  }

  function handleMissionCode() {
    setConfettiVariant('spout')
    setConfettiKey((k) => k + 1)
    setMissionOpen(true)
  }

  function handleAccomplishmentsCode() {
    setConfettiVariant('rain')
    setConfettiKey((k) => k + 1)
    setAccomplishmentsOpen(true)
  }

  function handleCreditsCode() {
    setCreditsOpen(true)
  }
  const { gridSize, setGridSize } = useGridSize()
  const gridClasses = `${GRID_BASE_CLASSES} ${GRID_SIZE_CLASSES[gridSize]}`
  const groupGridClasses = `${GROUP_GRID_BASE_CLASSES} ${GRID_SIZE_CLASSES[gridSize]}`
  const catalogueGenres = useCatalogueGenres(uid)
  const { prefs, setPref } = useDisplayPrefs()
  const { profile, loading: profileLoading } = useProfile(readOnly ? undefined : uid)

  // Restore the owner's last-chosen sort once their profile loads, exactly once —
  // synced via Firestore so it's the same on refresh and on other devices. A visitor's
  // sort choice (readOnly) is never read from or written to the profile being viewed.
  useEffect(() => {
    if (readOnly || sortSeeded || profileLoading) return
    if (profile.readSortMode && READ_SORT_MODES.includes(profile.readSortMode as SortMode)) {
      setSortMode(profile.readSortMode as SortMode)
      setSortDirection(profile.readSortDirection)
    }
    setSortSeeded(true)
  }, [readOnly, sortSeeded, profileLoading, profile.readSortMode, profile.readSortDirection])
  const pageCountKey = readOnly ? 'showPageCountReadOther' : 'showPageCountReadOwn'
  const starRatingKey = readOnly ? 'showStarRatingReadOther' : 'showStarRatingReadOwn'
  const pageCountEnabled = prefs[pageCountKey]
  const starRatingEnabled = prefs[starRatingKey]

  const selected = books.find((b) => b.googleVolumeId === selectedId) ?? null

  const genres = useMemo(
    () => Array.from(new Set(books.flatMap((b) => b.categories))).sort(),
    [books],
  )

  const filtersActive =
    genreFilter.size > 0 ||
    formatFilter.size > 0 ||
    ratingFilter.size > 0 ||
    stickerFilter ||
    starFilter ||
    medalFilter

  function handleSortModeChange(mode: SortMode) {
    const nextDirection = mode === sortMode ? (sortDirection === 'asc' ? 'desc' : 'asc') : 'asc'
    setSortMode(mode)
    setSortDirection(nextDirection)
    if (!readOnly && uid) {
      void setSortPreference(uid, 'read', mode, nextDirection)
    }
  }

  const visibleBooks = useMemo(() => {
    let list = books
    if (genreFilter.size > 0) {
      list = list.filter((b) => b.categories.some((c) => genreFilter.has(c)))
    }
    if (formatFilter.size > 0) {
      list = list.filter((b) => b.format && formatFilter.has(b.format))
    }
    if (ratingFilter.size > 0) {
      list = list.filter((b) => b.rating != null && ratingFilter.has(b.rating))
    }
    if (stickerFilter) {
      list = list.filter((b) => b.isSticker)
    }
    if (starFilter) {
      list = list.filter((b) => b.hasGoldStar)
    }
    if (medalFilter) {
      list = list.filter((b) => b.medal != null)
      // The whole point of this filter is the podium order — gold, silver, bronze — regardless
      // of whatever sort mode is otherwise selected.
      return [...list].sort((a, b) => MEDAL_RANKS.indexOf(a.medal!) - MEDAL_RANKS.indexOf(b.medal!))
    }

    const dir = sortDirection === 'asc' ? 1 : -1
    const sorted = [...list]
    switch (sortMode) {
      case 'title':
        sorted.sort((a, b) => dir * a.title.localeCompare(b.title))
        break
      case 'date':
        sorted.sort((a, b) => dir * (dateKey(a) - dateKey(b)) || a.title.localeCompare(b.title))
        break
      case 'genre':
        sorted.sort(
          (a, b) =>
            dir * (a.categories[0] ?? '').localeCompare(b.categories[0] ?? '') ||
            a.title.localeCompare(b.title),
        )
        break
      case 'format': {
        const keyOf = (b: UserBook) => FORMAT_ORDER.indexOf(b.format ?? 'tbd')
        sorted.sort((a, b) => dir * (keyOf(a) - keyOf(b)) || a.title.localeCompare(b.title))
        break
      }
      case 'rating':
        sorted.sort(
          (a, b) => dir * ((a.rating ?? 0) - (b.rating ?? 0)) || a.title.localeCompare(b.title),
        )
        break
      case 'custom':
      default:
        // Ties (shared default `order`) fall back to add order until the user drags.
        sorted.sort((a, b) => a.order - b.order || a.addedAt.localeCompare(b.addedAt))
    }
    return sorted
  }, [
    books,
    sortMode,
    sortDirection,
    genreFilter,
    formatFilter,
    ratingFilter,
    stickerFilter,
    starFilter,
    medalFilter,
  ])

  // Genre/Format headings only make sense once the list is grouped/sorted that way —
  // grouping by iteration order works because visibleBooks is already sorted accordingly.
  const groupedBooks = useMemo(() => {
    if (sortMode !== 'genre' && sortMode !== 'format') return null
    const groups = new Map<string, UserBook[]>()
    for (const book of visibleBooks) {
      const key =
        sortMode === 'genre' ? book.categories[0] || 'Uncategorized' : formatLabel(book.format)
      const group = groups.get(key)
      if (group) group.push(book)
      else groups.set(key, [book])
    }
    return Array.from(groups.entries())
  }, [visibleBooks, sortMode])

  const reorderCapable = !readOnly && sortMode === 'custom' && !filtersActive
  const dragEnabled = reorderCapable && reorderMode

  // Entering reorder mode is its own long-press gesture (handled in CoverTile,
  // without ever touching touch-action or preventDefault, so normal scrolling
  // is never at odds with it). Once inside reorder mode, a plain small-distance
  // constraint is enough to tell a drag from a tap that exits the mode.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  function handleTileTap(book: UserBook) {
    if (reorderMode) {
      setReorderMode(false)
      return
    }
    setSelectedId(book.googleVolumeId)
  }

  const selectedIndex = selectedId
    ? visibleBooks.findIndex((b) => b.googleVolumeId === selectedId)
    : -1

  function handleNavigate(direction: -1 | 1) {
    if (selectedIndex === -1) return
    const nextBook = visibleBooks[selectedIndex + direction]
    if (nextBook) setSelectedId(nextBook.googleVolumeId)
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = visibleBooks.findIndex((b) => b.googleVolumeId === active.id)
    const newIndex = visibleBooks.findIndex((b) => b.googleVolumeId === over.id)
    const reordered = arrayMove(visibleBooks, oldIndex, newIndex)
    reorder(reordered.map((b) => b.googleVolumeId))
  }

  if (loading) {
    return <p className="px-4 py-10 text-center text-sm text-muted">Loading your shelf…</p>
  }

  return (
    <>
      <LibraryToolbar
        sortMode={sortMode}
        sortDirection={sortDirection}
        onSortModeChange={handleSortModeChange}
        genres={genres}
        genreFilter={genreFilter}
        onGenreFilterChange={setGenreFilter}
        formatFilter={formatFilter}
        onFormatFilterChange={setFormatFilter}
        ratingFilter={ratingFilter}
        onRatingFilterChange={setRatingFilter}
        stickerFilter={stickerFilter}
        onStickerFilterChange={setStickerFilter}
        starFilter={starFilter}
        onStarFilterChange={setStarFilter}
        medalFilter={medalFilter}
        onMedalFilterChange={setMedalFilter}
        onSecretCode={handleSecretCode}
        onMissionCode={handleMissionCode}
        onAccomplishmentsCode={handleAccomplishmentsCode}
        onCreditsCode={handleCreditsCode}
        onArenaCode={() => setArenaOpen(true)}
        onCodesListCode={() => setCodesListOpen(true)}
        gridSize={gridSize}
        onGridSizeChange={setGridSize}
        reorderMode={reorderMode}
        onExitReorderMode={() => setReorderMode(false)}
        uid={readOnly ? undefined : uid}
        pageCountEnabled={pageCountEnabled}
        onPageCountEnabledChange={(enabled) => setPref(pageCountKey, enabled)}
        secondaryToggleLabel="Show star ratings"
        secondaryToggleEnabled={starRatingEnabled}
        onSecondaryToggleChange={(enabled) => setPref(starRatingKey, enabled)}
        tertiaryToggleLabel={readOnly ? 'Show relevancy score' : undefined}
        tertiaryToggleEnabled={prefs.showRelevancyReadOther}
        onTertiaryToggleChange={
          readOnly ? (enabled) => setPref('showRelevancyReadOther', enabled) : undefined
        }
      />

      {mission && (
        <MissionBanner
          mission={mission}
          onComplete={readOnly ? undefined : () => void completeMission(mission)}
        />
      )}

      {books.length === 0 ? (
        <div className="px-4 py-16 text-center">
          <p className="text-sm text-muted">
            {readOnly
              ? 'Nothing here yet.'
              : 'Nothing finished yet. Search for a book above and mark it as read.'}
          </p>
        </div>
      ) : visibleBooks.length === 0 ? (
        <div className="px-4 py-16 text-center">
          <p className="text-sm text-muted">No books match the current filters.</p>
        </div>
      ) : dragEnabled ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={visibleBooks.map((b) => b.googleVolumeId)}
            strategy={rectSortingStrategy}
          >
            <div className={gridClasses}>
              {visibleBooks.map((book, index) => (
                <SortableCoverTile
                  key={book.googleVolumeId}
                  book={book}
                  onClick={() => handleTileTap(book)}
                  wiggleDelayMs={(index % 4) * 30}
                  showPageCount={pageCountEnabled}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      ) : groupedBooks ? (
        <div className="mx-auto max-w-3xl px-1 pb-24 sm:px-4">
          {groupedBooks.map(([group, groupBooks]) => (
            <div key={group} className="mb-6 last:mb-0">
              <h3 className="mb-1.5 px-1 text-sm font-semibold text-ink sm:px-1">{group}</h3>
              <div className={groupGridClasses}>
                {groupBooks.map((book) => (
                  <CoverTile
                    key={book.googleVolumeId}
                    book={book}
                    onClick={() => handleTileTap(book)}
                    showRating={starRatingEnabled}
                    showPageCount={pageCountEnabled}
                    showRelevancy={readOnly && prefs.showRelevancyReadOther}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={gridClasses}>
          {visibleBooks.map((book) => (
            <CoverTile
              key={book.googleVolumeId}
              book={book}
              onClick={() => handleTileTap(book)}
              onLongPress={reorderCapable ? () => setReorderMode(true) : undefined}
              showRating={starRatingEnabled}
              showPageCount={pageCountEnabled}
              showRelevancy={readOnly && prefs.showRelevancyReadOther}
            />
          ))}
        </div>
      )}

      {selected && (
        <DetailModal
          book={selected}
          onClose={() => setSelectedId(null)}
          onRate={readOnly ? undefined : (rating) => rateBook(selected.googleVolumeId, rating)}
          onToggleSticker={
            readOnly ? undefined : (on) => toggleSticker(selected.googleVolumeId, on)
          }
          onToggleGoldStar={
            readOnly ? undefined : (on) => toggleGoldStar(selected.googleVolumeId, on)
          }
          onSetMedal={readOnly ? undefined : (medal) => setMedal(selected.googleVolumeId, medal)}
          onChangeCover={readOnly ? undefined : (file) => changeCover(selected.googleVolumeId, file)}
          onResetCover={
            readOnly ? undefined : () => resetCover(selected.googleVolumeId, selected.defaultCoverUrl)
          }
          onSetFinishedDate={
            readOnly
              ? undefined
              : (year, month) => setFinishedDate(selected.googleVolumeId, year, month)
          }
          onSetFormat={readOnly ? undefined : (format) => setFormat(selected.googleVolumeId, format)}
          onSaveDetails={
            readOnly ? undefined : (details) => updateDetails(selected.googleVolumeId, details)
          }
          genres={catalogueGenres}
          onPrevious={selectedIndex > 0 ? () => handleNavigate(-1) : undefined}
          onNext={
            selectedIndex !== -1 && selectedIndex < visibleBooks.length - 1
              ? () => handleNavigate(1)
              : undefined
          }
          footer={
            readOnly ? undefined : (
              <button
                onClick={async () => {
                  await removeBook(selected.googleVolumeId)
                  setSelectedId(null)
                }}
                aria-label="Remove from Read"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline text-ink"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <path d="M3 6h18" />
                  <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                </svg>
              </button>
            )
          }
        />
      )}

      {confettiKey > 0 && <Confetti key={confettiKey} variant={confettiVariant} />}

      {legendsOpen && (
        <HallOfFameModal
          books={books}
          onClose={() => setLegendsOpen(false)}
          onSetDifficulty={readOnly ? undefined : setDifficulty}
          onReorder={readOnly ? undefined : reorderLegends}
        />
      )}

      {missionOpen && (
        <MissionModal
          stickerBooks={books.filter((b) => b.isSticker)}
          mission={mission}
          readOnly={readOnly}
          onClose={() => setMissionOpen(false)}
          onAccept={acceptMission}
        />
      )}

      {accomplishmentsOpen && (
        <AccomplishmentsModal
          accomplishments={accomplishments}
          onClose={() => setAccomplishmentsOpen(false)}
        />
      )}

      {creditsOpen && <CreditsOverlay onClose={() => setCreditsOpen(false)} />}
      {arenaOpen && <GameArena onClose={() => setArenaOpen(false)} />}
      {codesListOpen && <SecretCodesModal onClose={() => setCodesListOpen(false)} />}
    </>
  )
}
