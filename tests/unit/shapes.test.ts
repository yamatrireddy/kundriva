import { describe, expect, it } from 'vitest'
import { chartDrawing, houseShapes } from '../../packages/engine/src/report/chartGeometry'
import { RASHI_FIGURES } from '../../src/renderer/src/lib/rashi'

type P = [number, number]
const area = (c: P[]) => Math.abs(c.reduce((a, [x, y], i) => { const [u, v] = c[(i + 1) % c.length]!; return a + x * v - u * y }, 0)) / 2
const inside = (c: P[], [px, py]: P) => c.reduce((odd, [x, y], i) => { const [u, v] = c[(i + 1) % c.length]!; return y > py !== v > py && px < ((u - x) * (py - y)) / (v - y) + x ? !odd : odd }, false)

describe('house shapes of the 3D model', () => {
  it.each(['north', 'south'] as const)('hold every sign number and graha of the %s chart', (style) => {
    for (let asc = 0; asc < 12; asc++) for (let house = 1; house <= 12; house++) {
      const d = chartDrawing(style, asc, [{ graha: 'Sun', house }, { graha: 'Moon', house }])
      const s = houseShapes(style, asc)[house - 1]!
      for (const l of d.labels.filter((x) => x.graha)) expect(inside(s.corners, [l.x, l.y])).toBe(true)
      expect(inside(s.corners, s.centre)).toBe(true)
      const sign = d.labels.find((l) => l.kind === 'sign' && l.text === String(s.sign + 1))!
      expect(inside(s.corners, [sign.x, sign.y])).toBe(true)
    }
  })
  it('fill the chart without gaps', () => {
    expect(houseShapes('north', 0).reduce((a, s) => a + area(s.corners), 0)).toBe(160_000)
    expect(houseShapes('south', 0).reduce((a, s) => a + area(s.corners), 0)).toBe(120_000)
  })
  it('have a figure for every rashi', () => {
    expect(RASHI_FIGURES).toHaveLength(12)
    expect(RASHI_FIGURES.every((f) => f.d || f.half)).toBe(true)
  })
})
