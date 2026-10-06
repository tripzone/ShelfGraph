import { GoogleGenAI } from '@google/genai'

/** Same setup as Investogram: Vertex AI via Application Default Credentials, no API key. */
export const GEMINI_LOCATION = 'us-central1'

let client: GoogleGenAI | null = null

export function getGemini(): GoogleGenAI {
  client ??= new GoogleGenAI({
    vertexai: true,
    project: process.env.GCLOUD_PROJECT,
    location: GEMINI_LOCATION,
  })
  return client
}
