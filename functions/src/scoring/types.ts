export interface CandidateBook {
  googleVolumeId: string
  title: string
  authors: string[]
  categories: string[]
  pageCount: number | null
  description: string
}

export interface RatedBook extends CandidateBook {
  rating: number
  finishedYear: number | null
}

export interface BookScore {
  googleVolumeId: string
  score: number
  rationale: string
}

export interface BatchScoreProvider {
  /** Scores every candidate in one call. Candidates the model skips are simply omitted. */
  scoreBooks(candidates: CandidateBook[], ratedBooks: RatedBook[]): Promise<BookScore[]>
}
