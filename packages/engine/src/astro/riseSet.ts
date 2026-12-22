import { asin, DAY_MS } from './math'
import { altitude, type EphemerisProvider } from './ephemeris'
import type { GeoLocation } from './sidereal'

/**
 * - `upperLimb`: upper edge of the disc on the refracted horizon (used by most modern almanacs).
 * - `discCentre`: centre of the disc on the geometric horizon (traditional "Hindu" sunrise).
 */
export type SunriseDefinition = 'upperLimb' | 'discCentre'
export type RiseSet = { rise: number | null; set: number | null }

/** First rise and first set within [from, to). Null when the event does not happen. */
export function findRiseSet(
  p: EphemerisProvider, body: 'Sun' | 'Moon', from: number, to: number, loc: GeoLocation, def: SunriseDefinition,
): RiseSet {
  const height = (ms: number) => {
    const pos = p.position(body, ms)
    const horizon =
      body === 'Moon' ? 0.7275 * asin(6378.14 / pos.distance) - 0.5667 : def === 'upperLimb' ? -0.8333 : 0
    return altitude(pos, ms, loc.latitude, loc.longitude) - horizon
  }
  const step = DAY_MS / 72
  const out: RiseSet = { rise: null, set: null }
  let t0 = from
  let h0 = height(from)
  while (t0 < to && (out.rise === null || out.set === null)) {
    const t1 = Math.min(t0 + step, to)
    const h1 = height(t1)
    if (h0 < 0 !== h1 < 0) {
      const key = h0 < 0 ? 'rise' : 'set'
      if (out[key] === null) out[key] = bisect(height, t0, t1)
    }
    t0 = t1
    h0 = h1
  }
  return out
}

function bisect(f: (ms: number) => number, a: number, b: number): number {
  const neg = f(a) < 0
  while (b - a > 200) {
    const m = (a + b) / 2
    if (f(m) < 0 === neg) a = m
    else b = m
  }
  return Math.round((a + b) / 2)
}
