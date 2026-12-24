import { useState } from 'react'
import { formatDms } from '@engine/astro/math'
import { formatDate, formatTime, toLocal } from '@engine/astro/time'
import { GRAHA_NAMES, SIGNS } from '@engine/names'
import { buildKundali } from '@engine/vedic/kundali'
import type { Profile } from '@shared/contracts'
import { ChartView } from '../components/ChartView'
import { Rashi } from '../components/RashiIcon'
import { Plain } from '../components/Plain'
import { ProfileGate, ReportButton } from '../components/ProfileGate'
import { ErrorNote, Field, Loading, Panel, Stepper, Table, Tabs } from '../components/ui'
import { call } from '../lib/api'
import { useApp } from '../lib/store'
import { sign } from '../lib/plain'
import { useAnnounce } from '../lib/voice'
import { useQuery } from '../lib/useQuery'
import { LalKitabView } from './LalKitab'

const currentAge = (p: Profile) => {
  const now = toLocal(Date.now(), p.timezone)
  const [y, m, d] = p.birthDate.split('-').map(Number) as [number, number, number]
  return Math.max(0, Math.min(119, now.year - y - (now.month < m || (now.month === m && now.day < d) ? 1 : 0)))
}

export default function Varshphal() {
  return <ProfileGate title="Varshphal" lead="Annual charts in two separate traditions. Their results are never combined.">{(p) => <Years key={p.id} p={p} />}</ProfileGate>
}

function Years({ p }: { p: Profile }) {
  const [system, setSystem] = useState<'tajika' | 'lalkitab'>('tajika')
  const [age, setAge] = useState(() => currentAge(p))
  return (
    <>
      <Tabs label="Annual chart system" value={system} onChange={setSystem} options={[{ id: 'tajika', label: 'Vedic (Tajika)' }, { id: 'lalkitab', label: 'Lal Kitab' }]} />
      <div className="mb-5 flex flex-wrap items-end gap-4">
        <div className="w-56"><Field label="Completed years of age">{(f) => <Stepper {...f} min={0} max={119} value={age} onChange={setAge} />}</Field></div>
        {system === 'tajika' && <ReportButton input={{ kind: 'varshphal', profileId: p.id, age }} />}
      </div>
      {system === 'tajika' ? <Tajika p={p} age={age} /> : <LkYear p={p} year={age + 1} />}
    </>
  )
}

function Tajika({ p, age }: { p: Profile; age: number }) {
  const settings = useApp((s) => s.settings)
  const q = useQuery(`${p.id}${p.updatedAt}${age}${JSON.stringify(settings)}`, () => call('varshphal:tajika', { profileId: p.id, age }))
  const plain = q.data ? `This chart is for the year that begins after ${q.data.year.age} completed ${q.data.year.age === 1 ? 'year' : 'years'} of age. The rising sign for that year is ${sign(Math.floor(q.data.year.chart.ascendant / 30) % 12)}.` : null
  useAnnounce(plain)
  if (q.error) return <ErrorNote text={q.error} retry={q.reload} />
  if (!q.data) return <Loading screen />
  const y = q.data.year
  const k = buildKundali(y.chart)
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <Plain text={plain} className="lg:col-span-2" />
      <ChartView style={settings.chartStyle} ascSign={k.ascendantSign} items={k.planets} caption={`Annual chart after ${y.age} completed years, cast for the birthplace`} />
      <div className="space-y-5">
        <Panel title="Solar year"><dl className="grid gap-3 sm:grid-cols-2">{[['Begins', `${formatDate(k.utc, p.timezone)} ${formatTime(k.utc, p.timezone)}`], ['Ends', formatDate(y.end, p.timezone)], ['Annual Lagna', <Rashi sign={k.ascendantSign} />], ['Muntha', <Rashi sign={y.munthaSign}>{SIGNS[y.munthaSign]}, house {y.munthaHouse}</Rashi>], ['Muntha lord', GRAHA_NAMES[y.munthaLord]]].map(([a, b]) => <div key={a as string}><dt className="text-sm text-muted">{a}</dt><dd className="font-medium">{b}</dd></div>)}</dl></Panel>
        <Panel title="Mudda Dasha"><Table head={['Lord', 'From', 'To']} rows={y.mudda.map((m) => ({ key: m.lord, cells: [GRAHA_NAMES[m.lord], formatDate(m.start, p.timezone), formatDate(m.end, p.timezone)] }))} /></Panel>
      </div>
      <Panel title="Planets" className="lg:col-span-2"><Table numeric={[3]} head={['Graha', 'Rashi', 'Degree', 'House', 'Nakshatra']} rows={k.planets.map((x) => ({ key: x.graha, cells: [GRAHA_NAMES[x.graha], <Rashi sign={x.sign} />, formatDms(x.degree), x.house, x.nakshatra] }))} /></Panel>
    </div>
  )
}

function LkYear({ p, year }: { p: Profile; year: number }) {
  const rules = useApp((s) => s.settings.lalKitabRuleSet)
  const q = useQuery(`${p.id}${p.updatedAt}${year}${rules}`, () => call('lalkitab:varshphal', { profileId: p.id, runningYear: year }))
  if (q.error) return <ErrorNote text={q.error} retry={q.reload} />
  return q.data ? <LalKitabView analysis={q.data.analysis} placements={q.data.placements} caption={`Lal Kitab annual chart, running year ${year}`} /> : <Loading screen />
}
