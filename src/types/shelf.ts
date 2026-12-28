/** Built-in category that opens the reading tracker. Others are placeholders for now. */
export type ShelfCategoryKind = 'books' | 'custom'

export interface ShelfCategory {
  id: string
  kind: ShelfCategoryKind
  title: string
  /** Spine base color (CSS color). */
  color: string
  /** Optional text/detail color on the spine. */
  textColor: string
  order: number
  /** System seed (Books) — can be edited/removed, but kind stays `books` while present. */
  isSystem: boolean
  createdAt: string
}

export const BOOKS_CATEGORY_ID = 'books'

export const SHELF_COLOR_PRESETS: { color: string; textColor: string; label: string }[] = [
  { color: '#1e3a5f', textColor: '#f5f0e8', label: 'Navy' },
  { color: '#5c2e2e', textColor: '#f5e6d3', label: 'Burgundy' },
  { color: '#2f4f3a', textColor: '#e8f0e4', label: 'Forest' },
  { color: '#3d2b1f', textColor: '#f0e6d8', label: 'Walnut' },
  { color: '#4a3f6b', textColor: '#ebe6f5', label: 'Plum' },
  { color: '#6b4423', textColor: '#f5eadc', label: 'Cognac' },
  { color: '#1a1a1a', textColor: '#f2f2f2', label: 'Ink' },
  { color: '#c4a35a', textColor: '#1a1408', label: 'Gold' },
]

export const DEFAULT_BOOKS_CATEGORY: Omit<ShelfCategory, 'createdAt'> = {
  id: BOOKS_CATEGORY_ID,
  kind: 'books',
  title: 'Books',
  color: '#1e3a5f',
  textColor: '#f5f0e8',
  order: 0,
  isSystem: true,
}

/** Where a category book navigates when opened. Custom kinds have no destination yet. */
export function categoryPath(category: ShelfCategory): string | null {
  if (category.kind === 'books') return '/books/read'
  return null
}
