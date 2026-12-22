import { DAY_MS } from './math'

export const J2000 = 2451545.0
export const toJd = (ms: number) => ms / DAY_MS + 2440587.5
export const fromJd = (jd: number) => (jd - 2440587.5) * DAY_MS

/** Delta T (TT - UT) in seconds: Espenak & Meeus polynomials, 1800-2150. */
export function deltaT(ms: number): number {
  const y = 2000 + (toJd(ms) - J2000) / 365.25
  const poly = (t: number, c: number[]) => c.reduceRight((acc, k) => acc * t + k, 0)
  if (y < 1860)
    return poly(y - 1800, [13.72, -0.332447, 0.0068612, 0.0041116, -0.00037436, 0.0000121272, -0.0000001699, 0.000000000875])
  if (y < 1900) return poly(y - 1860, [7.62, 0.5737, -0.251754, 0.01680668, -0.0004473624, 1 / 233174])
  if (y < 1920) return poly(y - 1900, [-2.79, 1.494119, -0.0598939, 0.0061966, -0.000197])
  if (y < 1941) return poly(y - 1920, [21.2, 0.84493, -0.0761, 0.0020936])
  if (y < 1961) return poly(y - 1950, [29.07, 0.407, -1 / 233, 1 / 2547])
  if (y < 1986) return poly(y - 1975, [45.45, 1.067, -1 / 260, -1 / 718])
  if (y < 2005) return poly(y - 2000, [63.86, 0.3345, -0.060374, 0.0017275, 0.000651814, 0.00002373599])
  if (y < 2050) return poly(y - 2000, [62.92, 0.32217, 0.005589])
  return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y)
}

/** Julian centuries of Terrestrial Time since J2000. */
export const centuriesTT = (ms: number) => (toJd(ms) + deltaT(ms) / 86400 - J2000) / 36525

export interface LocalParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  /** 0 = Sunday */
  weekday: number
}

const formatters = new Map<string, Intl.DateTimeFormat>()
const FIXED = /^([+-])(\d{2}):(\d{2})$/

function fixedOffset(tz: string): number | null {
  const m = FIXED.exec(tz)
  if (!m) return null
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60_000
}

export function isValidTimezone(tz: string): boolean {
  const m = FIXED.exec(tz)
  if (m) return Number(m[2]) <= 15 && Number(m[3]) < 60
  if (!/^[A-Za-z]/.test(tz)) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/** UTC offset in ms. `tz` is an IANA zone name or a fixed offset such as "+05:30". */
export function tzOffset(ms: number, tz: string): number {
  const fixed = fixedOffset(tz)
  if (fixed !== null) return fixed
  let f = formatters.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    })
    formatters.set(tz, f)
  }
  const whole = Math.floor(ms / 1000) * 1000
  const p: Record<string, number> = {}
  for (const part of f.formatToParts(whole)) p[part.type] = Number(part.value)
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!) - whole
}

export function toLocal(ms: number, tz: string): LocalParts {
  const d = new Date(ms + tzOffset(ms, tz))
  return {
    year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
    hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds(), weekday: d.getUTCDay(),
  }
}

export interface ResolvedTime {
  ms: number
  offsetMinutes: number
  /** "ambiguous": the clock showed this time twice. "nonexistent": the clock skipped it. */
  status: 'ok' | 'ambiguous' | 'nonexistent'
}

/** Resolve a wall-clock time to an instant, reporting daylight-saving edge cases. */
export function localToUtc(date: string, time: string, tz: string): ResolvedTime {
  const [y, mo, d] = date.split('-').map(Number) as [number, number, number]
  const [h, mi, s = 0] = time.split(':').map(Number) as [number, number, number?]
  const wall = Date.UTC(y, mo - 1, d, h, mi, s)
  const offsets = [...new Set([tzOffset(wall - DAY_MS, tz), tzOffset(wall + DAY_MS, tz), tzOffset(wall, tz)])]
  const valid = offsets.map((o) => wall - o).filter((ms) => ms + tzOffset(ms, tz) === wall).sort((a, b) => a - b)
  const first = valid[0]
  if (first !== undefined)
    return { ms: first, offsetMinutes: (wall - first) / 60_000, status: valid.length > 1 ? 'ambiguous' : 'ok' }
  const before = tzOffset(wall - DAY_MS, tz)
  return { ms: wall - before, offsetMinutes: before / 60_000, status: 'nonexistent' }
}

const p2 = (n: number) => String(n).padStart(2, '0')
export const formatDate = (ms: number, tz: string) => {
  const l = toLocal(ms, tz)
  return `${l.year}-${p2(l.month)}-${p2(l.day)}`
}
export const formatTime = (ms: number, tz: string, seconds = false) => {
  const l = toLocal(ms, tz)
  return `${p2(l.hour)}:${p2(l.minute)}${seconds ? `:${p2(l.second)}` : ''}`
}
export const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)
