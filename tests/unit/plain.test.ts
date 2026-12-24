import { describe, expect, it } from 'vitest'
import { matchLine, planet, rahuKaal, sign, tithi } from '../../src/renderer/src/lib/plain'

const at = (time: string) => Date.parse(`2026-12-24T${time}:00+05:30`)
const day = { rahuKaal: { start: at('13:38'), end: at('14:58') }, timezone: 'Asia/Kolkata' } as Parameters<typeof rahuKaal>[0]

describe('simple words', () => {
  it('explains lunar days', () => {
    expect(tithi(0, 'Pratipada')).toBe('the first lunar day after the new moon, called Pratipada')
    expect(tithi(14, 'Purnima')).toBe('the full moon day, called Purnima')
    expect(tithi(15, 'Pratipada')).toBe('the first lunar day after the full moon, called Pratipada')
    expect(tithi(29, 'Amavasya')).toBe('the new moon day, called Amavasya')
  })
  it('places Rahu Kaal before, during and after now', () => {
    expect(rahuKaal(day, at('09:00'))).toContain('from 1:38 PM to 2:58 PM')
    expect(rahuKaal(day, at('14:00'))).toContain('running now, until 2:58 PM')
    expect(rahuKaal(day, at('16:00'))).toContain('over for today')
    expect(rahuKaal(day, null)).toContain('from 1:38 PM')
  })
  it('gives the everyday name with the traditional one', () => {
    expect(sign(0)).toBe('Aries, called Mesha')
    expect(planet('Jupiter')).toBe('Jupiter, or Guru')
    expect(planet('Rahu')).toBe('Rahu')
    expect(matchLine('A', 'B', 18)).toContain('That meets')
    expect(matchLine('A', 'B', 17.5)).toContain('That is below')
  })
})
