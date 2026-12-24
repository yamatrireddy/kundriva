import { ChartChecks, StarMatch } from '../components/MatchResult'
import { NameMatching } from '../components/NameMatching'
import { useState, type ReactNode } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import type { ProfileInput } from '@shared/contracts'
import { BirthFields, focusFirst, useBirthForm } from '../components/BirthFields'
import { NEW_PERSON, ProfileSelect, ReportButton } from '../components/ProfileGate'
import { Plain } from '../components/Plain'
import { Button, Field, Input, PageHeader, Panel, Table, Tabs } from '../components/ui'
import { call, type Outputs } from '../lib/api'
import { when } from '../lib/format'
import { enterNext } from '../lib/enterNext'
import { useApp } from '../lib/store'
import { matchLine } from '../lib/plain'
import { say, useAnnounce } from '../lib/voice'
import { useQuery } from '../lib/useQuery'
import { Findings } from './Vedic'

export default function Matching() {
  const [by, setBy] = useState<'birth' | 'name'>('birth')
  const tabs = <Tabs label="Matching method" value={by} onChange={setBy} options={[{ id: 'birth', label: 'By birth details' }, { id: 'name', label: 'By name' }]} />
  // The birth form stays in place behind the other tab, so nothing typed is lost.
  return (
    <>
      <div hidden={by !== 'birth'}><ByBirth tabs={tabs} /></div>
      {by === 'name' && <><PageHeader title="Kundali Matching" lead="Gun Milan or the ten southern poruthams, from the first syllable of each name (naam rashi)." />{tabs}<NameMatching /></>}
    </>
  )
}

function ByBirth({ tabs }: { tabs: ReactNode }) {
  const { profiles, settings, attempt, refreshProfiles } = useApp()
  const [groom, setGroom] = useState(profiles.length ? '' : NEW_PERSON)
  const [bride, setBride] = useState(profiles.length ? '' : NEW_PERSON)
  const blank: ProfileInput = { ...settings.place, name: '', relation: 'other', gender: 'male', birthDate: '', birthTime: '', notes: '' }
  const groomForm = useBirthForm(blank)
  const brideForm = useBirthForm({ ...blank, gender: 'female' })
  const [view, setView] = useState<Outputs['matching:run'] | null>(null)
  const [busy, setBusy] = useState(false)
  const plain = view && matchLine(view.groom.name, view.bride.name, view.result.total)
  useAnnounce(plain)
  const saved = useQuery('matches', () => call('matching:list'))
  const run = async (groomId: string, brideId: string) => {
    setBusy(true)
    const r = await attempt(() => call('matching:run', { groomId, brideId }))
    if (r) { setView(r); setGroom(groomId); setBride(brideId); saved.reload() }
    setBusy(false)
  }
  /** Checks both people before saving either, so a mistake never leaves half a couple behind. */
  const submit = async () => {
    const read = async (form: UseFormReturn<ProfileInput>) => { let data: ProfileInput | null = null; await form.handleSubmit((d) => { data = d }, focusFirst)(); return data as ProfileInput | null }
    const newBride = bride === NEW_PERSON ? await read(brideForm) : undefined
    const newGroom = groom === NEW_PERSON ? await read(groomForm) : undefined
    if (newGroom === null || newBride === null) { say(`The ${[newGroom === null && 'groom', newBride === null && 'bride'].filter(Boolean).join(' and ')} details need attention.`); return }
    setBusy(true)
    const ids = await attempt(async () => {
      const save = async (data: ProfileInput, form: UseFormReturn<ProfileInput>, set: (id: string) => void) => {
        const { id } = await call('profiles:create', data)
        await refreshProfiles()
        set(id)
        form.reset()
        return id
      }
      const g = newGroom ? await save(newGroom, groomForm, setGroom) : groom
      return [g, newBride ? await save(newBride, brideForm, setBride) : bride] as const
    })
    if (ids) await run(...ids)
    setBusy(false)
  }
  return (
    <>
      <PageHeader title="Kundali Matching" lead="Gun Milan out of 36 and the ten southern poruthams, with Mars, papa points and dasa sandhi from both charts.">{view && <ReportButton input={{ kind: 'matching', matchId: view.id }} />}</PageHeader>
      {tabs}
      <form noValidate className="mb-6" onKeyDown={enterNext} onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Person label="Groom" value={groom} onChange={setGroom} form={groomForm} />
          <Person label="Bride" value={bride} onChange={setBride} form={brideForm} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" disabled={!groom || !bride || (groom === bride && groom !== NEW_PERSON) || busy}>Match</Button>
          {(groom === NEW_PERSON || bride === NEW_PERSON) && <p className="text-sm text-muted">New people are added to Saved Profiles.</p>}
        </div>
      </form>
      {view && (
        <div className="mb-8 space-y-5">
          <Plain text={plain} />
          <StarMatch result={view.result} names={`${view.groom.name} and ${view.bride.name}`} />
          {view.result.checks && <ChartChecks checks={view.result.checks} timezone={{ groom: view.groom.timezone, bride: view.bride.timezone }} />}
          {!view.result.checks && <Panel title="Mangal Dosha"><p className="mb-3">{view.result.mangal.summary}</p><Findings presentTone="warn" list={[{ ...view.result.mangal.groom, id: 'g', name: view.groom.name }, { ...view.result.mangal.bride, id: 'b', name: view.bride.name }]} /></Panel>}
        </div>
      )}
      {!!saved.data?.length && <Panel title="Saved matches"><Table numeric={[2]} head={['Groom', 'Bride', 'Score', 'Date', '']} rows={saved.data.map((m) => ({ key: m.id, cells: [m.groomName, m.brideName, m.total, when(m.createdAt), <span className="flex justify-end gap-1"><Button variant="quiet" onClick={() => void run(m.groomId, m.brideId)}>Open</Button><Button variant="quiet" onClick={() => void attempt(async () => { await call('matching:delete', { id: m.id }); if (view?.id === m.id) setView(null); saved.reload() })}>Delete</Button></span>] }))} /></Panel>}
    </>
  )
}

function Person({ label, value, onChange, form }: { label: string; value: string; onChange: (id: string) => void; form: UseFormReturn<ProfileInput> }) {
  const { register, formState: { errors } } = form
  return (
    <section aria-label={`${label} details`} className="hud p-5">
      <Field label={label}>{(p) => <ProfileSelect id={p.id} label={label} value={value} onChange={onChange} allowNew />}</Field>
      {value === NEW_PERSON && (
        <div className="mt-4">
          <div className="mb-4"><Field label="Name" error={errors.name?.message}>{(p) => <Input {...p} {...register('name')} />}</Field></div>
          <BirthFields form={form} />
        </div>
      )}
    </section>
  )
}
