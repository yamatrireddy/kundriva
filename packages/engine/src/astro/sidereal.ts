import { DAY_MS, norm180, norm360 } from './math'
import { angles, nutation, GRAHAS, type Body, type EphemerisProvider, type Graha, type NodeType } from './ephemeris'
import { ayanamsa, type AyanamsaId } from './ayanamsa'
import { astronomyEngineProvider } from './providers/astronomyEngine'
import { internalProvider } from './providers/internal'

export const PROVIDERS = { 'astronomy-engine': astronomyEngineProvider, internal: internalProvider } as const
export type ProviderId = keyof typeof PROVIDERS
export const PROVIDER_IDS = Object.keys(PROVIDERS) as [ProviderId, ...ProviderId[]]

export interface GeoLocation {
  latitude: number
  longitude: number
}

export interface GrahaPosition {
  graha: Graha
  /** Sidereal longitude, degrees. */
  longitude: number
  latitude: number
  /** Degrees per day; negative when retrograde. */
  speed: number
}

/** Convert an apparent tropical longitude into a mean-equinox sidereal longitude. */
const toSidereal = (lon: number, ms: number, id: AyanamsaId) => norm360(lon - nutation(ms).dpsi - ayanamsa(ms, id))

export const siderealBody = (p: EphemerisProvider, body: Body, ms: number, id: AyanamsaId) =>
  toSidereal(p.position(body, ms).lon, ms, id)

export function siderealGraha(p: EphemerisProvider, g: Graha, ms: number, id: AyanamsaId, node: NodeType): number {
  if (g === 'Rahu') return toSidereal(p.node(ms, node), ms, id)
  if (g === 'Ketu') return norm360(toSidereal(p.node(ms, node), ms, id) + 180)
  return siderealBody(p, g, ms, id)
}

export function grahaPositions(p: EphemerisProvider, ms: number, id: AyanamsaId, node: NodeType): GrahaPosition[] {
  const h = DAY_MS / 24
  return GRAHAS.map((graha) => {
    const lon = (t: number) => siderealGraha(p, graha, t, id, node)
    return {
      graha,
      longitude: lon(ms),
      latitude: graha === 'Rahu' || graha === 'Ketu' ? 0 : p.position(graha, ms).lat,
      speed: norm180(lon(ms + h) - lon(ms - h)) * 12,
    }
  })
}

export function siderealAngles(ms: number, loc: GeoLocation, id: AyanamsaId): { asc: number; mc: number } {
  const a = angles(ms, loc.latitude, loc.longitude)
  return { asc: toSidereal(a.asc, ms, id), mc: toSidereal(a.mc, ms, id) }
}
