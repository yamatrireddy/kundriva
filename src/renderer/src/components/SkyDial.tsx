import { useEffect, useState, type ReactNode } from 'react'
import { formatTime } from '@engine/astro/time'
import { norm180 } from '@engine/astro/math'
import { GRAHA_ABBR, GRAHA_NAMES, SIGNS } from '@engine/names'
import type { Outputs } from '../lib/api'

type Sky = Outputs['sky:now']
const C = 200
const LANES = [128, 104, 80]
/** Three letters would show Vrishabha and Vrishchika alike. */
const SIGN_ABBR = ['Mesh', 'Vrsh', 'Mith', 'Kark', 'Simh', 'Kany', 'Tula', 'Vrch', 'Dhan', 'Makr', 'Kumb', 'Meen']
const ring = (n: number) => Array.from({ length: n }, (_, i) => i)

export const degreeIn = (lon: number) => `${SIGNS[Math.floor(lon / 30) % 12]} ${Math.floor(lon % 30)}°`

/** Moves planets that stand close together onto separate rings. */
export function lanesFor(longitudes: number[], gap = 15): number[] {
  const placed: { lon: number; lane: number }[] = []
  return longitudes.map((lon) => {
    const room = LANES.map((_, lane) => Math.min(360, ...placed.filter((p) => p.lane === lane).map((p) => Math.abs(norm180(p.lon - lon)))))
    const free = room.findIndex((r, lane) => r >= gap * (LANES[0]! / LANES[lane]!))
    const lane = free >= 0 ? free : room.indexOf(Math.max(...room))
    placed.push({ lon, lane })
    return lane
  })
}

/** Live sidereal positions. The rising degree sits at the left and the zodiac runs anticlockwise. */
export function SkyDial({ sky, timezone }: { sky: Sky; timezone: string }) {
  const at = (lon: number, r: number): [number, number] => {
    const a = ((180 + lon - sky.ascendant) * Math.PI) / 180
    return [C + r * Math.cos(a), C - r * Math.sin(a)]
  }
  const mark = (lon: number, from: number, to: number) => { const [x1, y1] = at(lon, from); const [x2, y2] = at(lon, to); return { x1, y1, x2, y2 } }
  const lanes = lanesFor(sky.positions.map((p) => p.longitude))
  const spoken = `Rising ${degreeIn(sky.ascendant)}. ${sky.positions.map((p) => `${GRAHA_NAMES[p.graha]} ${degreeIn(p.longitude)}`).join(', ')}`
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[380px]">
      <div aria-hidden className="dial-core absolute inset-0" />
      <svg viewBox="0 0 400 400" aria-hidden className="spin-slow absolute inset-0 fill-none stroke-accent">
        <circle cx={C} cy={C} r="196" strokeWidth="1" strokeDasharray="2 10" opacity=".7" />
        <circle cx={C} cy={C} r="190" strokeWidth="3" strokeDasharray="150 248" opacity=".55" />
      </svg>
      <svg viewBox="0 0 400 400" aria-hidden className="spin-back absolute inset-0 fill-none stroke-accent">
        <circle cx={C} cy={C} r="62" strokeWidth="2" strokeDasharray="70 60" opacity=".6" />
        <circle cx={C} cy={C} r="56" strokeWidth="1" strokeDasharray="2 5" opacity=".6" />
      </svg>
      <svg viewBox="0 0 400 400" role="img" aria-label={`The sky now. ${spoken}`} className="absolute inset-0">
        <g className="fill-none stroke-accent">
          <circle cx={C} cy={C} r="182" opacity=".8" /><circle cx={C} cy={C} r="146" opacity=".5" />
          {LANES.map((r) => <circle key={r} cx={C} cy={C} r={r} opacity=".16" />)}
          {ring(120).map((i) => <line key={i} {...mark(i * 3, i % 10 ? 178 : 146, 182)} opacity={i % 10 ? 0.45 : 0.8} />)}
          {ring(27).map((i) => <line key={i} {...mark((i * 360) / 27, 142, 146)} className="stroke-gold" />)}
        </g>
        <line {...mark(sky.ascendant, 66, 146)} className="stroke-gold" strokeWidth="1.5" strokeDasharray="4 3" />
        <line {...mark(sky.ascendant, 178, 194)} className="stroke-gold" strokeWidth="4" />
        <g textAnchor="middle" dominantBaseline="central" className="font-display">
          {SIGNS.map((s, i) => { const [x, y] = at(i * 30 + 15, 163); return <text key={s} x={x} y={y} fontSize="13" className="fill-ink"><title>{s}</title>{SIGN_ABBR[i]}</text> })}
          {sky.positions.map((p, i) => {
            const [x, y] = at(p.longitude, LANES[lanes[i]!]!)
            return (
              <g key={p.graha}>
                <title>{`${GRAHA_NAMES[p.graha]}, ${degreeIn(p.longitude)}`}</title>
                <line {...mark(p.longitude, LANES[lanes[i]!]! + 12, 142)} className="stroke-accent" opacity=".35" />
                <circle cx={x} cy={y} r="12" className="fill-panel stroke-accent" strokeWidth="1.5" />
                <text x={x} y={y} fontSize="13" fontWeight="600" className="fill-ink">{GRAHA_ABBR[p.graha]}</text>
              </g>
            )
          })}
        </g>
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <Clock timezone={timezone} />
      </div>
    </div>
  )
}

function Clock({ timezone }: { timezone: string }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  return <p className="glow font-display text-lg text-accent tabular-nums">{formatTime(now, timezone, true)}</p>
}

/** Score ring: the arc shows how much of `max` was reached. */
export function Gauge({ value, max, children }: { value: number; max: number; children: ReactNode }) {
  const share = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div className="relative size-36 shrink-0">
      <svg viewBox="0 0 120 120" aria-hidden className="absolute inset-0 -rotate-90 fill-none">
        <circle cx="60" cy="60" r="57" className="stroke-accent" strokeDasharray="1 5" opacity=".6" />
        <circle cx="60" cy="60" r="49" className="stroke-line" strokeWidth="6" />
        <circle cx="60" cy="60" r="49" className="stroke-accent" strokeWidth="6" pathLength={100} strokeDasharray={`${share} 100`} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">{children}</div>
    </div>
  )
}
