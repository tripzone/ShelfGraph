import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { signOutUser } from '../../firebase/auth'
import { useShelfCategories } from '../../hooks/useShelfCategories'
import { useUiStore } from '../../store/uiStore'
import { BOOKS_CATEGORY_ID, categoryPath, type ShelfCategory } from '../../types/shelf'
import { CategoryEditor } from './CategoryEditor'
import { CategorySpine } from './CategorySpine'

interface BookshelfPageProps {
  uid: string
  displayName: string | null
  photoURL: string | null
}

export function BookshelfPage({ uid, displayName, photoURL }: BookshelfPageProps) {
  const navigate = useNavigate()
  const pushToast = useUiStore((s) => s.pushToast)
  const { categories, loading, saveCategory, deleteCategory } = useShelfCategories(uid)

  const [editing, setEditing] = useState(false)
  const [editorTarget, setEditorTarget] = useState<ShelfCategory | null | 'new'>(null)

  const hasBooksCategory = categories.some((c) => c.kind === 'books' || c.id === BOOKS_CATEGORY_ID)

  function handleOpen(category: ShelfCategory) {
    const path = categoryPath(category)
    if (path) {
      navigate(path)
      return
    }
    pushToast('More categories coming soon')
  }

  function handleRemove(category: ShelfCategory) {
    if (!window.confirm(`Remove “${category.title}” from your shelf?`)) return
    void deleteCategory(category.id)
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-1px)] max-w-3xl flex-col px-4 pb-10 pt-6">
      <header className="mb-10 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted">ShelfGraph</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Your shelf</h1>
          <p className="mt-1 text-sm text-muted">
            Categories live here as books. Open one to dive in.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
              editing ? 'bg-ink text-ink-inverse' : 'text-muted hover:bg-canvas hover:text-ink'
            }`}
          >
            {editing ? 'Done' : 'Edit'}
          </button>
          <ProfileMenu displayName={displayName} photoURL={photoURL} />
        </div>
      </header>

      <div className="flex flex-1 flex-col justify-center">
        {loading ? (
          <p className="py-20 text-center text-sm text-muted">Loading your shelf…</p>
        ) : (
          <div className="relative">
            {/* Atmosphere behind the shelf */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 -top-16 bottom-8 -z-10 opacity-70"
              style={{
                background:
                  'radial-gradient(ellipse 80% 55% at 50% 100%, color-mix(in srgb, var(--color-ink) 6%, transparent), transparent 70%)',
              }}
            />

            <div className="flex min-h-[14rem] items-end justify-center gap-3 overflow-x-auto px-2 pb-0 pt-10 no-scrollbar sm:gap-4 sm:px-6">
              {categories.map((category) => (
                <CategorySpine
                  key={category.id}
                  category={category}
                  editing={editing}
                  onOpen={() => handleOpen(category)}
                  onEdit={() => setEditorTarget(category)}
                  onRemove={() => handleRemove(category)}
                />
              ))}

              <button
                type="button"
                onClick={() => setEditorTarget('new')}
                aria-label="Add category to shelf"
                className="mb-0.5 flex h-44 w-[3.15rem] flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-hairline text-muted transition-colors hover:border-ink/40 hover:bg-surface hover:text-ink sm:h-52 sm:w-14"
              >
                <span className="text-2xl font-light leading-none">+</span>
                <span
                  className="text-[10px] font-medium tracking-wide"
                  style={{
                    writingMode: 'vertical-rl',
                    textOrientation: 'mixed',
                    transform: 'rotate(180deg)',
                  }}
                >
                  Add
                </span>
              </button>
            </div>

            {/* Shelf plank */}
            <div className="relative mx-auto mt-0 h-3 max-w-2xl rounded-sm bg-[linear-gradient(180deg,#c4a882_0%,#a8845c_45%,#8f6d48_100%)] shadow-[0_8px_18px_rgba(0,0,0,0.12)] dark:bg-[linear-gradient(180deg,#5a4634_0%,#3f3124_55%,#2c2218_100%)]">
              <div
                aria-hidden
                className="absolute inset-x-0 top-0 h-px opacity-50"
                style={{ background: 'rgba(255,255,255,0.35)' }}
              />
            </div>
            <div
              aria-hidden
              className="mx-auto h-2 max-w-2xl rounded-b-sm bg-[linear-gradient(180deg,#8f6d48,#6e5236)] opacity-90 dark:bg-[linear-gradient(180deg,#2c2218,#1a140f)]"
            />
          </div>
        )}

        {!loading && categories.length === 0 && (
          <p className="mt-8 text-center text-sm text-muted">
            Your shelf is empty. Add the Books category to get started.
          </p>
        )}
      </div>

      {editorTarget != null && (
        <CategoryEditor
          category={editorTarget === 'new' ? null : editorTarget}
          hasBooksCategory={hasBooksCategory}
          nextOrder={categories.length}
          onClose={() => setEditorTarget(null)}
          onSave={saveCategory}
          onDelete={
            editorTarget === 'new'
              ? undefined
              : async () => {
                  await deleteCategory(editorTarget.id)
                }
          }
        />
      )}
    </div>
  )
}

function ProfileMenu({
  displayName,
  photoURL,
}: {
  displayName: string | null
  photoURL: string | null
}) {
  const [open, setOpen] = useState(false)
  const label = displayName?.trim() || 'Account'

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={label}
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-canvas ring-1 ring-hairline"
      >
        {photoURL ? (
          <img src={photoURL} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <span className="text-xs font-semibold text-muted">{label.slice(0, 1).toUpperCase()}</span>
        )}
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 z-50 mt-2 w-44 rounded-xl border border-hairline bg-surface py-1 shadow-lg">
            <p className="truncate px-3 py-2 text-xs text-muted">{label}</p>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                void signOutUser()
              }}
              className="w-full px-3 py-2 text-left text-sm text-ink hover:bg-canvas"
            >
              Sign out
            </button>
          </div>
        </>
      )}
    </div>
  )
}
