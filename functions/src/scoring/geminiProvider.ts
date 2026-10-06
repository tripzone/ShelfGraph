import { Type } from '@google/genai'
import { getGemini } from './geminiClient.js'
import { formatRatedBooks } from './tasteProfile.js'
import type { BatchScoreProvider, BookScore, CandidateBook, RatedBook } from './types.js'

export const SCORING_MODEL = 'gemini-2.5-flash'

const MAX_DESCRIPTION_CHARS = 600

export const SCORE_DEFINITION = `a score from 0 to 100: the probability that this reader would really enjoy the book (roughly, that they would rate it 4 stars or higher). 100 is the highest possible score.

Calibration:
- 90-100: near-certain favourite, squarely in what they rate highest
- 70-89: likely to enjoy
- 45-69: could go either way
- 20-44: probably not for them
- 0-19: very likely to dislike`

const SYSTEM_INSTRUCTION = `You predict how much a specific reader will enjoy books they have not read yet.

You are given the reader's rated books (1-5 stars) and a list of candidate books. For each candidate, output ${SCORE_DEFINITION}

Reason from the reader's taste — themes, tone, style, pacing, authors, subject matter — not from a book's general popularity or acclaim. Low ratings are as informative as high ones. Use the full range so that different books get meaningfully different scores.

For each candidate, write a rationale of one sentence (under 25 words) addressed to the reader, naming the specific book(s) they rated that drive the score. Return one entry per candidate, using its id exactly as given.`

function buildPrompt(candidates: CandidateBook[], ratedBooks: RatedBook[]): string {
  const candidateJson = candidates.map((c) => ({
    id: c.googleVolumeId,
    title: c.title,
    authors: c.authors,
    categories: c.categories,
    description: c.description.slice(0, MAX_DESCRIPTION_CHARS),
  }))

  return `The reader's rated books:
${formatRatedBooks(ratedBooks)}

Candidate books to score:
${JSON.stringify(candidateJson, null, 2)}`
}

export const geminiScoreProvider: BatchScoreProvider = {
  async scoreBooks(candidates, ratedBooks) {
    const response = await getGemini().models.generateContent({
      model: SCORING_MODEL,
      contents: buildPrompt(candidates, ratedBooks),
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              score: { type: Type.INTEGER },
              rationale: { type: Type.STRING },
            },
            required: ['id', 'score', 'rationale'],
          },
        },
      },
    })

    const parsed: unknown = JSON.parse(response.text ?? '[]')
    if (!Array.isArray(parsed)) return []

    const requested = new Set(candidates.map((c) => c.googleVolumeId))
    const scores: BookScore[] = []
    for (const entry of parsed as { id?: unknown; score?: unknown; rationale?: unknown }[]) {
      if (typeof entry.id !== 'string' || !requested.has(entry.id)) continue
      if (typeof entry.score !== 'number' || !Number.isFinite(entry.score)) continue
      scores.push({
        googleVolumeId: entry.id,
        score: Math.min(100, Math.max(0, Math.round(entry.score))),
        rationale: typeof entry.rationale === 'string' ? entry.rationale.trim() : '',
      })
    }
    return scores
  },
}
