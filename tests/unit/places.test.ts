import { readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { isValidTimezone } from '@engine/astro/time'
import { parsePlaces, searchPlaces } from '@engine/places'

const ix = parsePlaces(brotliDecompressSync(readFileSync('resources/places.tsv.br')).toString('utf8'))
const first = (q: string, c?: string) => searchPlaces(ix, q, c)[0]?.placeName

describe('offline places', () => {
  it('holds usable coordinates and time zones for the whole world', () => {
    expect(ix.entries.length).toBeGreaterThan(150_000)
    expect(ix.countries.length).toBeGreaterThan(230)
    expect(ix.zones.filter((z) => !isValidTimezone(z))).toEqual([])
    expect(ix.entries.filter((e) => !(Math.abs(e.lat) <= 90 && Math.abs(e.lon) <= 180) || !ix.regions.hasOwnProperty(e.region) || !ix.zones[e.zone] || !ix.countries[e.country])).toEqual([])
  })
  // Reference values are independent of GeoNames.
  it.each([
    ['Pune', 18.52, 73.86, 'Asia/Kolkata'], ['London, UK', 51.51, -0.13, 'Europe/London'], ['New York', 40.71, -74.01, 'America/New_York'],
    ['Sydney', -33.87, 151.21, 'Australia/Sydney'], ['Kathmandu', 27.72, 85.32, 'Asia/Kathmandu'], ['Sao Paulo', -23.55, -46.63, 'America/Sao_Paulo'],
  ])('finds %s', (q, lat, lon, zone) => {
    const p = searchPlaces(ix, q)[0]!
    expect(Math.abs(p.latitude - lat)).toBeLessThan(0.05)
    expect(Math.abs(p.longitude - lon)).toBeLessThan(0.05)
    expect(p.timezone).toBe(zone)
  })
  it('understands former names, local scripts, accents, partial and combined text', () => {
    expect(first('Poona')).toBe('Pune, Maharashtra, India')
    expect(first('Bombay')).toBe('Mumbai, Maharashtra, India')
    expect(first('पुणे')).toBe('Pune, Maharashtra, India')
    expect(first('హైదరాబాద', 'IN')).toBe('Hyderabad, Telangana, India')
    expect(first('zurich')).toMatch(/^Zürich/)
    expect(first('benga')).toMatch(/^Bengaluru/)
    expect(first('pune maharashtra')).toBe('Pune, Maharashtra, India')
    expect(first('Singapore')).toBe('Singapore')
  })
  it('keeps same-named places apart by country', () => {
    expect(first('Hyderabad', 'PK')).toMatch(/Pakistan$/)
    expect(first('Hyderabad', 'IN')).toMatch(/India$/)
    expect(first('Hyderabad, Pakistan')).toMatch(/Pakistan$/)
  })
  it('returns nothing for noise', () => {
    for (const q of ['', 'a', ',', 'qqzzxx']) expect(searchPlaces(ix, q)).toEqual([])
    expect(searchPlaces(ix, 'Pune', 'ZZ')).toEqual([])
  })
  it('answers fast enough to search while typing', () => {
    const t = performance.now()
    for (const q of ['pu', 'san', 'xyzzy plugh']) searchPlaces(ix, q)
    expect((performance.now() - t) / 3).toBeLessThan(250)
  })
})
