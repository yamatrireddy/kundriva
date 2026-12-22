import { DAY_MS } from '../astro/math'
import type { Graha } from '../astro/ephemeris'
import { NAKSHATRA_SPAN, nakshatraOf } from '../names'

export const DASHA_ORDER: readonly Graha[] = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']
export const DASHA_YEARS: Record<Graha, number> = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 }
export const DASHA_LEVELS = ['Mahadasha', 'Antardasha', 'Pratyantardasha', 'Sookshma', 'Prana'] as const

export interface DashaPeriod {
  lord: Graha
  /** 1 = Mahadasha. */
  level: number
  start: number
  end: number
}

/** Mahadashas of the 120-year cycle. The first starts before birth, by the elapsed part of the Moon's nakshatra. */
export function mahadashas(birth: number, moonLongitude: number, yearDays = 365.25): DashaPeriod[] {
  const nak = nakshatraOf(moonLongitude)
  const elapsed = (moonLongitude - nak * NAKSHATRA_SPAN) / NAKSHATRA_SPAN
  const first = DASHA_ORDER[nak % 9]!
  return divide(first, birth - elapsed * DASHA_YEARS[first] * yearDays * DAY_MS, 120 * yearDays * DAY_MS, 1)
}

export const subPeriods = (p: DashaPeriod): DashaPeriod[] => divide(p.lord, p.start, p.end - p.start, p.level + 1)

function divide(first: Graha, start: number, length: number, level: number): DashaPeriod[] {
  const offset = DASHA_ORDER.indexOf(first)
  let years = 0
  return DASHA_ORDER.map((_, i) => {
    const lord = DASHA_ORDER[(offset + i) % 9]!
    const from = start + (years / 120) * length
    years += DASHA_YEARS[lord]
    return { lord, level, start: from, end: start + (years / 120) * length }
  })
}

/** The running period at each level, outermost first. Empty when outside the 120-year cycle. */
export function activeDasha(all: DashaPeriod[], at: number, levels = 3): DashaPeriod[] {
  const out: DashaPeriod[] = []
  let list = all
  while (out.length < levels) {
    const hit = list.find((p) => at >= p.start && at < p.end)
    if (!hit) break
    out.push(hit)
    list = subPeriods(hit)
  }
  return out
}
