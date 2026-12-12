/** The secret "mission of the month": one Gemini-picked book to read next, similar in spirit
 *  to a sticker book the reader flagged as a favorite. Lives on the profile's user doc, so it's
 *  visible (read-only) on a public profile exactly like every other badge. */
export interface Mission {
  volumeId: string
  title: string
  authors: string[]
  coverUrl: string | null
  reason: string
  basedOnVolumeId: string
  basedOnTitle: string
  acceptedAt: string
}

/** A completed mission, logged once the reader checks it off. */
export interface Accomplishment extends Mission {
  id: string
  completedAt: string
}
