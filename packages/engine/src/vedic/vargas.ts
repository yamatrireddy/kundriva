import { signOf } from '../astro/math'

export const VARGAS = [
  { d: 1, name: 'Rashi', topic: 'overall life' }, { d: 2, name: 'Hora', topic: 'wealth' }, { d: 3, name: 'Drekkana', topic: 'siblings' },
  { d: 4, name: 'Chaturthamsha', topic: 'property' }, { d: 7, name: 'Saptamsha', topic: 'children' }, { d: 9, name: 'Navamsha', topic: 'marriage and dharma' },
  { d: 10, name: 'Dashamsha', topic: 'career' }, { d: 12, name: 'Dwadashamsha', topic: 'parents' }, { d: 16, name: 'Shodashamsha', topic: 'vehicles and comforts' },
  { d: 20, name: 'Vimshamsha', topic: 'spiritual practice' }, { d: 24, name: 'Chaturvimshamsha', topic: 'education' }, { d: 27, name: 'Saptavimshamsha', topic: 'strength' },
  { d: 30, name: 'Trimshamsha', topic: 'misfortunes' }, { d: 40, name: 'Khavedamsha', topic: 'maternal legacy' }, { d: 45, name: 'Akshavedamsha', topic: 'paternal legacy' },
  { d: 60, name: 'Shashtyamsha', topic: 'past karma' },
] as const
export type VargaNumber = (typeof VARGAS)[number]['d']

/** Upper limit in degrees and resulting sign, for odd and even signs. */
const TRIMSHAMSHA: [number, number][][] = [
  [[5, 0], [10, 10], [18, 8], [25, 2], [30, 6]],
  [[5, 1], [12, 5], [20, 11], [25, 9], [30, 7]],
]

/** Sign (0-11) occupied in a Parashari divisional chart. */
export function vargaSign(lon: number, d: VargaNumber): number {
  const sign = signOf(lon)
  const deg = lon - sign * 30
  const part = Math.min(d - 1, Math.floor((deg * d) / 30))
  const even = sign % 2 // 0 for odd signs (Aries...), 1 for even signs (Taurus...)
  const mode = sign % 3 // movable, fixed, dual
  const start = (() => {
    switch (d) {
      case 1: return sign
      case 2: return (part + even) % 2 === 0 ? 4 : 3
      case 3: return sign + part * 4
      case 4: return sign + part * 3
      case 7: return sign + even * 6 + part
      case 9: return sign * 9 + part
      case 10: return sign + even * 8 + part
      case 12: return sign + part
      case 16: return mode * 4 + part
      case 20: return [0, 8, 4][mode]! + part
      case 24: return (even ? 3 : 4) + part
      case 27: return sign * 27 + part
      case 30: return TRIMSHAMSHA[even]!.find(([limit]) => deg < limit)![1]
      case 40: return even * 6 + part
      case 45: return mode * 4 + part
      case 60: return sign + part
    }
  })()
  return start % 12
}
