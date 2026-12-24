import { nakshatraOf, padaOf } from '../names'

export interface MoonData {
  sign: number
  degree: number
  nakshatra: number
  pada: number
}
export function moonData(longitude: number): MoonData {
  const sign = Math.floor(longitude / 30)
  return { sign, degree: longitude - sign * 30, nakshatra: nakshatraOf(longitude), pada: padaOf(longitude) }
}
