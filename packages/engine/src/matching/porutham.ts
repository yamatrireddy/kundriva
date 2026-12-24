import { mod } from '../astro/math'
import type { Graha } from '../astro/ephemeris'
import { mahadashas } from '../dasha/vimshottari'
import { GRAHA_NAMES, NAKSHATRAS, SIGN_LORDS, SIGNS } from '../names'
import { countHouse, planetIn, type Kundali } from '../vedic/kundali'
import { ASPECTS, relation } from '../vedic/tables'
import type { MoonData } from './moon'
import { GANA_OF_NAKSHATRA, GANAS, YONI_OF_NAKSHATRA, YONI_POINTS, YONIS } from './stars'

/**
 * South Indian matching of ten poruthams, in the layout of Astro-Vision LifeSign and SoulMate.
 * Rules come from Astro-Vision's own articles where it states them, and otherwise from common tradition.
 * Each porutham is Good (1), Satisfactory (0.5) or Not satisfactory (0), and the rating is the sum out of ten.
 * That scale is inferred: it gives the exact rating printed in every published sample (50%, 55% and 60%).
 */
export type PoruthamMethod = 'kerala' | 'tamil'
export type Grade = 0 | 0.5 | 1
export interface Porutham { id: string; name: string; about: string; groom: string; bride: string; grade: Grade }
export interface PoruthamResult { method: PoruthamMethod; list: Porutham[]; rating: number; verdict: string; warnings: string[] }

/** Signs drawn to each sign, Aries first. */
const VASYA: readonly (readonly number[])[] = [[4, 7], [3, 6], [5], [7, 8], [6], [2, 11], [5, 9], [3], [11], [10, 0], [0], [9]]
const drawn = (a: number, b: number) => VASYA[a]!.includes(b) || VASYA[b]!.includes(a)

/** Stars of masculine yoni in Kerala practice. The other thirteen are feminine. */
const MALE_YONI = [0, 1, 7, 8, 9, 11, 14, 15, 17, 18, 19, 20, 21, 24]

/** Friends of each sign lord in the older scheme Kerala uses (Brihat Jataka 2.15). */
const KERALA_FRIENDS: Partial<Record<Graha, Graha[]>> = {
  Sun: ['Jupiter'], Moon: ['Jupiter', 'Mercury'], Mars: ['Venus', 'Mercury'], Mercury: ['Moon', 'Mars', 'Jupiter', 'Venus', 'Saturn'],
  Jupiter: ['Sun', 'Moon', 'Mercury', 'Venus', 'Saturn'], Venus: ['Mars', 'Mercury', 'Jupiter', 'Saturn'], Saturn: ['Mercury', 'Jupiter', 'Venus'],
}

/** Rows: bride. Columns: groom. Deva, Manushya, Rakshasa. */
const GANA: Record<PoruthamMethod, Grade[][]> = {
  kerala: [[1, 0, 0], [1, 1, 0.5], [0, 0, 1]],
  tamil: [[1, 0.5, 0.5], [0.5, 1, 0], [0, 0, 0.5]],
}

const RAJJU_KERALA = ['Prathama', 'Madhyama', 'Anthima']
const KERALA_CYCLE = [0, 1, 2, 2, 1, 0]
const RAJJU_TAMIL = ['Pada (foot)', 'Kati (thigh)', 'Nabhi (navel)', 'Kantha (neck)', 'Siro (head)']
const TAMIL_CYCLE = [0, 1, 2, 3, 4, 3, 2, 1, 0]

/** Mutually obstructing stars. Mrigashira, Chitra and Dhanishta obstruct one another. */
const VEDHA = [[0, 17], [1, 16], [2, 15], [3, 14], [4, 13, 22], [5, 21], [6, 20], [7, 19], [8, 18], [9, 26], [10, 25], [11, 24], [12, 23]]

const KERALA_DINA_BAD = [3, 5, 7, 12, 14, 16, 21, 23, 25]
const TAMIL_DINA_GOOD = [2, 4, 6, 8, 9, 11, 13, 15, 18, 20, 24, 26]
const MAHENDRA = [4, 7, 10, 13, 16, 19, 22, 25]

function rasi(method: PoruthamMethod, brideSign: number, count: number): Grade {
  if (count === 7 || count >= 9) return 1
  if (method === 'tamil') return count === 1 ? 1 : 0
  if (count === 1 || count === 4 || count === 8) return 0.5
  return count === 6 && brideSign % 2 === 0 ? 0.5 : 0
}

function lords(method: PoruthamMethod, a: Graha, b: Graha): Grade {
  if (a === b) return 1
  if (method === 'kerala') {
    const n = Number(KERALA_FRIENDS[a]!.includes(b)) + Number(KERALA_FRIENDS[b]!.includes(a))
    return n === 2 ? 1 : n === 1 ? 0.5 : 0
  }
  const both = [relation(a, b), relation(b, a)]
  return both.includes('enemy') ? 0 : both.every((r) => r === 'friend') ? 1 : 0.5
}

function yoni(method: PoruthamMethod, groom: number, bride: number): Pick<Porutham, 'groom' | 'bride' | 'grade'> {
  if (method === 'kerala') {
    const [g, b] = [MALE_YONI.includes(groom), MALE_YONI.includes(bride)]
    const name = (male: boolean) => (male ? 'Male' : 'Female')
    return { groom: name(g), bride: name(b), grade: b ? 0 : g ? 1 : 0.5 }
  }
  const [g, b] = [YONI_OF_NAKSHATRA[groom]!, YONI_OF_NAKSHATRA[bride]!]
  const points = YONI_POINTS[g]![b]!
  return { groom: YONIS[g]!, bride: YONIS[b]!, grade: points === 4 ? 1 : points >= 2 ? 0.5 : 0 }
}

/** The ten poruthams. Every count runs from the bride to the groom, with her own star or sign as 1. */
export function porutham(method: PoruthamMethod, groom: MoonData, bride: MoonData): PoruthamResult {
  const [g, b] = [groom.nakshatra, bride.nakshatra]
  const stars = mod(g - b, 27) + 1
  const signs = mod(groom.sign - bride.sign, 12) + 1
  const [gl, bl] = [SIGN_LORDS[groom.sign]!, SIGN_LORDS[bride.sign]!]
  const [gg, bg] = [GANA_OF_NAKSHATRA[g]!, GANA_OF_NAKSHATRA[b]!]
  const rajju = (n: number) => (method === 'kerala' ? RAJJU_KERALA[KERALA_CYCLE[n % 6]!]! : RAJJU_TAMIL[TAMIL_CYCLE[n % 9]!]!)
  const sameRajju = rajju(g) === rajju(b)
  const vedha = g !== b && VEDHA.some((v) => v.includes(g) && v.includes(b))
  const nth = `Star ${stars} from the bride's`
  const names = { groom: NAKSHATRAS[g]!, bride: NAKSHATRAS[b]! }
  const deergha: Grade = method === 'kerala' ? (stars > 18 ? 1 : stars > 15 ? 0.5 : 0) : stars > 13 ? 1 : stars >= 7 ? 0.5 : 0

  const list: Porutham[] = [
    { id: 'rasi', name: 'Rasi', about: 'Moon signs', groom: SIGNS[groom.sign]!, bride: SIGNS[bride.sign]!, grade: rasi(method, bride.sign, signs) },
    { id: 'lord', name: 'Rasyadhipathi', about: 'Lords of the Moon signs', groom: GRAHA_NAMES[gl], bride: GRAHA_NAMES[bl], grade: lords(method, gl, bl) },
    { id: 'vasya', name: 'Vasya', about: 'Mutual attraction', groom: SIGNS[groom.sign]!, bride: SIGNS[bride.sign]!, grade: drawn(groom.sign, bride.sign) ? 1 : 0 },
    { id: 'mahendra', name: 'Mahendra', about: 'Protection and children', groom: nth, bride: names.bride, grade: MAHENDRA.includes(stars) ? 1 : 0 },
    { id: 'gana', name: 'Gana', about: 'Temperament', groom: GANAS[gg]!, bride: GANAS[bg]!, grade: GANA[method][bg]![gg]! },
    { id: 'yoni', name: 'Yoni', about: 'Intimacy', ...yoni(method, g, b) },
    { id: 'dina', name: 'Dina', about: 'Wellbeing day to day', groom: nth, bride: names.bride, grade: (method === 'kerala' ? !KERALA_DINA_BAD.includes(stars) : TAMIL_DINA_GOOD.includes(stars)) ? 1 : 0 },
    { id: 'deergha', name: 'Stree Deergha', about: 'Lasting happiness', groom: nth, bride: names.bride, grade: deergha },
    { id: 'rajju', name: 'Rajju', about: 'Length of the marriage', groom: rajju(g), bride: rajju(b), grade: sameRajju ? 0 : 1 },
    { id: 'vedha', name: 'Vedha', about: 'Obstruction between the stars', ...names, grade: vedha ? 0 : 1 },
  ]
  const rating = Math.round(list.reduce((s, p) => s + p.grade, 0) * 10)
  const warnings: string[] = []
  if (sameRajju) warnings.push(`Rajju dosha: both stars are in ${rajju(g)} Rajju. Tradition treats this as serious, whatever the rating.`)
  if (vedha) warnings.push(`Vedha dosha: ${names.groom} and ${names.bride} obstruct each other. Tradition advises against the match, whatever the rating.`)
  return { method, list, rating, warnings, verdict: rating < 50 ? 'Not satisfactory' : rating < 70 ? 'Satisfactory match' : 'Good match' }
}

/** Vashya points of Gun Milan as LifeSign scores them: by pairs of signs, where our own table goes by groups of signs. */
export const signVashya = (groom: number, bride: number): 0 | 2 => (groom === bride || drawn(groom, bride) ? 2 : 0)

export const REFERENCES = ['Lagna', 'Moon', 'Venus'] as const
export type Reference = (typeof REFERENCES)[number]
const DOSHA_HOUSES = [1, 2, 4, 7, 8, 12]
const signFrom = (k: Kundali, r: Reference) => (r === 'Lagna' ? k.ascendantSign : planetIn(k, r).sign)

export interface KujaPlace { house: number; dosha: boolean; cancelled: string | null }
export interface KujaCheck { from: Reference; groom: KujaPlace; bride: KujaPlace; balanced: boolean }

function kujaPlace(k: Kundali, from: Reference): KujaPlace {
  const mars = planetIn(k, 'Mars')
  const jupiter = planetIn(k, 'Jupiter').sign
  const house = countHouse(signFrom(k, from), mars.sign)
  const dosha = DOSHA_HOUSES.includes(house)
  const cancelled = !dosha ? null
    : mars.dignity === 'exalted' ? 'Mars is exalted'
      : mars.dignity === 'own' || mars.dignity === 'moolatrikona' ? 'Mars is in its own sign'
        : mars.sign === 4 ? 'Mars is in Simha'
          : planetIn(k, 'Venus').sign === mars.sign ? 'Mars is with Venus'
            : jupiter === mars.sign ? 'Mars is with Jupiter'
              : ASPECTS.Jupiter!.includes(countHouse(jupiter, mars.sign)) ? 'Jupiter aspects Mars' : null
  return { house, dosha, cancelled }
}

/** Mars dosha of both charts from the same three points. It is balanced when both or neither have it. */
export const kujaCheck = (groom: Kundali, bride: Kundali): KujaCheck[] => REFERENCES.map((from) => {
  const [g, b] = [kujaPlace(groom, from), kujaPlace(bride, from)]
  return { from, groom: g, bride: b, balanced: (g.dosha && !g.cancelled) === (b.dosha && !b.cancelled) }
})

export interface PapaPoints { from: Record<Reference, number>; total: number }
export interface PapaCheck { groom: PapaPoints; bride: PapaPoints; balanced: boolean }

function papaPoints(k: Kundali): PapaPoints {
  const from = Object.fromEntries(REFERENCES.map((r) => [r, (['Mars', 'Saturn', 'Sun', 'Rahu'] as const).filter((g) => DOSHA_HOUSES.includes(countHouse(signFrom(k, r), planetIn(k, g).sign))).length])) as Record<Reference, number>
  return { from, total: REFERENCES.reduce((s, r) => s + from[r], 0) }
}

/** Papasamya with equal points and equal weights (1-1-1). Totals one point apart count as equal. */
export function papaCheck(groom: Kundali, bride: Kundali): PapaCheck {
  const [g, b] = [papaPoints(groom), papaPoints(bride)]
  return { groom: g, bride: b, balanced: Math.abs(g.total - b.total) <= 1 }
}

export interface DasaCheck { groom: { lord: Graha; end: number }; bride: { lord: Graha; end: number }; months: number; clear: boolean }

/** Dasa sandhi: the mahadashas running at `at` should end at least a year apart. */
export function dasaCheck(groom: Kundali, bride: Kundali, at: number): DasaCheck {
  const running = (k: Kundali) => {
    const all = mahadashas(k.utc, planetIn(k, 'Moon').longitude)
    const { lord, end } = all.find((d) => d.end > at) ?? all[all.length - 1]!
    return { lord, end }
  }
  const [g, b] = [running(groom), running(bride)]
  const months = Math.abs(g.end - b.end) / (30.4375 * 86_400_000)
  return { groom: g, bride: b, months, clear: months >= 12 }
}
