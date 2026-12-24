import { describe, expect, it } from 'vitest'
import { chartDrawing, houseShapes } from '../../packages/engine/src/report/chartGeometry'
import { LAYER_COLOURS, RASHI_ART, RASHI_PATHS } from '../../src/renderer/src/lib/rashiArt'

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
    expect(RASHI_ART).toHaveLength(12)
    for (const a of RASHI_ART) for (const p of a.parts) {
      expect(LAYER_COLOURS[p.layer]).toBeDefined()
      expect(p.outline.length).toBeGreaterThan(2)
      // Everything stays in the 200 by 200 box, apart from a little room at the edge.
      for (const [x, y] of p.outline) { expect(x).toBeGreaterThan(-6); expect(x).toBeLessThan(206); expect(y).toBeGreaterThan(-6); expect(y).toBeLessThan(206) }
    }
    expect(RASHI_PATHS.flat().some((p) => /NaN|undefined/.test(p.d + (p.lace ?? '')))).toBe(false)
  })
})
