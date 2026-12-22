import type { Graha } from '../astro/ephemeris'

type G7 = Exclude<Graha, 'Rahu' | 'Ketu'>

/** Exaltation sign and exact degree. Nodes are omitted because classical sources disagree. */
export const EXALTATION: Record<G7, [sign: number, degree: number]> = {
  Sun: [0, 10], Moon: [1, 3], Mars: [9, 28], Mercury: [5, 15], Jupiter: [3, 5], Venus: [11, 27], Saturn: [6, 20],
}
export const MOOLATRIKONA: Record<G7, [sign: number, from: number, to: number]> = {
  Sun: [4, 0, 20], Moon: [1, 3, 30], Mars: [0, 0, 12], Mercury: [5, 15, 20], Jupiter: [8, 0, 10], Venus: [6, 0, 15], Saturn: [10, 0, 20],
}
/** Combustion orbs in degrees: direct, retrograde. */
export const COMBUST: Partial<Record<Graha, [number, number]>> = {
  Moon: [12, 12], Mars: [17, 17], Mercury: [14, 12], Jupiter: [11, 11], Venus: [10, 8], Saturn: [15, 15],
}

const REL: Record<G7, { friends: G7[]; enemies: G7[] }> = {
  Sun: { friends: ['Moon', 'Mars', 'Jupiter'], enemies: ['Venus', 'Saturn'] },
  Moon: { friends: ['Sun', 'Mercury'], enemies: [] },
  Mars: { friends: ['Sun', 'Moon', 'Jupiter'], enemies: ['Mercury'] },
  Mercury: { friends: ['Sun', 'Venus'], enemies: ['Moon'] },
  Jupiter: { friends: ['Sun', 'Moon', 'Mars'], enemies: ['Mercury', 'Venus'] },
  Venus: { friends: ['Mercury', 'Saturn'], enemies: ['Sun', 'Moon'] },
  Saturn: { friends: ['Mercury', 'Venus'], enemies: ['Sun', 'Moon', 'Mars'] },
}
export type Relation = 'friend' | 'neutral' | 'enemy'
/** Natural (naisargika) relationship of `a` towards `b`. */
export function relation(a: Graha, b: Graha): Relation {
  if (a === b) return 'friend'
  const r = REL[a as G7]
  if (!r) return 'neutral'
  return r.friends.includes(b as G7) ? 'friend' : r.enemies.includes(b as G7) ? 'enemy' : 'neutral'
}

/** Full (graha drishti) aspects, counted inclusively from the planet. */
export const ASPECTS: Partial<Record<Graha, number[]>> = { Mars: [4, 7, 8], Jupiter: [5, 7, 9], Saturn: [3, 7, 10] }

export const KARAKA: Record<Graha, string> = {
  Sun: 'vitality, father and authority', Moon: 'mind, mother and emotional comfort', Mars: 'drive, courage and siblings',
  Mercury: 'speech, intellect and trade', Jupiter: 'wisdom, children and good fortune', Venus: 'relationships, art and comforts',
  Saturn: 'discipline, labour and endurance', Rahu: 'ambition and unconventional pursuits', Ketu: 'detachment and spiritual insight',
}
export const BHAVA = [
  ['Tanu', 'self, body and temperament'], ['Dhana', 'wealth, family and speech'], ['Sahaja', 'siblings, courage and effort'],
  ['Sukha', 'home, mother and property'], ['Putra', 'children, learning and merit'], ['Ari', 'health, debts and rivals'],
  ['Yuvati', 'marriage and partnerships'], ['Randhra', 'longevity, change and hidden matters'], ['Dharma', 'fortune, faith and teachers'],
  ['Karma', 'career and public standing'], ['Labha', 'gains, friends and aspirations'], ['Vyaya', 'expenses, retreat and liberation'],
] as const
