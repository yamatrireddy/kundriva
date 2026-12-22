import { DAY_MS, mod, nextCrossing } from '../astro/math'
import type { Graha } from '../astro/ephemeris'
import { siderealBody, type GeoLocation } from '../astro/sidereal'
import { chartProvider, type CalcConfig } from '../config'
import { nakshatraOf, SIGN_LORDS } from '../names'
import { DASHA_ORDER, DASHA_YEARS } from '../dasha/vimshottari'
import { computeChart, countHouse, planetIn, type Kundali, type RawChart } from '../vedic/kundali'

const SUN_RATE = 360 / 365.25636

export interface TajikaYear {
  /** Completed years at the start of this solar year. */
  age: number
  chart: RawChart
  end: number
  munthaSign: number
  munthaHouse: number
  munthaLord: Graha
  mudda: { lord: Graha; start: number; end: number }[]
}

/** The instant the Sun returns to its natal sidereal longitude after `age` years. */
export function solarReturn(natal: Kundali, age: number, cfg: CalcConfig): number {
  const target = planetIn(natal, 'Sun').longitude
  const f = (t: number) => siderealBody(chartProvider, 'Sun', t, cfg.ayanamsa)
  return age === 0 ? natal.utc : nextCrossing(f, natal.utc + (age * 365.25636 - 10) * DAY_MS, target, SUN_RATE)
}

/** Vedic (Tajika) annual chart with Muntha and Mudda Dasha. */
export function tajikaYear(natal: Kundali, age: number, loc: GeoLocation, cfg: CalcConfig): TajikaYear {
  const start = solarReturn(natal, age, cfg)
  const end = solarReturn(natal, age + 1, cfg)
  const chart = computeChart(start, loc, cfg)
  const munthaSign = mod(natal.ascendantSign + age, 12)
  // Mudda Dasha: Vimshottari proportions compressed into one year.
  const first = mod(nakshatraOf(planetIn(natal, 'Moon').longitude) + age, 9)
  let years = 0
  const mudda = DASHA_ORDER.map((_, i) => {
    const lord = DASHA_ORDER[(first + i) % 9]!
    const from = start + (years / 120) * (end - start)
    years += DASHA_YEARS[lord]
    return { lord, start: from, end: start + (years / 120) * (end - start) }
  })
  return {
    age, chart, end, munthaSign, munthaLord: SIGN_LORDS[munthaSign]!, mudda,
    munthaHouse: countHouse(Math.floor(chart.ascendant / 30), munthaSign),
  }
}
