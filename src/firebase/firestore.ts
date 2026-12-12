import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from './config'
import type { BookFormat, BookMetadata, BookStatus, Medal, RecommendedBook, UserBook } from '../types/book'
import type { Accomplishment, Mission } from '../types/mission'

function toIso(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString()
  return null
}

/** Docs written before the year/month picker only have a `dateFinished` timestamp. */
function legacyFinishedParts(data: Record<string, unknown>): {
  finishedYear: number | null
  finishedMonth: number | null
} {
  const legacy = data.dateFinished
  const date = legacy instanceof Timestamp ? legacy.toDate() : null
  if (!date) return { finishedYear: null, finishedMonth: null }
  return { finishedYear: date.getFullYear(), finishedMonth: date.getMonth() + 1 }
}

function booksCol(uid: string) {
  return collection(db, 'users', uid, 'books')
}

function savedCol(uid: string) {
  return collection(db, 'users', uid, 'saved')
}

function dismissedCol(uid: string) {
  return collection(db, 'users', uid, 'dismissed')
}

function accomplishmentsCol(uid: string) {
  return collection(db, 'users', uid, 'accomplishments')
}

function fromDoc(id: string, data: Record<string, unknown>): UserBook {
  const hasFinishedYear = typeof data.finishedYear === 'number'
  const legacy = hasFinishedYear ? null : legacyFinishedParts(data)
  return {
    googleVolumeId: id,
    title: data.title as string,
    authors: (data.authors as string[]) ?? [],
    coverUrl: (data.coverUrl as string | null) ?? null,
    // Older docs predate this field — fall back to whatever cover they were saved with.
    defaultCoverUrl: (data.defaultCoverUrl as string | null) ?? (data.coverUrl as string | null) ?? null,
    pageCount: (data.pageCount as number | null) ?? null,
    categories: (data.categories as string[]) ?? [],
    description: (data.description as string) ?? '',
    publisher: (data.publisher as string | null) ?? null,
    publishedDate: (data.publishedDate as string | null) ?? null,
    isbn: (data.isbn as string | null) ?? null,
    status: data.status as BookStatus,
    rating: (data.rating as number | null) ?? null,
    isSticker: (data.isSticker as boolean | undefined) ?? false,
    hasGoldStar: (data.hasGoldStar as boolean | undefined) ?? false,
    medal: (data.medal as Medal | null | undefined) ?? null,
    difficulty: (data.difficulty as number | null | undefined) ?? null,
    legendOrder: (data.legendOrder as number | undefined) ?? 0,
    finishedYear: hasFinishedYear ? (data.finishedYear as number) : (legacy!.finishedYear),
    finishedMonth: hasFinishedYear ? ((data.finishedMonth as number | null) ?? null) : (legacy!.finishedMonth),
    format: (data.format as BookFormat | null) ?? null,
    order: (data.order as number) ?? 0,
    propensityScore: (data.propensityScore as number | null) ?? null,
    propensityRationale: (data.propensityRationale as string | null) ?? null,
    addedAt: typeof data.addedAt === 'string' ? data.addedAt : toIso(data.addedAt) ?? new Date().toISOString(),
  }
}

export function subscribeToBooksByStatus(
  uid: string,
  status: BookStatus,
  callback: (books: UserBook[]) => void,
) {
  const q = query(booksCol(uid), where('status', '==', status), orderBy('order', 'asc'))
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((d) => fromDoc(d.id, d.data())))
  })
}

/** All of a user's books (both statuses) — used for "already in library" checks. */
export function subscribeToAllBooks(uid: string, callback: (books: UserBook[]) => void) {
  return onSnapshot(booksCol(uid), (snapshot) => {
    callback(snapshot.docs.map((d) => fromDoc(d.id, d.data())))
  })
}

/** "Save for later" on a Discover suggestion: kept in its own list, never rediscovered. */
export async function saveForLater(uid: string, book: RecommendedBook) {
  await setDoc(doc(savedCol(uid), book.googleVolumeId), { ...book, savedAt: serverTimestamp() })
}

export async function removeSaved(uid: string, volumeId: string) {
  await deleteDoc(doc(savedCol(uid), volumeId))
}

export function subscribeToSaved(uid: string, callback: (books: RecommendedBook[]) => void) {
  return onSnapshot(savedCol(uid), (snapshot) => {
    const docs = snapshot.docs
      .map((d) => {
        const data = d.data()
        const book: RecommendedBook = {
          googleVolumeId: d.id,
          title: data.title,
          authors: data.authors ?? [],
          coverUrl: data.coverUrl ?? null,
          defaultCoverUrl: data.defaultCoverUrl ?? data.coverUrl ?? null,
          pageCount: data.pageCount ?? null,
          categories: data.categories ?? [],
          description: data.description ?? '',
          publisher: data.publisher ?? null,
          publishedDate: data.publishedDate ?? null,
          isbn: data.isbn ?? null,
          score: data.score ?? 0,
          rationale: data.rationale ?? '',
        }
        return { book, savedAt: toIso(data.savedAt) ?? new Date().toISOString() }
      })
      // Most recently saved first.
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
    callback(docs.map((d) => d.book))
  })
}

/** "Not interested" on a Discover suggestion — a permanent exclusion for future discoveries. */
export async function dismissBook(uid: string, book: BookMetadata) {
  await setDoc(doc(dismissedCol(uid), book.googleVolumeId), {
    title: book.title,
    author: book.authors[0] ?? '',
    dismissedAt: serverTimestamp(),
  })
}

export async function getUserBook(uid: string, volumeId: string): Promise<UserBook | null> {
  const snap = await getDoc(doc(booksCol(uid), volumeId))
  return snap.exists() ? fromDoc(snap.id, snap.data()) : null
}

export async function addBookToLibrary(
  uid: string,
  metadata: BookMetadata,
  status: BookStatus,
  order = 0,
) {
  await setDoc(doc(booksCol(uid), metadata.googleVolumeId), {
    ...metadata,
    status,
    rating: null,
    isSticker: false,
    hasGoldStar: false,
    medal: null,
    difficulty: null,
    legendOrder: 0,
    finishedYear: null,
    finishedMonth: null,
    format: null,
    order,
    propensityScore: null,
    propensityRationale: null,
    addedAt: serverTimestamp(),
  })
}

export async function updateUserBook(
  uid: string,
  volumeId: string,
  patch: Partial<
    Pick<
      UserBook,
      | 'rating'
      | 'isSticker'
      | 'hasGoldStar'
      | 'difficulty'
      | 'status'
      | 'order'
      | 'finishedYear'
      | 'finishedMonth'
      | 'format'
      | 'coverUrl'
      | 'title'
      | 'authors'
      | 'description'
      | 'publisher'
      | 'publishedDate'
      | 'pageCount'
      | 'categories'
      | 'isbn'
    >
  >,
) {
  await updateDoc(doc(booksCol(uid), volumeId), { ...patch })
}

/**
 * Sets or clears a book's medal. Each rank can belong to only one book at a time, so giving it
 * to a new book first strips it from whoever had it — kept out of `updateUserBook`'s plain patch
 * since it's the only field with that cross-document rule.
 */
export async function setMedal(uid: string, volumeId: string, medal: Medal | null) {
  const batch = writeBatch(db)
  if (medal) {
    const holders = await getDocs(query(booksCol(uid), where('medal', '==', medal)))
    for (const holder of holders.docs) {
      if (holder.id !== volumeId) batch.update(doc(booksCol(uid), holder.id), { medal: null })
    }
  }
  batch.update(doc(booksCol(uid), volumeId), { medal })
  await batch.commit()
}

export async function removeUserBook(uid: string, volumeId: string) {
  await deleteDoc(doc(booksCol(uid), volumeId))
}

/** Persists a manual drag-reorder for either tab's book list. */
export async function reorderBooks(uid: string, orderedVolumeIds: string[]) {
  const batch = writeBatch(db)
  orderedVolumeIds.forEach((id, index) => {
    batch.update(doc(booksCol(uid), id), { order: index })
  })
  await batch.commit()
}

/** Persists a manual drag-reorder of the secret "Legends" list — kept separate from `order`. */
export async function reorderLegends(uid: string, orderedVolumeIds: string[]) {
  const batch = writeBatch(db)
  orderedVolumeIds.forEach((id, index) => {
    batch.update(doc(booksCol(uid), id), { legendOrder: index })
  })
  await batch.commit()
}

/** Lives on the profile's own user doc, so it's readable (not writable) on a public profile. */
export function subscribeToMission(uid: string, callback: (mission: Mission | null) => void) {
  return onSnapshot(doc(db, 'users', uid), (snap) => {
    callback((snap.data()?.mission as Mission | null | undefined) ?? null)
  })
}

/** Accepting the mission is what makes it show up as the homepage banner. */
export async function acceptMission(uid: string, mission: Omit<Mission, 'acceptedAt'>) {
  await setDoc(
    doc(db, 'users', uid),
    { mission: { ...mission, acceptedAt: new Date().toISOString() } },
    { merge: true },
  )
}

/** Checking the mission off: logs it to the accomplishments list and clears the active one. */
export async function completeMission(uid: string, mission: Mission) {
  const batch = writeBatch(db)
  batch.set(doc(accomplishmentsCol(uid)), { ...mission, completedAt: serverTimestamp() })
  batch.set(doc(db, 'users', uid), { mission: null }, { merge: true })
  await batch.commit()
}

export function subscribeToAccomplishments(uid: string, callback: (list: Accomplishment[]) => void) {
  const q = query(accomplishmentsCol(uid), orderBy('completedAt', 'desc'))
  return onSnapshot(q, (snapshot) => {
    callback(
      snapshot.docs.map((d) => {
        const data = d.data()
        return {
          id: d.id,
          volumeId: data.volumeId,
          title: data.title,
          authors: data.authors ?? [],
          coverUrl: data.coverUrl ?? null,
          reason: data.reason ?? '',
          basedOnVolumeId: data.basedOnVolumeId,
          basedOnTitle: data.basedOnTitle,
          acceptedAt: data.acceptedAt ?? '',
          completedAt: toIso(data.completedAt) ?? new Date().toISOString(),
        }
      }),
    )
  })
}
