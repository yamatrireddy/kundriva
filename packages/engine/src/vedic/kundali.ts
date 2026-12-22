import { mod, norm180, norm360, signOf } from '../astro/math'
import type { Graha } from '../astro/ephemeris'
import { ayanamsa } from '../astro/ayanamsa'
import { grahaPositions, siderealAngles, type GeoLocation, type GrahaPosition } from '../astro/sidereal'
import { chartProvider, type CalcConfig } from '../config'
import { NAKSHATRAS, nakshatraOf, padaOf, SIGN_LORDS } from '../names'
import { DASHA_ORDER } from '../dasha/vimshottari'
import { COMBUST, EXALTATION, MOOLATRIKONA } from './tables'

/** The only astronomical values worth storing: everything else derives from them. */
export interface RawChart {
  utc: number
  ascendant: number
  midheaven: number
  ayanamsaValue: number
  positions: GrahaPosition[]
}

export type Dignity = 'exalted' | 'debilitated' | 'moolatrikona' | 'own' | null

export interface PlanetPlacement extends GrahaPosition {
  sign: number
  degree: number
  /** Whole-sign house from the ascendant, 1-12. */
  house: number
  nakshatra: string
  pada: number
  nakshatraLord: Graha
  dignity: Dignity
  retrograde: boolean
  combust: boolean
}

export interface Kundali extends RawChart {
  ascendantSign: number
  ascendantNakshatra: string
  ascendantPada: number
  planets: PlanetPlacement[]
  /** Sripati bhava midpoints, houses 1-12. */
  bhavaMadhya: number[]
}

export function computeChart(utc: number, loc: GeoLocation, cfg: CalcConfig): RawChart {
  const a = siderealAngles(utc, loc, cfg.ayanamsa)
  return {
    utc, ascendant: a.asc, midheaven: a.mc, ayanamsaValue: ayanamsa(utc, cfg.ayanamsa),
    positions: grahaPositions(chartProvider, utc, cfg.ayanamsa, cfg.nodeType),
  }
}

function dignityOf(g: Graha, lon: number): Dignity {
  if (g === 'Rahu' || g === 'Ketu') return null
  const sign = signOf(lon)
  const deg = lon - sign * 30
  const [mt, from, to] = MOOLATRIKONA[g]
  const [ex, exDeg] = EXALTATION[g]
  // Moon and Mercury are exalted in the first part of their moolatrikona sign.
  if (sign === ex && !(ex === mt && deg > exDeg)) return 'exalted'
  if (sign === mod(ex + 6, 12)) return 'debilitated'
  if (sign === mt && deg >= from && deg < to) return 'moolatrikona'
  if (SIGN_LORDS[sign] === g) return 'own'
  return null
}

function sripati(asc: number, mc: number): number[] {
  const toIc = norm360(mc + 180 - asc) / 3
  const toDesc = norm360(asc + 180 - (mc + 180)) / 3
  const half = [0, 1, 2, 3, 4, 5].map((i) => norm360(i < 3 ? asc + i * toIc : mc + 180 + (i - 3) * toDesc))
  return [...half, ...half.map((c) => norm360(c + 180))]
}

export function buildKundali(raw: RawChart): Kundali {
  const ascendantSign = signOf(raw.ascendant)
  const sun = raw.positions.find((p) => p.graha === 'Sun')!.longitude
  return {
    ...raw, ascendantSign,
    ascendantNakshatra: NAKSHATRAS[nakshatraOf(raw.ascendant)]!,
    ascendantPada: padaOf(raw.ascendant),
    bhavaMadhya: sripati(raw.ascendant, raw.midheaven),
    planets: raw.positions.map((p) => {
      const sign = signOf(p.longitude)
      const node = p.graha === 'Rahu' || p.graha === 'Ketu'
      const retrograde = !node && p.speed < 0
      const orb = COMBUST[p.graha]?.[retrograde ? 1 : 0]
      return {
        ...p, sign, degree: p.longitude - sign * 30, house: mod(sign - ascendantSign, 12) + 1,
        nakshatra: NAKSHATRAS[nakshatraOf(p.longitude)]!, pada: padaOf(p.longitude),
        nakshatraLord: DASHA_ORDER[nakshatraOf(p.longitude) % 9]!,
        dignity: dignityOf(p.graha, p.longitude), retrograde,
        combust: orb !== undefined && Math.abs(norm180(p.longitude - sun)) <= orb,
      }
    }),
  }
}

export const planetIn = (k: { planets: PlanetPlacement[] }, g: Graha) => k.planets.find((p) => p.graha === g)!
/** House of `sign` counted from `fromSign`, 1-12. */
export const countHouse = (fromSign: number, sign: number) => mod(sign - fromSign, 12) + 1
