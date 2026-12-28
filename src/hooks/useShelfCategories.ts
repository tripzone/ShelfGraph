import { useEffect, useState } from 'react'
import {
  ensureDefaultShelf,
  removeShelfCategory,
  subscribeToShelfCategories,
  upsertShelfCategory,
  type UpsertShelfCategoryInput,
} from '../firebase/shelf'
import type { ShelfCategory } from '../types/shelf'

/** Live shelf of category books for the signed-in user; seeds Books on first visit. */
export function useShelfCategories(uid: string | undefined) {
  const [categories, setCategories] = useState<ShelfCategory[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!uid) {
      setCategories([])
      setLoading(false)
      return
    }

    let unsub = () => {}
    let cancelled = false
    setLoading(true)

    void (async () => {
      try {
        await ensureDefaultShelf(uid)
      } catch {
        // Still subscribe — an empty shelf is better than a stuck loader.
      }
      if (cancelled) return
      unsub = subscribeToShelfCategories(uid, (next) => {
        setCategories(next)
        setLoading(false)
      })
    })()

    return () => {
      cancelled = true
      unsub()
    }
  }, [uid])

  async function saveCategory(input: UpsertShelfCategoryInput) {
    if (!uid) return
    await upsertShelfCategory(uid, input)
  }

  async function deleteCategory(categoryId: string) {
    if (!uid) return
    await removeShelfCategory(uid, categoryId)
  }

  return { categories, loading, saveCategory, deleteCategory }
}
