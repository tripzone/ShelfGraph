import { useState } from 'react'
import { generateMission } from '../../firebase/functions'
import { DancingBook } from './DancingBook'
import type { UserBook } from '../../types/book'
import type { Mission } from '../../types/mission'

type Phase = 'picker' | 'loading' | 'briefing' | 'error'

interface MissionModalProps {
  /** The viewed profile's sticker books — what a mission can be based on. Owner view only. */
  stickerBooks: UserBook[]
  /** The viewed profile's currently active mission, if any. */
  mission: Mission | null
  /** Viewing someone else's profile — picker is hidden, only the active mission shows. */
  readOnly: boolean
  onClose: () => void
  onAccept: (mission: Omit<Mission, 'acceptedAt'>) => void | Promise<void>
}

function MissionBriefingBody({ mission }: { mission: Omit<Mission, 'acceptedAt'> }) {
  return (
    <div className="flex gap-3">
      <div className="h-28 w-20 shrink-0 overflow-hidden rounded-md bg-hairline">
        {mission.coverUrl && <img src={mission.coverUrl} alt="" className="h-full w-full object-cover" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">Because you flagged &ldquo;{mission.basedOnTitle}&rdquo;</p>
        <p className="mt-0.5 text-sm font-semibold text-ink">{mission.title}</p>
        <p className="text-xs text-muted">{mission.authors.join(', ') || 'Unknown author'}</p>
        <p className="mt-2 text-sm text-ink/90">{mission.reason}</p>
      </div>
    </div>
  )
}

/**
 * The secret "mission" flow, reached via the 5-5-4-4 code on the rating filter chips (see
 * LibraryToolbar). The owner picks a sticker book; Gemini names one similar, exciting next read,
 * verified against Google Books exactly like Discover's suggestions. Accepting it is what makes
 * it show up as the homepage banner — see MissionBanner.
 */
export function MissionModal({ stickerBooks, mission, readOnly, onClose, onAccept }: MissionModalProps) {
  const [phase, setPhase] = useState<Phase>('picker')
  const [pickedBook, setPickedBook] = useState<UserBook | null>(null)
  const [suggestion, setSuggestion] = useState<Omit<Mission, 'acceptedAt'> | null>(null)

  async function pick(book: UserBook) {
    setPickedBook(book)
    setPhase('loading')
    const result = await generateMission(book.googleVolumeId)
    if (result.status === 'not-found') {
      setPhase('error')
      return
    }
    setSuggestion(result.mission)
    setPhase('briefing')
  }

  async function accept() {
    if (!suggestion) return
    await onAccept(suggestion)
    onClose()
  }

  function deny() {
    setSuggestion(null)
    setPhase('picker')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40" />

      <div className="relative flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-hairline px-4 py-3">
          <h2 className="text-base font-semibold text-ink">🎯 Mission of the Month</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-full text-ink"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {readOnly ? (
            mission ? (
              <MissionBriefingBody mission={mission} />
            ) : (
              <p className="py-10 text-center text-sm text-muted">No active mission.</p>
            )
          ) : phase === 'picker' ? (
            stickerBooks.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted">
                Flag a sticker book first to start a mission.
              </p>
            ) : (
              <>
                <p className="mb-2 text-xs text-muted">Pick a sticker book to base your next mission on.</p>
                <div className="flex flex-col gap-1">
                  {stickerBooks.map((book) => (
                    <button
                      key={book.googleVolumeId}
                      type="button"
                      onClick={() => void pick(book)}
                      className="flex items-center gap-2 rounded-lg border border-hairline px-2 py-1.5 text-left hover:bg-canvas"
                    >
                      <div className="h-10 w-7 shrink-0 overflow-hidden rounded-sm bg-hairline">
                        {book.coverUrl && (
                          <img src={book.coverUrl} alt="" className="h-full w-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{book.title}</p>
                        <p className="truncate text-xs text-muted">
                          {book.authors.join(', ') || 'Unknown author'}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )
          ) : phase === 'loading' ? (
            // Tall top padding: the DancingBook's confetti spout shoots ~150px above the cover,
            // and this scroll area would clip it otherwise.
            <div className="pb-6 pt-32">
              <DancingBook coverUrl={pickedBook?.coverUrl ?? null} />
              <p className="mt-3 text-center text-sm text-muted">Finding your next mission…</p>
            </div>
          ) : phase === 'error' ? (
            <div className="py-10 text-center">
              <p className="text-sm text-muted">Couldn&apos;t find a good next read. Try another book.</p>
              <button
                type="button"
                onClick={() => setPhase('picker')}
                className="mt-3 text-xs font-medium text-ink underline"
              >
                Back
              </button>
            </div>
          ) : (
            suggestion && (
              <div>
                <MissionBriefingBody mission={suggestion} />
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={deny}
                    className="flex-1 rounded-full border border-hairline px-3 py-2 text-sm font-medium text-ink"
                  >
                    Deny
                  </button>
                  <button
                    type="button"
                    onClick={() => void accept()}
                    className="flex-1 rounded-full bg-ink px-3 py-2 text-sm font-semibold text-ink-inverse"
                  >
                    Accept mission
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}
