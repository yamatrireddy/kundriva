import { DAY_MS, mod, nextCrossing, signOf } from '../astro/math'
import { findRiseSet } from '../astro/riseSet'
import { addDays, formatDate, localToUtc, toLocal } from '../astro/time'
import type { GeoLocation } from '../astro/sidereal'
import type { PanchangConfig } from '../config'
import type { CalendarId, Lang } from '../i18n/names'
import { nakshatraOf } from '../names'
import { ELONG_RATE, eras, luminaries, lunarMonth } from '../panchang'
import { NATIONAL_DAYS, OTHER_FESTIVALS, SAKA_NEW_YEAR, TITHI_FESTIVALS, type Moment } from './festivals'
import { nationalDate, type NationalDate } from './national'

export interface CalendarDay {
  date: string
  /** Null where the Sun does not rise that day. */
  lunar: {
    /** At sunrise. */
    tithi: number
    nakshatra: number
    /** 0 = Chaitra, in the month system of the calendar. */
    month: number
    isAdhika: boolean
    shaka: number
    vikram: number
    samvatsara: number
  } | null
  national: NationalDate
  festivals: { id: string; name: Record<Lang, string> }[]
}

/** The rules a calendar is fixed to. The Hindu calendar keeps the regional convention of the settings. */
export const calendarConfig = (id: CalendarId, cfg: PanchangConfig): PanchangConfig =>
  id === 'telugu' ? { ...cfg, monthSystem: 'amanta', yearStart: 'chaitra' } : cfg

/** The month system a reader of each language expects: purnimanta in Hindi, amanta in Telugu, and the settings in English. */
export const languageConfig = (lang: Lang, cfg: PanchangConfig): PanchangConfig =>
  lang === 'en' ? cfg : { ...cfg, monthSystem: lang === 'hi' ? 'purnimanta' : 'amanta', yearStart: 'chaitra' }

export interface BirthCalendar { month: number; isAdhika: boolean; shaka: number; vikram: number; samvatsara: number; weekday: number }

/** Lunar month and year of a birth. The weekday changes at sunrise, so a birth before sunrise belongs to the day before. */
export function birthCalendar(ms: number, timezone: string, location: GeoLocation, cfg: PanchangConfig): BirthCalendar {
  const local = toLocal(ms, timezone)
  const midnight = localToUtc(formatDate(ms, timezone), '00:00', timezone).ms
  const { rise } = findRiseSet(luminaries(cfg).p, 'Sun', midnight, midnight + DAY_MS, location, cfg.sunrise)
  const m = lunarMonth(ms, cfg)
  return { month: m.index, isAdhika: m.isAdhika, ...eras(local.year, local.month, m.amantaIndex, cfg.yearStart), weekday: mod(local.weekday - (rise !== null && ms < rise ? 1 : 0), 7) }
}

interface SunDay { date: string; rise: number; set: number; moments: Record<Moment, number> }

/** One month of a calendar with its festivals, for the sunrise at a place. */
export function calendarMonth(id: CalendarId, year: number, month: number, timezone: string, location: GeoLocation, settings: PanchangConfig): CalendarDay[] {
  const cfg = calendarConfig(id, settings)
  const { p, sun, moon, elong } = luminaries(cfg)
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  // Two days on each side, because a rule can look at the day before and the day after.
  const dates = Array.from({ length: count + 4 }, (_, i) => addDays(first, i - 2))
  const suns = dates.map((date): Omit<SunDay, 'moments'> | null => {
    const from = localToUtc(date, '00:00', timezone).ms
    const { rise } = findRiseSet(p, 'Sun', from, from + DAY_MS, location, cfg.sunrise)
    const set = rise === null ? null : findRiseSet(p, 'Sun', rise + 60_000, rise + DAY_MS, location, cfg.sunrise).set
    return rise === null || set === null ? null : { date, rise, set }
  })
  const days = suns.map((s, i): SunDay | null => {
    if (!s) return null
    const nextRise = suns[i + 1]?.rise ?? s.rise + DAY_MS
    const light = s.set - s.rise
    return { ...s, moments: { sunrise: s.rise, forenoon: s.rise + light * 0.3, noon: s.rise + light / 2, afternoon: s.rise + light * 0.7, dusk: s.set + 24 * 60_000, midnight: (s.set + nextRise) / 2 } }
  })
  const festivals = new Map<string, CalendarDay['festivals']>(dates.map((d) => [d, []]))
  const add = (date: string, f: { id: string; name: Record<Lang, string>; in: readonly CalendarId[] }) => { if (f.in.includes(id)) festivals.get(date)?.push({ id: f.id, name: f.name }) }
  if (id === 'national') {
    for (const date of dates) {
      for (const f of NATIONAL_DAYS) if (date.endsWith(f.date)) add(date, f)
      const n = nationalDate(date)
      if (n.month === 0 && n.day === 1) add(date, { id: 'sakaNewYear', name: SAKA_NEW_YEAR, in: ['national'] })
    }
  } else lunarFestivals()

  return dates.slice(2, -2).map((date, i) => {
    const day = days[i + 2]
    const m = day && lunarMonth(day.rise, cfg)
    return {
      date, national: nationalDate(date), festivals: festivals.get(date)!,
      lunar: day && m ? { tithi: Math.floor(elong(day.rise) / 12), nakshatra: nakshatraOf(moon(day.rise)), month: m.index, isAdhika: m.isAdhika, ...eras(year, month, m.amantaIndex, cfg.yearStart) } : null,
    }
  })

  function lunarFestivals(): void {
    const at: Record<Moment, (number | null)[]> = { sunrise: [], forenoon: [], noon: [], afternoon: [], dusk: [], midnight: [] }
    for (const k of Object.keys(at) as Moment[]) at[k] = days.map((d) => d && Math.floor(elong(d.moments[k]) / 12))
    /**
     * The first day on which the tithi runs at the moment. A short tithi can miss that moment on both days;
     * it then belongs to the day on which it begins.
     */
    const falls = (i: number, moment: Moment, tithi: number) => {
      const [before, now, after] = [at[moment][i - 1], at[moment][i], at[moment][i + 1]]
      return now === tithi ? before !== tithi : now === mod(tithi - 1, 30) && after === mod(tithi + 1, 30)
    }
    /** The amanta month in which the tithi near this day falls. Festivals are kept in the regular month, not in the added one. */
    const inMonth = (i: number, moment: Moment, tithi: number, index: number) => {
      const from = days[i]!.moments[moment]
      const inside = at[moment][i] === tithi ? from : nextCrossing(elong, from, tithi * 12, ELONG_RATE) + 60_000
      const m = lunarMonth(inside, cfg)
      return !m.isAdhika && m.amantaIndex === index
    }
    for (let i = 1; i < days.length - 1; i++) {
      const day = days[i]
      if (!day) continue
      for (const f of TITHI_FESTIVALS) if (f.in.includes(id) && falls(i, f.at, f.tithi) && inMonth(i, f.at, f.tithi, f.month)) add(day.date, f)

      // The bonfire is lit at dusk under the full moon. When the full moon lasts into the late afternoon of the next day, it waits until then. Colours follow in the morning.
      if (falls(i, 'dusk', 14) && inMonth(i, 'dusk', 14, 11)) {
        const next = days[i + 1]
        const late = next && Math.floor(elong(next.rise + (next.set - next.rise) * 0.875) / 12) === 14
        add(addDays(day.date, late ? 2 : 1), OTHER_FESTIVALS.holi)
      }
      // The last Friday up to the full moon of Shravana.
      const weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay()
      const tithi = at.sunrise[i]!
      if (weekday === 5 && tithi >= 7 && tithi <= 14 && inMonth(i, 'sunrise', tithi, 4)) {
        const full = nextCrossing(elong, day.rise, 180, ELONG_RATE)
        if (full < day.rise + 7 * DAY_MS) add(day.date, OTHER_FESTIVALS.varalakshmi)
      }
      // The Sun enters Makara. After sunset it counts for the next day.
      const previous = days[i - 1]
      if (month === 1 && previous && signOf(sun(previous.set)) === 8 && signOf(sun(day.set)) === 9) {
        add(addDays(day.date, -1), OTHER_FESTIVALS.lohri)
        add(addDays(day.date, -1), OTHER_FESTIVALS.bhogi)
        add(day.date, OTHER_FESTIVALS.sankranti)
        add(addDays(day.date, 1), OTHER_FESTIVALS.kanuma)
      }
    }
  }
}
