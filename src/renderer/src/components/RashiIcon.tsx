import type { ReactNode } from 'react'
import { SIGNS, SIGNS_EN } from '@engine/names'
import { RASHI_FIGURES } from '../lib/rashi'

/** Figure of a rashi, 0 for Mesha. The name always stands next to it, so screen readers skip it. */
export function RashiIcon({ sign, className = 'size-5' }: { sign: number; className?: string }) {
  const { d, half } = RASHI_FIGURES[sign]!
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={`shrink-0 fill-none stroke-current ${className}`} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {d && <path d={d} />}{half && <><path d={half} /><path d={half} transform="matrix(-1 0 0 1 48 0)" /></>}
    </svg>
  )
}

/** Name of a rashi after its figure. */
export const Rashi = ({ sign, children }: { sign: number; children?: ReactNode }) => <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><RashiIcon sign={sign} className="size-5 text-accent" /><span>{children ?? SIGNS[sign]}</span></span>

/** The three signs people ask for first, each on its own emblem. */
export function SignCards({ cards, className = '' }: { cards: { label: string; sign: number; detail: string }[]; className?: string }) {
  return (
    <dl aria-label="Main signs" className={`grid gap-4 sm:grid-cols-3 ${className}`}>
      {cards.map((c) => (
        <div key={c.label} className="hud flex items-center gap-4 p-4">
          <span aria-hidden className="emblem">
            <svg viewBox="0 0 100 100" className="spin-slow absolute inset-0 fill-none stroke-current"><circle cx="50" cy="50" r="47" strokeWidth="2" strokeDasharray="44 9.200 6 14.640" /><circle cx="50" cy="50" r="41" strokeDasharray="1.500 5" strokeWidth="3" opacity=".5" /></svg>
            <RashiIcon sign={c.sign} className="size-11" />
          </span>
          <div className="min-w-0"><dt className="text-sm text-muted">{c.label}</dt><dd><span className="glow block font-display text-xl leading-tight font-semibold">{SIGNS[c.sign]}</span><span className="block text-sm text-muted">{SIGNS_EN[c.sign]}, {c.detail}</span></dd></div>
        </div>
      ))}
    </dl>
  )
}
