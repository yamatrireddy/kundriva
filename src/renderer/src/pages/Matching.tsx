import { useState } from 'react'
import { ProfileSelect, ReportButton } from '../components/ProfileGate'
import { Badge, Button, Empty, Field, PageHeader, Panel, Table } from '../components/ui'
import { call, type Outputs } from '../lib/api'
import { when } from '../lib/format'
import { useApp } from '../lib/store'
import { useQuery } from '../lib/useQuery'
import { Findings } from './Vedic'

export default function Matching() {
  const { profiles, attempt, go } = useApp()
  const [groom, setGroom] = useState('')
  const [bride, setBride] = useState('')
  const [view, setView] = useState<Outputs['matching:run'] | null>(null)
  const [busy, setBusy] = useState(false)
  const saved = useQuery('matches', () => call('matching:list'))
  const run = async (groomId: string, brideId: string) => {
    setBusy(true)
    const r = await attempt(() => call('matching:run', { groomId, brideId }))
    if (r) { setView(r); setGroom(groomId); setBride(brideId); saved.reload() }
    setBusy(false)
  }
  if (profiles.length < 2) return (<><PageHeader title="Kundali Matching" /><Empty title="Two profiles are needed" text="Save birth details for both people, then compare them here."><Button variant="primary" onClick={() => go('generate')}>Add a profile</Button></Empty></>)
  return (
    <>
      <PageHeader title="Kundali Matching" lead="Ashtakoota Guna Milan from the Vedic Moon signs and nakshatras, scored out of 36.">{view && <ReportButton input={{ kind: 'matching', matchId: view.id }} />}</PageHeader>
      <form className="mb-6 flex flex-wrap items-end gap-4" onSubmit={(e) => { e.preventDefault(); void run(groom, bride) }}>
        <div className="w-60"><Field label="Groom">{(p) => <ProfileSelect id={p.id} label="Groom" value={groom} onChange={setGroom} />}</Field></div>
        <div className="w-60"><Field label="Bride">{(p) => <ProfileSelect id={p.id} label="Bride" value={bride} onChange={setBride} />}</Field></div>
        <Button type="submit" variant="primary" disabled={!groom || !bride || groom === bride || busy}>Match</Button>
      </form>
      {view && (
        <div className="mb-8 space-y-5">
          <Panel><div className="flex flex-wrap items-center gap-x-6 gap-y-2"><p className="font-display text-5xl text-accent tabular-nums">{view.result.total}<span className="text-xl text-muted"> / 36</span></p><div><p className="text-lg font-medium">{view.result.verdict}</p><p className="text-muted">{view.groom.name} and {view.bride.name}</p></div></div></Panel>
          <Panel title="Eight kootas"><Table numeric={[4]} head={['Koota', 'Concerns', 'Groom', 'Bride', 'Points']} rows={view.result.kootas.map((k) => ({ key: k.id, cells: [<b>{k.name}</b>, k.about, k.groom, k.bride, <>{k.score} / {k.max} {k.score === 0 && <Badge tone="warn">dosha</Badge>}</>] }))} />
            {view.result.notes.map((n) => <p key={n} className="mt-3 text-sm">{n} The score is unchanged.</p>)}</Panel>
          <Panel title="Mangal Dosha"><p className="mb-3">{view.result.mangal.summary}</p><Findings presentTone="warn" list={[{ ...view.result.mangal.groom, id: 'g', name: view.groom.name }, { ...view.result.mangal.bride, id: 'b', name: view.bride.name }]} /></Panel>
        </div>
      )}
      {!!saved.data?.length && <Panel title="Saved matches"><Table numeric={[2]} head={['Groom', 'Bride', 'Score', 'Date', '']} rows={saved.data.map((m) => ({ key: m.id, cells: [m.groomName, m.brideName, m.total, when(m.createdAt), <span className="flex justify-end gap-1"><Button variant="quiet" onClick={() => void run(m.groomId, m.brideId)}>Open</Button><Button variant="quiet" onClick={() => void attempt(async () => { await call('matching:delete', { id: m.id }); if (view?.id === m.id) setView(null); saved.reload() })}>Delete</Button></span>] }))} /></Panel>}
    </>
  )
}
