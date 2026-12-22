import * as A from 'astronomy-engine'
import { atan2, norm360 } from '../math'
import { centuriesTT } from '../time'
import { meanNode, nutation, type Body, type EphemerisProvider } from '../ephemeris'

const BODIES: Record<Body, A.Body> = {
  Sun: A.Body.Sun, Moon: A.Body.Moon, Mars: A.Body.Mars, Mercury: A.Body.Mercury,
  Jupiter: A.Body.Jupiter, Venus: A.Body.Venus, Saturn: A.Body.Saturn,
}

/** Adapter over the MIT-licensed astronomy-engine library, bundled with the app. */
export const astronomyEngineProvider: EphemerisProvider = {
  id: 'astronomy-engine',
  label: 'Astronomy Engine (bundled, MIT)',
  bodies: Object.keys(BODIES) as Body[],
  position(body, ms) {
    const v = A.GeoVector(BODIES[body], new Date(ms), true)
    const e = A.Ecliptic(v)
    return { lon: norm360(e.elon), lat: e.elat, distance: v.Length() * A.KM_PER_AU }
  },
  node(ms, type) {
    if (type === 'mean') return norm360(meanNode(centuriesTT(ms)) + nutation(ms).dpsi)
    // Osculating node: where the Moon's instantaneous orbital plane cuts the ecliptic of date.
    const time = A.MakeTime(new Date(ms))
    const s = A.RotateState(A.Rotation_EQJ_ECT(time), A.GeoMoonState(time))
    return norm360(atan2(s.y * s.vz - s.z * s.vy, -(s.z * s.vx - s.x * s.vz)))
  },
}
