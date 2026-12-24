import { memo, type ReactNode } from 'react'
import { SIGNS, SIGNS_EN } from '@engine/names'
import { EDGE, LAYER_COLOURS, RASHI_ART, RASHI_PATHS } from '../lib/rashiArt'

/** The drawings, placed in the page once. Every icon points to them. */
export const RashiSprite = memo(function RashiSprite() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <defs>
        {LAYER_COLOURS.map(([from, to], i) => <linearGradient key={i} id={`rashi-l${i}`} gradientUnits="userSpaceOnUse" x1="60" y1="0" x2="120" y2="200"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient>)}
        {RASHI_PATHS.flatMap((parts, s) => parts.map((p, i) => p.lace && <clipPath key={`${s}-${i}`} id={`rashi-c${s}-${i}`}><path d={p.d} /></clipPath>))}
        {[true, false].flatMap((detail) => RASHI_PATHS.map((parts, s) => (
          <symbol key={`${s}${detail}`} id={`rashi-${s}${detail ? '-lace' : ''}`} viewBox="-6 -6 212 212">
            {parts.map((p, i) => (
              <g key={i}>
                <path d={p.d} fill={`url(#rashi-l${p.layer})`} />
                {detail && p.lace && <path d={p.lace} clipPath={`url(#rashi-c${s}-${i})`} fill="none" stroke="#e6fbff" strokeWidth="1.1" opacity=".85" />}
                {!p.fine && <path d={p.d} fill="none" stroke={EDGE} strokeWidth="2.6" strokeLinejoin="round" />}
              </g>
            ))}
            {RASHI_ART[s]!.eyes.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={EDGE} />)}
          </symbol>
        )))}
      </defs>
    </svg>
  )
})

/** Figure of a rashi, 0 for Mesha. The name always stands next to it, so screen readers skip it. `detail` adds the lace, which needs some size. */
export const RashiIcon = ({ sign, detail = false, className = 'size-7' }: { sign: number; detail?: boolean; className?: string }) =>
  <svg viewBox="0 0 200 200" aria-hidden className={`shrink-0 ${className}`}><use href={`#rashi-${sign}${detail ? '-lace' : ''}`} /></svg>

/** Name of a rashi after its figure. */
export const Rashi = ({ sign, children }: { sign: number; children?: ReactNode }) => <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><RashiIcon sign={sign} /><span>{children ?? SIGNS[sign]}</span></span>

/** The three signs people ask for first, each on its own emblem. */
export function SignCards({ cards, className = '' }: { cards: { label: string; sign: number; /** Name in another language. */ name?: string; detail: string }[]; className?: string }) {
  return (
    <dl aria-label="Main signs" className={`grid gap-4 sm:grid-cols-3 ${className}`}>
      {cards.map((c) => (
        <div key={c.label} className="hud flex items-center gap-4 p-4">
          <span aria-hidden className="emblem">
            <svg viewBox="0 0 100 100" className="spin-slow absolute inset-0 fill-none stroke-current"><circle cx="50" cy="50" r="47" strokeWidth="2" strokeDasharray="44 9.200 6 14.640" /><circle cx="50" cy="50" r="41" strokeDasharray="1.500 5" strokeWidth="3" opacity=".5" /></svg>
            <RashiIcon sign={c.sign} detail className="size-[74px]" />
          </span>
          <div className="min-w-0"><dt className="text-sm text-muted">{c.label}</dt><dd><span className="glow block font-display text-xl leading-tight font-semibold">{c.name ?? SIGNS[c.sign]}</span><span className="block text-sm text-muted">{SIGNS_EN[c.sign]}, {c.detail}</span></dd></div>
        </div>
      ))}
    </dl>
  )
}
