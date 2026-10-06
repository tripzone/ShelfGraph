import type { RatedBook } from './types.js'

/** Keeps the prompt bounded for very large libraries. */
const MAX_RATED_BOOKS = 150

/** Highest-signal ratings first (strong opinions, then most recent) when we have to cap. */
function selectRatedBooks(rated: RatedBook[]): RatedBook[] {
  if (rated.length <= MAX_RATED_BOOKS) return rated
  return [...rated]
    .sort(
      (a, b) =>
        Math.abs(b.rating - 3) - Math.abs(a.rating - 3) ||
        (b.finishedYear ?? 0) - (a.finishedYear ?? 0),
    )
    .slice(0, MAX_RATED_BOOKS)
}

function formatRatedBook(book: RatedBook): string {
  const authors = book.authors.length ? ` by ${book.authors.join(', ')}` : ''
  const year = book.finishedYear ? ` (read ${book.finishedYear})` : ''
  return `- "${book.title}"${authors} — ${book.rating}/5${year}`
}

/** The reader's rated books as prompt text — shared by scoring and discovery. */
export function formatRatedBooks(rated: RatedBook[]): string {
  return selectRatedBooks(rated).map(formatRatedBook).join('\n')
}
