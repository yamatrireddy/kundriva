/** The moving part of the background: stars, now and then a comet, and the nine grahas circling the centre. */

/** `turn` is the time of one round in seconds. Rahu and Ketu always stand opposite each other and move backwards. */
interface Body { orbit: number; turn: number; start: number; size: number; light: string; dark: string; glow: string; look?: 'bands' | 'ring' | 'node' }
export const BODIES: Body[] = [
  { orbit: 0.3, turn: 70, start: 0.6, size: 9, light: '#f4f8ff', dark: '#4a5a78', glow: '#bcd8ff' }, // Chandra
  { orbit: 0.4, turn: 95, start: 2.9, size: 8, light: '#8df0b4', dark: '#0f4a3a', glow: '#4fe0a0' }, // Budha
  { orbit: 0.51, turn: 130, start: 5.2, size: 12, light: '#fff0f7', dark: '#7a4a78', glow: '#ffc4e6' }, // Shukra
  { orbit: 0.63, turn: 175, start: 1.7, size: 11, light: '#ff9a78', dark: '#6b1518', glow: '#ff5a48' }, // Mangal
  { orbit: 0.77, turn: 250, start: 3.9, size: 22, light: '#ffe2a0', dark: '#7a4a12', glow: '#ffc04a', look: 'bands' }, // Guru
  { orbit: 0.92, turn: 340, start: 0.2, size: 17, light: '#a8b8ff', dark: '#252a68', glow: '#7088ff', look: 'ring' }, // Shani
  { orbit: 1.06, turn: -420, start: 2.3, size: 13, light: '#0a0716', dark: '#0a0716', glow: '#a070ff', look: 'node' }, // Rahu
  { orbit: 1.06, turn: -420, start: 2.3 + Math.PI, size: 13, light: '#140705', dark: '#140705', glow: '#ff8050', look: 'node' }, // Ketu
]
const TILT = 0.36
const LEAN = -0.16
const TAU = Math.PI * 2

/** Place on the leaning orbit, in units of its scale. Positive depth is nearer to the viewer. */
export function placeOf(b: Body, seconds: number) {
  const a = b.start + (seconds / b.turn) * TAU
  const [x, y] = [Math.cos(a) * b.orbit, Math.sin(a) * b.orbit * TILT]
  return { x: x * Math.cos(LEAN) - y * Math.sin(LEAN), y: x * Math.sin(LEAN) + y * Math.cos(LEAN), depth: Math.sin(a) }
}

/** Draws one graha once, lit from the left. Each frame only turns and places the picture. */
function sprite(b: Body): HTMLCanvasElement {
  const r = b.size * 2, c = r * 4
  const el = document.createElement('canvas')
  el.width = el.height = c * 2
  const g = el.getContext('2d')!
  const halo = g.createRadialGradient(c, c, r * 0.9, c, c, r * (b.look === 'node' ? 3.4 : 2.6))
  halo.addColorStop(0, `${b.glow}${b.look === 'node' ? 'd0' : '70'}`); halo.addColorStop(0.25, `${b.glow}28`); halo.addColorStop(1, `${b.glow}00`)
  g.fillStyle = halo
  g.fillRect(0, 0, c * 2, c * 2)
  g.save()
  g.beginPath(); g.arc(c, c, r, 0, TAU); g.clip()
  const body = g.createRadialGradient(c - r * 0.6, c, r * 0.1, c - r * 0.3, c, r * 1.35)
  body.addColorStop(0, b.light); body.addColorStop(0.55, b.dark); body.addColorStop(1, '#03060f')
  g.fillStyle = body
  g.fillRect(c - r, c - r, r * 2, r * 2)
  if (b.look === 'bands') for (const [at, h, o] of [[-0.6, 0.14, 0.25], [-0.2, 0.2, 0.32], [0.25, 0.1, 0.25], [0.55, 0.18, 0.3]] as const) { g.fillStyle = `rgb(90 40 10 / ${o})`; g.fillRect(c + at * r, c - r, h * r, r * 2) }
  g.restore()
  if (b.look === 'node') { g.strokeStyle = b.glow; g.lineWidth = 2.5; g.beginPath(); g.arc(c, c, r, 0, TAU); g.stroke() }
  return el
}

/** Runs until the returned function is called. With `still`, one frame is drawn and again after a resize. */
export function runCosmos(canvas: HTMLCanvasElement, still: boolean): () => void {
  const g = canvas.getContext('2d')!
  const pictures = BODIES.map(sprite)
  const stars = Array.from({ length: 260 }, () => ({ x: Math.random(), y: Math.random(), near: Math.random() ** 3, phase: Math.random() * TAU, hue: Math.random() }))
  let w = 0, h = 0, scale = 1, frame = 0, last = -1
  let comet: { x: number; y: number; dx: number; dy: number; born: number } | null = null
  let nextComet = 4
  const begun = performance.now()

  const orbits = (cx: number, cy: number, s: number) => {
    g.lineWidth = 1
    for (const b of BODIES) {
      g.strokeStyle = b.look === 'node' ? 'rgb(160 120 255 / 0.12)' : 'rgb(95 220 255 / 0.17)'
      g.setLineDash(b.look === 'node' ? [3, 9] : [])
      g.beginPath(); g.ellipse(cx, cy, b.orbit * s, b.orbit * s * TILT, LEAN, 0, TAU); g.stroke()
    }
    g.setLineDash([])
  }
  const draw = (t: number) => {
    g.setTransform(scale, 0, 0, scale, 0, 0)
    g.clearRect(0, 0, w, h)
    for (const s of stars) {
      const x = (((s.x - t * (0.0004 + s.near * 0.0018)) % 1) + 1) % 1
      g.globalAlpha = (0.3 + s.near * 0.6) * (0.65 + 0.35 * Math.sin(t * (0.5 + s.hue) + s.phase))
      g.fillStyle = s.hue > 0.85 ? '#ffd2a0' : s.hue > 0.7 ? '#c8b8ff' : '#d6f2ff'
      const r = 0.5 + s.near * 1.3
      g.beginPath(); g.arc(x * w, s.y * h, r, 0, TAU); g.fill()
    }
    g.globalAlpha = 1
    const cx = w / 2, cy = h * 0.46, s = Math.max(w * 0.47, h * 0.62)
    // Surya: a slow-breathing light at the centre.
    const sun = g.createRadialGradient(cx, cy, 0, cx, cy, s * 0.42)
    const breath = 0.26 + 0.05 * Math.sin(t * 0.6)
    sun.addColorStop(0, `rgb(255 196 110 / ${breath})`); sun.addColorStop(0.25, `rgb(255 140 70 / ${breath * 0.4})`); sun.addColorStop(1, 'rgb(255 110 60 / 0)')
    g.fillStyle = sun
    g.fillRect(cx - s, cy - s, s * 2, s * 2)
    orbits(cx, cy, s)
    BODIES.map((b, i) => ({ b, i, p: placeOf(b, t) })).sort((a, z) => a.p.depth - z.p.depth).forEach(({ b, i, p }) => {
      const x = cx + p.x * s, y = cy + p.y * s
      const size = 1 + p.depth * 0.22
      // A short trail along the path already travelled.
      const back = Math.sign(b.turn) * 0.32 * Math.abs(b.turn) / TAU
      for (let k = 1; k <= 14; k++) {
        const q = placeOf(b, t - Math.abs(back) * (k / 14))
        g.globalAlpha = 0.3 * (1 - k / 15)
        g.fillStyle = b.glow
        g.beginPath(); g.arc(cx + q.x * s, cy + q.y * s, 1.6 * (1 - k / 18), 0, TAU); g.fill()
      }
      g.globalAlpha = 0.8 + p.depth * 0.2
      const half = b.size * 4 * size
      g.save()
      g.translate(x, y)
      const ring = (from: number) => { g.strokeStyle = '#c8d0ff'; g.lineWidth = 2.5 * size; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(0, 0, b.size * 2 * size, b.size * 0.6 * size, -0.35, from, from + Math.PI); g.stroke(); g.globalAlpha = 1 }
      if (b.look === 'ring') ring(Math.PI)
      g.save()
      g.rotate(Math.atan2(cy - y, cx - x) + Math.PI) // The lit side faces Surya.
      g.drawImage(pictures[i]!, -half, -half, half * 2, half * 2)
      g.restore()
      if (b.look === 'ring') ring(0)
      g.restore()
    })
    g.globalAlpha = 1
    if (still) return
    if (!comet && t > nextComet) comet = { x: w * (0.15 + Math.random() * 0.8), y: -20, dx: -w * (0.1 + Math.random() * 0.14), dy: h * (0.22 + Math.random() * 0.14), born: t }
    if (comet) {
      const age = t - comet.born, life = 2.6
      const x = comet.x + comet.dx * age, y = comet.y + comet.dy * age
      const tail = g.createLinearGradient(x, y, x - comet.dx * 0.5, y - comet.dy * 0.5)
      const o = Math.sin(Math.min(1, age / life) * Math.PI)
      tail.addColorStop(0, `rgb(210 245 255 / ${0.9 * o})`); tail.addColorStop(1, 'rgb(95 220 255 / 0)')
      g.strokeStyle = tail; g.lineWidth = 2; g.lineCap = 'round'
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - comet.dx * 0.5, y - comet.dy * 0.5); g.stroke()
      if (age > life) { comet = null; nextComet = t + 7 + Math.random() * 12 }
    }
  }
  const fit = () => {
    w = innerWidth; h = innerHeight
    scale = Math.min(devicePixelRatio, 1.5)
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale)
    draw(still ? 20 : 20 + (performance.now() - begun) / 1000)
  }
  // Slow motion does not need more than 24 pictures a second. The browser stops this while the window is hidden.
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    const n = Math.floor((now - begun) / (1000 / 24))
    if (n === last) return
    last = n
    draw(20 + (now - begun) / 1000)
  }
  fit()
  addEventListener('resize', fit)
  if (!still) frame = requestAnimationFrame(tick)
  return () => { cancelAnimationFrame(frame); removeEventListener('resize', fit) }
}
