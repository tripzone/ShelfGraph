import { Type } from '@google/genai'
import { getGemini } from './geminiClient.js'
import type { TitleAuthor } from './discoverProvider.js'

export const MISSION_MODEL = 'gemini-2.5-pro'
/** A single-book pick is a much simpler call than Discover's list — it doesn't need as long to think. */
const THINKING_BUDGET = 512
/**
 * Asking for just one title per call means any single resolution failure (invented title, no
 * Google Books match, no cover) wastes the whole call. Asking for a ranked shortlist instead
 * means one bad candidate just falls through to the next-best one, with no extra round trip.
 */
export const MISSION_CANDIDATES = 5

export interface MissionInput {
  basedOn: { title: string; author: string; description: string; categories: string[] }
  /** The reader's whole "legends" set — every sticker, gold-star or medal book, not just the one
   *  picked — so the pick has to fit their taste broadly, not just one book's description. */
  favorites: TitleAuthor[]
  /** Already-owned, dismissed, or already-tried-this-request books — never suggest these. */
  excluded: TitleAuthor[]
}

export interface MissionSuggestion extends TitleAuthor {
  reason: string
}

const SYSTEM_INSTRUCTION = `You are a well-read friend handing a reader their next "mission": one book to read next, chosen because they just flagged a favorite of theirs as special.

Suggest ${MISSION_CANDIDATES} candidates, ranked best first. Only real, published books — give each one's title and primary author exactly as published. If you are not certain a book exists, leave it out. Candidates must be distinct books by distinct authors.

Pick candidates that are genuinely exciting and similar in spirit to the flagged book — the same vein of what makes it great (tone, themes, pacing, voice), not just the same genre label. The best candidate should feel like a thrilling, high-confidence next read picked just for them, not a safe or obvious pick.

The flagged book is the anchor, but it's not the reader's only favorite: they also have a broader set of sticker, gold-star and medal books — their all-time best reads. Every candidate must feel at home next to ALL of those, not just echo the one flagged book in isolation.

Never suggest the flagged book itself, anything already in their favorites list, or anything on the excluded list below — the reader must not already have read any of these.

For each candidate write a short, enthusiastic reason (under 40 words) addressed directly to the reader, naming what they'd enjoy and tying it back to what makes the flagged book (and their other favorites) work.`

function list(items: TitleAuthor[]): string {
  return items.map((b) => `- "${b.title}" by ${b.author}`).join('\n') || '(none)'
}

function buildPrompt(input: MissionInput): string {
  return `The reader just flagged this book as a favorite:
"${input.basedOn.title}" by ${input.basedOn.author}
Categories: ${input.basedOn.categories.join(', ') || 'unknown'}
${input.basedOn.description ? `Description: ${input.basedOn.description.slice(0, 600)}` : ''}

Their full set of all-time favorites (sticker, gold-star and medal books — every candidate must suit this whole set, not just the one flagged above):
${list(input.favorites)}

Books to exclude (already read or in their library, not interested, or already tried this request — the reader has already read these, do not suggest any of them):
${list(input.excluded)}

Respond with ONLY a JSON array of ${MISSION_CANDIDATES} objects: {"title": string, "author": string, "reason": string}.`
}

/** Pulls the outermost JSON array out of a response that may include fences or prose. */
function extractArray(text: string): unknown {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start === -1 || end <= start) return []
  return JSON.parse(text.slice(start, end + 1))
}

/** Ranked shortlist of exciting, similar-in-spirit next reads. Not yet verified against Google Books. */
export async function suggestMission(input: MissionInput): Promise<MissionSuggestion[]> {
  const response = await getGemini().models.generateContent({
    model: MISSION_MODEL,
    contents: buildPrompt(input),
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 1,
      thinkingConfig: { thinkingBudget: THINKING_BUDGET },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            author: { type: Type.STRING },
            reason: { type: Type.STRING },
          },
          required: ['title', 'author', 'reason'],
        },
      },
    },
  })

  const parsed = extractArray(response.text ?? '[]')
  if (!Array.isArray(parsed)) return []

  const suggestions: MissionSuggestion[] = []
  for (const entry of parsed as Partial<Record<keyof MissionSuggestion, unknown>>[]) {
    if (typeof entry.title !== 'string' || typeof entry.author !== 'string') continue
    suggestions.push({
      title: entry.title.trim(),
      author: entry.author.trim(),
      reason: typeof entry.reason === 'string' ? entry.reason.trim() : '',
    })
  }
  return suggestions
}
