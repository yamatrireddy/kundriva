import { describe, expect, it } from 'vitest'
import { currentPosition, parsePosition } from '../../src/main/services/location'

describe('current location', () => {
  it('reads only a plain pair of coordinates', () => {
    expect(parsePosition(' 17.385,78.4867\r\n')).toEqual({ latitude: 17.385, longitude: 78.4867 })
    for (const t of ['', 'unknown', 'denied', '91,0', '0,181', '17,38,78', 'NaN,NaN']) expect(parsePosition(t)).toBeNull()
  })
  it('can be fixed or switched off', async () => {
    expect(await currentPosition('-33.8,151.2')).toEqual({ latitude: -33.8, longitude: 151.2 })
    await expect(currentPosition('off')).rejects.toThrow(/switched off/)
  })
})
