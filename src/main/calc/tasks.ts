import { readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'
import { localToUtc } from '@engine/astro/time'
import type { GeoLocation } from '@engine/astro/sidereal'
import type { CalcConfig, PanchangConfig } from '@engine/config'
import { birthCalendar, calendarMonth, languageConfig } from '@engine/calendar'
import type { CalendarId, Lang } from '@engine/i18n/names'
import { calculatePanchang, NoSunriseError, panchangAt } from '@engine/panchang'
import { DAY_MS } from '@engine/astro/math'
import { buildKundali, computeChart, planetIn, type RawChart } from '@engine/vedic/kundali'
import { analyseVedic, sadeSati } from '@engine/vedic/analysis'
import { matchKundalis } from '@engine/matching/ashtakoota'
import { tajikaYear } from '@engine/varshphal/tajika'
import { rashifal } from '@engine/rashifal'
import { nearestPlace, parsePlaces, searchPlaces, type PlaceIndex } from '@engine/places'

export interface BirthMoment extends GeoLocation {
  birthDate: string
  birthTime: string
  timezone: string
}

/** Read on the first search and released together with the idle worker thread. */
let placeIndex: PlaceIndex | undefined
const places = (file: string) => (placeIndex ??= parsePlaces(brotliDecompressSync(readFileSync(file)).toString('utf8')))

/** Calculations and lookups that need no database. They run in a worker thread in the app and inline in tests. */
export const tasks = {
  chart: (p: { birth: BirthMoment; cfg: CalcConfig }) => computeChart(localToUtc(p.birth.birthDate, p.birth.birthTime, p.birth.timezone).ms, p.birth, p.cfg),
  sky: (p: { utc: number; loc: GeoLocation; cfg: CalcConfig }) => computeChart(p.utc, p.loc, p.cfg),
  vedic(p: { raw: RawChart; cfg: PanchangConfig; lang: Lang; timezone: string; loc: GeoLocation }) {
    const k = buildKundali(p.raw)
    return {
      birthPanchang: panchangAt(k.utc, p.cfg),
      birthCalendar: birthCalendar(k.utc, p.timezone, p.loc, languageConfig(p.lang, p.cfg)),
      analysis: analyseVedic(k, p.lang),
      sadeSati: sadeSati(planetIn(k, 'Moon').sign, k.utc, k.utc + 100 * 365.25 * DAY_MS, p.cfg.ayanamsa),
    }
  },
  match: (p: { groom: RawChart; bride: RawChart }) => matchKundalis(buildKundali(p.groom), buildKundali(p.bride), Date.now()),
  tajika: (p: { raw: RawChart; age: number; loc: GeoLocation; cfg: CalcConfig }) => tajikaYear(buildKundali(p.raw), p.age, p.loc, p.cfg),
  panchang(p: { date: string; timezone: string; loc: GeoLocation; cfg: PanchangConfig }) {
    try {
      return { ok: true as const, value: calculatePanchang(p.date, p.timezone, p.loc, p.cfg) }
    } catch (e) {
      if (e instanceof NoSunriseError) return { ok: false as const, reason: e.message }
      throw e
    }
  },
  rashifal(p: { date: string; timezone: string; loc: GeoLocation; cfg: CalcConfig; panchang: PanchangConfig }) {
    const noon = localToUtc(p.date, '12:00', p.timezone).ms
    const weekday = new Date(`${p.date}T00:00:00Z`).getUTCDay()
    try {
      const day = calculatePanchang(p.date, p.timezone, p.loc, p.panchang)
      return rashifal(day.sunrise, day.nextSunrise, weekday, p.cfg)
    } catch (e) {
      // Without a sunrise, near the poles, the day is taken from six in the morning.
      if (e instanceof NoSunriseError) return rashifal(noon - DAY_MS / 4, noon + DAY_MS * 0.75, weekday, p.cfg)
      throw e
    }
  },
  panchangMonth: (p: { calendar: CalendarId; year: number; month: number; timezone: string; loc: GeoLocation; cfg: PanchangConfig }) =>
    calendarMonth(p.calendar, p.year, p.month, p.timezone, p.loc, p.cfg),
  countries: (p: { file: string }) => [...places(p.file).countries].sort((a, b) => a.name.localeCompare(b.name)),
  nearest: (p: GeoLocation & { file: string }) => nearestPlace(places(p.file), p.latitude, p.longitude),
  places: (p: { file: string; query: string; country?: string }) => searchPlaces(places(p.file), p.query, p.country),
}

export type Tasks = typeof tasks
export type TaskName = keyof Tasks
export type Calculator = <K extends TaskName>(name: K, payload: Parameters<Tasks[K]>[0]) => Promise<ReturnType<Tasks[K]>>

export const runTask = (name: TaskName, payload: unknown) => (tasks[name] as (p: unknown) => unknown)(payload)
export const inlineCalculator = (async (name: TaskName, payload: unknown) => runTask(name, payload)) as Calculator
