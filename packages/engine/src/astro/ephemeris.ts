import { asin, atan2, cos, norm180, norm360, sin, tan } from './math'
import { centuriesTT, toJd, J2000 } from './time'

export const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'] as const
export type Graha = (typeof GRAHAS)[number]
export type Body = Exclude<Graha, 'Rahu' | 'Ketu'>
export type NodeType = 'mean' | 'true'

export interface EclipticPosition {
  /** Apparent geocentric longitude, true equinox of date, degrees. */
  lon: number
  lat: number
  /** Distance in km. */
  distance: number
}

/** Every provider runs locally. No implementation may use the network. */
export interface EphemerisProvider {
  readonly id: string
  readonly label: string
  readonly bodies: readonly Body[]
  position(body: Body, ms: number): EclipticPosition
  /** Ascending lunar node, true equinox of date. */
  node(ms: number, type: NodeType): number
}

/** Principal nutation terms (Meeus ch. 22), accurate to about 0.5 arcsecond. */
export function nutation(ms: number): { dpsi: number; deps: number; eps: number } {
  const T = centuriesTT(ms)
  const om = 125.04452 - 1934.136261 * T
  const L = 280.4665 + 36000.7698 * T
  const Lm = 218.3165 + 481267.8813 * T
  const dpsi = (-17.2 * sin(om) - 1.32 * sin(2 * L) - 0.23 * sin(2 * Lm) + 0.21 * sin(2 * om)) / 3600
  const deps = (9.2 * cos(om) + 0.57 * cos(2 * L) + 0.1 * cos(2 * Lm) - 0.09 * cos(2 * om)) / 3600
  const eps0 = 23.43929111 - (46.815 * T + 0.00059 * T * T - 0.001813 * T ** 3) / 3600
  return { dpsi, deps, eps: eps0 + deps }
}

export const meanNode = (T: number) => norm360(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + T ** 3 / 467441)

/** Greenwich apparent sidereal time, degrees. */
export function gast(ms: number): number {
  const d = toJd(ms) - J2000
  const T = d / 36525
  const { dpsi, eps } = nutation(ms)
  return norm360(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - T ** 3 / 38710000 + dpsi * cos(eps))
}

export function toEquatorial(p: { lon: number; lat: number }, eps: number): { ra: number; dec: number } {
  return {
    ra: norm360(atan2(sin(p.lon) * cos(eps) - tan(p.lat) * sin(eps), cos(p.lon))),
    dec: asin(sin(p.lat) * cos(eps) + cos(p.lat) * sin(eps) * sin(p.lon)),
  }
}

/** Geocentric altitude of a body in degrees (no refraction, no parallax). */
export function altitude(p: EclipticPosition, ms: number, lat: number, lon: number): number {
  const { ra, dec } = toEquatorial(p, nutation(ms).eps)
  const H = gast(ms) + lon - ra
  return asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(H))
}

/** Ecliptic longitudes (tropical, true equinox of date) of the ascendant and midheaven. */
export function angles(ms: number, lat: number, lon: number): { asc: number; mc: number } {
  const { eps } = nutation(ms)
  const ramc = gast(ms) + lon
  const mc = norm360(atan2(sin(ramc), cos(ramc) * cos(eps)))
  let asc = norm360(atan2(cos(ramc), -(sin(ramc) * cos(eps) + tan(lat) * sin(eps))))
  // Inside the polar circles the formula can return the descendant.
  if (norm180(asc - mc) < 0) asc = norm360(asc + 180)
  return { asc, mc }
}
