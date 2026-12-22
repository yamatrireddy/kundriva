export const DAY_MS = 86_400_000
const RAD = Math.PI / 180

export const sin = (d: number) => Math.sin(d * RAD)
export const cos = (d: number) => Math.cos(d * RAD)
export const tan = (d: number) => Math.tan(d * RAD)
export const asin = (x: number) => Math.asin(Math.max(-1, Math.min(1, x))) / RAD
export const atan2 = (y: number, x: number) => Math.atan2(y, x) / RAD

/** Normalise to [0, 360). */
export function norm360(d: number): number {
  const r = d % 360
  const n = r < 0 ? r + 360 : r
  return n >= 360 ? 0 : n
}

/** Normalise to [-180, 180). */
export const norm180 = (d: number) => norm360(d + 180) - 180

/** Positive modulo for integers. */
export const mod = (n: number, m: number) => ((n % m) + m) % m

export const signOf = (lon: number) => Math.floor(norm360(lon) / 30)

/** Degrees as d°mm′ss″, truncated (never rounds up into the next sign). */
export function formatDms(deg: number): string {
  const total = Math.floor(deg * 3600 + 1e-6)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(total / 3600))}°${p(Math.floor(total / 60) % 60)}′${p(total % 60)}″`
}

/**
 * First time at or after `t0` when a steadily increasing angle reaches `target`.
 * `rate` is the mean motion in degrees per day.
 */
export function nextCrossing(f: (ms: number) => number, t0: number, target: number, rate: number): number {
  return refine(f, t0 + (norm360(target - f(t0)) / rate) * DAY_MS, target, rate)
}

/** Last time at or before `t0` when a steadily increasing angle reached `target`. */
export function prevCrossing(f: (ms: number) => number, t0: number, target: number, rate: number): number {
  return refine(f, t0 - (norm360(f(t0) - target) / rate) * DAY_MS, target, rate)
}

function refine(f: (ms: number) => number, start: number, target: number, rate: number): number {
  let t = start
  for (let i = 0; i < 40; i++) {
    const err = norm180(target - f(t))
    t += (err / rate) * DAY_MS
    if (Math.abs(err) < 1e-7) break
  }
  return t
}
