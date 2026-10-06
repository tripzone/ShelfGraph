import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { scoreBooks } from '../firebase/functions'
import { useLibraryIndex } from './useLibraryIndex'

/** Rated books needed before match scores mean anything; keep in sync with functions/src/index.ts. */
export const MIN_RATED_FOR_SCORING = 10

/**
 * Drives to-read match scores. Scores live on each book doc, so they're identical
 * across devices; this only decides when to ask the server for missing ones.
 */
export function useQueueScoring(uid: string | undefined, enabled: boolean) {
  const { books } = useLibraryIndex(uid)
  const [scoring, setScoring] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const attemptedFor = useRef('')

  const ratedCount = useMemo(
    () => books.filter((b) => b.status === 'read' && (b.rating ?? 0) > 0).length,
    [books],
  )
  const unscoredIds = useMemo(
    () =>
      books
        .filter((b) => b.status === 'to-read' && b.propensityScore == null)
        .map((b) => b.googleVolumeId)
        .sort(),
    [books],
  )
  const ready = ratedCount >= MIN_RATED_FOR_SCORING

  const run = useCallback(async (refresh: boolean) => {
    setScoring(true)
    setError(null)
    try {
      await scoreBooks(refresh)
    } catch {
      setError("Couldn't update match scores. Try again in a moment.")
    } finally {
      setScoring(false)
    }
  }, [])

  // Score anything still missing — once per distinct set of unscored books, so a
  // book the model skips doesn't trigger a retry loop.
  useEffect(() => {
    if (!enabled || !uid || !ready || scoring || unscoredIds.length === 0) return
    const signature = unscoredIds.join(',')
    if (attemptedFor.current === signature) return
    attemptedFor.current = signature
    void run(false)
  }, [enabled, uid, ready, scoring, unscoredIds, run])

  return {
    ratedCount,
    ready,
    scoring,
    error,
    refresh: () => run(true),
  }
}
