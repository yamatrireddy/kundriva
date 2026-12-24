import { useState } from 'react'
import type { KundaliMatch, MatchResult } from '@engine/matching/ashtakoota'
import type { Grade, KujaPlace, PoruthamResult } from '@engine/matching/porutham'
import { GRAHA_NAMES } from '@engine/names'
import { formatDate } from '@engine/astro/time'
import { useApp } from '../lib/store'
import { Gauge } from './SkyDial'
import { Badge, Panel, Table, Tabs } from './ui'

type Method = 'north' | 'tamil' | 'kerala'
const METHODS: { id: Method; label: string }[] = [{ id: 'north', label: 'Gun Milan (36 points)' }, { id: 'tamil', label: 'Telugu, Tamil, Kannada' }, { id: 'kerala', label: 'Kerala' }]

/** The star match by the method the user picks. Telugu readers start with the southern one. */
export function StarMatch({ result, names }: { result: MatchResult; names: string }) {
  const [method, setMethod] = useState<Method>(useApp((s) => s.settings.language) === 'te' ? 'tamil' : 'north')
  const south = method !== 'north' && result.south?.[method]
  return (
    <>
      {result.south && <Tabs label="Star matching" value={method} onChange={setMethod} options={METHODS} />}
      {south ? <><Rating result={south} names={names} /><Poruthams result={south} /></> : <><Score result={result} names={names} /><Kootas result={result} /></>}
    </>
  )
}

const Score = ({ result, names }: { result: MatchResult; names: string }) => (
  <Panel><div className="flex flex-wrap items-center gap-x-6 gap-y-2"><Gauge value={result.total} max={36}><p className="glow font-display text-3xl leading-none text-accent tabular-nums">{result.total}<span className="mt-1 block text-sm text-muted">of 36</span></p></Gauge><div><p className="text-lg font-medium">{result.verdict}</p><p className="text-muted">{names}</p></div></div></Panel>
)
const Kootas = ({ result }: { result: MatchResult }) => (
  <Panel title="Eight kootas"><Table numeric={[4]} head={['Koota', 'Concerns', 'Groom', 'Bride', 'Points']} rows={result.kootas.map((k) => ({ key: k.id, cells: [<b>{k.name}</b>, k.about, k.groom, k.bride, <>{k.score} / {k.max} {k.score === 0 && <Badge tone="warn">dosha</Badge>}</>] }))} />
    {result.notes.map((n) => <p key={n} className="mt-3 text-sm">{n} The score is unchanged.</p>)}
    {result.bySigns && result.bySigns.total !== result.total && <p className="mt-3 text-sm">LifeSign scores Vashya by pairs of signs. Scored that way it is {result.bySigns.vashya} of 2, and the total is {result.bySigns.total} of 36.</p>}</Panel>
)

const Rating = ({ result, names }: { result: PoruthamResult; names: string }) => (
  <Panel><div className="flex flex-wrap items-center gap-x-6 gap-y-2"><Gauge value={result.rating} max={100}><p className="glow font-display text-3xl leading-none text-accent tabular-nums">{result.rating}<span className="mt-1 block text-sm text-muted">percent</span></p></Gauge><div><p className="text-lg font-medium">{result.verdict}</p><p className="text-muted">{names}</p></div></div>
    {result.warnings.map((w) => <p key={w} className="mt-3 text-sm text-warn">{w}</p>)}</Panel>
)
const GRADE: Record<Grade, { tone: 'good' | 'plain' | 'warn'; text: string }> = { 1: { tone: 'good', text: 'Good' }, 0.5: { tone: 'plain', text: 'Satisfactory' }, 0: { tone: 'warn', text: 'Not satisfactory' } }
const Poruthams = ({ result }: { result: PoruthamResult }) => (
  <Panel title="Ten poruthams"><Table head={['Porutham', 'Concerns', 'Groom', 'Bride', 'Result']} rows={result.list.map((p) => ({ key: p.id, cells: [<b>{p.name}</b>, p.about, p.groom, p.bride, <Badge tone={GRADE[p.grade].tone}>{GRADE[p.grade].text}</Badge>] }))} />
    <p className="mt-3 text-sm text-muted">Good counts 1 and Satisfactory a half, out of ten.</p></Panel>
)

const kuja = (p: KujaPlace) => `House ${p.house}: ${!p.dosha ? 'no dosha' : p.cancelled ? `cancelled, ${p.cancelled}` : 'dosha'}`
const Balance = ({ ok, good, bad }: { ok: boolean; good: string; bad: string }) => <Badge tone={ok ? 'good' : 'warn'}>{ok ? good : bad}</Badge>

/** The checks LifeSign makes from the full charts: Mars, papa points and dasa sandhi. */
export function ChartChecks({ checks, timezone }: { checks: NonNullable<KundaliMatch['checks']>; timezone: { groom: string; bride: string } }) {
  const { papa, dasa } = checks
  return (
    <>
      <Panel title="Mangal (Kuja) Dosha"><Table head={['Mars from', 'Groom', 'Bride', 'Result']} rows={checks.kuja.map((k) => ({ key: k.from, cells: [<b>{k.from}</b>, kuja(k.groom), kuja(k.bride), <Balance ok={k.balanced} good="Balanced" bad="Not balanced" />] }))} /></Panel>
      <Panel title="Papasamya"><Table numeric={[1, 2, 3, 4]} head={['Papa points', 'From Lagna', 'From Moon', 'From Venus', 'Total']} rows={([['Groom', papa.groom], ['Bride', papa.bride]] as const).map(([who, p]) => ({ key: who, cells: [<b>{who}</b>, p.from.Lagna, p.from.Moon, p.from.Venus, p.total] }))} />
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm"><Balance ok={papa.balanced} good="Balanced" bad="Not balanced" />One point for each of Mars, Saturn, Sun and Rahu in houses 1, 2, 4, 7, 8 or 12.</p></Panel>
      <Panel title="Dasa Sandhi"><p>Groom: {GRAHA_NAMES[dasa.groom.lord]} dasha ends {formatDate(dasa.groom.end, timezone.groom)}. Bride: {GRAHA_NAMES[dasa.bride.lord]} dasha ends {formatDate(dasa.bride.end, timezone.bride)}.</p>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm"><Balance ok={dasa.clear} good="No dasa sandhi" bad="Dasa sandhi" />{dasa.clear ? 'The running dashas end more than a year apart.' : 'The running dashas end within a year of each other.'}</p></Panel>
    </>
  )
}
