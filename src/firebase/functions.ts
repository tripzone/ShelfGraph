import { httpsCallable } from 'firebase/functions'
import { functions } from './config'
import type { RecommendedBook } from '../types/book'

export type ScoreBooksResponse =
  | { status: 'ok'; scored: number; remaining: number }
  | { status: 'needs-ratings'; rated: number; required: number }

/**
 * Scores the to-read queue with Gemini. Only unscored books are sent unless `refresh`
 * is set, in which case every book is re-scored. Scores persist on each book document.
 */
export async function scoreBooks(refresh = false): Promise<ScoreBooksResponse> {
  const call = httpsCallable<{ refresh: boolean }, ScoreBooksResponse>(functions, 'scoreBooks')
  const { data } = await call({ refresh })
  return data
}

export type DiscoverEra = 'any' | 'new' | 'classic'

export type DiscoverType = 'any' | 'fiction' | 'nonfiction'
export type DiscoverLength = 'any' | 'short' | 'medium' | 'long'
export type DiscoverMood = 'any' | 'light' | 'dark' | 'thoughtful' | 'fast' | 'heartwarming'

export interface DiscoverFilters {
  genre: string
  era: DiscoverEra
  type: DiscoverType
  length: DiscoverLength
  mood: DiscoverMood
}

export const DEFAULT_DISCOVER_FILTERS: DiscoverFilters = {
  genre: '',
  era: 'any',
  type: 'any',
  length: 'any',
  mood: 'any',
}

export interface SeenBook {
  title: string
  author: string
}

export type DiscoverResponse =
  | { status: 'ok'; books: RecommendedBookPayload[] }
  | { status: 'needs-ratings'; rated: number; required: number }

type RecommendedBookPayload = Omit<RecommendedBook, 'defaultCoverUrl'>

/**
 * Asks Gemini for net-new books. `seen` is everything already shown this session so a
 * refresh brings different books. Results are verified and covered server-side.
 */
export async function discoverBooks(
  filters: DiscoverFilters,
  seen: SeenBook[],
): Promise<DiscoverResponse> {
  const call = httpsCallable<{ filters: DiscoverFilters; seen: SeenBook[] }, DiscoverResponse>(
    functions,
    'discoverBooks',
    { timeout: 240_000 },
  )
  const { data } = await call({ filters, seen })
  return data
}
