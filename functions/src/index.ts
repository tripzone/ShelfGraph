import { initializeApp } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { logger } from 'firebase-functions'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { defineSecret } from 'firebase-functions/params'
import { bookKey, resolveBook, type ResolvedBook } from './googleBooks.js'
import { geminiScoreProvider } from './scoring/geminiProvider.js'
import {
  LENGTH_BANDS,
  type Lane,
  suggestBooks,
  type DiscoverFilters,
  type TitleAuthor,
} from './scoring/discoverProvider.js'
import type { RatedBook } from './scoring/types.js'

initializeApp()
const db = getFirestore()

const googleBooksApiKey = defineSecret('GOOGLE_BOOKS_API_KEY')

/** Rated books needed before scores mean anything; keep in sync with the client's constant. */
const MIN_RATED_BOOKS = 10
/** Books per Gemini call — keeps each response small and the scores well-calibrated. */
const SCORE_BATCH_SIZE = 20

type ScoreBooksResult =
  | { status: 'ok'; scored: number; remaining: number }
  | { status: 'needs-ratings'; rated: number; required: number }

/**
 * Scores the caller's to-read books with Gemini. By default only books with no score
 * yet are sent; `refresh` re-scores the whole queue. Scores are stored on the book doc,
 * so they stay fixed (and identical across devices) until the user asks for a refresh.
 */
export const scoreBooks = onCall<{ refresh?: boolean }, Promise<ScoreBooksResult>>(
  { timeoutSeconds: 180 },
  async (request) => {
    const uid = request.auth?.uid
    if (!uid) throw new HttpsError('unauthenticated', 'Sign in required.')

    const ratedBooks = await getRatedBooks(uid)
    if (ratedBooks.length < MIN_RATED_BOOKS) {
      return {
        status: 'needs-ratings',
        rated: ratedBooks.length,
        required: MIN_RATED_BOOKS,
      }
    }

    const queueSnap = await db
      .collection(`users/${uid}/books`)
      .where('status', '==', 'to-read')
      .get()
    const targets = queueSnap.docs.filter(
      (doc) => request.data?.refresh === true || doc.data().propensityScore == null,
    )

    let scored = 0
    for (let i = 0; i < targets.length; i += SCORE_BATCH_SIZE) {
      const chunk = targets.slice(i, i + SCORE_BATCH_SIZE)
      let results
      try {
        results = await geminiScoreProvider.scoreBooks(
          chunk.map((doc) => {
            const data = doc.data()
            return {
              googleVolumeId: doc.id,
              title: data.title,
              authors: data.authors ?? [],
              categories: data.categories ?? [],
              pageCount: data.pageCount ?? null,
              description: data.description ?? '',
            }
          }),
          ratedBooks,
        )
      } catch (error) {
        logger.error('Gemini scoring failed', error)
        throw new HttpsError('internal', 'Scoring failed. Try again in a moment.')
      }

      const batch = db.batch()
      for (const result of results) {
        batch.update(db.doc(`users/${uid}/books/${result.googleVolumeId}`), {
          propensityScore: result.score,
          propensityRationale: result.rationale,
          propensityScoredAt: FieldValue.serverTimestamp(),
        })
      }
      await batch.commit()
      scored += results.length
    }

    return { status: 'ok', scored, remaining: targets.length - scored }
  },
)

const DISCOVER_RESULTS = 10
/** How much of this session's already-shown list we forward to the model. */
const MAX_SEEN_FORWARDED = 100

interface DiscoverRequest {
  filters?: DiscoverFilters
  seen?: TitleAuthor[]
}

type DiscoveredBook = ResolvedBook & { score: number; rationale: string; lane: Lane }

type DiscoverResult =
  | { status: 'ok'; books: DiscoveredBook[] }
  | { status: 'needs-ratings'; rated: number; required: number }

/**
 * Suggests net-new books. Gemini proposes titles from the reader's ratings; every one is then
 * verified against Google Books (dropping anything invented or already owned/dismissed/seen)
 * and given the best cover we can find. Nothing is persisted — the client keeps the list for
 * the session, and only "not interested" dismissals are stored.
 */
export const discoverBooks = onCall<DiscoverRequest, Promise<DiscoverResult>>(
  { timeoutSeconds: 240, memory: '512MiB', secrets: [googleBooksApiKey] },
  async (request) => {
    const uid = request.auth?.uid
    if (!uid) throw new HttpsError('unauthenticated', 'Sign in required.')

    const filters = request.data?.filters ?? {}
    const seen = (request.data?.seen ?? []).slice(-MAX_SEEN_FORWARDED)

    const [booksSnap, dismissedSnap, savedSnap] = await Promise.all([
      db.collection(`users/${uid}/books`).get(),
      db.collection(`users/${uid}/dismissed`).get(),
      db.collection(`users/${uid}/saved`).get(),
    ])

    const ratedBooks = booksSnap.docs.filter(isRated).map(toRatedBook)
    if (ratedBooks.length < MIN_RATED_BOOKS) {
      return { status: 'needs-ratings', rated: ratedBooks.length, required: MIN_RATED_BOOKS }
    }

    const toRead: TitleAuthor[] = booksSnap.docs
      .filter((doc) => doc.data().status === 'to-read')
      .map((doc) => ({ title: doc.data().title, author: doc.data().authors?.[0] ?? '' }))
    const dismissed: TitleAuthor[] = dismissedSnap.docs.map((doc) => ({
      title: doc.data().title,
      author: doc.data().author ?? '',
    }))

    const saved: TitleAuthor[] = savedSnap.docs.map((doc) => ({
      title: doc.data().title,
      author: doc.data().authors?.[0] ?? '',
    }))

    // Everything the reader shouldn't be shown, by edition-proof identity.
    const excludedKeys = new Set(
      [
        ...booksSnap.docs.map((doc) => ({
          title: doc.data().title as string,
          author: doc.data().authors?.[0] as string | undefined,
        })),
        ...saved,
        ...dismissed,
        ...seen,
      ].map((b) => bookKey(b.title, b.author)),
    )
    const libraryIds = new Set(booksSnap.docs.map((doc) => doc.id))

    let suggestions
    try {
      suggestions = await suggestBooks({
        ratedBooks,
        toRead,
        saved,
        dismissed,
        seenThisSession: seen,
        filters,
      })
    } catch (error) {
      logger.error('Gemini discovery failed', error)
      throw new HttpsError('internal', 'Discovery failed. Try again in a moment.')
    }

    const fresh = suggestions.filter((s) => !excludedKeys.has(bookKey(s.title, s.author)))
    const resolved = await Promise.all(
      fresh.map(async (suggestion) => {
        const book = await resolveBook(suggestion.title, suggestion.author, googleBooksApiKey.value())
        return (
          book && {
            ...book,
            score: suggestion.score,
            rationale: suggestion.rationale,
            lane: suggestion.lane,
          }
        )
      }),
    )

    const currentYear = new Date().getFullYear()
    const books: DiscoveredBook[] = []
    const usedKeys = new Set<string>()
    for (const book of resolved) {
      // No cover, no card — the whole UI is built around them.
      if (!book || !book.coverUrl || libraryIds.has(book.googleVolumeId)) continue
      const key = bookKey(book.title, book.authors[0])
      if (excludedKeys.has(key) || usedKeys.has(key)) continue
      // Recent-release filter: trust the edition date to catch obviously old books.
      if (filters.era === 'new') {
        const year = Number(book.publishedDate?.slice(0, 4))
        if (year && year < currentYear - 2) continue
      }
      // Length filter: Gemini guesses page counts badly, so check Google's when it has one.
      if (filters.length && filters.length !== 'any' && book.pageCount) {
        const band = LENGTH_BANDS[filters.length]
        if (book.pageCount < band.min || book.pageCount > band.max) continue
      }
      usedKeys.add(key)
      books.push(book)
    }

    logger.info('discoverBooks', {
      suggested: suggestions.length,
      afterExclusions: fresh.length,
      verified: books.length,
    })

    return { status: 'ok', books: pickBalanced(books, DISCOVER_RESULTS) }
  },
)

/**
 * Best books by score, but keeping the close / adjacent / wildcard mix. Picking purely by score
 * would fill the list with near-copies of the reader's favourites, since those score highest.
 */
function pickBalanced(books: DiscoveredBook[], count: number): DiscoveredBook[] {
  const byScore = [...books].sort((a, b) => b.score - a.score)
  const quota: Record<Lane, number> = {
    close: Math.round(count * 0.4),
    adjacent: Math.round(count * 0.3),
    wildcard: count - Math.round(count * 0.4) - Math.round(count * 0.3),
  }
  const picked = new Set<DiscoveredBook>()
  for (const lane of Object.keys(quota) as Lane[]) {
    byScore
      .filter((b) => b.lane === lane)
      .slice(0, quota[lane])
      .forEach((b) => picked.add(b))
  }
  // A lane that came up short is topped up with the best of what's left.
  for (const book of byScore) {
    if (picked.size >= count) break
    picked.add(book)
  }
  return [...picked].sort((a, b) => b.score - a.score)
}

type BookDoc = FirebaseFirestore.QueryDocumentSnapshot

function isRated(doc: BookDoc): boolean {
  const data = doc.data()
  return data.status === 'read' && (data.rating ?? 0) > 0
}

function toRatedBook(doc: BookDoc): RatedBook {
  const data = doc.data()
  return {
    googleVolumeId: doc.id,
    title: data.title,
    authors: data.authors ?? [],
    categories: data.categories ?? [],
    pageCount: data.pageCount ?? null,
    description: data.description ?? '',
    rating: data.rating,
    finishedYear: data.finishedYear ?? null,
  }
}

async function getRatedBooks(uid: string): Promise<RatedBook[]> {
  // Filter on rating in memory: pairing it with the status equality needs a composite index.
  const snapshot = await db.collection(`users/${uid}/books`).where('status', '==', 'read').get()
  return snapshot.docs.filter(isRated).map(toRatedBook)
}
