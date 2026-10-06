import { useMemo } from 'react'
import type { MixSlice } from './MixBar'
import type { UserBook } from '../../types/book'

/** The genre palette is capped — past this many, the rest fold into "Other". */
const MAX_GENRE_SLICES = 9

const GENRE_COLOR_VARS = [
  '--color-series-genre-1',
  '--color-series-genre-2',
  '--color-series-genre-3',
  '--color-series-genre-4',
  '--color-series-genre-5',
  '--color-series-genre-6',
  '--color-series-genre-7',
  '--color-series-genre-8',
  '--color-series-genre-9',
]

/** Share of finished books in each genre (a book's primary category), largest first, with anything past the top few folded into "Other". */
export function useGenreMix(books: UserBook[]): MixSlice[] {
  return useMemo(() => {
    const total = books.length
    if (total === 0) return []

    const counts = new Map<string, number>()
    for (const book of books) {
      const key = book.categories[0] || 'Uncategorized'
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }

    const ranked = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
    const top = ranked.slice(0, MAX_GENRE_SLICES)
    const restCount = ranked.slice(MAX_GENRE_SLICES).reduce((sum, [, count]) => sum + count, 0)

    const slices: MixSlice[] = top.map(([label, count], i) => ({
      key: label,
      label,
      count,
      percent: (count / total) * 100,
      colorVar: GENRE_COLOR_VARS[i],
    }))

    if (restCount > 0) {
      slices.push({
        key: '__other__',
        label: 'Other',
        count: restCount,
        percent: (restCount / total) * 100,
        colorVar: '--color-series-other',
      })
    }

    return slices
  }, [books])
}
