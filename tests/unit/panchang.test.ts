import { describe, expect, it } from 'vitest'
import data from '../../packages/engine/src/panchang/validation.json'
import { calendarMonth } from '@engine/calendar'
import { calculatePanchang, NoSunriseError } from '@engine/panchang/index'
import { DEFAULT_PANCHANG } from '@engine/config'
import { localToUtc } from '@engine/astro/time'

const delhi = { latitude: 28.6139, longitude: 77.209 }
const tz = 'Asia/Kolkata'
const at = (s: string) => localToUtc(s.slice(0, 10), s.slice(11), tz).ms
const amanta = { ...DEFAULT_PANCHANG, monthSystem: 'amanta' as const }

describe.each(['astronomy-engine', 'internal'] as const)('panchang validation set (%s)', (provider) => {
  const cfg = { ...DEFAULT_PANCHANG, provider }
  it.each(data.tithiBoundaries)('$event', (c) => {
    const t = calculatePanchang(c.date, tz, delhi, cfg).tithi.find((x) => x.name === c.tithi)!
    expect(Math.abs(t.start - at(c.start))).toBeLessThan(150_000)
    expect(Math.abs(t.end - at(c.end))).toBeLessThan(150_000)
  })
  it.each(data.sunriseTithi)('$event', (c) => {
    const p = calculatePanchang(c.date, tz, delhi, cfg)
    expect(p.tithi[0]!.name).toBe(c.tithi)
    expect(p.shaka).toBe(c.shaka)
  })
  it.each(data.adhikaMonths)('$month', (c) => {
    expect(calculatePanchang(c.inside, tz, delhi, { ...cfg, monthSystem: 'amanta' }).month.name).toBe(c.month)
  })
})

describe('panchang structure', () => {
  const p = calculatePanchang('2024-11-01', tz, delhi, amanta)
  it('covers the whole day without gaps', () => {
    for (const list of [p.tithi, p.nakshatra, p.yoga, p.karana]) {
      expect(list[0]!.start).toBeLessThanOrEqual(p.sunrise)
      expect(list.at(-1)!.end).toBeGreaterThanOrEqual(p.nextSunrise)
      for (let i = 1; i < list.length; i++) expect(Math.abs(list[i]!.start - list[i - 1]!.end)).toBeLessThan(2)
    }
  })
  it('two karanas fill each tithi', () => {
    const t = p.tithi[0]!
    expect(p.karana.some((k) => Math.abs(k.end - t.end) < 1000)).toBe(true)
  })
  it('names the month by system: Diwali is Ashwina amanta, Kartika purnimanta', () => {
    expect(p.month.name).toBe('Ashwina')
    expect(calculatePanchang('2024-11-01', tz, delhi, DEFAULT_PANCHANG).month.name).toBe('Kartika')
  })
  it('starts the Gujarati Vikram year at Kartika', () => {
    const g = { ...amanta, yearStart: 'kartika' as const }
    expect(calculatePanchang('2024-11-01', tz, delhi, g).vikram).toBe(2080)
    expect(calculatePanchang('2024-11-03', tz, delhi, g).vikram).toBe(2081)
  })
  it('names the 60-year cycle: 2024-25 is Krodhi', () => {
    expect(calculatePanchang('2024-06-01', tz, delhi, amanta).samvatsara).toBe('Krodhi')
  })
  it('places Rahu Kaal on Friday in the fourth eighth of the day', () => {
    const e = (p.sunset - p.sunrise) / 8
    expect(p.vara.english).toBe('Friday')
    expect(Math.abs(p.rahuKaal.start - (p.sunrise + 3 * e))).toBeLessThan(2)
  })
  it('explains when there is no sunrise', () => {
    expect(() => calculatePanchang('2024-12-21', 'Arctic/Longyearbyen', { latitude: 78.2, longitude: 15.6 }, amanta)).toThrow(NoSunriseError)
  })
  it('summarises a month', () => {
    const m = calendarMonth('telugu', 2024, 2, tz, delhi, amanta)
    expect(m).toHaveLength(29)
    expect(m[23]!.lunar!.tithi).toBe(14) // 24 Feb 2024
  })
})
