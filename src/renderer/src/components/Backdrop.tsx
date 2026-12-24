import { useEffect, useRef, useSyncExternalStore } from 'react'
import { runCosmos } from '../lib/cosmos'

type Point = [number, number]
/** Rashi names, and a simplified figure of each constellation in a 100 by 100 box: stars, then the lines between them. */
const RASHIS: { name: string; stars: Point[]; lines: Point[] }[] = [
  { name: 'मेष', stars: [[8, 62], [52, 34], [80, 42], [90, 58]], lines: [[0, 1], [1, 2], [2, 3]] },
  { name: 'वृषभ', stars: [[8, 10], [40, 48], [54, 62], [44, 66], [62, 54], [96, 22], [30, 84], [14, 94]], lines: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [3, 6], [6, 7]] },
  { name: 'मिथुन', stars: [[28, 8], [66, 10], [30, 38], [64, 40], [22, 66], [36, 92], [60, 70], [82, 90], [8, 44]], lines: [[0, 2], [1, 3], [2, 3], [2, 4], [4, 5], [3, 6], [6, 7], [2, 8]] },
  { name: 'कर्क', stars: [[50, 8], [50, 42], [54, 58], [16, 88], [88, 84]], lines: [[0, 1], [1, 2], [2, 3], [2, 4]] },
  { name: 'सिंह', stars: [[80, 72], [78, 50], [64, 38], [66, 20], [80, 10], [92, 18], [24, 42], [22, 64], [4, 66]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 8], [8, 7], [7, 0], [6, 7]] },
  { name: 'कन्या', stars: [[92, 30], [70, 36], [50, 46], [44, 20], [34, 6], [38, 72], [22, 94], [24, 52], [6, 60]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [2, 7], [7, 8]] },
  { name: 'तुला', stars: [[50, 8], [18, 36], [80, 34], [24, 76], [72, 92]], lines: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4]] },
  { name: 'वृश्चिक', stars: [[92, 8], [96, 26], [88, 42], [72, 34], [62, 46], [54, 66], [44, 86], [24, 92], [10, 78], [16, 62]], lines: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]] },
  { name: 'धनु', stars: [[84, 60], [64, 46], [62, 70], [50, 26], [38, 48], [40, 66], [20, 40], [16, 60], [70, 86]], lines: [[0, 1], [0, 2], [1, 2], [1, 3], [3, 4], [1, 4], [4, 5], [2, 5], [4, 6], [6, 7], [5, 7], [2, 8]] },
  { name: 'मकर', stars: [[94, 22], [88, 36], [52, 50], [10, 36], [22, 56], [46, 78], [72, 84]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1]] },
  { name: 'कुम्भ', stars: [[92, 40], [70, 28], [50, 22], [40, 30], [34, 20], [56, 52], [40, 66], [48, 82], [20, 88], [22, 62]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 7], [7, 8], [3, 9], [9, 8]] },
  { name: 'मीन', stars: [[8, 12], [18, 26], [6, 30], [14, 58], [20, 88], [46, 78], [70, 70], [84, 60], [96, 68], [88, 80]], lines: [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 6]] },
]
const ring = (n: number) => Array.from({ length: n }, (_, i) => i)
const triangle = (r: number, up: boolean) => ring(3).map((i) => { const a = ((i * 120 + (up ? -90 : 90)) * Math.PI) / 180; return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}` }).join(' ')

const media = matchMedia('(prefers-reduced-motion: reduce)')
const watch = (f: () => void) => { media.addEventListener('change', f); return () => media.removeEventListener('change', f) }

/** Animated Jyotish scene behind the app: the wheel of time, the zodiac's stars and the nine grahas. All of it is drawn here. */
export function Backdrop({ dark }: { dark: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const still = useSyncExternalStore(watch, () => media.matches)
  useEffect(() => (dark ? runCosmos(canvas.current!, still) : undefined), [dark, still])
  return (
    <div aria-hidden className="scene">
      {dark && <><div className="aurora aurora-a" /><div className="aurora aurora-b" /></>}
      {/* The zodiac's constellations, turning like the night sky. */}
      <svg viewBox="-500 -500 1000 1000" className="scene-wheel sky-turn">
        {RASHIS.map((r, i) => (
          <g key={r.name} transform={`rotate(${i * 30}) translate(0 -432) scale(1.05) translate(-50 -50)`}>
            <g opacity=".8">
              {r.lines.map(([a, b]) => <line key={`${a}-${b}`} x1={r.stars[a]![0]} y1={r.stars[a]![1]} x2={r.stars[b]![0]} y2={r.stars[b]![1]} strokeWidth=".7" opacity=".6" />)}
              {r.stars.map(([x, y], n) => <circle key={n} cx={x} cy={y} r={n % 3 ? 1.5 : 2.4} className="fill-current" stroke="none" />)}
            </g>
          </g>
        ))}
      </svg>
      {/* Kaal Chakra: twelve rashis outside, twenty-seven nakshatras inside. */}
      <svg viewBox="-500 -500 1000 1000" className="scene-wheel chakra-turn">
        <circle r="350" opacity=".5" /><circle r="306" opacity=".5" /><circle r="356" strokeWidth="3" strokeDasharray="2 10" opacity=".4" />
        {RASHIS.map((r, i) => (
          <g key={r.name} transform={`rotate(${i * 30})`}><path d="M0-350V-306" opacity=".6" /><text transform="rotate(15)" y="-320" textAnchor="middle" fontSize="24" stroke="none" className="fill-current" opacity=".75">{r.name}</text></g>
        ))}
        {ring(108).map((i) => <path key={i} d={i % 4 ? 'M0-306V-300' : 'M0-306V-288'} transform={`rotate(${(i * 360) / 108})`} opacity={i % 4 ? 0.4 : 0.8} />)}
      </svg>
      {/* Lotus and yantra at the heart. */}
      <svg viewBox="-500 -500 1000 1000" className="scene-wheel lotus-turn">
        <circle r="272" opacity=".3" strokeDasharray="80 14 6 14" strokeWidth="2" />
        {ring(16).map((i) => <path key={i} d="M0-196C26-222 26-242 0-264C-26-242-26-222 0-196Z" transform={`rotate(${i * 22.5})`} opacity=".45" />)}
        {ring(8).map((i) => <path key={i} d="M0-140C34-162 34-178 0-196C-34-178-34-162 0-140Z" transform={`rotate(${i * 45})`} opacity=".5" />)}
        <circle r="196" opacity=".35" /><circle r="140" opacity=".45" />
        {[136, 104, 72].map((r) => <g key={r} opacity=".4"><polygon points={triangle(r, true)} /><polygon points={triangle(r, false)} /></g>)}
      </svg>
      {dark && <canvas ref={canvas} className="absolute inset-0 size-full" />}
    </div>
  )
}
