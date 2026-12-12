import { httpsCallable } from 'firebase/functions'
import { functions } from './config'
import type { RecommendedBook } from '../types/book'
import type { Mission } from '../types/mission'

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

export interface CreditsBook {
  title: string
  authors: string[]
  coverUrl: string | null
}

/** The secret 4-4-3-3 "credits" easter egg's book covers — see getCreditsBooks in functions. */
export async function getCreditsBooks(): Promise<CreditsBook[]> {
  const call = httpsCallable<void, { books: CreditsBook[] }>(functions, 'getCreditsBooks')
  const { data } = await call()
  return data.books
}

export type GenerateMissionResponse =
  | { status: 'ok'; mission: Omit<Mission, 'acceptedAt'> }
  | { status: 'not-found' }

type GenerateMissionPayload =
  | {
      status: 'ok'
      book: { googleVolumeId: string; title: string; authors: string[]; coverUrl: string | null }
      reason: string
      basedOnTitle: string
      basedOnVolumeId: string
    }
  | { status: 'not-found' }

/** Asks Gemini for one exciting next read, similar in spirit to the sticker book picked. */
export async function generateMission(basedOnVolumeId: string): Promise<GenerateMissionResponse> {
  const call = httpsCallable<{ basedOnVolumeId: string }, GenerateMissionPayload>(
    functions,
    'generateMission',
    { timeout: 120_000 },
  )
  const { data } = await call({ basedOnVolumeId })
  if (data.status === 'not-found') return data
  return {
    status: 'ok',
    mission: {
      volumeId: data.book.googleVolumeId,
      title: data.book.title,
      authors: data.book.authors,
      coverUrl: data.book.coverUrl,
      reason: data.reason,
      basedOnVolumeId: data.basedOnVolumeId,
      basedOnTitle: data.basedOnTitle,
    },
  }
}
