import { useMemo, useState } from 'react'
import { ayanamsaLabel } from '@engine/astro/ayanamsa'
import { formatDms } from '@engine/astro/math'
import { formatDate, formatTime } from '@engine/astro/time'
import { GRAHA_NAMES, SIGNS } from '@engine/names'
import { buildKundali, countHouse } from '@engine/vedic/kundali'
import type { Finding } from '@engine/vedic/analysis'
import { BHAVA } from '@engine/vedic/tables'
import { vargaSign, VARGAS, type VargaNumber } from '@engine/vedic/vargas'
import { ChartView } from '../components/ChartView'
import { Plain } from '../components/Plain'
import { Rashi, SignCards } from '../components/RashiIcon'
import { ProfileGate, ReportButton } from '../components/ProfileGate'
import { Badge, Button, ErrorNote, Field, Loading, Panel, Select, Table, Tabs } from '../components/ui'
import { call, type Outputs } from '../lib/api'
import { useApp } from '../lib/store'
import { birthLine } from '../lib/plain'
import { useAnnounce } from '../lib/voice'
import { useQuery } from '../lib/useQuery'

type Tab = 'chart' | 'planets' | 'vargas' | 'analysis' | 'transits'
export default function Vedic() {
  const { attempt, settings, notify } = useApp()
  return (
    <ProfileGate title="Vedic Astrology" lead="Parashari chart with sidereal positions, divisional charts, yogas and doshas."
      actions={(p) => <><Button onClick={() => void attempt(async () => { const r = await call('data:exportProfile', { profileId: p.id }); if (r.path) notify(`Exported to ${r.path}`) })}>Export</Button><ReportButton input={{ kind: 'kundali', profileId: p.id }} /></>}>
      {(p) => <Load key={p.id} profileId={p.id} stamp={`${p.updatedAt}${JSON.stringify(settings)}`} />}
    </ProfileGate>
  )
}

function Load({ profileId, stamp }: { profileId: string; stamp: string }) {
  const q = useQuery(profileId + stamp, () => call('kundali:get', { profileId }))
  if (q.error) return <ErrorNote text={q.error} retry={q.reload} />
  return q.data ? <Kundali d={q.data} /> : <Loading screen />
}

function Kundali({ d }: { d: Outputs['kundali:get'] }) {
  const style = useApp((s) => s.settings.chartStyle)
  const [tab, setTab] = useState<Tab>('chart')
  const [varga, setVarga] = useState<VargaNumber>(9)
  const k = useMemo(() => buildKundali(d.raw), [d.raw])
  const tz = d.profile.timezone
  const sun = k.planets[0]!
  const moon = k.planets[1]!
  const plain = birthLine({ ascendantSign: k.ascendantSign, moonSign: moon.sign, star: moon.nakshatra })
  useAnnounce(`${d.profile.name}'s Kundali is ready. ${plain}`)
  const vargaItems = (n: VargaNumber) => k.planets.map((p) => ({ graha: p.graha, retrograde: p.retrograde, house: countHouse(vargaSign(k.ascendant, n), vargaSign(p.longitude, n)) }))
  const v = VARGAS.find((x) => x.d === varga)!
  return (
    <>
      {d.timeStatus !== 'ok' && <p role="status" className="mb-4 rounded-md bg-warn-soft p-3 text-sm text-warn">{d.timeStatus === 'ambiguous' ? 'This clock time occurred twice that day. The earlier one was used.' : 'This clock time was skipped by a daylight-saving change. Please check it.'}</p>}
      <Tabs label="Kundali sections" value={tab} onChange={setTab} options={[{ id: 'chart', label: 'Kundali' }, { id: 'planets', label: 'Planets and bhavas' }, { id: 'vargas', label: 'Divisional charts' }, { id: 'analysis', label: 'Analysis' }, { id: 'transits', label: 'Sade Sati' }]} />
      {tab === 'chart' && <Plain text={plain} className="mb-5" />}
      {tab === 'chart' && <SignCards className="mb-5" cards={[
        { label: 'Rising sign (Lagna)', sign: k.ascendantSign, detail: `star ${k.ascendantNakshatra}` }, { label: 'Sun sign (Surya)', sign: sun.sign, detail: `star ${sun.nakshatra}` }, { label: 'Moon sign (Chandra)', sign: moon.sign, detail: `birth star ${moon.nakshatra}` },
      ]} />}
      {tab === 'chart' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,28rem)_1fr]">
          <ChartView style={style} ascSign={k.ascendantSign} items={k.planets} caption="Rashi chart (D1)" />
          <Panel title="Birth details" className="self-start">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {[['Lagna', `${SIGNS[k.ascendantSign]} ${formatDms(k.ascendant % 30)}`], ['Lagna nakshatra', `${k.ascendantNakshatra}, pada ${k.ascendantPada}`], ['Moon sign', SIGNS[k.planets[1]!.sign]], ['Birth nakshatra', `${k.planets[1]!.nakshatra}, pada ${k.planets[1]!.pada}`],
                ['Tithi', d.birthPanchang.tithi], ['Yoga', d.birthPanchang.yoga], ['Karana', d.birthPanchang.karana], ['Born', `${d.profile.birthDate} ${d.profile.birthTime}`], ['Place', d.profile.placeName], ['UTC time', `${formatDate(k.utc, '+00:00')} ${formatTime(k.utc, '+00:00', true)}`],
                ['Ayanamsa', `${ayanamsaLabel(d.ayanamsa)} ${formatDms(k.ayanamsaValue)}`], ['Lunar node', d.nodeType === 'mean' ? 'Mean' : 'True']].map(([a, b]) => <div key={a}><dt className="text-sm text-muted">{a}</dt><dd className="font-medium">{b}</dd></div>)}
            </dl>
          </Panel>
        </div>
      )}
      {tab === 'planets' && (
        <div className="space-y-5">
          <Panel title="Graha positions"><Table numeric={[3, 5]} head={['Graha', 'Rashi', 'Degree', 'House', 'Nakshatra', 'Pada', 'Lord', 'State']} rows={k.planets.map((p) => ({ key: p.graha, cells: [
            <b>{GRAHA_NAMES[p.graha]}</b>, <Rashi sign={p.sign} />, <span className="tabular-nums">{formatDms(p.degree)}</span>, p.house, p.nakshatra, p.pada, GRAHA_NAMES[p.nakshatraLord],
            <span className="flex flex-wrap gap-1">{p.dignity && <Badge tone={p.dignity === 'debilitated' ? 'warn' : 'good'}>{p.dignity}</Badge>}{p.retrograde && <Badge>retrograde</Badge>}{p.combust && <Badge tone="warn">combust</Badge>}</span>] }))} /></Panel>
          <Panel title="Bhavas"><Table numeric={[0]} head={['House', 'Bhava', 'Concerns', 'Rashi', 'Sripati midpoint', 'Occupants']} rows={BHAVA.map(([name, topic], i) => ({ key: name, cells: [i + 1, <b>{name}</b>, topic, <Rashi sign={(k.ascendantSign + i) % 12} />, `${SIGNS[Math.floor(k.bhavaMadhya[i]! / 30)]} ${formatDms(k.bhavaMadhya[i]! % 30)}`, k.planets.filter((p) => p.house === i + 1).map((p) => GRAHA_NAMES[p.graha]).join(', ') || 'Empty'] }))} />
            <p className="mt-3 text-sm text-muted">Occupants use whole-sign houses. Sripati midpoints are shown for reference.</p></Panel>
        </div>
      )}
      {tab === 'vargas' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,28rem)_1fr]">
          <ChartView style={style} ascSign={vargaSign(k.ascendant, varga)} items={vargaItems(varga)} caption={`${v.name} (D${v.d}), for ${v.topic}`} />
          <div className="space-y-4"><Field label="Divisional chart">{(p) => <Select {...p} value={varga} onChange={(e) => setVarga(Number(e.target.value) as VargaNumber)}>{VARGAS.map((x) => <option key={x.d} value={x.d}>D{x.d} {x.name}, {x.topic}</option>)}</Select>}</Field>
            <Table head={['Graha', 'Rashi', 'House']} numeric={[2]} rows={vargaItems(varga).map((i, n) => ({ key: i.graha, cells: [GRAHA_NAMES[i.graha], <Rashi sign={vargaSign(k.planets[n]!.longitude, varga)} />, i.house] }))} /></div>
        </div>
      )}
      {tab === 'analysis' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2"><Panel title="Doshas"><Findings list={d.analysis.doshas} presentTone="warn" /></Panel><Panel title="Yogas"><Findings list={d.analysis.yogas} presentTone="good" /></Panel></div>
          <Panel title="Planet by planet"><dl className="space-y-3">{d.analysis.readings.map((r) => <div key={r.graha}><dt className="font-semibold">{GRAHA_NAMES[r.graha]}</dt><dd className="max-w-[75ch]">{r.text}</dd></div>)}</dl></Panel>
        </div>
      )}
      {tab === 'transits' && <Panel title="Saturn over the natal Moon"><Table head={['Phase', 'From', 'To', '']} rows={d.sadeSati.map((s) => ({ key: String(s.start), cells: [s.phase, formatDate(s.start, tz), formatDate(s.end, tz), Date.now() >= s.start && Date.now() < s.end ? <Badge tone="warn">Now</Badge> : ''] }))} /><p className="mt-3 text-sm text-muted">A phase can appear more than once when Saturn turns retrograde and crosses back.</p></Panel>}
    </>
  )
}

export const Findings = ({ list, presentTone }: { list: Finding[]; presentTone: 'good' | 'warn' }) => (
  <ul className="space-y-3">{list.map((f) => (
    <li key={f.id}><div className="flex items-center gap-2"><b>{f.name}</b><Badge tone={f.present ? presentTone : 'plain'}>{f.present ? 'Present' : 'Not present'}</Badge></div>
      <p className="text-sm text-muted">{f.detail}{f.mitigations.map((m) => ` ${m}, a traditional mitigating factor.`)}</p></li>
  ))}</ul>
)
