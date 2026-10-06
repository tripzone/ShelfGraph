export interface ResolvedBook {
  googleVolumeId: string
  title: string
  authors: string[]
  categories: string[]
  pageCount: number | null
  description: string
  coverUrl: string | null
  publisher: string | null
  publishedDate: string | null
  isbn: string | null
}

interface GoogleVolume {
  id: string
  volumeInfo: {
    title?: string
    authors?: string[]
    description?: string
    pageCount?: number
    categories?: string[]
    imageLinks?: { thumbnail?: string }
    publisher?: string
    publishedDate?: string
    industryIdentifiers?: { type: string; identifier: string }[]
  }
}

/** Lowercased, accent-free, punctuation-free form used to compare titles and authors. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Title without subtitle or a leading article — "The Dispossessed: An Ambiguous Utopia" ->
 * "dispossessed". A trailing "and Other …" clause goes too, since collections are listed both
 * with and without it ("… for a Hat and Other Clinical Tales" vs "… for a Hat").
 */
function titleKey(title: string): string {
  return normalize(title.split(':')[0])
    .replace(/^(the|a|an) /, '')
    .replace(/ and others?\b.*$/, '')
    .trim()
}

function lastName(author: string): string {
  return normalize(author).split(' ').pop() ?? ''
}

/** Stable identity for "is this the same book", independent of edition or volume id. */
export function bookKey(title: string, author: string | undefined): string {
  return `${titleKey(title)}|${lastName(author ?? '')}`
}

/**
 * Google's `thumbnail` is a low-res ~128px image with a page-curl overlay. `zoom=3`
 * asks for a larger render and dropping `edge=curl` removes the overlay. Only used as a
 * fallback — Open Library covers are usually much sharper.
 */
function upgradeGoogleCover(url: string): string {
  return url
    .replace('http://', 'https://')
    .replace(/([?&])zoom=\d+/, '$1zoom=3')
    .replace(/[?&]edge=curl/, '')
}

/** A real Open Library cover for one of these ISBNs, or null. `default=false` makes a miss a 404. */
async function openLibraryCover(isbns: string[]): Promise<string | null> {
  for (const isbn of isbns.slice(0, 4)) {
    const url = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`
    try {
      const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(4000) })
      const size = Number(response.headers.get('content-length') ?? 0)
      // Anything tiny is a placeholder or a broken scan, not a real cover.
      if (response.ok && (size === 0 || size > 8000)) return url
    } catch {
      // Timeout or network hiccup — try the next edition.
    }
  }
  return null
}

/** Open Library's work-level cover, found by title + author when no edition's ISBN has one. */
async function openLibrarySearchCover(title: string, author: string): Promise<string | null> {
  const params = new URLSearchParams({
    title: title.split(':')[0],
    author,
    limit: '3',
    fields: 'cover_i',
  })
  try {
    const response = await fetch(`https://openlibrary.org/search.json?${params}`, {
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) return null
    const { docs } = (await response.json()) as { docs?: { cover_i?: number }[] }
    const coverId = docs?.find((d) => d.cover_i)?.cover_i
    if (!coverId) return null
    const url = `https://covers.openlibrary.org/b/id/${coverId}-L.jpg?default=false`
    const head = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(4000) })
    return head.ok ? url : null
  } catch {
    return null
  }
}

async function fetchVolumes(query: string, apiKey: string | undefined): Promise<GoogleVolume[]> {
  const params = new URLSearchParams({ q: query, maxResults: '20', printType: 'books' })
  if (apiKey) params.set('key', apiKey)
  try {
    const response = await fetch(`https://www.googleapis.com/books/v1/volumes?${params}`, {
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return []
    const { items } = (await response.json()) as { items?: GoogleVolume[] }
    return items ?? []
  } catch {
    return []
  }
}

/**
 * Query forms tried in order, stopping at the first that yields a verified match.
 *
 * Deliberately plain keyword queries rather than the `intitle:`/`inauthor:` field operators: as
 * of October 2026 those return zero results even for exact matches, which silently emptied every
 * discovery. Precision comes from the title/author check below, not from the query, so a loose
 * query is safe. The subtitle is dropped throughout — editions disagree about it.
 */
function queryVariants(title: string, author: string): string[] {
  const mainTitle = title.split(':')[0].trim()
  return [
    `"${mainTitle}" "${author}"`,
    // Unquoted survives punctuation and transliteration differences ("Shogun" vs "Shōgun"), and
    // outranks books *about* an author that the quoted form surfaces instead of their novel.
    `${mainTitle} ${author}`,
    // Title alone, for when the author's name is written very differently than we were given.
    `"${mainTitle}"`,
  ]
}

/**
 * Finds the real Google Books volume for a title/author Gemini suggested. Returns null when
 * nothing matches, which is how invented books get dropped.
 */
export async function resolveBook(
  title: string,
  author: string,
  apiKey: string | undefined,
): Promise<ResolvedBook | null> {
  const wantedTitle = titleKey(title)
  const wantedLastName = lastName(author)
  const verify = (volumes: GoogleVolume[]) =>
    volumes.filter(
      ({ volumeInfo: info }) =>
        info.title &&
        titleKey(info.title) === wantedTitle &&
        (info.authors ?? []).some((a) => lastName(a) === wantedLastName),
    )

  let matches: GoogleVolume[] = []
  for (const query of queryVariants(title, author)) {
    matches = verify(await fetchVolumes(query, apiKey))
    if (matches.length > 0) break
  }
  if (matches.length === 0) return null

  const isbnsOf = (volume: GoogleVolume) =>
    (volume.volumeInfo.industryIdentifiers ?? [])
      .filter((id) => id.type === 'ISBN_13' || id.type === 'ISBN_10')
      .map((id) => id.identifier)

  // Prefer the richest edition; it's the one we show details from.
  const richness = (v: GoogleVolume) =>
    (v.volumeInfo.description ? 4 : 0) +
    (v.volumeInfo.imageLinks?.thumbnail ? 2 : 0) +
    (isbnsOf(v).length ? 1 : 0) +
    (v.volumeInfo.pageCount ? 1 : 0)
  const best = [...matches].sort((a, b) => richness(b) - richness(a))[0]
  const info = best.volumeInfo

  // Try every matching edition's ISBNs, since Open Library covers are per-edition.
  const allIsbns = [...new Set([...isbnsOf(best), ...matches.flatMap(isbnsOf)])]
  const olCover = (await openLibraryCover(allIsbns)) ?? (await openLibrarySearchCover(title, author))
  const googleCover = info.imageLinks?.thumbnail ? upgradeGoogleCover(info.imageLinks.thumbnail) : null

  return {
    googleVolumeId: best.id,
    title: info.title ?? title,
    authors: info.authors ?? [author],
    categories: info.categories ?? [],
    pageCount: info.pageCount ?? null,
    description: info.description ?? '',
    coverUrl: olCover ?? googleCover,
    publisher: info.publisher ?? null,
    publishedDate: info.publishedDate ?? null,
    isbn: allIsbns.find((i) => i.length === 13) ?? allIsbns[0] ?? null,
  }
}
