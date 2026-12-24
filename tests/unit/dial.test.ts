import { describe, expect, it } from 'vitest'
import { degreeIn, lanesFor } from '../../src/renderer/src/components/SkyDial'

describe('sky dial', () => {
  it('separates planets that stand together, also across 0 degrees', () => {
    expect(lanesFor([359, 1, 180])).toEqual([0, 1, 0])
    expect(new Set(lanesFor([100, 102, 104])).size).toBe(3)
  })
  it('names the sign and whole degree', () => {
    expect(degreeIn(0)).toBe('Mesha 0°')
    expect(degreeIn(359.99)).toBe('Meena 29°')
  })
})
