import { expect, it } from 'vitest'
import { BODIES, placeOf } from '../../src/renderer/src/lib/cosmos'

it('keeps Rahu and Ketu opposite each other and moving backwards', () => {
  const [rahu, ketu] = BODIES.filter((b) => b.look === 'node')
  for (const t of [0, 33, 400]) {
    const [a, b] = [placeOf(rahu!, t), placeOf(ketu!, t)]
    expect(a.x + b.x).toBeCloseTo(0)
    expect(a.y + b.y).toBeCloseTo(0)
  }
  expect(BODIES.filter((b) => b.turn < 0)).toEqual([rahu, ketu])
})
