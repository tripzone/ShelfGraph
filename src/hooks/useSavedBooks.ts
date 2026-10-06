import { useEffect, useState } from 'react'
import { subscribeToSaved } from '../firebase/firestore'
import type { RecommendedBook } from '../types/book'

/** Discover suggestions the reader saved for later, most recent first. */
export function useSavedBooks(uid: string | undefined) {
  const [saved, setSaved] = useState<RecommendedBook[]>([])

  useEffect(() => {
    if (!uid) return
    return subscribeToSaved(uid, setSaved)
  }, [uid])

  return uid ? saved : []
}
