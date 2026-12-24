import { useMemo, useState } from 'react'
import { LanguageSelect } from '../components/LanguageSelect'
import { ayanamsaLabel } from '@engine/astro/ayanamsa'
import { formatDms } from '@engine/astro/math'
import { formatDate, formatTime } from '@engine/astro/time'
import { combustName, dignityName, labels, phaseName, retrogradeName, vargaName } from '@engine/i18n/labels'
import { monthName, NAMES, type Lang } from '@engine/i18n/names'
import { PHRASES } from '@engine/i18n/phrases'
import { nakshatraOf } from '@engine/names'
import { buildKundali, countHouse } from '@engine/vedic/kundali'
import type { Finding } from '@engine/vedic/analysis'
import { vargaSign, VARGAS, type VargaNumber } from '@engine/vedic/vargas'
import { ChartView } from '../components/ChartView'
import { Plain } from '../components/Plain'
import { Rashi, SignCards } from '../components/RashiIcon'
import { ProfileGate, ReportButton } from '../components/ProfileGate'
import { Badge, Button, ErrorNote, Field, Loading, Panel, Select, Table, Tabs } from '../components/ui'
import { call, type Outputs } from '../lib/api'
import { useApp } from '../lib/store'
import { birthLine, birthLineIn } from '../lib/plain'
import { useAnnounce } from '../lib/voice'
import { useQuery } from '../lib/useQuery'

type Tab = 'chart' | 'planets' | 'vargas' | 'analysis' | 'transits'
export default function Vedic() {
  const { attempt, settings, notify } = useApp()
  return (
    <ProfileGate title="Vedic Astrology" lead="Parashari chart with sidereal positions, divisional charts, yogas and doshas."
      actions={(p) => <><LanguageSelect /><Button onClick={() => void attempt(async () => { const r = await call('data:exportProfile', { profileId: p.id }); if (r.path) notify(`Exported to ${r.path}`) })}>Export</Button><ReportButton input={{ kind: 'kundali', profileId: p.id }} /></>}>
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
  const { lang } = d
  const [n, t] = [NAMES[lang], labels(lang)]
  const starOf = (lon: number) => n.nakshatras[nakshatraOf(lon)]!
  const k = useMemo(() => buildKundali(d.raw), [d.raw])
  const tz = d.profile.timezone
  const sun = k.planets[0]!
  const moon = k.planets[1]!
  const plain = birthLine({ ascendantSign: k.ascendantSign, moonSign: moon.sign, star: moon.nakshatra })
  useAnnounce(`${d.profile.name}'s Kundali is ready. ${plain}`)
  const pada = lang === 'en' ? 'pada' : t('pada')
  const vargaItems = (n: VargaNumber) => k.planets.map((p) => ({ graha: p.graha, retrograde: p.retrograde, house: countHouse(vargaSign(k.ascendant, n), vargaSign(p.longitude, n)) }))
  const v = vargaName(lang, varga)
  const { index } = d.birthPanchang
  const c = d.birthCalendar
  return (
    <div lang={lang}>
      {d.timeStatus !== 'ok' && <p lang="en" role="status" className="mb-4 rounded-md bg-warn-soft p-3 text-sm text-warn">{d.timeStatus === 'ambiguous' ? 'This clock time occurred twice that day. The earlier one was used.' : 'This clock time was skipped by a daylight-saving change. Please check it.'}</p>}
      <Tabs label="Kundali sections" value={tab} onChange={setTab} options={[{ id: 'chart', label: t('kundali') }, { id: 'planets', label: t('planetsAndBhavas') }, { id: 'vargas', label: t('divisional') }, { id: 'analysis', label: t('analysis') }, { id: 'transits', label: t('sadeSati') }]} />
      {tab === 'chart' && <Plain text={birthLineIn(lang, { ascendantSign: k.ascendantSign, moonSign: moon.sign, star: nakshatraOf(moon.longitude) })} spoken={plain} title={t('simpleWords')} className="mb-5" />}
      {tab === 'chart' && <SignCards className="mb-5" cards={[
        { label: t('risingSign'), sign: k.ascendantSign, name: n.signs[k.ascendantSign]!, detail: `${t('star')} ${starOf(k.ascendant)}` }, { label: t('sunSign'), sign: sun.sign, name: n.signs[sun.sign]!, detail: `${t('star')} ${starOf(sun.longitude)}` }, { label: t('moonSignCard'), sign: moon.sign, name: n.signs[moon.sign]!, detail: `${t('birthStar')} ${starOf(moon.longitude)}` },
      ]} />}
      {tab === 'chart' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,28rem)_1fr]">
          <ChartView style={style} ascSign={k.ascendantSign} items={k.planets} caption={t('rashiChart')} lang={lang} />
          <Panel title={t('birthDetails')} className="self-start">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {[[t('lagna'), `${n.signs[k.ascendantSign]} ${formatDms(k.ascendant % 30)}`], [t('lagnaNakshatra'), `${starOf(k.ascendant)}, ${pada} ${k.ascendantPada}`], [t('moonSign'), n.signs[moon.sign]], [t('birthNakshatra'), `${starOf(moon.longitude)}, ${pada} ${moon.pada}`],
                [t('tithi'), n.tithis[index.tithi]], [t('yoga'), n.yogas[index.yoga]], [t('karana'), n.karana(index.karana)], [t('vara'), n.weekdays[c.weekday]], [t('month'), `${monthName(n, c.month, c.isAdhika)}, ${n.paksha[index.tithi < 15 ? 0 : 1]}`], [t('samvatsara'), n.samvatsaras[c.samvatsara]], [t('vikram'), c.vikram], [t('shaka'), c.shaka],
                [t('born'), `${d.profile.birthDate} ${d.profile.birthTime}`], [t('place'), d.profile.placeName], [t('utc'), `${formatDate(k.utc, '+00:00')} ${formatTime(k.utc, '+00:00', true)}`],
                [t('ayanamsa'), `${ayanamsaLabel(d.ayanamsa)} ${formatDms(k.ayanamsaValue)}`], [t('node'), t(d.nodeType === 'mean' ? 'mean' : 'true')]].map(([a, b]) => <div key={a}><dt className="text-sm text-muted">{a}</dt><dd className="font-medium">{b}</dd></div>)}
            </dl>
          </Panel>
        </div>
      )}
      {tab === 'planets' && (
        <div className="space-y-5">
          <Panel title={t('positions')}><Table numeric={[3, 5]} head={[t('graha'), t('rashi'), t('degree'), t('house'), t('nakshatra'), t('pada'), t('lord'), t('state')]} rows={k.planets.map((p) => ({ key: p.graha, cells: [
            <b>{n.grahas[p.graha]}</b>, <Rashi sign={p.sign}>{n.signs[p.sign]}</Rashi>, <span className="tabular-nums">{formatDms(p.degree)}</span>, p.house, starOf(p.longitude), p.pada, n.grahas[p.nakshatraLord],
            <span className="flex flex-wrap gap-1">{p.dignity && <Badge tone={p.dignity === 'debilitated' ? 'warn' : 'good'}>{dignityName(lang, p.dignity)}</Badge>}{p.retrograde && <Badge>{retrogradeName(lang)}</Badge>}{p.combust && <Badge tone="warn">{combustName(lang)}</Badge>}</span>] }))} /></Panel>
          <Panel title={t('bhavas')}><Table numeric={[0]} head={[lang === 'en' ? t('house') : '#', t('bhava'), t('concerns'), t('rashi'), t('midpoint'), t('occupants')]} rows={PHRASES[lang].bhava.map(([name, topic], i) => ({ key: name, cells: [i + 1, <b>{name}</b>, topic, <Rashi sign={(k.ascendantSign + i) % 12}>{n.signs[(k.ascendantSign + i) % 12]}</Rashi>, `${n.signs[Math.floor(k.bhavaMadhya[i]! / 30)]} ${formatDms(k.bhavaMadhya[i]! % 30)}`, k.planets.filter((p) => p.house === i + 1).map((p) => n.grahas[p.graha]).join(', ') || t('empty')] }))} />
            <p className="mt-3 text-sm text-muted">{t('bhavaNote')}</p></Panel>
        </div>
      )}
      {tab === 'vargas' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,28rem)_1fr]">
          <ChartView style={style} ascSign={vargaSign(k.ascendant, varga)} items={vargaItems(varga)} caption={lang === 'en' ? `${v.name} (D${varga}), for ${v.topic}` : `${v.name} (D${varga}), ${v.topic}`} lang={lang} />
          <div className="space-y-4"><Field label={t('divisionalOne')}>{(p) => <Select {...p} value={varga} onChange={(e) => setVarga(Number(e.target.value) as VargaNumber)}>{VARGAS.map(({ d: x }) => <option key={x} value={x}>D{x} {vargaName(lang, x).name}, {vargaName(lang, x).topic}</option>)}</Select>}</Field>
            <Table head={[t('graha'), t('rashi'), t('house')]} numeric={[2]} rows={vargaItems(varga).map((i, at) => { const sign = vargaSign(k.planets[at]!.longitude, varga); return { key: i.graha, cells: [n.grahas[i.graha], <Rashi sign={sign}>{n.signs[sign]}</Rashi>, i.house] } })} /></div>
        </div>
      )}
      {tab === 'analysis' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2"><Panel title={t('doshas')}><Findings lang={lang} list={d.analysis.doshas} presentTone="warn" /></Panel><Panel title={t('yogas')}><Findings lang={lang} list={d.analysis.yogas} presentTone="good" /></Panel></div>
          <Panel title={t('byPlanet')}><dl className="space-y-3">{d.analysis.readings.map((r) => <div key={r.graha}><dt className="font-semibold">{n.grahas[r.graha]}</dt><dd className="max-w-[75ch]">{r.text}</dd></div>)}</dl></Panel>
        </div>
      )}
      {tab === 'transits' && <Panel title={t('saturnOverMoon')}><Table head={[t('phase'), t('from'), t('to'), '']} rows={d.sadeSati.map((s) => ({ key: String(s.start), cells: [phaseName(lang, s.phase), formatDate(s.start, tz), formatDate(s.end, tz), Date.now() >= s.start && Date.now() < s.end ? <Badge tone="warn">{t('now')}</Badge> : ''] }))} /><p className="mt-3 text-sm text-muted">{t('sadeSatiNote')}</p></Panel>}
    </div>
  )
}

export const Findings = ({ list, presentTone, lang = 'en' }: { list: Finding[]; presentTone: 'good' | 'warn'; lang?: Lang }) => (
  <ul className="space-y-3">{list.map((f) => (
    <li key={f.id}><div className="flex items-center gap-2"><b>{f.name}</b><Badge tone={f.present ? presentTone : 'plain'}>{labels(lang)(f.present ? 'present' : 'notPresent')}</Badge></div>
      <p className="text-sm text-muted">{f.detail}{f.mitigations.map((m) => (lang === 'en' ? ` ${m}, a traditional mitigating factor.` : ` ${m} (${labels(lang)('mitigating')}).`))}</p></li>
  ))}</ul>
)
