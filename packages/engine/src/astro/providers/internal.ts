import { cos, norm360, sin } from '../math'
import { centuriesTT } from '../time'
import { meanNode, nutation, type EphemerisProvider } from '../ephemeris'

// Series from J. Meeus, "Astronomical Algorithms" (2nd ed.), ch. 25 and 47.
// Columns: D, M, M', F, longitude (1e-6 deg), distance (1e-3 km)
const LR: readonly (readonly number[])[] = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403],
  [0, 1, -2, 0, -2689, -7003], [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056],
  [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884], [0, 1, 2, 0, -2120, 5751],
  [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0],
  [3, 0, -1, 0, -892, 3258], [2, 1, 1, 0, -810, 2616], [4, -1, -2, 0, 759, -1897],
  [0, 2, -1, 0, -713, -2117], [2, 2, -1, 0, -700, 2354], [2, 1, -2, 0, 691, 0],
  [2, -1, 0, -2, 596, 0], [4, 0, 1, 0, 549, -1423], [0, 0, 4, 0, 537, -1117],
  [4, -1, 0, 0, 520, -1571], [1, 0, -2, 0, -487, -1739], [2, 1, 0, -2, -399, 0],
  [0, 0, 2, -2, -381, -4421], [1, 1, 1, 0, 351, 0], [3, 0, -2, 0, -340, 0],
  [4, 0, -3, 0, 330, 0], [2, -1, 2, 0, 327, 0], [0, 2, 1, 0, -323, 1165],
  [1, 1, -1, 0, 299, 0], [2, 0, 3, 0, 294, 0], [2, 0, -1, -2, 0, 8752],
]
// Columns: D, M, M', F, latitude (1e-6 deg)
const B: readonly (readonly number[])[] = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
  [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
]

function moon(ms: number) {
  const T = centuriesTT(ms)
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + T ** 3 / 538841
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + T ** 3 / 545868
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + T ** 3 / 69699
  const F = 93.272095 + 483202.0175233 * T - 0.0036539 * T * T
  const E = 1 - 0.002516 * T - 0.0000074 * T * T
  const [A1, A2, A3] = [119.75 + 131.849 * T, 53.09 + 479264.29 * T, 313.45 + 481266.484 * T]
  let l = 3958 * sin(A1) + 1962 * sin(Lp - F) + 318 * sin(A2)
  let r = 0
  let b = -2235 * sin(Lp) + 382 * sin(A3) + 175 * sin(A1 - F) + 175 * sin(A1 + F) + 127 * sin(Lp - Mp) - 115 * sin(Lp + Mp)
  for (const [d, m, mp, f, cl, cr] of LR as [number, number, number, number, number, number][]) {
    const arg = d * D + m * M + mp * Mp + f * F
    const e = E ** Math.abs(m)
    l += cl * e * sin(arg)
    r += cr * e * cos(arg)
  }
  for (const [d, m, mp, f, cb] of B as [number, number, number, number, number][])
    b += cb * E ** Math.abs(m) * sin(d * D + m * M + mp * Mp + f * F)
  return { lon: norm360(Lp + l / 1e6 + nutation(ms).dpsi), lat: b / 1e6, distance: 385000.56 + r / 1000, D, M, Mp, F }
}

function sun(ms: number) {
  const T = centuriesTT(ms)
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T
  const e = 0.016708634 - 0.000042037 * T
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M)
  const au = (1.000001018 * (1 - e * e)) / (1 + e * cos(M + C))
  const lon = 280.46646 + 36000.76983 * T + 0.0003032 * T * T + C - 0.005691611 / au + nutation(ms).dpsi
  return { lon: norm360(lon), lat: 0, distance: au * 149597870.7 }
}

/**
 * Self-contained Sun and Moon series, enough for a complete Panchang.
 * Accuracy is roughly 0.01 deg, i.e. tithi boundaries within a minute or two.
 */
export const internalProvider: EphemerisProvider = {
  id: 'internal',
  label: 'Internal series (Sun and Moon)',
  bodies: ['Sun', 'Moon'],
  position(body, ms) {
    if (body === 'Sun') return sun(ms)
    if (body === 'Moon') {
      const { lon, lat, distance } = moon(ms)
      return { lon, lat, distance }
    }
    throw new Error(`The internal ephemeris does not provide ${body}`)
  },
  node(ms, type) {
    const mean = meanNode(centuriesTT(ms)) + nutation(ms).dpsi
    if (type === 'mean') return norm360(mean)
    const { D, M, Mp, F } = moon(ms)
    return norm360(mean - 1.4979 * sin(2 * (D - F)) - 0.15 * sin(M) - 0.1226 * sin(2 * D) + 0.1176 * sin(2 * F) - 0.0801 * sin(2 * (Mp - F)))
  },
}
