/**
 * Detailed figures of the twelve rashis in a 200 by 200 box, drawn for Kundriva. Each is a stack of cut shapes, back to front,
 * so that the picture and the 3D relief come from the same drawing.
 */
export type Point = [number, number]
export interface Part {
  /** Closed outline. */
  outline: Point[]
  /** 0 is the back of the figure and 3 the front. */
  layer: number
  /** Middle and radius of a mandala that shows on this part only. */
  lace?: [number, number, number]
  /** Too fine for a dark edge, such as a string or a chain. */
  fine?: boolean
}
export interface Art { parts: Part[]; eyes: [number, number, number][] }

type Lace = [number, number, number]
const read = (s: string) => s.trim().split(/\s+/).map((t) => ({ n: t.replace('!', '').split(',').map(Number), sharp: t.endsWith('!') }))
/** Smooth line through points. `!` after a point makes it a corner. */
function smooth(points: { n: number[]; sharp: boolean }[], closed: boolean, steps = 9): number[][] {
  const count = points.length, out: number[][] = []
  const get = (i: number) => (closed ? points[(i + count) % count]! : points[Math.max(0, Math.min(count - 1, i))]!)
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)]
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t
      out.push(b.n.map((v, k) => {
        const m1 = b.sharp ? 0 : (c.n[k]! - a.n[k]!) / 2, m2 = c.sharp ? 0 : (d.n[k]! - v) / 2
        return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c.n[k]! + (t3 - t2) * m2
      }))
    }
  }
  if (!closed) out.push(get(count - 1).n)
  return out
}
/** Free shape from its corner and curve points. */
const blob = (s: string, layer = 1, lace?: Lace): Part => ({ outline: smooth(read(s), true) as Point[], layer, ...(lace ? { lace } : {}) })
/** Limb along a middle line. Each point is x, y and the width there. */
function limb(s: string, layer = 1, lace?: Lace): Part {
  const line = smooth(read(s), false)
  const left: Point[] = [], right: Point[] = []
  line.forEach(([x, y, w], i) => {
    const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!
    const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, l = Math.hypot(dx, dy) || 1, h = Math.max(0.3, w!) / 2
    left.push([x! - (dy / l) * h, y! + (dx / l) * h])
    right.push([x! + (dy / l) * h, y! - (dx / l) * h])
  })
  const cap = (from: Point, to: Point): Point[] => {
    const cx = (from[0] + to[0]) / 2, cy = (from[1] + to[1]) / 2, r = Math.hypot(from[0] - to[0], from[1] - to[1]) / 2, a = Math.atan2(from[1] - cy, from[0] - cx)
    return r < 1 ? [] : [1, 2, 3, 4, 5].map((k) => [cx + r * Math.cos(a - (k * Math.PI) / 6), cy + r * Math.sin(a - (k * Math.PI) / 6)])
  }
  const fine = line.every((n) => n[2]! < 4.2)
  return { ...(fine ? { fine } : {}), outline: [...left, ...cap(left.at(-1)!, right.at(-1)!), ...right.reverse(), ...cap(right.at(-1)!, left[0]!)], layer, ...(lace ? { lace } : {}) }
}
const disc = (x: number, y: number, r: number, layer = 1, lace?: Lace): Part => ({ outline: Array.from({ length: 40 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 20), y + r * Math.sin((i * Math.PI) / 20)]), layer, ...(lace ? { lace } : {}) })
/** A ring of tongues, as in a mane or a flower. */
const fringe = (x: number, y: number, inner: number, outer: number, n: number, layer = 1, lace?: Lace, turn = 0): Part =>
  blob(Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n + turn, r = i % 2 ? inner : outer; return `${x + r * Math.cos(a)},${y + r * Math.sin(a)}${i % 2 ? '!' : ''}` }).join(' '), layer, lace)
const flip = (p: Part, about = 100): Part => ({ ...p, outline: p.outline.map(([x, y]): Point => [2 * about - x, y]).reverse(), ...(p.lace ? { lace: [2 * about - p.lace[0], p.lace[1], p.lace[2]] as Lace } : {}) })
const both = (...parts: Part[]) => parts.flatMap((p) => [p, flip(p)])
const turned = (p: Part): Part => ({ ...p, outline: p.outline.map(([x, y]): Point => [200 - x, 200 - y]), ...(p.lace ? { lace: [200 - p.lace[0], 200 - p.lace[1], p.lace[2]] as Lace } : {}) })
const hoof = (x: number, y = 186, layer = 2) => blob(`${x - 6},${y - 9}! ${x + 5},${y - 9}! ${x + 9},${y}! ${x - 7},${y}!`, layer)

const mesha: Art = {
  parts: [
    limb('70,112,26 74,132,14 68,150,9 72,174,8', 0), hoof(73, 184, 0), limb('124,112,22 134,134,12 130,154,8 134,174,8', 0), hoof(135, 184, 0),
    limb('38,92,10 26,84,11 22,70,9 28,58,1', 1),
    blob('36,96 42,80 62,72 90,76 114,68 134,66 150,80 150,102 140,120 116,127 90,120 66,126 46,120', 1, [84, 84, 40]),
    limb('134,98,34 138,78,32 146,58,24 152,44,18', 2, [140, 96, 24]),
    limb('54,100,34 56,120,24 46,138,13 52,158,9 50,176,9', 3, [54, 104, 22]), hoof(51), limb('136,108,26 140,130,15 142,152,9 144,176,9', 3, [138, 112, 18]), hoof(145),
    blob('144,34 156,26 168,32 176,46 186,58 184,67 174,68 162,60 150,56 143,46', 2),
    limb('156,64,4 158,74,8 154,86,1', 2),
    limb('156,31,9 148,17,13 130,13,15 114,24,15 112,42,13 124,54,10 137,48,7 135,39,2', 3),
  ],
  eyes: [[166, 45, 2.2]],
}
const vrishabha: Art = {
  parts: [
    limb('62,112,28 64,132,16 58,150,10 62,174,9', 0), hoof(63, 184, 0), limb('116,112,24 120,134,14 114,152,10 116,174,9', 0), hoof(117, 184, 0),
    limb('28,86,7 14,94,6 12,118,5 18,136,4', 0), limb('18,132,4 13,146,12 20,164,1', 1),
    blob('24,96 32,78 56,72 84,74 104,50 124,48 142,64 154,84 150,112 138,128 116,130 88,122 58,128 34,118', 1, [76, 88, 40]),
    limb('44,102,40 48,122,28 38,142,14 44,160,10 42,176,11', 3, [44, 104, 26]), hoof(43), limb('130,104,34 134,130,20 130,152,11 132,176,11', 3, [128, 104, 24]), hoof(133),
    limb('152,62,9 142,48,9 144,32,7 156,20,1', 1),
    limb('150,70,4 136,64,11 126,68,1', 2),
    blob('144,66 160,56 174,62 182,82 192,102 189,114 176,117 164,106 150,98 142,82', 2, [152, 84, 14]),
    limb('166,62,10 172,46,10 184,36,8 194,20,1', 3), limb('186,108,2 190,114,3 184,120,3 180,114,2', 3),
  ],
  eyes: [[170, 80, 2.4]],
}
const twin = (woman: boolean): Part[] => [
  limb('60,108,16 57,134,12 60,158,9 58,178,8', 0), limb('74,108,16 78,134,12 76,158,9 80,178,8', 0), limb('56,180,5 50,184,7 42,186,3', 1), limb('80,180,5 76,184,7 68,186,3', 1),
  ...(woman ? [blob('54,92! 80,92! 90,130 96,172! 78,177 60,177 40,172! 46,130', 1, [68, 150, 34])] : [blob('52,94! 82,94! 88,118 86,140! 70,132 66,150! 60,132 48,140! 48,116', 1, [67, 112, 24])]),
  limb('66,56,10 66,64,26 67,76,26 67,90,20 67,97,26', 2, [66, 78, 18]),
  limb('54,63,9 40,76,8 38,92,7 52,99,5', 2), limb('78,63,9 88,54,8 94,40,7 99,24,5', 3),
  blob('56,34 60,24 72,24 77,34 80,42 74,51 64,53 57,46', 2),
  ...(woman ? [disc(52, 32, 8, 1), limb('52,38,6 46,54,8 50,72,1', 1)] : [blob('56,31! 58,17 66,6! 74,17 77,31! 66,27', 3)]),
  limb('58,60,3 66,67,4 75,60,3', 3),
]
const mithuna: Art = { parts: [...twin(false), ...twin(true).map((p) => flip(p)), fringe(100, 18, 4, 9, 8, 3)], eyes: [[72, 38, 1.6], [128, 38, 1.6]] }
const karka: Art = {
  parts: [
    ...both(limb('58,104,11 36,92,9 20,98,7 8,114,1', 0), limb('56,120,11 34,116,9 20,126,7 12,144,1', 0), limb('60,134,11 42,140,9 32,152,7 30,170,1', 0), limb('72,144,10 60,158,8 56,170,6 60,186,1', 0)),
    ...both(limb('66,92,16 46,80,14 36,62,14', 1), limb('84,82,5 82,68,5', 1), disc(82, 63, 5.5, 2)),
    ...both(blob('30,66 20,50 22,28 38,10! 36,28 42,38 52,26 56,12! 66,32 62,54 48,68 38,72', 2, [42, 56, 22])),
    blob('100,76 124,78 146,92 152,112 142,134 120,148 100,152 80,148 58,134 48,112 54,92 76,78', 2, [100, 114, 38]),
    blob('100,140 112,142 118,150 108,160 100,163 92,160 82,150 88,142', 1),
  ],
  eyes: [[82, 62, 2], [118, 62, 2]],
}
const simha: Art = {
  parts: [
    limb('36,92,8 18,86,8 10,66,7 20,46,6 34,42,5', 0), fringe(38, 38, 6, 13, 7, 1),
    limb('62,112,26 72,132,15 66,150,11 74,174,10', 0), limb('72,180,8 80,181,12 88,184,4', 0), limb('112,114,24 108,136,15 116,156,11 114,174,10', 0), limb('112,180,8 122,181,12 130,184,4', 0),
    blob('30,96 38,82 60,76 90,80 118,74 138,86 142,108 128,126 100,126 76,118 52,124 36,114', 1, [74, 92, 36]),
    limb('48,102,36 52,122,26 40,142,14 44,162,11 40,174,11', 3, [48, 104, 24]), limb('38,180,9 48,181,13 58,184,4', 3),
    limb('134,108,28 146,130,18 150,152,12 152,174,11', 3, [136, 112, 18]), limb('150,180,9 160,181,13 170,184,4', 3),
    fringe(140, 68, 37, 52, 15, 1, [140, 68, 52], 0.1), fringe(143, 67, 27, 38, 13, 2, undefined, 0.3),
    limb('156,84,20 162,98,15 158,112,1', 2), limb('142,84,18 142,102,14 134,116,1', 2),
    blob('124,54 136,44 150,44 160,50 168,56 180,60! 183,67 178,73 181,82 172,89 158,90 142,88 128,76', 3),
    limb('134,52,5 126,42,14 130,32,3', 3), limb('178,73,1 169,77,2.600 160,75,1', 3),
  ],
  eyes: [[156, 58, 2.6], [179, 64, 3]],
}
const kanya: Art = {
  parts: [
    limb('86,30,16 74,46,18 70,72,16 60,98,14 64,124,1', 0),
    blob('80,90! 112,90! 124,120 134,160 146,184! 110,188 76,188 44,184! 60,156 72,120', 1, [96, 184, 78]),
    limb('106,98,12 116,130,16 124,160,14 136,186,3', 2), limb('88,98,8 80,128,12 70,158,10 58,184,2', 2),
    limb('96,54,10 96,64,30 97,76,29 96,90,22 96,96,30', 2, [96, 78, 20]),
    limb('82,63,10 68,78,9 70,96,8 88,102,6', 3), limb('110,63,10 126,76,9 140,74,8 152,66,6', 3),
    blob('86,34 92,22 104,20 112,30 114,40 108,50 98,53 89,46', 2),
    blob('84,38! 82,24 90,12 104,9 114,18 116,30! 104,24 94,30', 3, [99, 18, 14]), disc(84, 18, 8, 2),
    limb('152,132,2 151,90,3 154,54,3 160,22,2', 1),
    ...[0, 1, 2, 3].flatMap((i) => [limb(`${155 + i * 1.6},${58 - i * 11},2 ${145 + i * 1.6},${51 - i * 11},7 ${142 + i * 1.6},${40 - i * 11},1`, 2), limb(`${156 + i * 1.6},${58 - i * 11},2 ${167 + i * 1.6},${53 - i * 11},7 ${172 + i * 1.6},${43 - i * 11},1`, 2)]),
    limb('152,110,2 164,100,8 176,100,1', 1), limb('88,58,3 97,66,4 106,58,3', 3),
  ],
  eyes: [[106, 36, 1.7]],
}
const tula: Art = {
  parts: [
    ...both(limb('34,58,2 20,96,2 12,128,2', 0), limb('34,58,2 48,96,2 56,128,2', 0), limb('34,58,1.500 34,96,1.500 34,128,1.500', 0)),
    ...both(limb('98,44,12 72,38,10 52,46,9 34,44,7 24,34,5 30,26,1', 1), disc(34, 55, 6, 2)),
    ...both(blob('6,126! 62,126! 58,142 46,153 34,156 22,153 10,142', 2, [34, 126, 30]), limb('34,154,6 34,162,8 34,170,1', 1)),
    ...both(limb('34,126,6 22,118,9 14,108,1', 1), limb('34,126,6 46,118,9 54,108,1', 1), limb('34,126,9 34,114,11 34,100,1', 2)),
    limb('100,30,12 100,60,9 100,90,13 100,120,9 100,150,14', 1), disc(100, 92, 11, 2, [100, 92, 11]),
    ...both(limb('100,166,12 84,160,12 70,162,1', 1), limb('100,174,14 78,170,14 58,176,1', 2)),
    blob('66,188! 72,176 100,170 128,176 134,188!', 3, [100, 190, 32]),
    fringe(100, 42, 11, 18, 10, 2), disc(100, 42, 10, 3, [100, 42, 10]), blob('100,2! 108,16 104,26 96,26 92,16', 3),
  ],
  eyes: [],
}
const vrishchika: Art = {
  parts: [
    ...both(limb('84,90,8 62,84,7 48,94,6 40,112,1', 0), limb('84,102,8 60,102,7 46,114,6 40,134,1', 0), limb('86,114,8 66,120,7 54,134,6 52,154,1', 0)).map((p) => ({ ...p, outline: p.outline.map(([x, y]): Point => [x - 14, y]) })),
    ...both(limb('88,72,10 70,66,10 56,52,11', 1), blob('60,58 46,50 40,34 46,14! 52,28 58,34 64,24 64,10! 76,26 76,44 70,56', 2, [59, 44, 18])).map((p) => ({ ...p, outline: p.outline.map(([x, y]): Point => [x - 14, y]), ...(p.lace ? { lace: [p.lace[0] - 14, p.lace[1], p.lace[2]] as Lace } : {}) })),
    ...([[110, 132, 25], [124, 144, 23], [141, 149, 22], [158, 144, 21], [170, 130, 20], [174, 112, 18], [170, 95, 17]] as const).map(([x, y, w], i) => disc(x - 6, y, w / 2, i % 2 ? 2 : 1, [x - 6, y, w / 2])),
    limb('162,90,14 156,74,17 144,66,11 130,70,1', 3),
    blob('86,108 104,112 110,126 102,140 88,140 74,132 70,118', 1), blob('86,92 108,98 111,112 100,124 86,126 71,122 62,110 66,97', 2, [86, 108, 24]),
    blob('86,60 102,64 112,78 111,94 100,106 86,109 72,106 61,94 60,78 70,64', 3, [86, 84, 25]),
  ],
  eyes: [[80, 68, 2], [92, 68, 2]],
}
const dhanu: Art = {
  parts: [
    limb('26,100,9 12,108,14 10,132,12 18,154,1', 0),
    limb('54,122,22 64,142,12 58,158,8 64,176,8', 0), hoof(65, 185, 0), limb('106,120,18 126,130,12 136,146,8 130,160,7', 0), hoof(130, 168, 0),
    blob('22,108 32,94 54,90 80,94 100,88 116,92 118,112 106,126 82,126 60,122 40,128 26,120', 1, [66, 104, 36]),
    limb('38,112,30 42,130,20 32,148,11 38,164,8 36,178,8', 3, [38, 114, 20]), hoof(37), limb('108,110,22 112,134,13 108,156,8 110,178,8', 3), hoof(111),
    limb('106,110,30 107,90,24 108,72,30 108,58,28 108,50,10', 2, [108, 74, 22]),
    limb('96,58,10 80,60,9 70,48,8 84,42,6', 3),
    blob('98,32 104,22 116,22 122,32 122,42 116,50 106,50 99,44', 2), limb('100,34,8 90,40,9 84,54,8 74,62,1', 1), blob('97,30! 100,16 110,6! 118,14 123,28! 110,23', 3),
    limb('118,58,10 136,54,8 158,46,6', 3),
    limb('142,-1,1 156,8,5 160,26,7 164,46,8 178,60,7 184,78,5 178,92,1', 2), limb('142,0,1.300 84,43,1.300 178,92,1.300', 1),
    limb('70,46,2 120,44,2 180,40,2', 3), blob('178,33! 197,39! 179,47! 183,40!', 3), limb('100,64,3 108,72,4 118,64,3', 3),
  ],
  eyes: [[115, 34, 1.7]],
}
const makara: Art = {
  parts: [
    limb('128,112,24 146,120,14 160,136,9 152,152,8', 0), hoof(152, 160, 0),
    limb('72,120,44 56,146,38 72,170,30 104,174,24 124,158,18 116,142,13 100,146,8', 1, [66, 146, 30]),
    blob('98,150! 92,132 100,116! 104,130 118,126! 112,140 108,150', 2),
    blob('54,112 64,92 88,80 112,78 134,84 142,102 130,122 104,130 78,136 58,132', 1, [92, 104, 34]),
    limb('60,104,4 46,92,14 40,74,1', 0), limb('54,122,4 36,118,14 26,102,1', 0), limb('50,140,4 32,142,14 20,130,1', 0),
    limb('124,104,34 132,82,30 138,60,22 144,46,18', 2, [130, 92, 24]),
    limb('126,110,26 132,136,15 128,158,9 134,178,9', 3, [126, 112, 18]), hoof(135),
    blob('134,38 146,28 160,32 170,46 182,56 182,65 172,68 158,62 144,58 135,50', 2),
    limb('168,64,5 166,76,8 160,90,1', 2), limb('142,42,4 128,42,10 118,50,1', 3),
    limb('148,32,10 140,18,9 122,10,7 104,14,1', 1), limb('154,30,10 150,12,9 134,1,7 116,1,1', 3),
  ],
  eyes: [[158, 45, 2.2]],
}
const kumbha: Art = {
  parts: [
    limb('142,66,16 160,78,16 168,102,14 160,126,14 168,150,14 158,184,1', 0), limb('138,72,12 148,92,13 146,118,12 138,142,12 144,164,11 134,188,1', 1), limb('148,64,10 172,68,10 184,90,9 182,118,9 190,146,1', 1),
    blob('38,72 58,48 86,46 110,60 116,86 106,116 82,136 52,134 30,114 28,90', 1, [72, 92, 46]),
    limb('32,96,12 48,72,12 76,58,12 108,62,10', 2), limb('40,122,10 66,120,11 94,104,11 114,80,8', 2),
    limb('104,52,30 118,46,24 130,42,30', 2), limb('116,24,8 134,34,10 146,52,10 150,66,8', 3),
    limb('38,122,24 28,136,20 22,146,30', 1), limb('10,134,7 22,146,9 38,156,7', 3),
    limb('88,46,6 80,28,7 96,18,7 116,28,5', 0),
    ...([[122, 176, 8], [176, 172, 6], [106, 158, 5]] as const).map(([x, y, r]) => blob(`${x},${y - r * 1.8}! ${x + r},${y + r * 0.2} ${x},${y + r} ${x - r},${y + r * 0.2}`, 2)),
    fringe(72, 94, 9, 17, 8, 3),
  ],
  eyes: [],
}
const fish = [
  limb('46,64,20 30,52,16 14,30,1', 0), limb('44,66,20 26,74,16 6,82,1', 0),
  blob('78,44! 84,22 108,12 134,20! 126,34 120,40', 0, [100, 40, 30]), blob('88,84! 96,100 112,104! 112,92 110,82', 0),
  blob('36,64 58,46 90,34 126,36 156,50 172,66! 158,78 130,88 94,88 60,78', 1, [92, 62, 40]),
  blob('128,37 154,48 172,65! 158,78 132,87 142,64', 2), limb('120,66,4 104,74,16 88,76,1', 3), limb('160,72,2 152,70,3 150,66,1', 3),
]
const meena: Art = { parts: [...fish, ...fish.map(turned)], eyes: [[153, 58, 2.8], [47, 142, 2.8]] }

export const RASHI_ART: Art[] = [mesha, vrishabha, mithuna, karka, simha, kanya, tula, vrishchika, dhanu, makara, kumbha, meena]
  .map((a) => ({ ...a, parts: a.parts.map((p, i) => ({ p, i })).sort((x, y) => x.p.layer - y.p.layer || x.i - y.i).map(({ p }) => p) }))

export const pathOf = (outline: Point[]) => `M${outline.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`
/** Lines of a mandala: petals in rings around the middle. */
export function mandala([x, y, r]: Lace): string {
  const at = (radius: number, a: number) => `${(x + radius * Math.cos(a)).toFixed(1)} ${(y + radius * Math.sin(a)).toFixed(1)}`
  const ring = (radius: number) => `M${at(radius, 0)}A${radius} ${radius} 0 1 1 ${at(radius, Math.PI)}A${radius} ${radius} 0 1 1 ${at(radius, 0)}`
  const petals = (from: number, to: number, n: number, shift: number) => Array.from({ length: n }, (_, i) => {
    const a = ((i + shift) * 2 * Math.PI) / n, w = (Math.PI / n) * 0.92, mid = from + (to - from) * 0.55
    return `M${at(from, a - w)}Q${at(mid + (to - from) * 0.2, a - w)} ${at(to, a)}Q${at(mid + (to - from) * 0.2, a + w)} ${at(from, a + w)}`
  }).join('')
  const n = r > 26 ? 14 : 10
  return [ring(r * 0.14), petals(r * 0.16, r * 0.42, 8, 0), ring(r * 0.46), petals(r * 0.48, r * 0.74, n, 0), petals(r * 0.5, r * 0.62, n, 0), ring(r * 0.78), petals(r * 0.8, r, n, 0.5)].join('')
}

export interface Layer { d: string; layer: number; fine: boolean; lace: string | null }
/** Ready paths, made once. */
export const RASHI_PATHS: Layer[][] = RASHI_ART.map((a) => a.parts.map((p) => ({ d: pathOf(p.outline), layer: p.layer, fine: !!p.fine, lace: p.lace ? mandala(p.lace) : null })))
/** Top and bottom colour of each layer: deep space at the back, lit at the front. */
export const LAYER_COLOURS: [string, string][] = [['#0f6a9c', '#6a3aa8'], ['#35c4f0', '#3560dc'], ['#4fd6ff', '#7f62f4'], ['#9ceaff', '#ff8a4c']]
export const EDGE = '#071321'

/** Paints a figure into a 200 by 200 area. */
export function paintRashi(g: CanvasRenderingContext2D, sign: number, lace = true) {
  const fills = LAYER_COLOURS.map(([a, b]) => { const f = g.createLinearGradient(60, 0, 120, 200); f.addColorStop(0, a); f.addColorStop(1, b); return f })
  g.lineJoin = 'round'
  for (const p of RASHI_PATHS[sign]!) {
    const path = new Path2D(p.d)
    g.fillStyle = fills[p.layer]!
    g.fill(path)
    if (lace && p.lace) { g.save(); g.clip(path); g.strokeStyle = 'rgb(230 251 255 / 0.85)'; g.lineWidth = 1.1; g.stroke(new Path2D(p.lace)); g.restore() }
    if (!p.fine) { g.strokeStyle = EDGE; g.lineWidth = 2.6; g.stroke(path) }
  }
  g.fillStyle = EDGE
  for (const [x, y, r] of RASHI_ART[sign]!.eyes) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill() }
}
