import { useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, formatDate, formatTime } from '@engine/astro/time'
import type { CalendarDay } from '@engine/calendar'
import { labels } from '@engine/i18n/labels'
import { CALENDARS, monthName, NAMES, nationalMonth, type CalendarId, type Lang } from '@engine/i18n/names'
import { SIGNS } from '@engine/names'
import { RITUS } from '@engine/panchang/names'
import type { Segment } from '@engine/panchang'
import { placeSchema, type Place } from '@shared/contracts'
import { LanguageSelect } from '../components/LanguageSelect'
import { DatePicker } from '../components/DatePicker'
import { Rashi } from '../components/RashiIcon'
import { Plain } from '../components/Plain'
import { PlaceFields } from '../components/PlaceFields'
import { Button, Dialog, ErrorNote, Loading, PageHeader, Panel, Select, Tabs } from '../components/ui'
import { call } from '../lib/api'
import { todayIn } from '../lib/format'
import { useApp } from '../lib/store'
import { dayLine } from '../lib/plain'
import { useAnnounce } from '../lib/voice'
import { useQuery } from '../lib/useQuery'

const signIndex = (name: string) => Math.max(0, SIGNS.findIndex((s) => s === name))

const CALENDAR_LABELS: Record<CalendarId, string> = { hindu: 'Hindu calendar', telugu: 'Telugu calendar', national: 'Indian national calendar' }

/** The month that holds a date, in the calendar of the settings. Moving within the month needs no new calculation. */
function useCalendar(date: string, place: Place) {
  const settings = useApp((s) => s.settings)
  const [year, month] = date.split('-').map(Number) as [number, number]
  const { calendar } = settings
  return useQuery(`${year}-${month}${JSON.stringify([place, settings])}`, () => call('panchang:month', { year, month, place, calendar }))
}

export default function Panchang() {
  const { settings, saveSettings } = useApp()
  /** Chosen on this screen only. Without one it follows the default place, which can change when the location is found. */
  const [own, setPlace] = useState<Place | null>(null)
  const place = own ?? settings.place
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
      <div className="mb-4 flex flex-wrap gap-2">
        <Select aria-label="Calendar" className="w-60!" value={settings.calendar} onChange={(e) => void saveSettings({ calendar: e.target.value as CalendarId })}>{CALENDARS.map((c) => <option key={c} value={c}>{CALENDAR_LABELS[c]}</option>)}</Select>
        <LanguageSelect />
      </div>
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
  const lang = settings.language
  const [n, t] = [NAMES[lang], labels(lang)]
  const q = useQuery(date + JSON.stringify([place, settings]), () => call('panchang:day', { date, place }))
  const today = useCalendar(date, place).data?.find((d) => d.date === date)
  const plain = q.data ? dayLine(q.data, date === todayIn(place.timezone) ? Date.now() : null) : null
  useAnnounce(plain)
  if (q.error) return <ErrorNote text={q.error} />
  const p = q.data
  if (!p) return <Loading screen />
  const at = (ms: number | null) => (ms === null ? t('noRise') : `${formatTime(ms, p.timezone)}${formatDate(ms, p.timezone) === p.date ? '' : ` (${formatDate(ms, p.timezone).slice(5)})`}`)
  const span = (x: { start: number; end: number }) => (lang === 'en' ? `${at(x.start)} to ${at(x.end)}` : `${at(x.start)} – ${at(x.end)}`)
  const until = (ms: number) => ({ en: `until ${at(ms)}`, hi: `${at(ms)} तक`, te: `${at(ms)} వరకు` })[lang]
  const Limb = ({ title, list, name }: { title: string; list: Segment[]; name: (i: number) => string }) => (
    <Panel title={title}><ul className="space-y-1">{list.map((s) => <li key={s.start} className="flex justify-between gap-4"><span className="font-medium">{name(s.index)}</span><span className="text-sm text-muted tabular-nums">{until(s.end)}</span></li>)}</ul></Panel>
  )
  const Facts = ({ title, rows }: { title: string; rows: [string, ReactNode][] }) => (
    <Panel title={title}><dl className="space-y-1.5">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-medium tabular-nums">{v}</dd></div>)}</dl></Panel>
  )
  const sign = (name: string) => { const i = signIndex(name); return <Rashi sign={i}>{n.signs[i]}</Rashi> }
  const l = today?.lunar
  return (
    <div lang={lang} className="grid gap-5 lg:grid-cols-2">
      {lang === 'en' && <Plain text={plain} className="lg:col-span-2" />}
      {!!today?.festivals.length && <p className="plain font-display text-lg lg:col-span-2"><span className="text-muted">{t('festivals')}</span><b>{today.festivals.map((f) => f.name[lang]).join(', ')}</b></p>}
      <Limb title={t('tithi')} list={p.tithi} name={(i) => n.tithis[i]!} /><Limb title={t('nakshatra')} list={p.nakshatra} name={(i) => n.nakshatras[i]!} /><Limb title={t('yoga')} list={p.yoga} name={(i) => n.yogas[i]!} /><Limb title={t('karana')} list={p.karana} name={n.karana} />
      <Facts title={t('sunAndMoon')} rows={[[t('sunrise'), at(p.sunrise)], [t('sunset'), at(p.sunset)], [t('moonrise'), at(p.moonrise)], [t('moonset'), at(p.moonset)], [t('sunIn'), sign(p.sunSign)], [t('moonIn'), sign(p.moonSign)]]} />
      <Facts title={t('calendar')} rows={[
        [t('vara'), lang === 'en' ? `${p.vara.name} (${p.vara.english})` : n.weekdays[p.vara.index]],
        ...(l ? [[t('month'), monthName(n, l.month, l.isAdhika)], [t('paksha'), n.paksha[l.tithi < 15 ? 0 : 1]], [t('vikram'), String(l.vikram)], [t('shaka'), String(l.shaka)], [t('samvatsara'), n.samvatsaras[l.samvatsara]]] satisfies [string, ReactNode][] : []),
        [t('ritu'), n.ritus[RITUS.indexOf(p.ritu)]], [t('ayana'), n.ayana[p.ayana === 'Uttarayana' ? 0 : 1]],
        ...(today ? [[t('national'), nationalDay(lang, today)]] satisfies [string, ReactNode][] : []),
      ]} />
      <Facts title={t('good')} rows={[[t('brahma'), span(p.brahmaMuhurta)], [t('abhijit'), span(p.abhijit)]]} />
      <Facts title={t('avoid')} rows={[[t('rahuKaal'), span(p.rahuKaal)], [t('yamaganda'), span(p.yamaganda)], [t('gulika'), span(p.gulika)]]} />
    </div>
  )
}

const nationalDay = (lang: Lang, d: CalendarDay) => `${d.national.day} ${nationalMonth(lang, d.national.month)} ${d.national.year}`

/** Lunar or Saka months and years that the page covers, such as "Margashirsha, Pausha · Vikram Samvat 2083". */
function heading(calendar: CalendarId, lang: Lang, days: CalendarDay[]): string {
  const [n, t] = [NAMES[lang], labels(lang)]
  const once = (list: (string | number)[]) => [...new Set(list)].join(', ')
  if (calendar === 'national') return `${once(days.map((d) => nationalMonth(lang, d.national.month)))} · ${t('shaka')} ${once(days.map((d) => d.national.year))}`
  const lunar = days.flatMap((d) => d.lunar ?? [])
  const months = once(lunar.map((l) => monthName(n, l.month, l.isAdhika)))
  if (calendar === 'hindu') return `${months} · ${t('vikram')} ${once(lunar.map((l) => l.vikram))}`
  const year = once(lunar.map((l) => n.samvatsaras[l.samvatsara]!))
  return `${months} · ${lang === 'te' ? `శ్రీ ${year} నామ సంవత్సరం` : lang === 'hi' ? `${year} संवत्सर` : `${year} Samvatsara`} · ${t('shaka')} ${once(lunar.map((l) => l.shaka))}`
}

function Month({ date, place, open }: { date: string; place: Place; open: (d: string) => void }) {
  const { calendar, language: lang } = useApp((s) => s.settings)
  const n = NAMES[lang]
  const [year, month] = date.split('-').map(Number) as [number, number]
  const q = useCalendar(date, place)
  if (q.error) return <ErrorNote text={q.error} />
  if (!q.data) return <Loading screen />
  const days = q.data
  const offset = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  return (
    <div lang={lang}>
      <h2 className="text-xl">{n.civilMonths[month - 1]} {year}</h2>
      <p className="mb-3 text-muted">{heading(calendar, lang, days)}</p>
      <div className="grid grid-cols-7 gap-1 text-sm">
        {n.weekdaysShort.map((d) => <div key={d} className="px-2 py-1 text-muted">{d}</div>)}
        {Array.from({ length: offset }, (_, i) => <div key={`e${i}`} />)}
        {days.map((d, i) => {
          const l = d.lunar
          const before = days[i - 1]?.lunar
          // A month is named on the first day that belongs to it.
          const fresh = l && (!before || before.month !== l.month || before.isAdhika !== l.isAdhika)
          return (
            <button key={d.date} type="button" onClick={() => open(d.date)} className={`flex min-h-24 min-w-0 flex-col items-start justify-start rounded-md border p-2 text-left hover:border-accent ${calendar !== 'national' && (l?.tithi === 14 || l?.tithi === 29) ? 'border-gold bg-warn-soft' : 'border-line bg-panel/85'} ${d.date === todayIn(place.timezone) ? 'ring-2 ring-accent' : ''}`}>
              <span className="font-display text-lg">{Number(d.date.slice(8))}</span>
              {calendar === 'national' ? <span className="block leading-snug font-medium">{d.national.day} {nationalMonth(lang, d.national.month)}</span> : (
                <>
                  {fresh && <span className="block leading-snug text-accent">{monthName(n, l.month, l.isAdhika)}</span>}
                  <span className="block leading-snug font-medium">{l ? n.tithis[l.tithi] : 'No sunrise'}</span>{l && <span className="block leading-snug text-muted">{n.nakshatras[l.nakshatra]}</span>}
                </>
              )}
              {d.festivals.map((f) => <span key={f.id} className="block max-w-full leading-snug font-semibold break-words text-gold">{f.name[lang]}</span>)}
            </button>
          )
        })}
      </div>
      <p lang="en" className="mt-3 text-sm text-muted">{calendar === 'national' ? 'The official civil calendar of India. It follows fixed dates and does not depend on the place.' : 'Tithi and nakshatra at sunrise. Purnima and Amavasya are highlighted. Festivals follow the common rules for this place; a temple or family custom can differ by a day.'}</p>
    </div>
  )
}
