import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { activeDasha, DASHA_LEVELS, subPeriods, type DashaPeriod } from '@engine/dasha/vimshottari'
import { formatDate } from '@engine/astro/time'
import { GRAHA_NAMES } from '@engine/names'
import { Plain } from '../components/Plain'
import { ProfileGate } from '../components/ProfileGate'
import { Badge, ErrorNote, Loading, Panel } from '../components/ui'
import { call } from '../lib/api'
import { useApp } from '../lib/store'
import { periodLine } from '../lib/plain'
import { useAnnounce } from '../lib/voice'
import { useQuery } from '../lib/useQuery'

export default function Dasha() {
  const settings = useApp((s) => s.settings)
  return (
    <ProfileGate title="Vimshottari Dasha" lead="The 120-year cycle counted from the Moon's nakshatra at birth. Open a period to see its sub-periods.">
      {(p) => <Load key={p.id} profileId={p.id} tz={p.timezone} stamp={`${p.updatedAt}${JSON.stringify(settings)}`} />}
    </ProfileGate>
  )
}

function Load({ profileId, tz, stamp }: { profileId: string; tz: string; stamp: string }) {
  const q = useQuery(profileId + stamp, () => call('kundali:get', { profileId }))
  const plain = q.data ? periodLine(activeDasha(q.data.dashas, Date.now(), 2), tz) : null
  useAnnounce(plain)
  if (q.error) return <ErrorNote text={q.error} retry={q.reload} />
  if (!q.data) return <Loading screen />
  const now = activeDasha(q.data.dashas, Date.now(), 4)
  return (
    <div className="space-y-5">
      <Plain text={plain} />
      <Panel title="Running now">
        {now.length ? <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{now.map((d) => <li key={d.level}><p className="text-sm text-muted">{DASHA_LEVELS[d.level - 1]}</p><p className="font-display text-xl">{GRAHA_NAMES[d.lord]}</p><p className="text-sm tabular-nums">until {formatDate(d.end, tz)}</p></li>)}</ol> : <p>Today is outside the 120-year cycle of this chart.</p>}
      </Panel>
      <Panel title="All periods"><ul>{q.data.dashas.map((d) => <Node key={d.start} d={d} tz={tz} birth={q.data!.raw.utc} />)}</ul></Panel>
    </div>
  )
}

function Node({ d, tz, birth }: { d: DashaPeriod; tz: string; birth: number }) {
  const [open, setOpen] = useState(false)
  const leaf = d.level >= 4
  const running = Date.now() >= d.start && Date.now() < d.end
  const row = (
    <>
      <ChevronRight size={16} aria-hidden className={`shrink-0 transition ${leaf ? 'invisible' : ''} ${open ? 'rotate-90' : ''}`} />
      <span className="w-24 font-medium">{GRAHA_NAMES[d.lord]}</span>
      <span className="text-sm text-muted tabular-nums">{formatDate(d.start, tz)} to {formatDate(d.end, tz)}</span>
      {running && <Badge tone="good">Running</Badge>}{d.end <= birth && <Badge>Before birth</Badge>}
    </>
  )
  return (
    <li className="border-b border-line last:border-0">
      {leaf ? <div className="flex items-center gap-3 py-1.5">{row}</div> : <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 py-2 text-left hover:bg-accent-soft">{row}</button>}
      {open && <ul className="ml-7 border-l border-line pl-3">{subPeriods(d).map((s) => <Node key={s.start} d={s} tz={tz} birth={birth} />)}</ul>}
    </li>
  )
}
