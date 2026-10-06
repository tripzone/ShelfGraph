import { useEffect } from 'react'
import { dismissBook, removeSaved, saveForLater } from '../firebase/firestore'
import { useDiscoverStore } from '../store/discoverStore'
import { MIN_RATED_FOR_SCORING } from './useQueueScoring'
import { useLibraryIndex } from './useLibraryIndex'
import type { RecommendedBook } from '../types/book'

export function useDiscover(uid: string | undefined) {
  const { books: library } = useLibraryIndex(uid)
  const { books, filters, appliedFilters, loading, error, setUid, setFilters, refresh, removeBook } =
    useDiscoverStore()

  useEffect(() => {
    setUid(uid ?? null)
  }, [uid, setUid])

  const ratedCount = library.filter((b) => b.status === 'read' && (b.rating ?? 0) > 0).length
  const ready = ratedCount >= MIN_RATED_FOR_SCORING

  /** "Not interested": never suggest this book again, in any session. */
  async function dismiss(book: RecommendedBook) {
    removeBook(book.googleVolumeId)
    if (uid) await dismissBook(uid, book)
  }

  /** "Save for later": moves it out of the row into the saved list. */
  async function save(book: RecommendedBook) {
    removeBook(book.googleVolumeId)
    if (uid) await saveForLater(uid, book)
  }

  async function unsave(volumeId: string) {
    if (uid) await removeSaved(uid, volumeId)
  }

  return {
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
  }
}
