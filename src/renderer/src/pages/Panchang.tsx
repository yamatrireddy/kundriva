import { useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, formatDate, formatTime } from '@engine/astro/time'
import { SIGNS } from '@engine/names'
import type { Segment } from '@engine/panchang'
import { placeSchema, type Place } from '@shared/contracts'
import { DatePicker } from '../components/DatePicker'
import { Rashi } from '../components/RashiIcon'
import { Plain } from '../components/Plain'
import { PlaceFields } from '../components/PlaceFields'
import { Button, Dialog, ErrorNote, Loading, PageHeader, Panel, Tabs } from '../components/ui'
import { call } from '../lib/api'
import { todayIn } from '../lib/format'
import { useApp } from '../lib/store'
import { dayLine } from '../lib/plain'
import { useAnnounce } from '../lib/voice'
import { useQuery } from '../lib/useQuery'

const signIndex = (name: string) => Math.max(0, SIGNS.findIndex((s) => s === name))

export default function Panchang() {
  const settings = useApp((s) => s.settings)
  const [place, setPlace] = useState<Place>(settings.place)
  const [draft, setDraft] = useState<Place | null>(null)
  const [date, setDate] = useState(() => todayIn(settings.place.timezone))
  const [tab, setTab] = useState<'day' | 'month'>('day')
  const parsed = draft && placeSchema.safeParse(draft)
  const move = (n: number) => {
    if (tab === 'day') return setDate(addDays(date, n))
    const [y, m] = date.split('-').map(Number) as [number, number]
    setDate(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10))
  }
  return (
    <>
      <PageHeader title="Panchang" lead={`${place.placeName} (${place.timezone})`}>
        <Button aria-label={`Previous ${tab}`} onClick={() => move(-1)}><ChevronLeft size={16} aria-hidden /></Button>
        <div className="w-44"><DatePicker aria-label="Date" value={date} complete onChange={setDate} /></div>
        <Button aria-label={`Next ${tab}`} onClick={() => move(1)}><ChevronRight size={16} aria-hidden /></Button>
        <Button onClick={() => setDraft(place)}>Change place</Button>
      </PageHeader>
      <Tabs label="Panchang view" value={tab} onChange={setTab} options={[{ id: 'day', label: 'Day' }, { id: 'month', label: 'Month' }]} />
      {tab === 'day' ? <Day date={date} place={place} /> : <Month date={date} place={place} open={(d) => { setDate(d); setTab('day') }} />}
      {draft && (
        <Dialog title="Place for Panchang" onClose={() => setDraft(null)}>
          <PlaceFields value={draft} onChange={setDraft} />
          <div className="mt-5 flex justify-end gap-2"><Button onClick={() => setDraft(null)}>Cancel</Button><Button variant="primary" disabled={!parsed?.success} onClick={() => { if (parsed?.success) { setPlace(parsed.data); setDraft(null) } }}>Use this place</Button></div>
        </Dialog>
      )}
    </>
  )
}

function Day({ date, place }: { date: string; place: Place }) {
  const settings = useApp((s) => s.settings)
  const q = useQuery(date + JSON.stringify([place, settings]), () => call('panchang:day', { date, place }))
  const plain = q.data ? dayLine(q.data, date === todayIn(place.timezone) ? Date.now() : null) : null
  useAnnounce(plain)
  if (q.error) return <ErrorNote text={q.error} />
  const p = q.data
  if (!p) return <Loading screen />
  const t = (ms: number | null) => (ms === null ? 'None before next sunrise' : `${formatTime(ms, p.timezone)}${formatDate(ms, p.timezone) === p.date ? '' : ` (${formatDate(ms, p.timezone).slice(5)})`}`)
  const span = (x: { start: number; end: number }) => `${t(x.start)} to ${t(x.end)}`
  const Limb = ({ title, list }: { title: string; list: Segment[] }) => (
    <Panel title={title}><ul className="space-y-1">{list.map((s) => <li key={s.start} className="flex justify-between gap-4"><span className="font-medium">{s.name}</span><span className="text-sm text-muted tabular-nums">until {t(s.end)}</span></li>)}</ul></Panel>
  )
  const Facts = ({ title, rows }: { title: string; rows: [string, ReactNode][] }) => (
    <Panel title={title}><dl className="space-y-1.5">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-medium tabular-nums">{v}</dd></div>)}</dl></Panel>
  )
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Plain text={plain} className="lg:col-span-2" />
      <Limb title="Tithi" list={p.tithi} /><Limb title="Nakshatra" list={p.nakshatra} /><Limb title="Yoga" list={p.yoga} /><Limb title="Karana" list={p.karana} />
      <Facts title="Sun and Moon" rows={[['Sunrise', t(p.sunrise)], ['Sunset', t(p.sunset)], ['Moonrise', t(p.moonrise)], ['Moonset', t(p.moonset)], ['Sun in', <Rashi sign={signIndex(p.sunSign)} />], ['Moon in', <Rashi sign={signIndex(p.moonSign)} />]]} />
      <Facts title="Calendar" rows={[['Vara', `${p.vara.name} (${p.vara.english})`], ['Month', p.month.name], ['Paksha', p.paksha], ['Vikram Samvat', String(p.vikram)], ['Shaka Samvat', String(p.shaka)], ['Samvatsara (southern)', p.samvatsara], ['Ritu', p.ritu], ['Ayana', p.ayana]]} />
      <Facts title="Favourable periods" rows={[['Brahma Muhurta', span(p.brahmaMuhurta)], ['Abhijit Muhurta', span(p.abhijit)]]} />
      <Facts title="Periods to avoid" rows={[['Rahu Kaal', span(p.rahuKaal)], ['Yamaganda', span(p.yamaganda)], ['Gulika', span(p.gulika)]]} />
    </div>
  )
}

function Month({ date, place, open }: { date: string; place: Place; open: (d: string) => void }) {
  const settings = useApp((s) => s.settings)
  const [year, month] = date.split('-').map(Number) as [number, number]
  const q = useQuery(`${year}-${month}${JSON.stringify([place, settings])}`, () => call('panchang:month', { year, month, place }))
  if (q.error) return <ErrorNote text={q.error} />
  if (!q.data) return <Loading screen />
  const offset = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  return (
    <>
      <h2 className="mb-3 text-xl">{new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h2>
      <div className="grid grid-cols-7 gap-1 text-sm">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="px-2 py-1 text-muted">{d}</div>)}
        {Array.from({ length: offset }, (_, i) => <div key={`e${i}`} />)}
        {q.data.map((d) => (
          <button key={d.date} type="button" onClick={() => open(d.date)} className={`flex min-h-24 flex-col items-start justify-start rounded-md border p-2 text-left hover:border-accent ${d.tithiIndex === 14 || d.tithiIndex === 29 ? 'border-gold bg-warn-soft' : 'border-line bg-panel/85'} ${d.date === todayIn(place.timezone) ? 'ring-2 ring-accent' : ''}`}>
            <span className="font-display text-lg">{Number(d.date.slice(8))}</span>
            <span className="block leading-tight font-medium">{d.tithi ?? 'No sunrise'}</span><span className="block leading-tight text-muted">{d.nakshatra}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">Tithi and nakshatra at sunrise. Purnima and Amavasya are highlighted.</p>
    </>
  )
}
