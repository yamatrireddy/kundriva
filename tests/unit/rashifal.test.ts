import { describe, expect, it } from 'vitest'
import { GOOD_HOUSES, rashifal, signReading } from '../../packages/engine/src/rashifal'
import { DEFAULT_CALC } from '../../packages/engine/src/config'
import { GRAHAS } from '../../packages/engine/src/astro/ephemeris'
import { rashifalLine } from '../../src/renderer/src/lib/plain'

const DAY = 86_400_000
const start = Date.parse('2026-12-24T01:30:00Z')

describe('rashifal', () => {
  it('counts every graha from the sign itself', () => {
    const r = rashifal(start, start + DAY, 4, DEFAULT_CALC)
    for (const s of r.signs) for (const t of s.transits) {
      expect((s.sign + t.house - 1) % 12).toBe(t.sign)
      expect(t.good).toBe(GOOD_HOUSES[t.graha].includes(t.house))
    }
  })
  it('keeps scores from 1 to 5 and puts the eighth Moon below the eleventh', () => {
    const all = (moon: number, other: number) => signReading(0, GRAHAS.map((graha) => ({ graha, sign: graha === 'Moon' ? moon : other, retrograde: false })), 0)
    for (let m = 0; m < 12; m++) for (let o = 0; o < 12; o++) for (const x of [all(m, o), ...all(m, o).areas]) { expect(x.score).toBeGreaterThanOrEqual(1); expect(x.score).toBeLessThanOrEqual(5) }
    expect(all(7, 0).score).toBeLessThan(all(10, 0).score)
    expect(all(7, 0).summary).toContain('Chandrashtama')
  })
  it('changes as the Moon moves on, and finds that moment', () => {
    let changes = 0
    for (let d = 0; d < 27; d++) {
      const at = start + d * DAY, a = rashifal(at, at + DAY, 0, DEFAULT_CALC), b = rashifal(at + DAY, at + 2 * DAY, 0, DEFAULT_CALC)
      expect(a.moonLeaves !== null).toBe(a.moonSign !== b.moonSign)
      if (a.moonLeaves === null) continue
      changes++
      expect(rashifal(a.moonLeaves - 60_000, at + DAY, 0, DEFAULT_CALC).moonSign).toBe(a.moonSign)
      expect(rashifal(a.moonLeaves + 60_000, at + DAY, 0, DEFAULT_CALC).moonSign).toBe(b.moonSign)
    }
    expect(changes).toBeGreaterThan(10)
  })
  it('reads as plain sentences', () => {
    const line = rashifalLine(rashifal(start, start + DAY, 4, DEFAULT_CALC).signs[4]!)
    expect(line).toMatch(/^Today for Leo, called Simha: a .*day/)
    expect(line).not.toMatch(/undefined|NaN/)
  })
})
