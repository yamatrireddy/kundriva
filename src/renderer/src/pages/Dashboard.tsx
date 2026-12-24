import { useEffect } from 'react'
import { formatTime } from '@engine/astro/time'
import { GRAHA_NAMES } from '@engine/names'
import { Badge, Button, Empty, ErrorNote, Loading, PageHeader, Panel, Table } from '../components/ui'
import { Plain } from '../components/Plain'
import { RashiIcon } from '../components/RashiIcon'
import { degreeIn, SkyDial } from '../components/SkyDial'
import { call } from '../lib/api'
import { bytes, todayIn } from '../lib/format'
import { useApp } from '../lib/store'
import { dayLine } from '../lib/plain'
import { greeting, useAnnounce, useVoice } from '../lib/voice'
import { useQuery } from '../lib/useQuery'

export default function Dashboard() {
  const { profiles, settings, go } = useApp()
  const place = settings.place
  const date = todayIn(place.timezone)
  const day = useQuery(`${date}${JSON.stringify(settings)}`, () => call('panchang:day', { date, place }))
  const sky = useQuery(`sky${JSON.stringify(settings)}`, () => call('sky:now'))
  const info = useQuery('info', () => call('app:info'))
  const reloadSky = sky.reload
  // The rising degree moves about half a degree in two minutes.
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) reloadSky() }, 120_000)
    return () => clearInterval(timer)
  }, [reloadSky])
  const t = (ms: number) => formatTime(ms, place.timezone)
  const p = day.data
  const now = Date.now()
  const inRahu = p && now >= p.rahuKaal.start && now < p.rahuKaal.end
  const briefed = useVoice((v) => v.briefed)
  const plain = p && dayLine(p, now)
  useAnnounce(plain, briefed)
  useEffect(() => { if (p) useVoice.setState({ briefed: true }) }, [p])
  return (
    <>
      <PageHeader title={greeting(Number(t(now).slice(0, 2)))} lead={`${date}, ${place.placeName}`}>
        <Button onClick={() => go('matching')}>Match two Kundalis</Button>
        <Button variant="primary" onClick={() => go('generate')}>Generate Kundali</Button>
      </PageHeader>
      <Plain text={plain} className="mb-5" />
      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <Panel title="The sky now">
          {sky.error && <ErrorNote text={sky.error} retry={sky.reload} />}
          {sky.loading && !sky.data && <Loading />}
          {sky.data && (
            <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,1fr)_auto]">
              <SkyDial sky={sky.data} timezone={place.timezone} />
              <dl className="text-sm">
                {[{ k: 'Lagna', lon: sky.data.ascendant, retro: false }, ...sky.data.positions.map((x) => ({ k: GRAHA_NAMES[x.graha], lon: x.longitude, retro: x.speed < 0 && x.graha !== 'Rahu' && x.graha !== 'Ketu' }))].map(({ k, lon, retro }) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-line py-1 last:border-0"><dt className="text-muted">{k}</dt><dd className="flex items-center gap-1.5 font-medium whitespace-nowrap tabular-nums"><RashiIcon sign={Math.floor(lon / 30) % 12} className="size-5 text-accent" />{degreeIn(lon)}{retro && <span className="text-gold" title="Retrograde"> R</span>}</dd></div>
                ))}
              </dl>
            </div>
          )}
        </Panel>
        <Panel title="Panchang" actions={<Button variant="quiet" onClick={() => go('panchang')}>Open full Panchang</Button>}>
          {day.error && <ErrorNote text={day.error} />}
          {day.loading && !p && <Loading />}
          {p && (
            <>
              <p className="glow font-display text-3xl">{p.tithi[0]!.name}</p>
              <p className="text-muted">{p.month.name}, {p.paksha} Paksha, Vikram Samvat {p.vikram}</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
                {[['Nakshatra', p.nakshatra[0]!.name], ['Yoga', p.yoga[0]!.name], ['Sunrise', t(p.sunrise)], ['Sunset', t(p.sunset)], ['Vara', p.vara.name], ['Rahu Kaal', <>{t(p.rahuKaal.start)} to {t(p.rahuKaal.end)} {inRahu && <Badge tone="warn">now</Badge>}</>]].map(([k, v]) => (
                  <div key={k as string}><dt className="text-sm text-muted">{k}</dt><dd className="font-display text-lg leading-snug tabular-nums">{v}</dd></div>
                ))}
              </dl>
            </>
          )}
        </Panel>
      </div>
      <Panel title="On this computer" className="mt-5">
        {info.data ? (
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {[['Birth profiles', info.data.counts.profiles], ['Stored Kundalis', info.data.counts.kundalis], ['Saved matches', info.data.counts.matches], ['Reports', info.data.counts.reports], ['Database size', bytes(info.data.databaseSize)]].map(([k, v]) => (
              <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-display text-2xl tabular-nums">{v}</dd></div>
            ))}
          </dl>
        ) : <Loading label="Reading" />}
      </Panel>
      <h2 className="hud-title mt-8 mb-3">Recent profiles</h2>
      {profiles.length ? (
        <Table head={['Name', 'Relation', 'Born', 'Place', '']} rows={[...profiles].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6).map((x) => ({
          key: x.id, cells: [<b>{x.name}</b>, <span className="capitalize">{x.relation}</span>, `${x.birthDate} ${x.birthTime}`, x.placeName, <Button variant="quiet" onClick={() => go('vedic', x.id)}>Open Kundali</Button>],
        }))} />
      ) : <Empty title="Start with a birth profile" text="Enter a date, time and place of birth to generate the first Kundali."><Button variant="primary" onClick={() => go('generate')}>Generate Kundali</Button></Empty>}
    </>
  )
}
