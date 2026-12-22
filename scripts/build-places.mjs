// Turns the GeoNames dump into the compact place list that ships with the app.
// Usage: node scripts/build-places.mjs <folder with cities1000.txt, admin1CodesASCII.txt, countryInfo.txt>
// Source: https://download.geonames.org/export/dump/ (CC BY 4.0). Run by hand, never by the app.
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'

const dir = process.argv[2]
const rows = (f) => readFileSync(join(dir, f), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.replace(/\r$/, '').split('\t'))
const clean = (s) => s.replace(/[\t\n|]/g, ' ').trim()

const countryNames = new Map(rows('countryInfo.txt').map((r) => [r[0], [clean(r[4]), r[1]]]))
const regions = new Map(rows('admin1CodesASCII.txt').map((r) => [r[0], clean(r[1])]))
const GONE = new Set(['PPLH', 'PPLQ', 'PPLW', 'PPLCH'])
// Former and local spellings: Latin letters plus the scripts of South Asia.
const KEEP = /^[\p{Script=Latin}\p{M}\s'’.()-]+$|^[\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}\p{Script=Arabic}\s\u200c\u200d]+$/u
const SOUTH_ASIA = new Set(['IN', 'PK', 'BD', 'NP', 'LK', 'BT', 'MV'])

const places = rows('cities1000.txt').filter((r) => !GONE.has(r[7]) && countryNames.has(r[8]) && r[17]).map((r) => {
  const [, name, ascii, alt, lat, lon] = r
  const population = Number(r[14]) || 0
  const other = new Set([ascii])
  if (SOUTH_ASIA.has(r[8]) || population >= 100_000) for (const a of alt.split(',')) if (a.length > 2 && KEEP.test(a)) other.add(clean(a))
  other.delete(name)
  return { name: clean(name), other: [...other].filter(Boolean).join('|'), lat: Number(lat).toFixed(4), lon: Number(lon).toFixed(4), country: r[8], region: regions.get(`${r[8]}.${r[10]}`) ?? '', zone: r[17], population }
}).sort((a, b) => (a.country < b.country ? -1 : a.country > b.country ? 1 : a.region < b.region ? -1 : a.region > b.region ? 1 : a.name < b.name ? -1 : 1))

const table = () => { const m = new Map(); return { m, id: (v) => m.get(v) ?? (m.set(v, m.size), m.size - 1) } }
const [cs, rs, zs] = [table(), table(), table()]
const body = places.map((p) => [p.name, p.other, p.lat, p.lon, cs.id(p.country), rs.id(p.region), zs.id(p.zone), p.population].join('\t'))
const head = [[...cs.m.keys()].map((c) => [c, ...countryNames.get(c)].join('|')), [...rs.m.keys()], [...zs.m.keys()]].map((l) => l.join('\t'))
const text = [...head, ...body].join('\n')
const out = brotliCompressSync(text, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 24, [constants.BROTLI_PARAM_SIZE_HINT]: text.length } })
writeFileSync(resolve(import.meta.dirname, '../resources/places.tsv.br'), out)
console.log(`${places.length} places, ${cs.m.size} countries, ${zs.m.size} zones, ${(text.length / 1e6).toFixed(1)} MB text, ${(out.length / 1e6).toFixed(1)} MB packed`)
