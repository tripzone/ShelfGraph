import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from './config'
import {
  BOOKS_CATEGORY_ID,
  DEFAULT_BOOKS_CATEGORY,
  type ShelfCategory,
  type ShelfCategoryKind,
} from '../types/shelf'

function categoriesCol(uid: string) {
  return collection(db, 'users', uid, 'shelfCategories')
}

function fromDoc(id: string, data: Record<string, unknown>): ShelfCategory {
  return {
    id,
    kind: (data.kind as ShelfCategoryKind) ?? 'custom',
    title: (data.title as string) ?? 'Untitled',
    color: (data.color as string) ?? '#1a1a1a',
    textColor: (data.textColor as string) ?? '#f2f2f2',
    order: (data.order as number) ?? 0,
    isSystem: (data.isSystem as boolean) ?? id === BOOKS_CATEGORY_ID,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
  }
}

/** Seeds the default Books category when the shelf is empty (first visit). */
export async function ensureDefaultShelf(uid: string): Promise<void> {
  const snap = await getDocs(categoriesCol(uid))
  if (!snap.empty) return

  const now = new Date().toISOString()
  await setDoc(doc(categoriesCol(uid), BOOKS_CATEGORY_ID), {
    ...DEFAULT_BOOKS_CATEGORY,
    createdAt: now,
  })
}

export function subscribeToShelfCategories(
  uid: string,
  callback: (categories: ShelfCategory[]) => void,
) {
  const q = query(categoriesCol(uid), orderBy('order', 'asc'))
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => fromDoc(d.id, d.data())))
  })
}

export interface UpsertShelfCategoryInput {
  id?: string
  kind: ShelfCategoryKind
  title: string
  color: string
  textColor: string
  order: number
  isSystem?: boolean
}

export async function upsertShelfCategory(
  uid: string,
  input: UpsertShelfCategoryInput,
): Promise<string> {
  const id =
    input.id ??
    (input.kind === 'books' ? BOOKS_CATEGORY_ID : `custom-${crypto.randomUUID()}`)
  const ref = doc(categoriesCol(uid), id)
  const isNew = !input.id

  await setDoc(
    ref,
    {
      kind: input.kind,
      title: input.title.trim() || 'Untitled',
      color: input.color,
      textColor: input.textColor,
      order: input.order,
      isSystem: input.isSystem ?? input.kind === 'books',
      ...(isNew ? { createdAt: new Date().toISOString() } : {}),
    },
    { merge: true },
  )
  return id
}

export async function removeShelfCategory(uid: string, categoryId: string): Promise<void> {
  await deleteDoc(doc(categoriesCol(uid), categoryId))
}

export async function reorderShelfCategories(
  uid: string,
  orderedIds: string[],
): Promise<void> {
  const batch = writeBatch(db)
  orderedIds.forEach((id, index) => {
    batch.update(doc(categoriesCol(uid), id), { order: index })
  })
  await batch.commit()
}
