/**
 * Turns soft solids into one smooth skin. A solid is a distance function; near solids melt into each other like clay.
 * Space is that of the drawings: 200 units wide and high, here with y upwards and z towards the viewer.
 */
export interface Solid {
  /** Distance to the surface, negative inside. It may be too small, never far too large. */
  d: (x: number, y: number, z: number) => number
  /** A ball around the solid. */
  c: [number, number, number]
  r: number
  /** How widely it melts into what stands before it. */
  k: number
  colour: number
  /** Carves into what stands before it instead of adding to it. */
  cut?: boolean
  /** The way hair or cloth runs here. */
  along?: (x: number, y: number, z: number) => [number, number, number]
}
/** What a colour number stands for: tint, how much combed grain shows, roughness and the usual run of the grain. */
export interface Finish { tint: [number, number, number]; grain: number; rough: number; along: [number, number, number] }
export interface Skin { position: Float32Array; normal: Float32Array; colour: Float32Array; flow: Float32Array; surface: Float32Array; index: Uint32Array }

/** Smooth line through "x,y,z,r" points, with y downwards as in the drawings. */
export function line(s: string, steps = 6): number[][] {
  const p = s.trim().split(/\s+/).map((t) => { const [x, y, z, r] = t.split(',').map(Number) as [number, number, number, number]; return [x, 200 - y, z, r] })
  const out: number[][] = []
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)]!, b = p[i]!, c = p[i + 1]!, e = p[Math.min(p.length - 1, i + 2)]!
    for (let n = 0; n < steps; n++) {
      const t = n / steps, t2 = t * t, t3 = t2 * t
      out.push(b.map((v, k) => (2 * t3 - 3 * t2 + 1) * v + ((t3 - 2 * t2 + t) * (c[k]! - a[k]!)) / 2 + (3 * t2 - 2 * t3) * c[k]! + ((t3 - t2) * (e[k]! - v)) / 2))
    }
  }
  out.push(p.at(-1)!)
  return out
}
const bounds = (p: number[][]): { c: [number, number, number]; r: number } => {
  const mid = [0, 1, 2].map((k) => (Math.min(...p.map((q) => q[k]!)) + Math.max(...p.map((q) => q[k]!))) / 2) as [number, number, number]
  return { c: mid, r: Math.max(...p.map((q) => Math.hypot(q[0]! - mid[0], q[1]! - mid[1], q[2]! - mid[2]) + q[3]!)) }
}
/** A limb: round everywhere, as thick as each point says. `flat` below 1 presses it thin sideways, as for a fin. */
export function limb(points: string | number[][], colour = 0, k = 6, flat = 1): Solid {
  const p = typeof points === 'string' ? line(points) : points
  const n = p.length - 1, z0 = p[0]![2]!
  const f = new Float64Array(p.flat())
  // Balls around runs of eight pieces, so that a long horn is not worked out whole for every point.
  const runs = Array.from({ length: Math.ceil(n / 8) }, (_, i) => { const b = bounds(p.slice(i * 8, i * 8 + 9)); return [...b.c, b.r] as const })
  return {
    ...bounds(p), k, colour,
    d: (x, y, zz) => {
      const z = flat === 1 ? zz : z0 + (zz - z0) / flat
      let best = 1e9
      for (let i = 0; i < n * 4; i += 4) {
        if (i % 32 === 0) { const b = runs[i / 32]!, u = x - b[0], v = y - b[1], w = z - b[2], far = best + b[3]; if (far <= 0 || u * u + v * v + w * w > far * far) { i += 28; continue } }
        const ax = f[i]!, ay = f[i + 1]!, az = f[i + 2]!, bx = f[i + 4]! - ax, by = f[i + 5]! - ay, bz = f[i + 6]! - az
        const px = x - ax, py = y - ay, pz = z - az
        const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)))
        const u = px - bx * t, v = py - by * t, w = pz - bz * t
        const d = Math.sqrt(u * u + v * v + w * w) - (f[i + 3]! + (f[i + 7]! - f[i + 3]!) * t)
        if (d < best) best = d
      }
      return flat === 1 ? best : best * Math.max(flat, 0.35)
    },
    along: (x, y, z) => {
      let best = 1e9, out: [number, number, number] = [0, 1, 0]
      for (let i = 0; i < n * 4; i += 4) {
        const bx = f[i + 4]! - f[i]!, by = f[i + 5]! - f[i + 1]!, bz = f[i + 6]! - f[i + 2]!, l = Math.hypot(bx, by, bz) || 1
        const d = Math.hypot(x - f[i]! - bx / 2, y - f[i + 1]! - by / 2, z - f[i + 2]! - bz / 2)
        if (d < best) { best = d; out = [bx / l, by / l, bz / l] }
      }
      return out
    },
  }
}
/** An egg with three radii. `turn` tips it in the plane of the drawing, in degrees. */
export function egg(x0: number, y0: number, z0: number, rx: number, ry: number, rz: number, colour = 0, k = 8, turn = 0): Solid {
  const cy = 200 - y0, a = (turn * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a)
  return {
    c: [x0, cy, z0], r: Math.max(rx, ry, rz), k, colour,
    d: (x, y, z) => {
      const u = x - x0, v = y - cy, w = z - z0
      const p = u * co + v * si, q = v * co - u * si
      const e = p / rx, f = q / ry, g = w / rz, k0 = Math.sqrt(e * e + f * f + g * g), e2 = e / rx, f2 = f / ry, g2 = g / rz, k1 = Math.sqrt(e2 * e2 + f2 * f2 + g2 * g2)
      return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
    },
  }
}
/** A turned form around an axis: "y,r" from top to bottom, relative to the middle. Pleats press folds into it, more so towards the end. */
export function turned(x0: number, y0: number, z0: number, profile: string, o: { colour?: number; k?: number; tip?: number; pleats?: number; depth?: number; deep?: number } = {}): Solid {
  const p = line(profile.trim().split(/\s+/).map((t) => { const [y, r] = t.split(',') as [string, string]; return `${r},${Number(y) + 200},0,0` }).join(' '), 5).map((q) => [Math.max(0, q[0]!), q[1]!] as const)
  const f = new Float64Array(p.flat())
  const top = p[0]![1], end = p.at(-1)![1], cy = 200 - y0
  const a = ((o.tip ?? 0) * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a), deep = o.deep ?? 1
  const far = Math.max(...p.map(([r, y]) => Math.hypot(r, y)))
  return {
    c: [x0, cy, z0], r: far + 2, k: o.k ?? 3, colour: o.colour ?? 0,
    d: (x, y, z) => {
      const u = x - x0, v = y - cy, w = (z - z0) / deep
      const s = u * co + v * si, h = v * co - u * si
      let q = Math.sqrt(s * s + w * w)
      if (o.pleats) q += (o.depth ?? 1.5) * Math.max(0, Math.min(1, (top - h) / (top - end))) * (Math.cos(Math.atan2(w, s) * o.pleats) + 0.6 * Math.cos(Math.atan2(w, s) * Math.round(o.pleats * 0.6) + 1.3))
      let best = 1e9, side = 1
      for (let i = 0; i < f.length - 2; i += 2) {
        const ar = f[i]!, ay = f[i + 1]!, dr = f[i + 2]! - ar, dy = f[i + 3]! - ay, qr = q - ar, hy = h - ay
        const t = Math.max(0, Math.min(1, (qr * dr + hy * dy) / (dr * dr + dy * dy || 1)))
        const g = qr - dr * t, e = hy - dy * t, d = g * g + e * e
        if (d < best) { best = d; side = qr * dy - hy * dr <= 0 ? 1 : -1 }
      }
      const wall = Math.sqrt(best) * side * Math.min(1, deep)
      return Math.max(wall, h - top, end - h)
    },
  }
}
/** The same on the other side of the plane in which the figure stands. `step` moves the far end, so that legs do not march in line. */
export const pair = (points: string, colour = 0, k = 6, step = 0): Solid[] => {
  const p = line(points)
  return [limb(p, colour, k), limb(p.map((q, i) => [q[0]! + step * Math.min(1, (i / (p.length - 1)) * 1.4), q[1]!, -q[2]!, q[3]!]), colour, k)]
}
/** The same on the other side of a line x = `about`. */
export const mirrored = (points: string, colour = 0, k = 6, about = 100, flat = 1): Solid[] => {
  const p = line(points)
  return [limb(p, colour, k, flat), limb(p.map((q) => [2 * about - q[0]!, q[1]!, q[2]!, q[3]!]), colour, k, flat)]
}
export const eggs = (x: number, y: number, z: number, rx: number, ry: number, rz: number, colour = 0, k = 6, turn = 0): Solid[] => [egg(x, y, z, rx, ry, rz, colour, k, turn), egg(x, y, -z, rx, ry, rz, colour, k, turn)]

/** Carves with these solids. */
export const carve = (solids: Solid[], k = 1): Solid[] => solids.map((s) => ({ ...s, k, cut: true }))
/** Turns solids around an upright line, in degrees. */
export const posed = (solids: Solid[], x0: number, z0: number, degrees: number): Solid[] => {
  const a = (degrees * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a)
  return solids.map((s) => ({
    ...s, c: [x0 + (s.c[0] - x0) * co + (s.c[2] - z0) * si, s.c[1], z0 + (s.c[2] - z0) * co - (s.c[0] - x0) * si],
    d: (x, y, z) => s.d(x0 + (x - x0) * co - (z - z0) * si, y, z0 + (z - z0) * co + (x - x0) * si),
    ...(s.along ? { along: (x: number, y: number, z: number) => { const [u, v, w] = s.along!(x0 + (x - x0) * co - (z - z0) * si, y, z0 + (z - z0) * co + (x - x0) * si); return [u * co + w * si, v, w * co - u * si] as [number, number, number] } } : {}),
  }))
}

const melt = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - (h * h * k) / 4 }

export type Ball = [x: number, y: number, z: number, r: number]
/** Skin with finer cells inside the given balls (y upwards), where faces and hands are. */
export function skinOf(solids: Solid[], finish: Finish[], cell: number, fine: Ball[] = [], fineCell = 0.45): Skin {
  const inside = (b: Ball, x: number, y: number, z: number, less = 0) => (x - b[0]) ** 2 + (y - b[1]) ** 2 + (z - b[2]) ** 2 < (b[3] - less) ** 2
  const parts = [net(solids, finish, cell, undefined, (x, y, z) => !fine.some((b) => inside(b, x, y, z, cell * 1.5)), (x, y, z) => fine.some((b) => inside(b, x, y, z))),
    ...fine.map((b, i) => net(solids, finish, fineCell, b, (x, y, z) => inside(b, x, y, z) && !fine.slice(0, i).some((o) => inside(o, x, y, z, fineCell))))]
  const join = (key: 'position' | 'normal' | 'colour' | 'flow' | 'surface') => { const out = new Float32Array(parts.reduce((n, p) => n + p[key].length, 0)); let at = 0; for (const p of parts) { out.set(p[key], at); at += p[key].length } return out }
  const index = new Uint32Array(parts.reduce((n, p) => n + p.index.length, 0))
  let at = 0, base = 0
  for (const p of parts) { for (const i of p.index) index[at++] = i + base; base += p.position.length / 3 }
  return { position: join('position'), normal: join('normal'), colour: join('colour'), flow: join('flow'), surface: join('surface'), index }
}
/** Skin of the melted solids, by surface nets on a grid of `cell` units. Only blocks near a solid are looked at. */
function net(all: Solid[], finish: Finish[], cell: number, ball: Ball | undefined, keep: (x: number, y: number, z: number) => boolean, sunk?: (x: number, y: number, z: number) => boolean): Skin {
  const solids = ball ? all.filter((s) => Math.hypot(s.c[0] - ball[0], s.c[1] - ball[1], s.c[2] - ball[2]) < s.r + ball[3] + s.k + 3) : all
  const lo = [0, 1, 2].map((a) => (ball ? ball[a]! - ball[3] : Math.min(...solids.map((s) => s.c[a]! - s.r))) - cell * 2)
  const size = [0, 1, 2].map((a) => Math.ceil(((ball ? ball[a]! + ball[3] : Math.max(...solids.map((s) => s.c[a]! + s.r))) + cell * 2 - lo[a]!) / cell) + 1)
  const [nx, ny, nz] = size as [number, number, number]
  const value = new Float32Array(nx * ny * nz).fill(50)
  const field = (near: Solid[], x: number, y: number, z: number) => {
    let d = 50
    for (const s of near) {
      // A solid whose ball is too far away to change the result is not worked out.
      const far = (s.cut ? -d : d) + s.k + s.r, u = x - s.c[0], v = y - s.c[1], w = z - s.c[2]
      if (far <= 0 || u * u + v * v + w * w > far * far) continue
      const e = s.d(x, y, z)
      d = s.cut ? -melt(-d, e, s.k) : d > 49 ? e : melt(d, e, s.k)
    }
    return d
  }
  const B = 4, reach = B * cell * 0.87
  const blocks = new Map<number, Solid[]>()
  const [bx, by] = [Math.ceil(nx / B), Math.ceil(ny / B)]
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const mid = [i, j, k].map((v, a) => lo[a]! + (v + B / 2) * cell) as [number, number, number]
    const near = solids.filter((s) => { const far = reach + Math.max(s.k, cell * 2); return Math.hypot(s.c[0] - mid[0], s.c[1] - mid[1], s.c[2] - mid[2]) - s.r < far && s.d(mid[0], mid[1], mid[2]) < far * 1.3 + 2 })
    if (!near.length) continue
    // Far inside or outside, the whole block has one sign.
    const deep = field(near, mid[0], mid[1], mid[2])
    if (Math.abs(deep) > reach * 1.6 + 2) { if (deep < 0) for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) value[a + nx * (b + ny * c)] = -50; continue }
    blocks.set(i / B + bx * (j / B + by * (k / B)), near)
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) value[a + nx * (b + ny * c)] = field(near, lo[0]! + a * cell, lo[1]! + b * cell, lo[2]! + c * cell)
  }
  const position: number[] = [], index: number[] = [], normal: number[] = [], colour: number[] = [], flow: number[] = [], surface: number[] = []
  const spot = new Int32Array(nx * ny * nz).fill(-1)
  const at = (a: number, b: number, c: number) => a + nx * (b + ny * c)
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const
  const v = new Float64Array(8)
  for (let c = 0; c < nz - 1; c++) for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
    let mask = 0
    for (let n = 0; n < 8; n++) { v[n] = value[at(a + (n & 1), b + ((n >> 1) & 1), c + (n >> 2))]!; if (v[n]! < 0) mask |= 1 << n }
    if (!mask || mask === 255) continue
    let x = 0, y = 0, z = 0, m = 0
    for (const [p, q] of EDGES) {
      if (v[p]! < 0 === v[q]! < 0) continue
      const t = v[p]! / (v[p]! - v[q]!)
      x += (p & 1) + t * ((q & 1) - (p & 1)); y += ((p >> 1) & 1) + t * (((q >> 1) & 1) - ((p >> 1) & 1)); z += (p >> 2) + t * ((q >> 2) - (p >> 2)); m++
    }
    const near = blocks.get(Math.floor(a / B) + bx * (Math.floor(b / B) + by * Math.floor(c / B))) ?? solids
    let X = lo[0]! + (a + x / m) * cell, Y = lo[1]! + (b + y / m) * cell, Z = lo[2]! + (c + z / m) * cell
    const e = cell * 0.35
    let gx = 0, gy = 1, gz = 0
    // Once to pull the point onto the surface and once for its normal.
    for (let pass = 0; pass < 2; pass++) {
      const p = field(near, X + e, Y - e, Z - e), q = field(near, X - e, Y - e, Z + e), r = field(near, X - e, Y + e, Z - e), s = field(near, X + e, Y + e, Z + e)
      gx = p - q - r + s; gy = -p - q + r + s; gz = -p + q - r + s
      const l = Math.hypot(gx, gy, gz) || 1, slope = l / (4 * e)
      gx /= l; gy /= l; gz /= l
      if (!pass) { const move = Math.max(-cell / 2, Math.min(cell / 2, (p + q + r + s) / 4 / Math.max(slope, 0.3))); X -= gx * move; Y -= gy * move; Z -= gz * move }
    }
    spot[at(a, b, c)] = position.length / 3
    // Where two skins overlap, the coarse one lies a little deeper.
    const low = sunk?.(X, Y, Z) ? 0.25 : 0
    position.push(X - gx * low, Y - gy * low, Z - gz * low); normal.push(gx, gy, gz)
    let sum = 1e-9, cr = 0, cg = 0, cb = 0, fx = 0, fy = 0, fz = 0, grain = 0, rough = 0
    for (const s of near) {
      if (s.cut || Math.hypot(X - s.c[0], Y - s.c[1], Z - s.c[2]) > s.r + 6) continue
      const off = s.d(X, Y, Z)
      if (off > 5) continue
      const w = Math.exp(-Math.max(-2, off) / 0.9), { tint: [r, g, h], along, ...m } = finish[s.colour]!, [u, v, t] = s.along?.(X, Y, Z) ?? along
      // The grain has no front or back, so directions are summed on one side.
      const side = u * fx + v * fy + t * fz < 0 ? -w : w
      sum += w; cr += w * r; cg += w * g; cb += w * h; fx += side * u; fy += side * v; fz += side * t; grain += w * m.grain; rough += w * m.rough
    }
    colour.push(cr / sum, cg / sum, cb / sum)
    const over = fx * gx + fy * gy + fz * gz
    fx -= over * gx; fy -= over * gy; fz -= over * gz
    const long = Math.hypot(fx, fy, fz) || 1, much = grain / sum
    flow.push((fx / long) * much, (fy / long) * much, (fz / long) * much)
    // How far the way out is blocked by other parts: 1 in the open, near 0 in a crevice.
    let open = 1
    for (const [t, w] of [[1.2, 0.4], [3, 0.35], [6, 0.25]] as const) open -= w * Math.max(0, Math.min(1, 1 - field(near, X + gx * t, Y + gy * t, Z + gz * t) / t))
    surface.push(open, rough / sum)
  }
  const quad = (a: number, b: number, c: number, d: number, turn: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0 || !keep(position[a * 3]!, position[a * 3 + 1]!, position[a * 3 + 2]!)) return; if (turn) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d) }
  for (let c = 1; c < nz - 1; c++) for (let b = 1; b < ny - 1; b++) for (let a = 1; a < nx - 1; a++) {
    const inside = value[at(a, b, c)]! < 0
    if (inside !== value[at(a + 1, b, c)]! < 0) quad(spot[at(a, b - 1, c - 1)]!, spot[at(a, b, c - 1)]!, spot[at(a, b, c)]!, spot[at(a, b - 1, c)]!, !inside)
    if (inside !== value[at(a, b + 1, c)]! < 0) quad(spot[at(a - 1, b, c - 1)]!, spot[at(a - 1, b, c)]!, spot[at(a, b, c)]!, spot[at(a, b, c - 1)]!, !inside)
    if (inside !== value[at(a, b, c + 1)]! < 0) quad(spot[at(a - 1, b - 1, c)]!, spot[at(a, b - 1, c)]!, spot[at(a, b, c)]!, spot[at(a - 1, b, c)]!, !inside)
  }
  // Limbs are made of short straight pieces. Evening out the normals between neighbours hides their joints, as polishing would.
  let even = new Float32Array(normal)
  for (let pass = 0; pass < (ball ? 2 : 4); pass++) {
    const next = even.slice()
    for (let i = 0; i < index.length; i += 3) for (let e = 0; e < 3; e++) {
      const p = index[i + e]! * 3, q = index[i + ((e + 1) % 3)]! * 3
      // A real crease stays sharp.
      if (even[p]! * even[q]! + even[p + 1]! * even[q + 1]! + even[p + 2]! * even[q + 2]! < 0.7) continue
      for (let a = 0; a < 3; a++) { next[p + a]! += even[q + a]!; next[q + a]! += even[p + a]! }
    }
    for (let i = 0; i < next.length; i += 3) { const l = Math.hypot(next[i]!, next[i + 1]!, next[i + 2]!) || 1; next[i]! /= l; next[i + 1]! /= l; next[i + 2]! /= l }
    even = next
  }
  return { position: new Float32Array(position), normal: even, colour: new Float32Array(colour), flow: new Float32Array(flow), surface: new Float32Array(surface), index: new Uint32Array(index) }
}
