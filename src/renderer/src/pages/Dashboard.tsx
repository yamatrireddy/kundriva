import { formatTime } from '@engine/astro/time'
import { Button, Empty, ErrorNote, Loading, PageHeader, Panel, Table } from '../components/ui'
import { call } from '../lib/api'
import { bytes, todayIn } from '../lib/format'
import { useApp } from '../lib/store'
import { useQuery } from '../lib/useQuery'

export default function Dashboard() {
  const { profiles, settings, go } = useApp()
  const place = settings.place
  const date = todayIn(place.timezone)
  const day = useQuery(`${date}${JSON.stringify(settings)}`, () => call('panchang:day', { date, place }))
  const info = useQuery('info', () => call('app:info'))
  const t = (ms: number) => formatTime(ms, place.timezone)
  const p = day.data
  return (
    <>
      <PageHeader title="Today" lead={`${date}, ${place.placeName}`}>
        <Button onClick={() => go('matching')}>Match two Kundalis</Button>
        <Button variant="primary" onClick={() => go('generate')}>Generate Kundali</Button>
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <Panel title="Panchang" actions={<Button variant="quiet" onClick={() => go('panchang')}>Open full Panchang</Button>}>
          {day.error && <ErrorNote text={day.error} />}
          {day.loading && !p && <Loading />}
          {p && (
            <>
              <p className="font-display text-2xl">{p.tithi[0]!.name}</p>
              <p className="text-muted">{p.month.name}, {p.paksha} Paksha, Vikram Samvat {p.vikram}</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                {[['Nakshatra', p.nakshatra[0]!.name], ['Yoga', p.yoga[0]!.name], ['Vara', p.vara.name], ['Sunrise', t(p.sunrise)], ['Sunset', t(p.sunset)], ['Rahu Kaal', `${t(p.rahuKaal.start)} to ${t(p.rahuKaal.end)}`]].map(([k, v]) => (
                  <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-medium tabular-nums">{v}</dd></div>
                ))}
              </dl>
            </>
          )}
        </Panel>
        <Panel title="On this computer">
          {info.data ? (
            <dl className="space-y-2 text-sm">
              {[['Birth profiles', info.data.counts.profiles], ['Stored Kundalis', info.data.counts.kundalis], ['Saved matches', info.data.counts.matches], ['Reports', info.data.counts.reports], ['Database size', bytes(info.data.databaseSize)]].map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-line pb-2 last:border-0"><dt className="text-muted">{k}</dt><dd className="font-medium tabular-nums">{v}</dd></div>
              ))}
            </dl>
          ) : <Loading label="Reading" />}
        </Panel>
      </div>
      <h2 className="mt-8 mb-3 text-xl">Recent profiles</h2>
      {profiles.length ? (
        <Table head={['Name', 'Relation', 'Born', 'Place', '']} rows={[...profiles].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6).map((x) => ({
          key: x.id, cells: [<b>{x.name}</b>, <span className="capitalize">{x.relation}</span>, `${x.birthDate} ${x.birthTime}`, x.placeName, <Button variant="quiet" onClick={() => go('vedic', x.id)}>Open Kundali</Button>],
        }))} />
      ) : <Empty title="Start with a birth profile" text="Enter a date, time and place of birth to generate the first Kundali."><Button variant="primary" onClick={() => go('generate')}>Generate Kundali</Button></Empty>}
    </>
  )
}
