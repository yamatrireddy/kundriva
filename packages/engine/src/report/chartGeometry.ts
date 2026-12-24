import type { Graha } from '../astro/ephemeris'
import { NAMES, type Lang } from '../i18n/names'

export type ChartStyle = 'north' | 'south'
export interface ChartItem {
  graha: Graha
  /** House 1-12 from the reference ascendant. */
  house: number
  retrograde?: boolean
}
export interface ChartLabel { x: number; y: number; text: string; kind: 'planet' | 'sign' | 'lagna'; graha?: Graha }
export interface ChartDrawing { size: 400; lines: [number, number, number, number][]; labels: ChartLabel[] }

/** Centre, items per row and position of the sign number for each North Indian house. */
const NORTH: [x: number, y: number, perRow: number, sx: number, sy: number][] = [
  [200, 88, 3, 200, 178], [100, 32, 4, 100, 82], [32, 100, 2, 82, 100], [100, 194, 3, 178, 200],
  [32, 300, 2, 82, 300], [100, 370, 4, 100, 320], [200, 312, 3, 200, 224], [300, 370, 4, 300, 320],
  [368, 300, 2, 318, 300], [300, 194, 3, 222, 200], [368, 100, 2, 318, 100], [300, 32, 4, 300, 82],
]
/** Column and row of each sign, Aries first, in the fixed South Indian grid. */
const SOUTH: [number, number][] = [[1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0]]

/**
 * Layout shared by the on-screen charts and the PDF reports.
 * `ascSign` is the sign (0-11) in the first house. Pass `null` for Lal Kitab, where Aries is always first.
 */
export function chartDrawing(style: ChartStyle, ascSign: number | null, items: ChartItem[], lang: Lang = 'en'): ChartDrawing {
  const asc = ascSign ?? 0
  const labels: ChartLabel[] = []
  const place = (list: ChartItem[], cx: number, cy: number, perRow: number) => {
    const rows = Math.ceil(list.length / perRow)
    const gap = rows > 3 ? 15 : 19
    list.forEach((it, i) => {
      const row = Math.floor(i / perRow)
      const inRow = Math.min(perRow, list.length - row * perRow)
      labels.push({
        x: cx + ((i % perRow) - (inRow - 1) / 2) * 29, y: cy + (row - (rows - 1) / 2) * gap,
        text: NAMES[lang].abbr[it.graha] + (it.retrograde ? '\u1d3f' : ''), kind: 'planet', graha: it.graha,
      })
    })
  }
  for (let house = 1; house <= 12; house++) {
    const list = items.filter((i) => i.house === house)
    const sign = (asc + house - 1) % 12
    if (style === 'north') {
      const [x, y, perRow, sx, sy] = NORTH[house - 1]!
      labels.push({ x: sx, y: sy, text: String(sign + 1), kind: 'sign' })
      place(list, x, y, perRow)
    } else {
      const [c, r] = SOUTH[sign]!
      labels.push({ x: c * 100 + 14, y: r * 100 + 14, text: String(sign + 1), kind: 'sign' })
      if (house === 1) labels.push({ x: c * 100 + 80, y: r * 100 + 14, text: { en: 'Asc', hi: 'लग्न', te: 'లగ్నం' }[lang], kind: 'lagna' })
      place(list, c * 100 + 50, r * 100 + 58, 3)
    }
  }
  const lines: ChartDrawing['lines'] = [[0, 0, 400, 0], [400, 0, 400, 400], [400, 400, 0, 400], [0, 400, 0, 0]]
  if (style === 'north') lines.push([0, 0, 400, 400], [400, 0, 0, 400], [200, 0, 400, 200], [400, 200, 200, 400], [200, 400, 0, 200], [0, 200, 200, 0])
  else lines.push([100, 0, 100, 400], [300, 0, 300, 400], [0, 100, 400, 100], [0, 300, 400, 300], [200, 0, 200, 100], [200, 300, 200, 400], [0, 200, 100, 200], [300, 200, 400, 200])
  return { size: 400, lines, labels }
}

type Corner = [number, number]
const NORTH_HOUSES: Corner[][] = [
  [[200, 0], [300, 100], [200, 200], [100, 100]], [[0, 0], [200, 0], [100, 100]], [[0, 0], [100, 100], [0, 200]], [[0, 200], [100, 100], [200, 200], [100, 300]],
  [[0, 200], [100, 300], [0, 400]], [[0, 400], [100, 300], [200, 400]], [[200, 200], [300, 300], [200, 400], [100, 300]], [[200, 400], [300, 300], [400, 400]],
  [[400, 400], [300, 300], [400, 200]], [[400, 200], [300, 300], [200, 200], [300, 100]], [[400, 0], [400, 200], [300, 100]], [[200, 0], [400, 0], [300, 100]],
]
/** Middle of the largest circle that fits in each North Indian house. */
const NORTH_MIDDLES: Corner[] = [[200, 100], [100, 41], [41, 100], [100, 200], [41, 300], [100, 359], [200, 300], [300, 359], [359, 300], [300, 200], [359, 100], [300, 41]]
/** Outline, middle and sign of each house, houses 1 to 12, in the same 400 by 400 box as the drawing. */
export function houseShapes(style: ChartStyle, ascSign: number | null): { sign: number; corners: Corner[]; centre: Corner }[] {
  return Array.from({ length: 12 }, (_, i) => {
    const sign = ((ascSign ?? 0) + i) % 12
    if (style === 'north') return { sign, corners: NORTH_HOUSES[i]!, centre: NORTH_MIDDLES[i]! }
    const [x, y] = SOUTH[sign]!.map((n) => n * 100) as Corner
    return { sign, corners: [[x, y], [x + 100, y], [x + 100, y + 100], [x, y + 100]], centre: [x + 50, y + 50] }
  })
}
