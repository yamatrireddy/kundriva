/** Offline place search over a compact text list. Reading the file is left to the caller. */
export interface Country { code: string; name: string }
export interface FoundPlace { name: string; region: string; country: string; placeName: string; latitude: number; longitude: number; timezone: string }

interface Entry { name: string; main: string; keys: string; lat: number; lon: number; country: number; region: number; zone: number; weight: number }
export interface PlaceIndex { countries: Country[]; countryKeys: string[]; codes: string[]; regions: string[]; regionKeys: string[]; zones: string[]; entries: Entry[] }

/** Lower case without Latin accents or punctuation. Indic vowel signs are kept. */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f'’`.]/g, '').normalize('NFC').toLowerCase().replace(/[-()\s]+/g, ' ').trim()
const ALIASES: Record<string, string> = { GB: 'uk\nengland\nscotland\nwales\ngreat britain', AE: 'uae', US: 'america' }

export function parsePlaces(text: string): PlaceIndex {
  const lines = text.split('\n')
  const raw = lines[0]!.split('\t').map((c) => c.split('|') as [string, string, string])
  const regions = lines[1]!.split('\t')
  const zones = lines[2]!.split('\t')
  const entries: Entry[] = []
  for (let i = 3; i < lines.length; i++) {
    const [name, other, lat, lon, country, region, zone, population] = lines[i]!.split('\t') as [string, string, string, string, string, string, string, string]
    const main = fold(name)
    entries.push({ name, main, keys: `\n${main}\n${other ? `${other.split('|').map(fold).join('\n')}\n` : ''}`, lat: +lat, lon: +lon, country: +country, region: +region, zone: +zone, weight: Math.log10(+population + 10) })
  }
  return {
    entries, regions, zones, regionKeys: regions.map((r) => `\n${fold(r)}`), codes: raw.map((c) => c[0]),
    countries: raw.map(([code, name]) => ({ code, name })),
    countryKeys: raw.map(([code, name, iso3]) => `\n${[name, code, iso3].map(fold).join('\n')}\n${ALIASES[code] ?? ''}`),
  }
}

/** How well a place answers the text, before its size is counted. Null when it does not. */
function fit(e: Entry, q: string): number | null {
  if (e.main === q) return 2.5
  const at = e.keys.indexOf(`\n${q}`)
  if (at < 0) return e.keys.includes(` ${q}`) ? 0 : null
  if (e.keys[at + 1 + q.length] === '\n' || e.keys.includes(`\n${q}\n`)) return 1.5
  return at === 0 ? 1 : 0.2
}

function find(ix: PlaceIndex, q: string, within: string[], country: number, limit: number): Entry[] {
  const best: { e: Entry; score: number }[] = []
  for (const e of ix.entries) {
    if (country >= 0 && e.country !== country) continue
    const f = fit(e, q)
    if (f === null) continue
    const score = f + e.weight
    if (best.length === limit && score <= best[limit - 1]!.score) continue
    if (!within.every((w) => ix.countryKeys[e.country]!.includes(`\n${w}`) || ix.regionKeys[e.region]!.includes(`\n${w}`))) continue
    let i = best.length
    while (i > 0 && best[i - 1]!.score < score) i--
    best.splice(i, 0, { e, score })
    if (best.length > limit) best.pop()
  }
  return best.map((b) => b.e)
}

/** Accepts "Pune", "Poona", "Pune, India" or "pune maharashtra". */
export function searchPlaces(ix: PlaceIndex, query: string, countryCode?: string, limit = 8): FoundPlace[] {
  const [q = '', ...within] = query.split(',').map(fold).filter(Boolean)
  const country = countryCode ? ix.codes.indexOf(countryCode) : -1
  if (q.length < 2 || (countryCode && country < 0)) return []
  let found = find(ix, q, within, country, limit)
  const words = q.split(' ')
  for (let n = words.length - 1; n > 0 && !found.length; n--) found = find(ix, words.slice(0, n).join(' '), [words.slice(n).join(' '), ...within], country, limit)
  return found.map((e) => describe(ix, e))
}

function describe(ix: PlaceIndex, e: Entry): FoundPlace {
  const c = ix.countries[e.country]!.name
  const region = ix.regions[e.region]!
  const parts = [e.name, region, c].filter((x, i, all) => x && all.indexOf(x) === i)
  return { name: e.name, region, country: c, placeName: parts.join(', ').slice(0, 120), latitude: e.lat, longitude: e.lon, timezone: ix.zones[e.zone]! }
}

const RAD = Math.PI / 180
/** The listed place closest to a position, or null when none is within `limitKm`. */
export function nearestPlace(ix: PlaceIndex, latitude: number, longitude: number, limitKm = 100): FoundPlace | null {
  let best: Entry | null = null
  let least = Math.sin((limitKm / 6371) / 2) ** 2
  for (const e of ix.entries) {
    const h = Math.sin(((e.lat - latitude) * RAD) / 2) ** 2 + Math.cos(latitude * RAD) * Math.cos(e.lat * RAD) * Math.sin(((e.lon - longitude) * RAD) / 2) ** 2
    if (h < least) { least = h; best = e }
  }
  return best && describe(ix, best)
}
