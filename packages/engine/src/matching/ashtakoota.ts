import { mod } from '../astro/math'
import type { Graha } from '../astro/ephemeris'
import { GRAHA_NAMES, NAKSHATRAS, SIGN_LORDS, SIGNS, nakshatraOf, padaOf } from '../names'
import { relation, type Relation } from '../vedic/tables'
import { mangalDosha, type Finding } from '../vedic/analysis'
import { planetIn, type Kundali } from '../vedic/kundali'

const VARNAS = ['Shudra', 'Vaishya', 'Kshatriya', 'Brahmin']
const VARNA_OF_ELEMENT = [2, 1, 0, 3] // fire, earth, air, water

const VASHYA = ['Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Keeta']
const VASHYA_POINTS = [
  [2, 1, 1, 0.5, 1],
  [1, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0.5, 0, 1, 2, 0],
  [1, 1, 1, 0, 2],
]

export const YONIS = ['Horse', 'Elephant', 'Sheep', 'Serpent', 'Dog', 'Cat', 'Rat', 'Cow', 'Buffalo', 'Tiger', 'Deer', 'Monkey', 'Mongoose', 'Lion']
const YONI_OF_NAKSHATRA = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1]
export const YONI_POINTS = [
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1],
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1],
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1],
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2],
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1],
  [3, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1],
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2],
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2],
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4],
]

const GANAS = ['Deva', 'Manushya', 'Rakshasa']
const GANA_OF_NAKSHATRA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0]
/** Rows: groom. Columns: bride. */
const GANA_POINTS = [[6, 6, 1], [5, 6, 0], [1, 0, 6]]

const NADIS = ['Adi', 'Madhya', 'Antya']
const NADI_CYCLE = [0, 1, 2, 2, 1, 0]
const TARAS = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhaka', 'Vadha', 'Mitra', 'Ati Mitra']

export interface MoonData {
  sign: number
  degree: number
  nakshatra: number
  pada: number
}
export interface Koota {
  id: string
  name: string
  groom: string
  bride: string
  score: number
  max: number
  about: string
}
export interface MatchResult {
  kootas: Koota[]
  total: number
  max: 36
  verdict: string
  /** Traditional exceptions that apply. They are reported and never change the score. */
  notes: string[]
}

function vashyaGroup(m: MoonData): number {
  switch (m.sign) {
    case 0: case 1: return 0
    case 2: case 5: case 6: case 10: return 1
    case 3: case 11: return 2
    case 4: return 3
    case 7: return 4
    case 8: return m.degree < 15 ? 1 : 0
    default: return m.degree < 15 ? 0 : 2 // Capricorn
  }
}

function maitri(a: Graha, b: Graha): number {
  const rank: Record<Relation, number> = { friend: 2, neutral: 1, enemy: 0 }
  const [lo, hi] = [rank[relation(a, b)], rank[relation(b, a)]].sort() as [number, number]
  return ({ '22': 5, '12': 4, '11': 3, '02': 1, '01': 0.5, '00': 0 } as Record<string, number>)[`${lo}${hi}`]!
}

export function moonData(longitude: number): MoonData {
  const sign = Math.floor(longitude / 30)
  return { sign, degree: longitude - sign * 30, nakshatra: nakshatraOf(longitude), pada: padaOf(longitude) }
}

export function ashtakoota(groom: MoonData, bride: MoonData): MatchResult {
  const varna = (m: MoonData) => VARNA_OF_ELEMENT[m.sign % 4]!
  const yoni = (m: MoonData) => YONI_OF_NAKSHATRA[m.nakshatra]!
  const gana = (m: MoonData) => GANA_OF_NAKSHATRA[m.nakshatra]!
  const nadi = (m: MoonData) => NADI_CYCLE[m.nakshatra % 6]!
  const lord = (m: MoonData) => SIGN_LORDS[m.sign]!
  const tara = (from: MoonData, to: MoonData) => mod(to.nakshatra - from.nakshatra, 27) % 9
  const goodTara = (t: number) => (t === 2 || t === 4 || t === 6 ? 0 : 1.5)

  const distance = mod(bride.sign - groom.sign, 12) + 1
  const bhakootOk = ![2, 12, 5, 9, 6, 8].includes(distance)
  const lordScore = maitri(lord(groom), lord(bride))
  const sameNadi = nadi(groom) === nadi(bride)
  const [gt, bt] = [tara(bride, groom), tara(groom, bride)]

  const kootas: Koota[] = [
    { id: 'varna', name: 'Varna', groom: VARNAS[varna(groom)]!, bride: VARNAS[varna(bride)]!, score: varna(groom) >= varna(bride) ? 1 : 0, max: 1, about: 'Outlook and work' },
    { id: 'vashya', name: 'Vashya', groom: VASHYA[vashyaGroup(groom)]!, bride: VASHYA[vashyaGroup(bride)]!, score: VASHYA_POINTS[vashyaGroup(groom)]![vashyaGroup(bride)]!, max: 2, about: 'Mutual influence' },
    { id: 'tara', name: 'Tara', groom: TARAS[gt]!, bride: TARAS[bt]!, score: goodTara(gt) + goodTara(bt), max: 3, about: 'Wellbeing and fortune' },
    { id: 'yoni', name: 'Yoni', groom: YONIS[yoni(groom)]!, bride: YONIS[yoni(bride)]!, score: YONI_POINTS[yoni(groom)]![yoni(bride)]!, max: 4, about: 'Instinct and intimacy' },
    { id: 'maitri', name: 'Graha Maitri', groom: GRAHA_NAMES[lord(groom)], bride: GRAHA_NAMES[lord(bride)], score: lordScore, max: 5, about: 'Mental rapport' },
    { id: 'gana', name: 'Gana', groom: GANAS[gana(groom)]!, bride: GANAS[gana(bride)]!, score: GANA_POINTS[gana(groom)]![gana(bride)]!, max: 6, about: 'Temperament' },
    { id: 'bhakoot', name: 'Bhakoot', groom: SIGNS[groom.sign]!, bride: SIGNS[bride.sign]!, score: bhakootOk ? 7 : 0, max: 7, about: 'Family and prosperity' },
    { id: 'nadi', name: 'Nadi', groom: NADIS[nadi(groom)]!, bride: NADIS[nadi(bride)]!, score: sameNadi ? 0 : 8, max: 8, about: 'Health and progeny' },
  ]
  const notes: string[] = []
  if (!bhakootOk && lordScore >= 4) notes.push(`Bhakoot dosha is traditionally relaxed because the sign lords (${GRAHA_NAMES[lord(groom)]} and ${GRAHA_NAMES[lord(bride)]}) are the same or friendly.`)
  if (sameNadi && groom.nakshatra === bride.nakshatra && groom.pada !== bride.pada) notes.push(`Nadi dosha is traditionally relaxed: both are ${NAKSHATRAS[groom.nakshatra]} but in different padas.`)
  if (sameNadi && groom.nakshatra !== bride.nakshatra && groom.sign === bride.sign) notes.push('Nadi dosha is traditionally relaxed: same Moon sign with different nakshatras.')

  const total = kootas.reduce((s, k) => s + k.score, 0)
  const verdict = total < 18 ? 'Below the traditional minimum of 18' : total < 25 ? 'Acceptable match' : total < 33 ? 'Good match' : 'Excellent match'
  return { kootas, total, max: 36, verdict, notes }
}

export interface KundaliMatch extends MatchResult {
  mangal: { groom: Finding; bride: Finding; summary: string }
}

export function matchKundalis(groom: Kundali, bride: Kundali): KundaliMatch {
  const [g, b] = [mangalDosha(groom), mangalDosha(bride)]
  const summary = g.present && b.present ? 'Mangal Dosha is present in both charts, which is traditionally considered balanced.'
    : g.present || b.present ? `Mangal Dosha is present only in the ${g.present ? 'groom' : 'bride'}'s chart. Traditional practice advises a closer look.`
      : 'Mangal Dosha is absent from both charts.'
  return { ...ashtakoota(moonData(planetIn(groom, 'Moon').longitude), moonData(planetIn(bride, 'Moon').longitude)), mangal: { groom: g, bride: b, summary } }
}
