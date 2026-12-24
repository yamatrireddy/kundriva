import { GRAHA_NAMES } from '@engine/names'
import type { LalKitabPlanet } from '@engine/lalkitab'
import { ChartView } from '../components/ChartView'
import { Plain } from '../components/Plain'
import { ProfileGate, ReportButton } from '../components/ProfileGate'
import { Badge, ErrorNote, Loading, Panel, Table } from '../components/ui'
import { call, type Outputs } from '../lib/api'
import { useApp } from '../lib/store'
import { useAnnounce } from '../lib/voice'
import { useQuery } from '../lib/useQuery'

const STATUS = { exalted: 'exalted', debilitated: 'debilitated', own: 'own house', pakka: 'fixed house' }
export default function LalKitab() {
  const settings = useApp((s) => s.settings)
  return (
    <ProfileGate title="Lal Kitab" lead="House-based analysis with Aries fixed in the first house. It stands apart from the Vedic reading." actions={(p) => <ReportButton input={{ kind: 'lalkitab', profileId: p.id }} />}>
      {(p) => <Load key={p.id} profileId={p.id} stamp={`${p.updatedAt}${JSON.stringify(settings)}`} />}
    </ProfileGate>
  )
}

function Load({ profileId, stamp }: { profileId: string; stamp: string }) {
  const q = useQuery(profileId + stamp, () => call('lalkitab:get', { profileId }))
  const debts = q.data?.analysis.debts
  const plain = debts ? `Lal Kitab reads the chart by houses and suggests small remedies. ${debts.length ? `This chart shows ${debts.length === 1 ? 'one planetary debt, or rin' : `${debts.length} planetary debts, or rin`}: ${debts.map((d) => d.name).join(', ')}.` : 'This chart shows no planetary debt, or rin.'}` : null
  useAnnounce(plain)
  if (q.error) return <ErrorNote text={q.error} retry={q.reload} />
  if (!q.data) return <Loading screen />
  return (
    <>
      <Plain text={plain} className="mb-5" />
      <LalKitabView analysis={q.data.analysis} placements={q.data.placements} caption="Lal Kitab Kundali" />
      <Panel title="Planetary debts (Rin)" className="mt-5">
        {q.data.analysis.debts.length === 0 && <p>No planetary debt is indicated.</p>}
        <ul className="space-y-4">{q.data.analysis.debts.map((d) => (
          <li key={d.id}><b>{d.name}</b><p className="text-sm text-muted">Caused by {d.causedBy.map((c) => `${GRAHA_NAMES[c.graha]} in house ${c.house}`).join(', ')}. Affects {GRAHA_NAMES[d.afflicts]}.</p><p className="max-w-[75ch]">{d.indication} <b>Remedy:</b> {d.remedy}</p></li>
        ))}</ul>
      </Panel>
      <p className="mt-5 max-w-[80ch] text-sm text-muted">Rules: {q.data.ruleSet.name} {q.data.ruleSet.version}. {q.data.ruleSet.source}</p>
    </>
  )
}

export function LalKitabView({ analysis: a, placements, caption }: { analysis: Outputs['lalkitab:get']['analysis']; placements: Outputs['lalkitab:get']['placements']; caption: string }) {
  const tone = (p: LalKitabPlanet) => (p.condition === 'strong' ? 'good' : p.condition === 'afflicted' ? 'warn' : 'plain')
  return (
    <div className="space-y-5">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
        <ChartView style="north" ascSign={null} items={a.planets} caption={caption} />
        <div className="space-y-5">
          <Panel title="Chart type">{a.chartTypes.length ? a.chartTypes.map((t) => <p key={t.name} className="mb-2"><b>{t.name}.</b> {t.detail}</p>) : <p>No special chart type applies.</p>}
            {a.artificial.map((x) => <p key={x.pair.join()} className="mt-2"><b>{x.pair.map((g) => GRAHA_NAMES[g]).join(' and ')} in house {x.house}.</b> {x.acts}.</p>)}</Panel>
          <Panel title="Twelve houses"><Table numeric={[0]} head={['House', 'Planets', 'Fixed lords', '']} rows={a.houses.map((h) => ({ key: String(h.house), cells: [h.house, h.planets.map((g) => GRAHA_NAMES[g]).join(', ') || '-', h.lords.map((g) => GRAHA_NAMES[g]).join(', '), h.asleep ? <Badge>asleep</Badge> : ''] }))} /></Panel>
        </div>
      </div>
      <Panel title="Planets and remedies">
        <ul className="grid gap-x-8 gap-y-5 lg:grid-cols-2">{placements.map((pl) => {
          const p = a.planets.find((x) => x.graha === pl.graha)!
          return (
            <li key={pl.graha}>
              <div className="flex flex-wrap items-center gap-1.5"><b className="mr-1">{GRAHA_NAMES[pl.graha]} in house {pl.house}</b><Badge tone={tone(p)}>{p.condition}</Badge>{p.status.map((s) => <Badge key={s}>{STATUS[s]}</Badge>)}{p.asleep && <Badge>asleep</Badge>}</div>
              <p className="mt-1">{pl.effect}</p>
              {(p.companions.length > 0 || p.aspecting.length > 0) && <p className="text-sm text-muted">{[...p.companions.map((c) => `With ${GRAHA_NAMES[c.graha]} (${c.relation})`), ...p.aspecting.map((c) => `Aspects ${GRAHA_NAMES[c.graha]} at ${c.strength}%`)].join('. ')}.</p>}
              <ul className="mt-1 list-disc pl-5 text-sm">{pl.remedies.map((r) => <li key={r}>{r}</li>)}</ul>
            </li>
          )
        })}</ul>
      </Panel>
    </div>
  )
}
