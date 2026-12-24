import { describe, expect, it } from 'vitest'
import { cast } from '@/lib/rashiSculpture'
import type { Skin } from '@/lib/sculpt'

/** Every edge of a closed skin belongs to an even number of triangles. */
function openEdges({ index, position }: Skin) {
  const n = position.length / 3, seen = new Map<number, number>()
  for (let i = 0; i < index.length; i += 3) for (let e = 0; e < 3; e++) {
    const a = index[i + e]!, b = index[i + ((e + 1) % 3)]!, key = Math.min(a, b) * n + Math.max(a, b)
    seen.set(key, (seen.get(key) ?? 0) + 1)
  }
  return [...seen.values()].filter((c) => c % 2).length
}

describe('rashi sculptures', () => {
  // A coarser grid than the app uses keeps this quick. The finer faces and hands overlap the rest, so they are left out of the check for holes.
  it.each(Array.from({ length: 12 }, (_, i) => i))('sign %i is a closed figure that fits the stage', (sign) => {
    const c = cast(sign, 2, false)
    for (const skin of [c.body, c.gold]) {
      expect(skin.index.length).toBeGreaterThan(300)
      expect(skin.position.every(Number.isFinite) && skin.normal.every(Number.isFinite) && skin.colour.every(Number.isFinite) && skin.flow.every(Number.isFinite) && skin.surface.every(Number.isFinite)).toBe(true)
      expect(openEdges(skin)).toBe(0)
      for (let i = 0; i < skin.position.length; i += 3) {
        expect(Math.abs(skin.position[i]! - 100)).toBeLessThan(110)
        expect(Math.abs(skin.position[i + 1]! - 100)).toBeLessThan(110)
      }
    }
  }, 20_000)
})
