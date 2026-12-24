import { z } from 'zod'

/** The one model that was tested with the app. Any other file is refused. */
export const AI_MODEL = {
  name: 'Gemma 4 E2B',
  file: 'gemma-4-E2B-it-Q4_K_M.gguf',
  page: 'huggingface.co/unsloth/gemma-4-E2B-it-GGUF',
  size: 3_106_738_272,
  sha256: '740185b21d22ceb83a11c3aa62ad5842ef32c70f6096d756bbee85a1e4ec34b8',
} as const

export const ASK_TOPICS = ['good_time', 'tithi', 'nakshatra', 'sun_moon', 'date', 'rashifal', 'dasha', 'matching', 'birth_chart', 'refuse', 'other'] as const
/** All that the model says about a question. In tests it was sure of the topic but missed names and days, so code reads those. */
export const understoodSchema = z.strictObject({
  topic: z.enum(ASK_TOPICS),
})
export type Understood = z.infer<typeof understoodSchema>

export const questionSchema = z.string().trim().min(1, 'Type a question').max(300, 'Use at most 300 characters')
export const factsSchema = z.array(z.string().min(1).max(1000)).min(1).max(12)
