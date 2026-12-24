import { describe, expect, it } from 'vitest'
import { localToUtc, formatDate } from '@engine/astro/time'
import { calculatePanchang } from '@engine/panchang'
import { DEFAULT_CALC, DEFAULT_PANCHANG } from '@engine/config'
import { matchKundalis } from '@engine/matching/ashtakoota'
import { porutham } from '@engine/matching/porutham'
import { buildKundali, computeChart, planetIn } from '@engine/vedic/kundali'

/** Values printed in the sample reports Astro-Vision publishes for LifeSign 12.5 and SoulMate 9 and 11. */
const dms = (d: number, m: number, s = 0) => d + m / 60 + s / 3600
const birth = (date: string, time: string, latitude: number, longitude: number) => buildKundali(computeChart(localToUtc(date, time, 'Asia/Kolkata').ms, { latitude, longitude }, DEFAULT_CALC))
const grades = (list: { id: string; grade: number }[]) => Object.fromEntries(list.map((p) => [p.id, p.grade]))

describe('LifeSign sample horoscope, 25 May 1977, Kochi', () => {
  const place = { latitude: dms(9, 57), longitude: dms(76, 15) }
  const k = birth('1977-05-25', '06:43:00', place.latitude, place.longitude)
  it('has the same ayanamsa, lagna and bhava middles', () => {
    expect(Math.abs(k.ayanamsaValue - dms(23, 32, 34)) * 3600).toBeLessThan(10)
    expect(Math.abs(k.ascendant - dms(49, 3, 26)) * 3600).toBeLessThan(10)
    ;[dms(49, 3, 26), dms(76, 35, 9), dms(104, 6, 52), dms(131, 38, 35)].forEach((v, i) => expect(Math.abs(k.bhavaMadhya[i]! - v) * 3600).toBeLessThan(10))
  })
  it.each([['Sun', dms(40, 11, 39)], ['Moon', dms(117, 12, 26)], ['Mars', dms(357, 25, 2)], ['Mercury', dms(15, 45, 42)], ['Jupiter', dms(47, 42, 35)], ['Venus', dms(356, 31, 29)], ['Saturn', dms(108, 4, 58)], ['Rahu', dms(178, 42, 40)]] as const)('places %s within two minutes of arc', (g, v) => {
    expect(Math.abs(planetIn(k, g).longitude - v) * 60).toBeLessThan(2)
  })
  it('has the same sunrise and sunset to the minute', () => {
    const p = calculatePanchang('1977-05-25', 'Asia/Kolkata', place, DEFAULT_PANCHANG)
    expect(Math.abs(p.sunrise! - localToUtc('1977-05-25', '06:03:00', 'Asia/Kolkata').ms)).toBeLessThan(60_000)
    expect(Math.abs(p.sunset! - localToUtc('1977-05-25', '18:41:00', 'Asia/Kolkata').ms)).toBeLessThan(60_000)
  })
})

describe('SoulMate 11 sample couple, 1989 and 1987', () => {
  const groom = birth('1989-07-04', '22:20:10', dms(20, 53), dms(85, 50))
  const bride = birth('1987-09-10', '06:10:30', dms(20, 14), dms(85, 50))
  const m = matchKundalis(groom, bride, localToUtc('2016-07-04', '12:00:00', 'Asia/Kolkata').ms)
  it('rates 60% by the Kerala method, porutham by porutham', () => {
    expect(grades(m.south!.kerala.list)).toEqual({ rasi: 0, lord: 1, vasya: 0, mahendra: 0, gana: 1, yoni: 1, dina: 1, deergha: 0, rajju: 1, vedha: 1 })
    expect(m.south!.kerala.rating).toBe(60)
  })
  it('rates 55% by the method of the Tamil, Telugu and Kannada editions', () => {
    expect(grades(m.south!.tamil.list)).toEqual({ rasi: 0, lord: 0.5, vasya: 0, mahendra: 0, gana: 1, yoni: 0.5, dina: 1, deergha: 0.5, rajju: 1, vedha: 1 })
    expect(m.south!.tamil.rating).toBe(55)
  })
  it('scores the same Gun Milan, 25 of 36, with Vashya by signs', () => {
    expect(Object.fromEntries(m.kootas.map((k) => [k.id, k.score]))).toMatchObject({ varna: 1, tara: 3, yoni: 3, maitri: 4, gana: 6, bhakoot: 0, nadi: 8 })
    expect(m.bySigns).toEqual({ vashya: 0, total: 25 })
  })
  it('agrees on Mars, papa points and dasa ends', () => {
    expect(m.checks!.kuja.map((k) => [k.bride.house, k.groom.house, k.balanced])).toEqual([[12, 6, true], [6, 1, true], [1, 1, true]])
    expect(m.checks!.papa.bride.from).toEqual({ Lagna: 3, Moon: 1, Venus: 4 })
    expect(m.checks!.papa.groom.from).toEqual({ Lagna: 1, Moon: 3, Venus: 3 })
    expect(m.checks!.papa.balanced).toBe(true)
    const { bride: b, groom: g, clear } = m.checks!.dasa
    expect([b.lord, formatDate(b.end, 'Asia/Kolkata'), g.lord, formatDate(g.end, 'Asia/Kolkata'), clear]).toEqual(['Venus', '2022-12-06', 'Mercury', '2019-07-28', true])
  })
})

describe('SoulMate 9 sample couple, 1978 and 1982', () => {
  const m = matchKundalis(birth('1978-01-12', '11:34:00', dms(9, 59), dms(76, 18)), birth('1982-05-01', '01:24:00', dms(9, 59), dms(76, 18)), localToUtc('2013-10-15', '12:00:00', 'Asia/Kolkata').ms)
  it('rates 50% by the Kerala method, porutham by porutham', () => {
    expect(grades(m.south!.kerala.list)).toEqual({ rasi: 0.5, lord: 0, vasya: 0, mahendra: 1, gana: 1, yoni: 0, dina: 0, deergha: 0.5, rajju: 1, vedha: 1 })
    expect(m.south!.kerala.rating).toBe(50)
  })
  it('finds the same Mars houses and running dasas', () => {
    expect(m.checks!.kuja.map((k) => [k.bride.house, k.groom.house, k.balanced])).toEqual([[9, 5, true], [3, 6, true], [7, 8, true]])
    expect([m.checks!.dasa.bride.lord, m.checks!.dasa.groom.lord, m.checks!.dasa.clear]).toEqual(['Venus', 'Saturn', true])
  })
})

describe('porutham rules', () => {
  const moon = (nakshatra: number, sign = Math.floor((nakshatra * 40) / 90)) => ({ sign, degree: 1, nakshatra, pada: 1 })
  it('warns of rajju and vedha whatever the rating', () => {
    expect(porutham('tamil', moon(17), moon(0)).warnings).toHaveLength(2) // Ashwini and Jyeshtha: same rajju and vedha
    expect(porutham('tamil', moon(22), moon(4)).warnings.join()).toMatch(/Rajju.*Vedha/)
  })
  it('does not call two people of one star vedha', () => expect(porutham('kerala', moon(4), moon(4)).list.find((p) => p.id === 'vedha')!.grade).toBe(1))
  it('always rates between 0 and 100 in steps of 5', () => {
    for (const method of ['kerala', 'tamil'] as const) for (let g = 0; g < 27; g++) for (let b = 0; b < 27; b++) {
      const r = porutham(method, moon(g), moon(b))
      expect(r.list).toHaveLength(10)
      expect(r.rating % 5 === 0 && r.rating >= 0 && r.rating <= 100).toBe(true)
    }
  })
})
