import { Type } from '@google/genai'
import { getGemini } from './geminiClient.js'
import { SCORE_DEFINITION } from './geminiProvider.js'
import { formatRatedBooks } from './tasteProfile.js'
import type { RatedBook } from './types.js'

export const DISCOVER_MODEL = 'gemini-2.5-pro'

/**
 * Uncapped, Pro spends ~45s thinking before it answers; 1024 tokens cuts that to ~20s with a
 * list that is just as varied.
 */
const THINKING_BUDGET = 1024

/**
 * Ask for more than we show: some suggestions won't resolve to a real book, are dupes, or fail
 * a filter we check afterwards. Hard filters (recent releases, length) cut the most, so they
 * get a bigger pool.
 */
export function suggestionsRequested(filters: DiscoverFilters): number {
  const strict = filters.era === 'new' || (filters.length !== undefined && filters.length !== 'any')
  return strict ? 26 : 20
}

export type Lane = 'close' | 'adjacent' | 'wildcard'
const LANES: Lane[] = ['close', 'adjacent', 'wildcard']

export type BookLength = 'any' | 'short' | 'medium' | 'long'

/** Page-count bands; also enforced against Google Books data after Gemini answers. */
export const LENGTH_BANDS: Record<Exclude<BookLength, 'any'>, { min: number; max: number }> = {
  short: { min: 0, max: 299 },
  medium: { min: 300, max: 500 },
  long: { min: 501, max: Infinity },
}

export interface DiscoverFilters {
  genre?: string
  era?: 'any' | 'new' | 'classic'
  type?: 'any' | 'fiction' | 'nonfiction'
  length?: BookLength
  mood?: 'any' | 'light' | 'dark' | 'thoughtful' | 'fast' | 'heartwarming'
}

const MOOD_TEXT: Record<Exclude<NonNullable<DiscoverFilters['mood']>, 'any'>, string> = {
  light: 'light, funny and easy-going in tone',
  dark: 'dark, gritty and intense',
  thoughtful: 'thought-provoking and reflective',
  fast: 'fast-paced, gripping page-turners',
  heartwarming: 'warm, comforting and uplifting',
}

export interface TitleAuthor {
  title: string
  author: string
}

export interface DiscoverInput {
  ratedBooks: RatedBook[]
  toRead: TitleAuthor[]
  saved: TitleAuthor[]
  dismissed: TitleAuthor[]
  seenThisSession: TitleAuthor[]
  filters: DiscoverFilters
}

export interface Suggestion extends TitleAuthor {
  score: number
  rationale: string
  lane: Lane
}

const SYSTEM_INSTRUCTION = `You are a well-read friend recommending books to one specific reader. You will be given their rated books (1-5 stars) and must suggest books they have NOT read.

Only suggest real, published books. Give each title and its primary author exactly as published. If you are not certain a book exists, leave it out.

Give each suggestion ${SCORE_DEFINITION}

Tag each suggestion with a lane, "close", "adjacent" or "wildcard", matching the three groups below.

Variety matters as much as fit. A list of ten near-identical books is a failure. Build the list like this:
- About a third "close to home": books squarely in the vein of what they rate highest.
- About a third "adjacent": a different genre, era or style that shares what they seem to value (themes, tone, structure, pacing).
- About a third "wildcards": a surprising pick they'd never search for but have a real chance of loving.

Rules for the whole list:
- At most one book per author, and never an author the reader has already rated.
- No more than three books from the same genre or subgenre.
- Mix well-known books with lesser-known ones, and mix decades unless a filter says otherwise.
- Include some non-fiction if their ratings suggest they enjoy it.
- Never suggest a book from the "already have", "not interested" or "already shown" lists, and avoid close sequels to books they rated low.

For each book write a one-sentence rationale (under 25 words) addressed to the reader, naming what they rated that connects to it. Books on their to-read list are unrated signals of interest, not endorsements: they show what appeals to the reader but say nothing about how it turned out. Books they saved for later are a stronger version of that: the reader looked at each one and said "yes, this appeals to me", so treat them as a positive signal of taste. Books they marked not interested are the opposite: a negative signal.

The "already shown" list can get long — this reader has either used this feature before or saved many books. A long list is not a wall to route narrowly around; it is a sign to reach further. If it is long, deliberately favor titles, authors and subgenres you have not already leaned on, rather than near-duplicates or the next-most-obvious pick in the same vein.`

function list(items: TitleAuthor[]): string {
  return items.map((b) => `- "${b.title}" by ${b.author}`).join('\n') || '(none)'
}

function filterText({ genre, era, type, length, mood }: DiscoverFilters, year: number): string {
  const lines: string[] = []
  if (mood && mood !== 'any') lines.push(`- Every book should be ${MOOD_TEXT[mood]}.`)
  if (type === 'fiction') lines.push('- Every book must be fiction.')
  if (type === 'nonfiction') lines.push('- Every book must be non-fiction.')
  if (length === 'short') lines.push('- Every book must be short: under 300 pages.')
  if (length === 'medium') lines.push('- Every book must be medium length: 300 to 500 pages.')
  if (length === 'long') lines.push('- Every book must be long: over 500 pages.')
  if (genre?.trim()) lines.push(`- Every book must be in this genre or category: ${genre.trim()}.`)
  if (era === 'new') {
    lines.push(
      `- Every book must have been first published in ${year - 1} or ${year}. Search for recent releases; today is ${year}.`,
    )
  }
  if (era === 'classic') {
    lines.push('- Every book must be an established classic first published at least 30 years ago.')
  }
  return lines.length ? lines.join('\n') : '(no filters — range widely)'
}

function buildPrompt(input: DiscoverInput): string {
  const year = new Date().getFullYear()
  return `Suggest ${suggestionsRequested(input.filters)} books.

The reader's rated books:
${formatRatedBooks(input.ratedBooks)}

Already have (on their to-read list, unrated — do not suggest, but use as a signal of interest):
${list(input.toRead)}

Saved for later (the reader liked the look of these — do not suggest them again, but suggest more books in this spirit):
${list(input.saved)}

Not interested (do not suggest, and avoid very similar books):
${list(input.dismissed)}

Already shown this session (do not suggest again):
${list(input.seenThisSession)}

Filters:
${filterText(input.filters, year)}

${
  input.filters.era === 'new'
    ? 'Respond with ONLY a JSON array, no other text. Each element: {"title": string, "author": string, "score": integer, "rationale": string, "lane": "close" | "adjacent" | "wildcard"}.'
    : ''
}`
}

/** Pulls the outermost JSON array out of a response that may include fences or prose. */
function extractArray(text: string): unknown {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start === -1 || end <= start) return []
  return JSON.parse(text.slice(start, end + 1))
}

export async function suggestBooks(input: DiscoverInput): Promise<Suggestion[]> {
  // Google Search grounding is only worth its per-request cost when the model needs to know
  // about recent releases. It can't be combined with a strict response schema, so that path
  // asks for JSON in the prompt and parses it out of the text.
  const grounded = input.filters.era === 'new'

  const response = await getGemini().models.generateContent({
    model: DISCOVER_MODEL,
    contents: buildPrompt(input),
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 1,
      thinkingConfig: { thinkingBudget: THINKING_BUDGET },
      ...(grounded
        ? { tools: [{ googleSearch: {} }] }
        : {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  author: { type: Type.STRING },
                  score: { type: Type.INTEGER },
                  rationale: { type: Type.STRING },
                  lane: { type: Type.STRING, enum: LANES },
                },
                required: ['title', 'author', 'score', 'rationale', 'lane'],
              },
            },
          }),
    },
  })

  const parsed = extractArray(response.text ?? '[]')
  if (!Array.isArray(parsed)) return []

  const suggestions: Suggestion[] = []
  for (const entry of parsed as Partial<Record<keyof Suggestion, unknown>>[]) {
    if (typeof entry.title !== 'string' || typeof entry.author !== 'string') continue
    suggestions.push({
      title: entry.title.trim(),
      author: entry.author.trim(),
      score:
        typeof entry.score === 'number' ? Math.min(100, Math.max(0, Math.round(entry.score))) : 50,
      rationale: typeof entry.rationale === 'string' ? entry.rationale.trim() : '',
      lane: LANES.includes(entry.lane as Lane) ? (entry.lane as Lane) : 'adjacent',
    })
  }
  return suggestions
}
