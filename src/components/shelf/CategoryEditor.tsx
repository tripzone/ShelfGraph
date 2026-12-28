import { useState } from 'react'
import { createPortal } from 'react-dom'
import { SHELF_COLOR_PRESETS, type ShelfCategory, type ShelfCategoryKind } from '../../types/shelf'

interface CategoryEditorProps {
  /** Existing category when editing; null when adding. */
  category: ShelfCategory | null
  /** Whether the shelf already has a Books category (blocks creating a second one). */
  hasBooksCategory: boolean
  nextOrder: number
  onClose: () => void
  onSave: (input: {
    id?: string
    kind: ShelfCategoryKind
    title: string
    color: string
    textColor: string
    order: number
    isSystem?: boolean
  }) => Promise<void>
  onDelete?: () => Promise<void>
}

export function CategoryEditor({
  category,
  hasBooksCategory,
  nextOrder,
  onClose,
  onSave,
  onDelete,
}: CategoryEditorProps) {
  const isEdit = category != null
  const canChooseBooks = !hasBooksCategory || category?.kind === 'books'

  const [title, setTitle] = useState(category?.title ?? (canChooseBooks && !isEdit ? 'Books' : ''))
  const [kind, setKind] = useState<ShelfCategoryKind>(
    category?.kind ?? (canChooseBooks ? 'books' : 'custom'),
  )
  const [color, setColor] = useState(category?.color ?? SHELF_COLOR_PRESETS[0].color)
  const [textColor, setTextColor] = useState(
    category?.textColor ?? SHELF_COLOR_PRESETS[0].textColor,
  )
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function pickPreset(preset: (typeof SHELF_COLOR_PRESETS)[number]) {
    setColor(preset.color)
    setTextColor(preset.textColor)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setError('Give this category a name.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave({
        id: category?.id,
        kind: isEdit ? category.kind : kind,
        title: trimmed,
        color,
        textColor,
        order: category?.order ?? nextOrder,
        isSystem: isEdit ? category.isSystem : kind === 'books',
      })
      onClose()
    } catch {
      setError('Could not save. Try again.')
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!onDelete) return
    if (!window.confirm(`Remove “${category?.title}” from your shelf?`)) return
    setDeleting(true)
    setError(null)
    try {
      await onDelete()
      onClose()
    } catch {
      setError('Could not remove. Try again.')
      setDeleting(false)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-md animate-[sheet-up_0.25s_ease-out] rounded-t-2xl bg-surface p-5 shadow-xl sm:animate-[fade-in_0.2s_ease-out] sm:rounded-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              {isEdit ? 'Edit category' : 'Add to shelf'}
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Categories appear as books on your shelf.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-2 py-1 text-sm text-muted hover:bg-canvas hover:text-ink"
          >
            Close
          </button>
        </div>

        {/* Live spine preview */}
        <div className="mb-5 flex justify-center rounded-xl bg-canvas px-4 py-6">
          <div
            className="flex h-36 w-12 flex-col items-center justify-between rounded-sm shadow-md"
            style={{ backgroundColor: color, color: textColor }}
          >
            <span className="mt-2 h-px w-7 opacity-50" style={{ backgroundColor: 'currentColor' }} />
            <span
              className="max-h-24 max-w-[2.1rem] overflow-hidden text-center text-[10px] font-semibold tracking-[0.08em]"
              style={{
                writingMode: 'vertical-rl',
                textOrientation: 'mixed',
                transform: 'rotate(180deg)',
              }}
            >
              {title.trim() || 'Title'}
            </span>
            <span className="mb-2 h-px w-7 opacity-50" style={{ backgroundColor: 'currentColor' }} />
          </div>
        </div>

        <label className="block text-sm font-medium text-ink">
          Name
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            maxLength={40}
            className="mt-1.5 w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
            placeholder="e.g. Books"
          />
        </label>

        {!isEdit && (
          <fieldset className="mt-4">
            <legend className="text-sm font-medium text-ink">Type</legend>
            <div className="mt-1.5 flex gap-2">
              <TypeChip
                active={kind === 'books'}
                disabled={!canChooseBooks}
                onClick={() => {
                  setKind('books')
                  if (!title.trim()) setTitle('Books')
                }}
                label="Books"
                hint={canChooseBooks ? 'Opens your library' : 'Already on shelf'}
              />
              <TypeChip
                active={kind === 'custom'}
                onClick={() => setKind('custom')}
                label="Custom"
                hint="Placeholder for now"
              />
            </div>
          </fieldset>
        )}

        {isEdit && category.kind === 'books' && (
          <p className="mt-3 text-xs text-muted">
            This is your Books category — it opens the reading tracker.
          </p>
        )}

        <fieldset className="mt-4">
          <legend className="text-sm font-medium text-ink">Spine color</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {SHELF_COLOR_PRESETS.map((preset) => (
              <button
                key={preset.color}
                type="button"
                aria-label={preset.label}
                title={preset.label}
                onClick={() => pickPreset(preset)}
                className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-surface transition ${
                  color === preset.color ? 'ring-2 ring-ink' : 'ring-1 ring-hairline'
                }`}
                style={{ backgroundColor: preset.color }}
              />
            ))}
          </div>
        </fieldset>

        {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="mt-5 flex items-center gap-2">
          {isEdit && onDelete && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting || saving}
              className="rounded-full px-4 py-2.5 text-sm font-medium text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
            >
              {deleting ? 'Removing…' : 'Remove'}
            </button>
          )}
          <div className="flex-1" />
          <button
            type="submit"
            disabled={saving || deleting}
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-ink-inverse disabled:opacity-50"
          >
            {saving ? 'Saving…' : isEdit ? 'Save' : 'Add to shelf'}
          </button>
        </div>

      </form>
    </div>,
    document.body,
  )
}

function TypeChip({
  active,
  disabled,
  onClick,
  label,
  hint,
}: {
  active: boolean
  disabled?: boolean
  onClick: () => void
  label: string
  hint: string
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex-1 rounded-xl border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
        active ? 'border-ink bg-canvas' : 'border-hairline bg-surface hover:border-ink/40'
      }`}
    >
      <span className="block text-sm font-medium text-ink">{label}</span>
      <span className="mt-0.5 block text-[11px] text-muted">{hint}</span>
    </button>
  )
}
