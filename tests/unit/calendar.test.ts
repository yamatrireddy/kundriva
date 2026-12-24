import { describe, expect, it } from 'vitest'
import { calendarMonth } from '@engine/calendar'
import { nationalDate } from '@engine/calendar/national'
import { TITHI_FESTIVALS } from '@engine/calendar/festivals'
import { DEFAULT_PANCHANG } from '@engine/config'
import { LANGUAGES, NAMES } from '@engine/i18n/names'

const delhi = { latitude: 28.6139, longitude: 77.209 }
const tz = 'Asia/Kolkata'
const cache = new Map<string, ReturnType<typeof calendarMonth>>()
const month = (id: 'hindu' | 'telugu' | 'national', ym: string) => {
  const key = id + ym
  if (!cache.has(key)) cache.set(key, calendarMonth(id, Number(ym.slice(0, 4)), Number(ym.slice(5)), tz, delhi, DEFAULT_PANCHANG))
  return cache.get(key)!
}
const datesOf = (id: 'hindu' | 'telugu', ym: string, festival: string) => month(id, ym).filter((d) => d.festivals.some((f) => f.id === festival)).map((d) => d.date)

/** Dates as published for India. */
const PUBLISHED: Record<string, string[]> = {
  sankranti: ['2023-01-15', '2024-01-15', '2025-01-14', '2026-01-14'],
  vasant: ['2024-02-14', '2025-02-02', '2026-01-23'],
  shivaratri: ['2024-03-08', '2025-02-26', '2026-02-15'],
  holi: ['2023-03-08', '2024-03-25', '2025-03-14', '2026-03-04'],
  newYear: ['2023-03-22', '2024-04-09', '2025-03-30', '2026-03-19'],
  ramNavami: ['2024-04-17', '2025-04-06', '2026-03-26'],
  hanuman: ['2024-04-23', '2025-04-12', '2026-04-02'],
  akshaya: ['2024-05-10', '2025-04-30', '2026-04-19'],
  guruPurnima: ['2024-07-21', '2025-07-10', '2026-07-29'],
  nagPanchami: ['2024-08-09', '2025-07-29', '2026-08-17'],
  rakhi: ['2024-08-19', '2025-08-09', '2026-08-28'],
  janmashtami: ['2023-09-07', '2024-08-26', '2025-08-16', '2026-09-04'],
  ganesh: ['2023-09-19', '2024-09-07', '2025-08-27', '2026-09-14'],
  navratri: ['2024-10-03', '2025-09-22', '2026-10-11'],
  dussehra: ['2024-10-12', '2025-10-02', '2026-10-20'],
  karwaChauth: ['2024-10-20', '2025-10-10', '2026-10-29'],
  dhanteras: ['2024-10-29', '2025-10-18', '2026-11-06'],
  diwali: ['2023-11-12', '2024-10-31', '2025-10-20', '2026-11-08'],
  chhath: ['2024-11-07', '2025-10-27'],
  kartikPurnima: ['2024-11-15', '2025-11-05', '2026-11-24'],
}

describe('festivals', () => {
  it.each(Object.entries(PUBLISHED).flatMap(([id, dates]) => dates.map((date) => ({ id, date }))))('$id on $date', ({ id, date }) => {
    expect(datesOf('hindu', date.slice(0, 7), id)).toEqual([date])
  })
  it.each([['ugadi', '2026-03-19'], ['toliEkadashi', '2025-07-06'], ['varalakshmi', '2024-08-16'], ['varalakshmi', '2025-08-08'], ['bhogi', '2026-01-13'], ['kanuma', '2026-01-15']])('Telugu %s on %s', (id, date) => {
    expect(datesOf('telugu', date.slice(0, 7), id)).toEqual([date])
  })
  it('gives every festival once in a year, also in a year with an added month', () => {
    const year = Array.from({ length: 12 }, (_, i) => month('hindu', `2026-${String(i + 1).padStart(2, '0')}`)).flat()
    for (const f of TITHI_FESTIVALS.filter((x) => x.in.includes('hindu'))) expect(year.filter((d) => d.festivals.some((x) => x.id === f.id)), f.id).toHaveLength(1)
  })
})

describe('calendars', () => {
  const on = (id: 'hindu' | 'telugu', date: string) => month(id, date.slice(0, 7)).find((d) => d.date === date)!.lunar!
  it('names the dark half by the month system: 24 December 2026 is Pausha in the north and Margashira in Telugu', () => {
    expect(NAMES.hi.months[on('hindu', '2026-12-25').month]).toBe('पौष')
    expect(NAMES.te.months[on('telugu', '2026-12-25').month]).toBe('మార్గశిరం')
  })
  it('starts the Telugu year at Ugadi', () => {
    expect(NAMES.te.samvatsaras[on('telugu', '2024-04-08').samvatsara]).toBe('శోభకృతు')
    expect(NAMES.te.samvatsaras[on('telugu', '2024-04-09').samvatsara]).toBe('క్రోధి')
    expect(NAMES.te.samvatsaras[on('telugu', '2026-12-24').samvatsara]).toBe('పరాభవ')
  })
  it('follows the official national calendar', () => {
    expect(nationalDate('2026-03-22')).toEqual({ year: 1948, month: 0, day: 1 })
    expect(nationalDate('2024-03-21')).toEqual({ year: 1946, month: 0, day: 1 })
    expect(nationalDate('2024-03-20')).toEqual({ year: 1945, month: 11, day: 30 })
    expect(nationalDate('1957-03-22')).toEqual({ year: 1879, month: 0, day: 1 })
    expect(nationalDate('2026-08-15')).toEqual({ year: 1948, month: 4, day: 24 })
    expect(nationalDate('2026-12-24')).toEqual({ year: 1948, month: 9, day: 3 })
    expect(nationalDate('2026-01-26')).toEqual({ year: 1947, month: 10, day: 6 })
  })
})

describe('names', () => {
  it.each(LANGUAGES)('are complete in %s', (lang) => {
    const n = NAMES[lang]
    expect([n.signs, n.nakshatras, n.tithis, n.yogas, n.weekdays, n.weekdaysShort, n.months, n.ritus, n.samvatsaras, n.civilMonths].map((x) => x.length)).toEqual([12, 27, 30, 27, 7, 7, 12, 6, 60, 12])
    for (const list of [n.signs, n.nakshatras, n.tithis, n.yogas, n.months, n.samvatsaras]) expect(new Set(list).size).toBe(list.length)
    for (let i = 0; i < 60; i++) expect(n.karana(i)).toBeTruthy()
  })
  it('use one script each', () => {
    const text = (l: 'hi' | 'te') => [NAMES[l].signs, NAMES[l].nakshatras, NAMES[l].tithis, NAMES[l].yogas, NAMES[l].months, NAMES[l].samvatsaras, NAMES[l].weekdays, Object.values(NAMES[l].grahas)].flat().join('')
    expect(text('hi')).toMatch(/^[\u0900-\u097f ()]+$/)
    expect(text('te')).toMatch(/^[\u0c00-\u0c7f ()]+$/)
  })
})
