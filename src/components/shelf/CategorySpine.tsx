import type { ShelfCategory } from '../../types/shelf'

interface CategorySpineProps {
  category: ShelfCategory
  editing: boolean
  onOpen: () => void
  onEdit: () => void
  onRemove: () => void
}

/** Vertical book spine on the shelf — click opens, edit mode exposes edit/remove. */
export function CategorySpine({ category, editing, onOpen, onEdit, onRemove }: CategorySpineProps) {
  return (
    <div className="group relative flex flex-col items-center">
      {editing && (
        <div className="absolute -top-2 left-1/2 z-10 flex -translate-x-1/2 -translate-y-full gap-1">
          <button
            type="button"
            aria-label={`Edit ${category.title}`}
            onClick={onEdit}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-surface text-ink shadow-sm ring-1 ring-hairline"
          >
            <PencilIcon />
          </button>
          <button
            type="button"
            aria-label={`Remove ${category.title}`}
            onClick={onRemove}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-surface text-ink shadow-sm ring-1 ring-hairline"
          >
            <TrashIcon />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={editing ? onEdit : onOpen}
        aria-label={
          editing ? `Edit ${category.title}` : `Open ${category.title}${category.kind === 'books' ? ' library' : ''}`
        }
        className={`relative flex h-44 w-[3.15rem] origin-bottom flex-col items-center justify-between overflow-hidden rounded-sm shadow-[2px_3px_8px_rgba(0,0,0,0.18)] transition-transform duration-200 sm:h-52 sm:w-14 ${
          editing
            ? 'animate-[wiggle_0.35s_ease-in-out_infinite]'
            : 'hover:-translate-y-1.5 hover:shadow-[3px_6px_14px_rgba(0,0,0,0.22)] active:translate-y-0'
        }`}
        style={{ backgroundColor: category.color, color: category.textColor }}
      >
        {/* Spine edge highlight */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-[3px] opacity-30"
          style={{ background: 'linear-gradient(90deg, rgba(255,255,255,0.55), transparent)' }}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-px opacity-40"
          style={{ background: 'rgba(0,0,0,0.35)' }}
        />

        <span
          aria-hidden
          className="mt-3 h-px w-8 opacity-50"
          style={{ backgroundColor: 'currentColor' }}
        />

        <span
          className="max-h-[8.5rem] max-w-[2.35rem] flex-1 overflow-hidden text-center text-[11px] font-semibold leading-tight tracking-[0.08em] sm:max-h-40 sm:text-xs"
          style={{
            writingMode: 'vertical-rl',
            textOrientation: 'mixed',
            transform: 'rotate(180deg)',
          }}
        >
          {category.title}
        </span>

        <span
          aria-hidden
          className="mb-3 h-px w-8 opacity-50"
          style={{ backgroundColor: 'currentColor' }}
        />
      </button>
    </div>
  )
}

function PencilIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  )
}
