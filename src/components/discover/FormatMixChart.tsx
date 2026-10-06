import { useMemo } from 'react'
import { FORMAT_ORDER, formatLabel } from '../shared/LibraryToolbar'
import type { MixSlice } from './MixBar'
import type { BookFormat, UserBook } from '../../types/book'

type FormatKey = BookFormat | 'tbd'

/** Same series colors as the reading-activity chart, so a format means one color everywhere. */
const COLOR_VAR: Record<FormatKey, string> = {
  physical: '--color-series-physical',
  ebook: '--color-series-ebook',
  audio: '--color-series-audio',
  tbd: '--color-series-unknown',
}

/** Percentage of finished books in each format — physical, ebook, audio, and not-yet-set. */
export function useFormatMix(books: UserBook[]): MixSlice[] {
  return useMemo(() => {
    const total = books.length
    if (total === 0) return []
    const counts = new Map<FormatKey, number>()
    for (const book of books) {
      const key: FormatKey = book.format ?? 'tbd'
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return FORMAT_ORDER.filter((key) => (counts.get(key) ?? 0) > 0).map((key) => {
      const count = counts.get(key) ?? 0
      return {
        key,
        label: formatLabel(key === 'tbd' ? null : key),
        count,
        percent: (count / total) * 100,
        colorVar: COLOR_VAR[key],
      }
    })
  }, [books])
}
