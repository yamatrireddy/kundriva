import { DAY_MS, mod, nextCrossing, norm360, prevCrossing, signOf } from '../astro/math'
import { addDays, localToUtc, toLocal } from '../astro/time'
import { findRiseSet } from '../astro/riseSet'
import { PROVIDERS, siderealBody, type GeoLocation } from '../astro/sidereal'
import type { PanchangConfig } from '../config'
import { NAKSHATRA_SPAN, NAKSHATRAS, nakshatraOf, SIGNS } from '../names'
import { karanaName, LUNAR_MONTHS, RITUS, SAMVATSARAS, TITHIS, VARAS, VARAS_EN, YOGAS } from './names'

export interface Segment {
  index: number
  name: string
  start: number
  end: number
}
export interface Period {
  start: number
  end: number
}
export interface LunarMonth {
  /** 0 = Chaitra, in the configured month system. */
  index: number
  name: string
  isAdhika: boolean
  amantaIndex: number
  start: number
  end: number
}
export interface Panchang {
  date: string
  timezone: string
  location: GeoLocation
  sunrise: number
  sunset: number
  nextSunrise: number
  moonrise: number | null
  moonset: number | null
  vara: { index: number; name: string; english: string }
  tithi: Segment[]
  nakshatra: Segment[]
  yoga: Segment[]
  karana: Segment[]
  paksha: 'Shukla' | 'Krishna'
  sunSign: string
  moonSign: string
  month: LunarMonth
  shaka: number
  vikram: number
  samvatsara: string
  ritu: string
  /** Nirayana ayana, from the Sun's sidereal sign. */
  ayana: 'Uttarayana' | 'Dakshinayana'
  rahuKaal: Period
  yamaganda: Period
  gulika: Period
  abhijit: Period
  brahmaMuhurta: Period
}

/** Raised when the Sun does not rise or set, so the Panchang day is undefined. */
export class NoSunriseError extends Error {
  constructor(date: string) {
    super(`The Sun does not rise and set at this location around ${date}, so a sunrise-based Panchang cannot be calculated.`)
    this.name = 'NoSunriseError'
  }
}

// Mean motions in degrees per day.
const SUN_RATE = 0.9856474
const MOON_RATE = 13.1763965
const ELONG_RATE = MOON_RATE - SUN_RATE

// Eighth part of the day (0-based) ruled by each period, Sunday first.
const RAHU = [7, 1, 6, 4, 5, 3, 2]
const YAMA = [4, 3, 2, 1, 0, 6, 5]
const GULIKA = [6, 5, 4, 3, 2, 1, 0]

function luminaries(cfg: PanchangConfig) {
  const p = PROVIDERS[cfg.provider]
  const sun = (t: number) => siderealBody(p, 'Sun', t, cfg.ayanamsa)
  const moon = (t: number) => siderealBody(p, 'Moon', t, cfg.ayanamsa)
  return { p, sun, moon, elong: (t: number) => norm360(moon(t) - sun(t)), sum: (t: number) => norm360(moon(t) + sun(t)) }
}

function segments(f: (t: number) => number, span: number, rate: number, count: number, name: (i: number) => string, from: number, to: number): Segment[] {
  const out: Segment[] = []
  let index = Math.min(count - 1, Math.floor(f(from) / span))
  let start = prevCrossing(f, from, index * span, rate)
  while (start < to) {
    const end = nextCrossing(f, start + 60_000, mod(index + 1, count) * span, rate)
    out.push({ index, name: name(index), start: Math.round(start), end: Math.round(end) })
    start = end
    index = mod(index + 1, count)
  }
  return out
}

/** The amanta lunar month (new moon to new moon) containing an instant. */
export function lunarMonth(ms: number, cfg: PanchangConfig): LunarMonth {
  const { sun, elong } = luminaries(cfg)
  const start = prevCrossing(elong, ms, 0, ELONG_RATE)
  const end = nextCrossing(elong, start + DAY_MS, 0, ELONG_RATE)
  const sign = signOf(sun(start))
  const isAdhika = signOf(sun(end)) === sign
  const amantaIndex = mod(sign + 1, 12)
  // In the purnimanta reckoning the dark fortnight belongs to the following month.
  // An intercalary month keeps its own name for both fortnights.
  const krishna = elong(ms) >= 180
  const index = cfg.monthSystem === 'purnimanta' && krishna && !isAdhika ? mod(amantaIndex + 1, 12) : amantaIndex
  return { index, name: `${isAdhika ? 'Adhika ' : ''}${LUNAR_MONTHS[index]}`, isAdhika, amantaIndex, start: Math.round(start), end: Math.round(end) }
}

/** Panchang for a civil date, reckoned from sunrise to the next sunrise. */
export function calculatePanchang(date: string, timezone: string, location: GeoLocation, cfg: PanchangConfig): Panchang {
  const { p, sun, moon, elong, sum } = luminaries(cfg)
  const day0 = localToUtc(date, '00:00', timezone).ms
  const day1 = localToUtc(addDays(date, 1), '00:00', timezone).ms
  const day2 = localToUtc(addDays(date, 2), '00:00', timezone).ms
  const today = findRiseSet(p, 'Sun', day0, day1, location, cfg.sunrise)
  const nextRise = findRiseSet(p, 'Sun', day1, day2, location, cfg.sunrise).rise
  const prevSet = findRiseSet(p, 'Sun', day0 - DAY_MS, day0, location, cfg.sunrise).set
  // Near the polar circles sunset can fall after midnight.
  const set = today.set !== null && today.rise !== null && today.set > today.rise
    ? today.set
    : today.rise === null ? null : findRiseSet(p, 'Sun', today.rise + 60_000, day2, location, cfg.sunrise).set
  if (today.rise === null || set === null || nextRise === null || prevSet === null) throw new NoSunriseError(date)
  const sunrise = today.rise
  const moonTimes = findRiseSet(p, 'Moon', sunrise, nextRise, location, cfg.sunrise)

  const weekday = toLocal(sunrise, timezone).weekday
  const eighth = (set - sunrise) / 8
  const part = (table: number[]): Period => {
    const start = sunrise + table[weekday]! * eighth
    return { start: Math.round(start), end: Math.round(start + eighth) }
  }
  const dayMuhurta = (set - sunrise) / 15
  const nightMuhurta = (sunrise - prevSet) / 15

  const month = lunarMonth(sunrise, cfg)
  const tithi = segments(elong, 12, ELONG_RATE, 30, (i) => TITHIS[i]!, sunrise, nextRise)
  const local = toLocal(sunrise, timezone)
  const m = month.amantaIndex
  // Pausha, Magha and Phalguna can fall early in the civil year, before the Chaitra new year.
  const shaka = local.year - 78 - (m >= 9 && local.month <= 5 ? 1 : 0)
  const vikram = shaka + 135 - (cfg.yearStart === 'kartika' && m < 7 ? 1 : 0)
  const sunSign = signOf(sun(sunrise))

  return {
    date, timezone, location,
    sunrise, sunset: set, nextSunrise: nextRise, moonrise: moonTimes.rise, moonset: moonTimes.set,
    vara: { index: weekday, name: VARAS[weekday]!, english: VARAS_EN[weekday]! },
    tithi,
    nakshatra: segments(moon, NAKSHATRA_SPAN, MOON_RATE, 27, (i) => NAKSHATRAS[i]!, sunrise, nextRise),
    yoga: segments(sum, NAKSHATRA_SPAN, MOON_RATE + SUN_RATE, 27, (i) => YOGAS[i]!, sunrise, nextRise),
    karana: segments(elong, 6, ELONG_RATE, 60, karanaName, sunrise, nextRise),
    paksha: tithi[0]!.index < 15 ? 'Shukla' : 'Krishna',
    sunSign: SIGNS[sunSign]!, moonSign: SIGNS[signOf(moon(sunrise))]!,
    month, shaka, vikram, samvatsara: SAMVATSARAS[mod(shaka + 11, 60)]!,
    ritu: RITUS[Math.floor(m / 2)]!,
    ayana: sunSign >= 9 || sunSign <= 2 ? 'Uttarayana' : 'Dakshinayana',
    rahuKaal: part(RAHU), yamaganda: part(YAMA), gulika: part(GULIKA),
    abhijit: { start: Math.round(sunrise + 7 * dayMuhurta), end: Math.round(sunrise + 8 * dayMuhurta) },
    brahmaMuhurta: { start: Math.round(sunrise - 2 * nightMuhurta), end: Math.round(sunrise - nightMuhurta) },
  }
}

export interface BirthPanchang {
  tithi: string
  paksha: 'Shukla' | 'Krishna'
  nakshatra: string
  yoga: string
  karana: string
}

/** The Panchang limbs at an exact instant, used for birth details. */
export function panchangAt(ms: number, cfg: PanchangConfig): BirthPanchang {
  const { moon, elong, sum } = luminaries(cfg)
  const e = elong(ms)
  return {
    tithi: TITHIS[Math.floor(e / 12)]!, paksha: e < 180 ? 'Shukla' : 'Krishna',
    nakshatra: NAKSHATRAS[nakshatraOf(moon(ms))]!, yoga: YOGAS[nakshatraOf(sum(ms))]!, karana: karanaName(Math.floor(e / 6)),
  }
}

export interface DaySummary {
  date: string
  tithi: string | null
  tithiIndex: number | null
  nakshatra: string | null
  month: string | null
}

/** Lightweight month grid: the limbs prevailing at each sunrise. */
export function monthSummary(year: number, month: number, timezone: string, location: GeoLocation, cfg: PanchangConfig): DaySummary[] {
  const { p, moon, elong } = luminaries(cfg)
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(first, i)
    const from = localToUtc(date, '00:00', timezone).ms
    const { rise } = findRiseSet(p, 'Sun', from, from + DAY_MS, location, cfg.sunrise)
    if (rise === null) return { date, tithi: null, tithiIndex: null, nakshatra: null, month: null }
    const t = Math.floor(elong(rise) / 12)
    return { date, tithi: TITHIS[t]!, tithiIndex: t, nakshatra: NAKSHATRAS[nakshatraOf(moon(rise))]!, month: lunarMonth(rise, cfg).name }
  })
}
