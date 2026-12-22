import { describe, expect, it } from 'vitest'
import { norm180 } from '@engine/astro/math'
import { formatTime, fromJd, isValidTimezone, localToUtc } from '@engine/astro/time'
import { ayanamsa } from '@engine/astro/ayanamsa'
import { angles, type Body } from '@engine/astro/ephemeris'
import { PROVIDERS } from '@engine/astro/sidereal'
import { findRiseSet } from '@engine/astro/riseSet'

const ae = PROVIDERS['astronomy-engine']
const internal = PROVIDERS.internal
const near = (a: number, b: number, tol: number) => expect(Math.abs(norm180(a - b))).toBeLessThan(tol)

describe('ephemeris providers', () => {
  it('match the worked examples in Meeus, Astronomical Algorithms', () => {
    // Ex. 47.a: Moon, 1992-04-12 00:00 TT. Ex. 25.b: Sun, 1992-10-13 00:00 TT.
    const moon = fromJd(2448724.5) - 59_000
    const sun = fromJd(2448908.5) - 59_000
    for (const p of [ae, internal]) {
      near(p.position('Moon', moon).lon, 133.167265, 0.003)
      near(p.position('Moon', moon).lat, -3.229126, 0.01) // the internal latitude series is truncated
      near(p.position('Sun', sun).lon, 199.906016, 0.01)
    }
  })

  it('gives the known tropical positions at J2000', () => {
    const t = Date.UTC(2000, 0, 1, 12)
    const expected: [Body, number][] = [
      ['Sun', 280.37], ['Moon', 223.32], ['Mercury', 271.89], ['Venus', 241.57],
      ['Mars', 327.96], ['Jupiter', 25.25], ['Saturn', 40.4],
    ]
    for (const [body, lon] of expected) near(ae.position(body, t).lon, lon, 0.02)
    near(ae.node(t, 'mean'), 125.04, 0.02)
    near(ae.node(t, 'true'), 123.95, 0.05)
  })

  it('two independent implementations agree over 1900-2099', () => {
    for (let y = 1900; y < 2100; y += 7) {
      const t = Date.UTC(y, (y * 5) % 12, 1 + (y % 28), y % 24)
      near(ae.position('Sun', t).lon, internal.position('Sun', t).lon, 0.012)
      near(ae.position('Moon', t).lon, internal.position('Moon', t).lon, 0.012)
      near(ae.node(t, 'true'), internal.node(t, 'true'), 0.15)
    }
  })

  it('refuses bodies the internal provider cannot compute', () => {
    expect(() => internal.position('Mars', 0)).toThrow(/does not provide/)
  })
})

describe('ayanamsa', () => {
  it.each([
    ['lahiri', 23.8571], ['raman', 22.4108], ['krishnamurti', 23.7602], ['yukteshwar', 22.4786], ['faganBradley', 24.7403],
  ] as const)('%s at J2000', (id, v) => near(ayanamsa(Date.UTC(2000, 0, 1, 12), id), v, 0.001))
})

describe('angles', () => {
  it('ascendant sits on the eastern horizon: at sunrise it is close to the Sun', () => {
    const loc = { latitude: 28.6139, longitude: 77.209 }
    const from = localToUtc('2024-03-20', '00:00', 'Asia/Kolkata').ms
    const { rise } = findRiseSet(ae, 'Sun', from, from + 864e5, loc, 'discCentre')
    near(angles(rise!, loc.latitude, loc.longitude).asc, ae.position('Sun', rise!).lon, 0.01)
  })
  it('stays on the eastern side of the meridian at any latitude', () => {
    for (const lat of [-75, -40, 0, 40, 75])
      for (let h = 0; h < 24; h++) {
        const a = angles(Date.UTC(2024, 5, 1, h), lat, 10)
        expect(norm180(a.asc - a.mc)).toBeGreaterThanOrEqual(0)
      }
  })
})

describe('sunrise', () => {
  it('matches published New Delhi times', () => {
    const from = localToUtc('2024-01-01', '00:00', 'Asia/Kolkata').ms
    const r = findRiseSet(ae, 'Sun', from, from + 864e5, { latitude: 28.6139, longitude: 77.209 }, 'upperLimb')
    // Published to the nearest minute: 07:14 and 17:35.
    expect(formatTime(r.rise! + 30_000, 'Asia/Kolkata')).toBe('07:14')
    expect(formatTime(r.set! + 30_000, 'Asia/Kolkata')).toBe('17:35')
  })
  it('returns null during polar night', () => {
    const from = Date.UTC(2024, 11, 21)
    expect(findRiseSet(ae, 'Sun', from, from + 864e5, { latitude: 78, longitude: 15 }, 'upperLimb').rise).toBeNull()
  })
})

describe('time zones', () => {
  it('applies historical offsets, including Indian war time', () => {
    expect(localToUtc('1990-01-01', '12:00', 'Asia/Kolkata').offsetMinutes).toBe(330)
    expect(localToUtc('1943-06-01', '12:00', 'Asia/Kolkata').offsetMinutes).toBe(390)
  })
  it('flags daylight-saving gaps and overlaps', () => {
    expect(localToUtc('2024-03-10', '02:30', 'America/New_York').status).toBe('nonexistent')
    expect(localToUtc('2024-11-03', '01:30', 'America/New_York').status).toBe('ambiguous')
    expect(localToUtc('2024-07-01', '01:30', 'America/New_York').offsetMinutes).toBe(-240)
  })
  it('accepts fixed offsets and rejects junk', () => {
    expect(localToUtc('2024-01-01', '05:45', '+05:45').ms).toBe(Date.UTC(2024, 0, 1))
    expect(isValidTimezone('+05:30')).toBe(true)
    expect(isValidTimezone('Mars/Olympus')).toBe(false)
    expect(isValidTimezone('+99:00')).toBe(false)
  })
})
