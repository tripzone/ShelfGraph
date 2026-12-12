import { useMemo, useState } from 'react'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { StickerIcon } from '../shared/StickerIcon'
import { MEDAL_EMOJI, type UserBook } from '../../types/book'

type LegendSort = 'rank' | 'difficulty'
const DIFFICULTY_VALUES = [1, 2, 3, 4, 5] as const

interface HallOfFameModalProps {
  /** The viewed profile's full read-shelf — filtered down to sticker/star/medal books here. */
  books: UserBook[]
  onClose: () => void
  /** Omit on a read-only (someone else's) view — rows render as view-only. */
  onSetDifficulty?: (volumeId: string, difficulty: number | null) => void
  onReorder?: (orderedVolumeIds: string[]) => void
}

function DifficultyControl({
  value,
  onChange,
}: {
  value: number | null
  onChange?: (difficulty: number | null) => void
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {DIFFICULTY_VALUES.map((n) =>
        onChange ? (
          <button
            key={n}
            type="button"
            onClick={() => onChange(value === n ? null : n)}
            aria-label={`Difficulty ${n}`}
            className={`text-sm leading-none ${(value ?? 0) >= n ? 'text-accent' : 'text-hairline'}`}
          >
            ●
          </button>
        ) : (
          <span
            key={n}
            aria-hidden="true"
            className={`text-sm leading-none ${(value ?? 0) >= n ? 'text-accent' : 'text-hairline'}`}
          >
            ●
          </span>
        ),
      )}
    </div>
  )
}

function LegendRow({
  book,
  rank,
  dragHandle,
  onSetDifficulty,
}: {
  book: UserBook
  rank: number | null
  dragHandle?: { attributes: ReturnType<typeof useSortable>['attributes']; listeners: ReturnType<typeof useSortable>['listeners'] }
  onSetDifficulty?: (difficulty: number | null) => void
}) {
  return (
    <div className="flex items-center gap-2 border-b border-hairline py-2 last:border-b-0">
      {dragHandle && (
        <button
          type="button"
          {...dragHandle.attributes}
          {...dragHandle.listeners}
          aria-label="Drag to reorder"
          className="shrink-0 touch-none px-0.5 text-muted"
        >
          ⠿
        </button>
      )}
      {rank != null && (
        <span className="w-4 shrink-0 text-center text-xs font-semibold text-muted">{rank}</span>
      )}
      <div className="h-10 w-7 shrink-0 overflow-hidden rounded-sm bg-hairline">
        {book.coverUrl && <img src={book.coverUrl} alt="" className="h-full w-full object-cover" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{book.title}</p>
        <p className="truncate text-xs text-muted">{book.authors.join(', ') || 'Unknown author'}</p>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {book.isSticker && <StickerIcon on size={13} />}
        {book.hasGoldStar && <span className="text-xs leading-none">⭐</span>}
        {book.medal && <span className="text-xs leading-none">{MEDAL_EMOJI[book.medal]}</span>}
      </div>
      <DifficultyControl
        value={book.difficulty}
        onChange={onSetDifficulty ? (d) => onSetDifficulty(d) : undefined}
      />
    </div>
  )
}

function SortableLegendRow({
  book,
  rank,
  onSetDifficulty,
}: {
  book: UserBook
  rank: number | null
  onSetDifficulty?: (difficulty: number | null) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: book.googleVolumeId,
  })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? 'z-10 bg-surface opacity-90' : undefined}
    >
      <LegendRow book={book} rank={rank} dragHandle={{ attributes, listeners }} onSetDifficulty={onSetDifficulty} />
    </div>
  )
}

/**
 * The secret page: every sticker/gold-star/medal book, rankable by drag order or sortable by
 * difficulty. Reached only via the 2-2-1-1 code on the rating filter chips — see LibraryToolbar.
 */
export function HallOfFameModal({ books, onClose, onSetDifficulty, onReorder }: HallOfFameModalProps) {
  const [sortBy, setSortBy] = useState<LegendSort>('rank')

  const legends = useMemo(
    () => books.filter((b) => b.isSticker || b.hasGoldStar || b.medal != null),
    [books],
  )

  const ordered = useMemo(() => {
    if (sortBy === 'difficulty') {
      return [...legends].sort(
        (a, b) => (b.difficulty ?? 0) - (a.difficulty ?? 0) || a.legendOrder - b.legendOrder,
      )
    }
    return [...legends].sort(
      (a, b) => a.legendOrder - b.legendOrder || a.addedAt.localeCompare(b.addedAt),
    )
  }, [legends, sortBy])

  const dragEnabled = !!onReorder && sortBy === 'rank'
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id || !onReorder) return
    const oldIndex = ordered.findIndex((b) => b.googleVolumeId === active.id)
    const newIndex = ordered.findIndex((b) => b.googleVolumeId === over.id)
    onReorder(arrayMove(ordered, oldIndex, newIndex).map((b) => b.googleVolumeId))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40" />

      <div className="relative flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-hairline px-4 py-3">
          <h2 className="text-base font-semibold text-ink">🏆 The Legends</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-full text-ink"
          >
            ✕
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 border-b border-hairline px-4 py-2">
          <span className="text-xs text-muted">Sort by</span>
          {(['rank', 'difficulty'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSortBy(mode)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${
                sortBy === mode ? 'border-ink bg-ink text-ink-inverse' : 'border-hairline text-ink'
              }`}
            >
              {mode}
            </button>
          ))}
          {dragEnabled && <span className="ml-auto text-xs text-muted">Drag ⠿ to rank</span>}
        </div>

        <div className="flex-1 overflow-y-auto px-4">
          {legends.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">
              No sticker, star or medal books yet.
            </p>
          ) : dragEnabled ? (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext
                items={ordered.map((b) => b.googleVolumeId)}
                strategy={verticalListSortingStrategy}
              >
                {ordered.map((book, i) => (
                  <SortableLegendRow
                    key={book.googleVolumeId}
                    book={book}
                    rank={i + 1}
                    onSetDifficulty={
                      onSetDifficulty ? (d) => onSetDifficulty(book.googleVolumeId, d) : undefined
                    }
                  />
                ))}
              </SortableContext>
            </DndContext>
          ) : (
            ordered.map((book, i) => (
              <LegendRow
                key={book.googleVolumeId}
                book={book}
                rank={sortBy === 'rank' ? i + 1 : null}
                onSetDifficulty={
                  onSetDifficulty ? (d) => onSetDifficulty(book.googleVolumeId, d) : undefined
                }
              />
            ))
          )}
        </div>
      </div>
    </div>
  )
}
