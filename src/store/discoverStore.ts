import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import {
  DEFAULT_DISCOVER_FILTERS,
  discoverBooks,
  type DiscoverFilters,
  type SeenBook,
} from '../firebase/functions'
import type { RecommendedBook } from '../types/book'
import { useUiStore } from './uiStore'

interface DiscoverState {
  /** Whose session this is, so a different account never inherits someone else's list. */
  uid: string | null
  books: RecommendedBook[]
  /** Everything shown so far this session; sent back so a refresh brings different books. */
  seen: SeenBook[]
  filters: DiscoverFilters
  /** The filters the current list was actually fetched with, to flag unapplied changes. */
  appliedFilters: DiscoverFilters | null
  /** A refresh is in flight. Lives here, not in a component, so it survives switching tabs. */
  loading: boolean
  error: string | null
  setUid: (uid: string | null) => void
  setFilters: (filters: DiscoverFilters) => void
  refresh: () => Promise<void>
  removeBook: (volumeId: string) => void
}

/**
 * Discover results live for the browser session only (sessionStorage): they survive tab
 * switches and reloads, but a new session starts fresh, and nothing here syncs to Firestore.
 * The request itself runs from the store, so leaving the Discover tab doesn't interrupt it.
 */
export const useDiscoverStore = create<DiscoverState>()(
  persist(
    (set, get) => ({
      uid: null,
      books: [],
      seen: [],
      filters: DEFAULT_DISCOVER_FILTERS,
      appliedFilters: null,
      loading: false,
      error: null,
      setUid: (uid) =>
        set((state) =>
          state.uid === uid
            ? state
            : {
                uid,
                books: [],
                seen: [],
                filters: DEFAULT_DISCOVER_FILTERS,
                appliedFilters: null,
                error: null,
              },
        ),
      setFilters: (filters) => set({ filters }),
      removeBook: (volumeId) =>
        set((state) => ({ books: state.books.filter((b) => b.googleVolumeId !== volumeId) })),
      refresh: async () => {
        if (get().loading) return
        const { uid, filters, seen } = get()
        set({ loading: true, error: null, appliedFilters: filters })
        try {
          const result = await discoverBooks(filters, seen)
          // The account changed while we waited — this list isn't theirs.
          if (get().uid !== uid) {
            set({ loading: false })
            return
          }
          if (result.status === 'needs-ratings') {
            set({ loading: false, error: 'Rate a few more books to get recommendations.' })
            return
          }
          if (result.books.length === 0) {
            set({
              loading: false,
              error: "Couldn't find anything new with those filters. Try loosening them.",
            })
            return
          }
          const books = result.books.map((b) => ({ ...b, defaultCoverUrl: b.coverUrl }))
          set((state) => ({
            loading: false,
            books,
            seen: [...state.seen, ...books.map((b) => ({ title: b.title, author: b.authors[0] ?? '' }))],
          }))
          useUiStore.getState().pushToast('New recommendations are ready')
        } catch {
          set({ loading: false, error: "Couldn't fetch recommendations. Try again in a moment." })
        }
      },
    }),
    {
      name: 'shelfgraph-discover',
      storage: createJSONStorage(() => sessionStorage),
      // Loading and error are transient; a reload abandons any in-flight request.
      partialize: (state) => ({
        uid: state.uid,
        books: state.books,
        seen: state.seen,
        filters: state.filters,
        appliedFilters: state.appliedFilters,
      }),
      // A session saved before a filter existed lacks that field; fill it from the defaults.
      merge: (persisted, current) => {
        const saved = persisted as Partial<DiscoverState> | undefined
        return {
          ...current,
          ...saved,
          filters: { ...DEFAULT_DISCOVER_FILTERS, ...saved?.filters },
        }
      },
    },
  ),
)
