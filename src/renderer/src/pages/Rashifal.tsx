import { useState } from 'react'
import { BriefcaseBusiness, ChevronLeft, ChevronRight, Coins, Heart, Leaf } from 'lucide-react'
import { addDays } from '@engine/astro/time'
import { GRAHA_NAMES, SIGNS, SIGNS_EN } from '@engine/names'
import type { Area, AreaReading, SignReading } from '@engine/rashifal'
import { buildKundali } from '@engine/vedic/kundali'
import { DatePicker } from '../components/DatePicker'
import { Plain } from '../components/Plain'
import { Rashi, RashiIcon } from '../components/RashiIcon'
import { RashiView } from '../components/RashiView'
import { Badge, Button, ErrorNote, Loading, PageHeader, Panel, Table } from '../components/ui'
import { call } from '../lib/api'
import { todayIn } from '../lib/format'
import { clock, dayOf, rashifalLine, scoreWord } from '../lib/plain'
import { useApp } from '../lib/store'
import { useQuery } from '../lib/useQuery'
import { useAnnounce } from '../lib/voice'

const AREA: Record<Area, [string, typeof Heart]> = { work: ['Work', BriefcaseBusiness], money: ['Money', Coins], love: ['Love and family', Heart], health: ['Health', Leaf] }
const names = (list: AreaReading['helps']) => list.map((g) => GRAHA_NAMES[g]).join(' and ')
const reason = (a: AreaReading) => (!a.tests.length ? `${names(a.helps)} support this.` : !a.helps.length ? `${names(a.tests)} ask for patience.` : `${names(a.helps)} supports this, while ${names(a.tests)} asks for patience.`)

const Score = ({ value }: { value: number }) => <span role="img" aria-label={`${value} out of 5`} className="inline-flex gap-1">{[1, 2, 3, 4, 5].map((n) => <span key={n} className={`score-pip ${n <= value ? 'score-on' : ''}`} />)}</span>

/** Today's reading for each of the twelve rashis. */
export default function Rashifal() {
  const { settings, profiles, profileId } = useApp()
  const { place } = settings
  const today = todayIn(place.timezone)
  const [date, setDate] = useState(today)
  const [picked, setPicked] = useState<number | null>(null)
  const person = profiles.find((p) => p.id === profileId)
  const q = useQuery(date + JSON.stringify(settings), () => call('rashifal:day', { date, place }))
  const own = useQuery(person ? person.id + person.updatedAt + settings.ayanamsa : null, async () => buildKundali((await call('kundali:get', { profileId: person!.id })).raw).planets[1]!.sign)
  const ready = !own.loading
  const sign = picked ?? own.data ?? 0
  const r = ready ? q.data?.signs[sign] : undefined
  const day = date === today ? 'Today' : date === addDays(today, 1) ? 'Tomorrow' : 'On this day'
  const plain = r ? rashifalLine(r, day) : null
  useAnnounce(plain)
  const show = (n: number) => { setPicked(n); document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' }) }
  return (
    <>
      <PageHeader title="Rashifal" lead={`${date === today ? 'Today' : date} for each Moon sign, at sunrise in ${place.placeName}`}>
        <Button aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={16} aria-hidden /></Button>
        <div className="w-44"><DatePicker aria-label="Date" value={date} complete onChange={setDate} /></div>
        <Button aria-label="Next day" onClick={() => setDate(addDays(date, 1))}><ChevronRight size={16} aria-hidden /></Button>
      </PageHeader>
      {q.error ? <ErrorNote text={q.error} retry={q.reload} /> : !r || !q.data ? <Loading screen /> : (
        <>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <RashiView sign={sign} />
            <section aria-label={`Rashifal for ${SIGNS[sign]}`} className="space-y-4">
              <div>
                <h2 className="glow font-display text-3xl leading-tight font-semibold">{SIGNS[sign]} <span className="text-lg font-normal text-muted">{SIGNS_EN[sign]}</span></h2>
                <p className="mt-1.5 flex flex-wrap items-center gap-3"><Score value={r.score} /><b>{scoreWord(r.score)}</b>{sign === own.data && person && <Badge tone="good">Moon sign of {person.name}</Badge>}</p>
              </div>
              <Plain text={plain} />
              <Areas reading={r} />
              <dl className="hud grid grid-cols-3 gap-3 p-4 text-sm">
                {([['Colour', r.support.colour], ['Number', r.support.number], ['Supporting graha', GRAHA_NAMES[r.support.graha]]] as const).map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="font-display text-lg font-semibold">{v}</dd></div>)}
              </dl>
            </section>
          </div>

          <h2 className="hud-title mt-8 mb-3">All twelve rashis</h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {q.data.signs.map((s) => (
              <li key={s.sign}>
                <button type="button" aria-pressed={s.sign === sign} aria-label={`${SIGNS[s.sign]}, ${SIGNS_EN[s.sign]}`} onClick={() => show(s.sign)} className="rashi-card">
                  <RashiIcon sign={s.sign} detail className="size-24" />
                  <span className="min-w-0"><span className="block font-display text-lg leading-tight font-semibold">{SIGNS[s.sign]} <span className="text-sm font-normal text-muted">{SIGNS_EN[s.sign]}</span></span><Score value={s.score} /><span className="mt-1 block text-sm leading-snug">{s.summary}</span></span>
                </button>
              </li>
            ))}
          </ul>

          <Panel title={`Why: the grahas counted from ${SIGNS[sign]}`} className="mt-6">
            <Table numeric={[2]} head={['Graha', 'Now in', 'House from your sign', 'By tradition']} rows={r.transits.map((t) => ({ key: t.graha, cells: [<b>{GRAHA_NAMES[t.graha]}{t.retrograde && ' (retrograde)'}</b>, <Rashi sign={t.sign} />, t.house, <Badge tone={t.good ? 'good' : 'plain'}>{t.good ? 'Helps' : 'Asks for patience'}</Badge>] }))} />
            <p className="mt-3 max-w-[80ch] text-sm text-muted">
              Rashifal follows the Moon sign, not the Sun sign used in newspapers. It compares today’s sky with the sign alone, so it is the same for everyone born under it and says less than a full chart.
              {q.data.moonLeaves && ` The Moon moves on to ${SIGNS[(q.data.moonSign + 1) % 12]} at ${clock(q.data.moonLeaves, place.timezone)} on ${dayOf(q.data.moonLeaves, place.timezone)}, and the mood changes with it.`} It is a tradition, not a forecast to base medical, legal or money decisions on.
            </p>
          </Panel>
        </>
      )}
    </>
  )
}

const Areas = ({ reading }: { reading: SignReading }) => (
  <ul className="grid gap-3 sm:grid-cols-2">
    {reading.areas.map((a) => {
      const [name, Icon] = AREA[a.area]
      return (
        <li key={a.area} className="hud p-4">
          <h3 className="mb-1.5 flex items-center gap-2 font-display font-semibold"><Icon size={17} aria-hidden className="text-accent" />{name}<span className="ml-auto"><Score value={a.score} /></span></h3>
          <p>{a.text}</p><p className="mt-1 text-sm text-muted">{reason(a)}</p>
        </li>
      )
    })}
  </ul>
)
