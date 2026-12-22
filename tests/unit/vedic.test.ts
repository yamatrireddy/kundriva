import { describe, expect, it } from 'vitest'
import { DAY_MS, norm180, signOf } from '@engine/astro/math'
import { localToUtc } from '@engine/astro/time'
import { DEFAULT_CALC } from '@engine/config'
import { SIGNS } from '@engine/names'
import { buildKundali, computeChart, planetIn } from '@engine/vedic/kundali'
import { vargaSign, VARGAS } from '@engine/vedic/vargas'
import { analyseVedic, sadeSati } from '@engine/vedic/analysis'
import { activeDasha, DASHA_ORDER, mahadashas, subPeriods } from '@engine/dasha/vimshottari'
import { ashtakoota, matchKundalis, moonData, YONI_POINTS } from '@engine/matching/ashtakoota'
import { tajikaYear } from '@engine/varshphal/tajika'

// Independence of India, a widely published chart: Taurus lagna, Moon in Pushya, five planets in Cancer.
const delhi = { latitude: 28.6139, longitude: 77.209 }
const india = buildKundali(computeChart(localToUtc('1947-08-15', '00:00', 'Asia/Kolkata').ms, delhi, DEFAULT_CALC))

describe('kundali', () => {
  it('reproduces the published chart of independent India', () => {
    expect(SIGNS[india.ascendantSign]).toBe('Vrishabha')
    const signs = Object.fromEntries(india.planets.map((p) => [p.graha, SIGNS[p.sign]]))
    expect(signs).toEqual({
      Sun: 'Karka', Moon: 'Karka', Mars: 'Mithuna', Mercury: 'Karka', Jupiter: 'Tula', Venus: 'Karka', Saturn: 'Karka', Rahu: 'Vrishabha', Ketu: 'Vrishchika',
    })
    expect(planetIn(india, 'Moon').nakshatra).toBe('Pushya')
    expect(planetIn(india, 'Moon').house).toBe(3)
  })
  it('keeps the nodes opposite and bhava cusps ordered', () => {
    expect(Math.abs(norm180(planetIn(india, 'Rahu').longitude - planetIn(india, 'Ketu').longitude))).toBeCloseTo(180, 6)
    for (let i = 0; i < 12; i++) expect(norm180(india.bhavaMadhya[(i + 1) % 12]! - india.bhavaMadhya[i]!)).toBeGreaterThan(0)
  })
  it('is deterministic', () => {
    expect(computeChart(india.utc, delhi, DEFAULT_CALC)).toEqual(computeChart(india.utc, delhi, DEFAULT_CALC))
  })
  it('detects Kaal Sarp in the India chart', () => {
    const a = analyseVedic(india)
    expect(a.doshas.find((d) => d.id === 'kaalsarp')!.present).toBe(true)
    expect(a.readings).toHaveLength(9)
  })
})

describe('divisional charts', () => {
  it('follows Parashari rules at known points', () => {
    expect(vargaSign(0, 9)).toBe(0) // Aries 1st navamsha: Aries
    expect(vargaSign(30, 9)).toBe(9) // Taurus: Capricorn
    expect(vargaSign(60, 9)).toBe(6) // Gemini: Libra
    expect(vargaSign(90, 9)).toBe(3) // Cancer: Cancer
    expect(vargaSign(5, 2)).toBe(4) // odd sign, first hora: Leo
    expect(vargaSign(35, 2)).toBe(3) // even sign, first hora: Cancer
    expect(vargaSign(12, 3)).toBe(4) // Aries 2nd drekkana: Leo
    expect(vargaSign(31, 10)).toBe(9) // Taurus: counts from the 9th, Capricorn
    expect(vargaSign(31, 7)).toBe(7) // Taurus: counts from the 7th, Scorpio
    expect(vargaSign(12, 30)).toBe(8) // odd sign 10-18: Sagittarius
    expect(vargaSign(42, 30)).toBe(11) // even sign 12-20: Pisces
  })
  it('always yields a valid sign', () => {
    for (const { d } of VARGAS)
      for (let lon = 0; lon < 360; lon += 0.37) {
        const s = vargaSign(lon, d)
        expect(Number.isInteger(s) && s >= 0 && s < 12).toBe(true)
      }
  })
})

describe('vimshottari dasha', () => {
  const moon = planetIn(india, 'Moon').longitude
  const all = mahadashas(india.utc, moon)
  it('starts with the birth nakshatra lord and spans 120 years', () => {
    expect(all[0]!.lord).toBe('Saturn')
    expect(all[0]!.start).toBeLessThanOrEqual(india.utc)
    expect((all[8]!.end - all[0]!.start) / DAY_MS / 365.25).toBeCloseTo(120, 6)
  })
  it('sub-periods tile their parent exactly', () => {
    const sub = subPeriods(all[1]!)
    expect(sub[0]!.lord).toBe(all[1]!.lord)
    expect(sub[0]!.start).toBe(all[1]!.start)
    expect(sub[8]!.end).toBeCloseTo(all[1]!.end, 0)
  })
  it('finds the running periods: India ran Venus mahadasha from 1989 to 2009', () => {
    const venus = all.find((p) => p.lord === 'Venus')!
    expect([venus.start, venus.end].map((t) => new Date(t).getUTCFullYear())).toEqual([1989, 2009])
    expect(activeDasha(all, Date.UTC(1995, 5, 1))[0]!.lord).toBe('Venus')
    expect(activeDasha(all, Date.UTC(1975, 5, 1))).toHaveLength(3)
    expect(activeDasha(all, Date.UTC(2200, 0, 1))).toEqual([])
  })
})

describe('ashtakoota', () => {
  const nak = (i: number, extra = 1) => moonData((i * 360) / 27 + extra)
  it('uses a symmetric yoni table', () => {
    for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) expect(YONI_POINTS[i]![j]).toBe(YONI_POINTS[j]![i])
  })
  it('scores Ashwini with Bharani as 34 (both Aries)', () => {
    const r = ashtakoota(nak(0), nak(1))
    expect(Object.fromEntries(r.kootas.map((k) => [k.id, k.score]))).toEqual({ varna: 1, vashya: 2, tara: 3, yoni: 2, maitri: 5, gana: 6, bhakoot: 7, nadi: 8 })
    expect(r.total).toBe(34)
  })
  it('gives zero nadi for the same nakshatra and notes the pada exception', () => {
    const r = ashtakoota(nak(3, 1), nak(3, 8))
    expect(r.kootas.find((k) => k.id === 'nadi')!.score).toBe(0)
    expect(r.notes.join()).toMatch(/different padas/)
  })
  it('never leaves the 0-36 range for any pair', () => {
    for (let a = 0; a < 108; a++)
      for (let b = 0; b < 108; b++) {
        const r = ashtakoota(moonData(a * (10 / 3) + 1), moonData(b * (10 / 3) + 1))
        for (const k of r.kootas) if (!(k.score >= 0 && k.score <= k.max)) throw new Error(`${k.id} ${a} ${b}`)
        if (r.total < 0 || r.total > 36) throw new Error('total')
      }
  })
  it('reports Mangal Dosha separately from the score', () => {
    const m = matchKundalis(india, india)
    expect(m.mangal.groom.present).toBe(m.mangal.bride.present)
    expect(m.kootas.reduce((s, k) => s + k.score, 0)).toBe(m.total)
  })
})

describe('varshphal and transits', () => {
  it('solar return brings the Sun back to its natal longitude', () => {
    for (const age of [1, 30, 77]) {
      const y = tajikaYear(india, age, delhi, DEFAULT_CALC)
      const sun = y.chart.positions.find((p) => p.graha === 'Sun')!.longitude
      expect(Math.abs(norm180(sun - planetIn(india, 'Sun').longitude))).toBeLessThan(1e-5)
      expect(y.munthaSign).toBe((india.ascendantSign + age) % 12)
      expect((y.end - y.chart.utc) / DAY_MS).toBeCloseTo(365.256, 1)
      expect(y.mudda.at(-1)!.end).toBeCloseTo(y.end, 0)
    }
  })
  it('Mudda Dasha at birth starts from the birth nakshatra lord', () => {
    expect(tajikaYear(india, 0, delhi, DEFAULT_CALC).mudda[0]!.lord).toBe('Saturn')
    expect(DASHA_ORDER).toHaveLength(9)
  })
  it('Sade Sati for an Aquarius Moon peaks from January 2023', () => {
    // Saturn entered sidereal Aquarius on 17 January 2023.
    const p = sadeSati(10, Date.UTC(2020, 5, 1), Date.UTC(2025, 0, 1), 'lahiri').filter((x) => x.phase.startsWith('Peak'))
    expect(new Date(p.at(-1)!.start).toISOString().slice(0, 10)).toBe('2023-01-17')
    expect(signOf(330)).toBe(11)
  })
})
