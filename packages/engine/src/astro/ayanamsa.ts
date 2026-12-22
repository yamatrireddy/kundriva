import { norm360 } from './math'
import { centuriesTT, J2000 } from './time'

/** Reference epoch (JD) and value at that epoch, in degrees. */
const DEFS = {
  lahiri: { label: 'Lahiri (Chitrapaksha)', jd: 2435553.5, value: 23.245524743 },
  raman: { label: 'B. V. Raman', jd: 2415020.0, value: 21.01444 },
  krishnamurti: { label: 'Krishnamurti (KP)', jd: 2415020.0, value: 22.363889 },
  yukteshwar: { label: 'Sri Yukteshwar', jd: 2415020.0, value: 21.082222 },
  faganBradley: { label: 'Fagan-Bradley', jd: 2433282.42346, value: 24.042044444 },
} as const

export type AyanamsaId = keyof typeof DEFS
export const AYANAMSA_IDS = Object.keys(DEFS) as [AyanamsaId, ...AyanamsaId[]]
export const ayanamsaLabel = (id: AyanamsaId) => DEFS[id].label

/** IAU 2006 general precession in longitude since J2000, degrees. */
const precession = (T: number) => (5028.796195 * T + 1.1054348 * T * T) / 3600

/** Mean ayanamsa in degrees (nutation is removed from longitudes separately). */
export function ayanamsa(ms: number, id: AyanamsaId): number {
  const d = DEFS[id]
  return norm360(d.value + precession(centuriesTT(ms)) - precession((d.jd - J2000) / 36525))
}
