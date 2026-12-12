import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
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
import { suggestMission, type MissionSuggestion } from './scoring/missionProvider.js'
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

const DISCOVER_RESULTS = 14
/** How much of this session's already-shown list we forward to the model. */
const MAX_SEEN_FORWARDED = 150
/**
 * One Gemini call rarely clears the bar alone once a reader has rated, saved and dismissed a
 * lot of books: a good chunk of what it proposes collides with those lists, and more still fails
 * to resolve to a real Google Books edition with a cover. Rounds ask again, telling Gemini what
 * this request has already seen so far, until there's enough or the budget runs out.
 */
const MAX_ROUNDS = 3
/** Leaves headroom under the callable's own timeout for the final response to go out. */
const ROUND_TIME_BUDGET_MS = 170_000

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

    const currentYear = new Date().getFullYear()
    const pool: DiscoveredBook[] = []
    const poolKeys = new Set<string>()
    // Grows every round with whatever Gemini just proposed — resolved or not — so a later round
    // never re-proposes the same miss.
    let roundSeen: TitleAuthor[] = seen
    const startedAt = Date.now()

    for (let round = 0; round < MAX_ROUNDS; round++) {
      let suggestions
      try {
        suggestions = await suggestBooks({
          ratedBooks,
          toRead,
          saved,
          dismissed,
          seenThisSession: roundSeen,
          filters,
        })
      } catch (error) {
        logger.error('Gemini discovery failed', error, { round })
        if (pool.length === 0) throw new HttpsError('internal', 'Discovery failed. Try again in a moment.')
        break
      }

      roundSeen = [...roundSeen, ...suggestions.map((s) => ({ title: s.title, author: s.author }))].slice(
        -MAX_SEEN_FORWARDED,
      )

      const fresh = suggestions.filter((s) => {
        const key = bookKey(s.title, s.author)
        return !excludedKeys.has(key) && !poolKeys.has(key)
      })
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

      let verifiedThisRound = 0
      for (const book of resolved) {
        // No cover, no card — the whole UI is built around them.
        if (!book || !book.coverUrl || libraryIds.has(book.googleVolumeId)) continue
        const key = bookKey(book.title, book.authors[0])
        if (excludedKeys.has(key) || poolKeys.has(key)) continue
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
        poolKeys.add(key)
        pool.push(book)
        verifiedThisRound++
      }

      logger.info('discoverBooks round', {
        round: round + 1,
        suggested: suggestions.length,
        afterExclusions: fresh.length,
        verified: verifiedThisRound,
        poolSize: pool.length,
      })

      if (pool.length >= DISCOVER_RESULTS) break
      if (Date.now() - startedAt > ROUND_TIME_BUDGET_MS) break
    }

    return { status: 'ok', books: pickBalanced(pool, DISCOVER_RESULTS) }
  },
)

interface GenerateMissionRequest {
  basedOnVolumeId: string
}

type GenerateMissionResult =
  | {
      status: 'ok'
      book: ResolvedBook
      reason: string
      basedOnTitle: string
      basedOnVolumeId: string
    }
  | { status: 'not-found' }

/** A suggestion that doesn't resolve to a real, coverable edition gets another shortlist, not endless ones. */
const MISSION_ATTEMPTS = 4

/**
 * The secret "mission" feature: pick one of the reader's sticker books, and Gemini names one
 * exciting, similar-in-spirit book to read next. Verified against Google Books exactly like
 * Discover's suggestions are, so the mission never points at an invented title or a cover-less one.
 */
export const generateMission = onCall<GenerateMissionRequest, Promise<GenerateMissionResult>>(
  { timeoutSeconds: 120, secrets: [googleBooksApiKey] },
  async (request) => {
    const uid = request.auth?.uid
    if (!uid) throw new HttpsError('unauthenticated', 'Sign in required.')

    const basedOnVolumeId = request.data?.basedOnVolumeId
    if (!basedOnVolumeId) throw new HttpsError('invalid-argument', 'basedOnVolumeId is required.')

    const basedOnSnap = await db.doc(`users/${uid}/books/${basedOnVolumeId}`).get()
    if (!basedOnSnap.exists) throw new HttpsError('not-found', 'That book is not in your library.')
    const basedOnData = basedOnSnap.data()!

    const [booksSnap, dismissedSnap] = await Promise.all([
      db.collection(`users/${uid}/books`).get(),
      db.collection(`users/${uid}/dismissed`).get(),
    ])
    const libraryBooks: TitleAuthor[] = booksSnap.docs.map((doc) => ({
      title: doc.data().title as string,
      author: (doc.data().authors?.[0] as string | undefined) ?? '',
    }))
    const dismissed: TitleAuthor[] = dismissedSnap.docs.map((doc) => ({
      title: doc.data().title as string,
      author: (doc.data().author as string | undefined) ?? '',
    }))
    // The reader's "legends" set — every sticker, gold-star or medal book — used as the taste
    // signal the pick has to fit, not just the one book they picked.
    const favorites: TitleAuthor[] = booksSnap.docs
      .filter((doc) => {
        const data = doc.data()
        return data.isSticker === true || data.hasGoldStar === true || data.medal != null
      })
      .map((doc) => ({
        title: doc.data().title as string,
        author: (doc.data().authors?.[0] as string | undefined) ?? '',
      }))

    // Edition-proof identity check: comparing by Google Books volume id alone misses a different
    // edition of a book the reader has already read, since each edition has its own id.
    let excludedKeys = new Set(
      [...libraryBooks, ...dismissed].map((b) => bookKey(b.title, b.author)),
    )
    let excluded: TitleAuthor[] = [...libraryBooks, ...dismissed]

    for (let attempt = 0; attempt < MISSION_ATTEMPTS; attempt++) {
      let suggestions: MissionSuggestion[]
      try {
        suggestions = await suggestMission({
          basedOn: {
            title: basedOnData.title,
            author: basedOnData.authors?.[0] ?? '',
            description: basedOnData.description ?? '',
            categories: basedOnData.categories ?? [],
          },
          favorites,
          excluded,
        })
      } catch (error) {
        logger.error('Gemini mission failed', error, { attempt })
        break
      }
      if (suggestions.length === 0) break

      // Resolved in parallel, then checked against THIS attempt's exclusion set — which must
      // not yet include this attempt's own suggestions, or every candidate would immediately
      // "match" itself and get rejected before ever getting a fair look.
      const resolutions = await Promise.all(
        suggestions.map((suggestion) =>
          resolveBook(suggestion.title, suggestion.author, googleBooksApiKey.value()),
        ),
      )

      const rejections: string[] = []
      for (let i = 0; i < suggestions.length; i++) {
        const suggestion = suggestions[i]
        const resolved = resolutions[i]
        if (!resolved) {
          rejections.push(`${suggestion.title}: no Google Books match`)
          continue
        }
        if (!resolved.coverUrl) {
          rejections.push(`${suggestion.title}: no cover`)
          continue
        }
        if (excludedKeys.has(bookKey(resolved.title, resolved.authors[0]))) {
          rejections.push(`${suggestion.title}: already read/excluded`)
          continue
        }
        return {
          status: 'ok',
          book: resolved,
          reason: suggestion.reason,
          basedOnTitle: basedOnData.title,
          basedOnVolumeId,
        }
      }

      logger.info('generateMission attempt', { attempt: attempt + 1, rejections })

      // Only now — after this attempt's candidates had their fair shot — fold them into the
      // exclusion set so the next attempt doesn't waste a pick re-proposing the same misses.
      excluded = [...excluded, ...suggestions.map((s) => ({ title: s.title, author: s.author }))]
      excludedKeys = new Set([
        ...excludedKeys,
        ...suggestions.map((s) => bookKey(s.title, s.author)),
      ])
    }

    return { status: 'not-found' }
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

/**
 * The two creator accounts honored by the secret 4-4-3-3 "credits" easter egg — hardcoded, never
 * taken from the request, so this can never become a way to look up an arbitrary user's library
 * by guessing their email.
 */
const CREDITS_EMAILS = ['kasrazahir@gmail.com', 'danielisaaczahir@gmail.com']

interface CreditsBook {
  title: string
  authors: string[]
  coverUrl: string | null
}

/** Every read book with a cover, from one creator account, for the credits easter egg. */
async function creditsBooksFor(email: string): Promise<CreditsBook[]> {
  let uid: string
  try {
    uid = (await getAuth().getUserByEmail(email)).uid
  } catch (error) {
    logger.error('Credits: creator account not found', error, { email })
    return []
  }
  const snapshot = await db.collection(`users/${uid}/books`).where('status', '==', 'read').get()
  return snapshot.docs
    .map((doc) => doc.data())
    .filter((data) => !!data.coverUrl)
    .map((data) => ({
      title: data.title as string,
      authors: (data.authors as string[]) ?? [],
      coverUrl: data.coverUrl as string,
    }))
}

/**
 * The secret 4-4-3-3 "credits" easter egg: a handful of each creator's read books, covers only,
 * for the dancing-books credits screen. Signed-in callers only, and the two accounts are fixed
 * server-side — never parameterized, so this can't be used to browse anyone else's library.
 */
export const getCreditsBooks = onCall<void, Promise<{ books: CreditsBook[] }>>({}, async (request) => {
  if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Sign in required.')
  const perCreator = await Promise.all(CREDITS_EMAILS.map(creditsBooksFor))
  return { books: perCreator.flat() }
})
