import { RELATIONS, type ProfileInput } from '@shared/contracts'
import { BirthFields, focusFirst, useBirthForm } from '../components/BirthFields'
import { Button, control, Field, Input, PageHeader, Panel, Select } from '../components/ui'
import { call } from '../lib/api'
import { enterNext } from '../lib/enterNext'
import { useApp } from '../lib/store'
import { say } from '../lib/voice'
import { Gauge } from '../components/SkyDial'

export default function Generate() {
  const { editing, settings, go, refreshProfiles, attempt } = useApp()
  const defaults: ProfileInput = editing
    ? (({ id: _i, createdAt: _c, updatedAt: _u, ...rest }) => rest)(editing)
    : { ...settings.place, name: '', relation: 'self', gender: 'female', birthDate: '', birthTime: '', notes: '' }
  const form = useBirthForm(defaults)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = form

  const submit = handleSubmit((data) => attempt(async () => {
    const p = editing ? await call('profiles:update', { id: editing.id, data }) : await call('profiles:create', data)
    await refreshProfiles()
    go('vedic', p.id)
  }), (bad) => {
    focusFirst(bad)
    const all = Object.values(bad)
    say(`${all.length} ${all.length === 1 ? 'field needs' : 'fields need'} attention. ${all[0]?.message ?? ''}`)
  })
  const v = form.watch()
  const needed: [string, boolean][] = [['Name', !!v.name.trim()], ['Date of birth', !!v.birthDate], ['Time of birth', !!v.birthTime], ['Place', !!v.placeName.trim()], ['Coordinates', Number.isFinite(v.latitude) && Number.isFinite(v.longitude)], ['Time zone', !!v.timezone]]
  const done = needed.filter(([, ok]) => ok).length
  return (
    <>
      <PageHeader title={editing ? `Edit ${editing.name}` : 'Generate Kundali'} lead="The ascendant moves about one degree every four minutes, so use the most exact birth time you have." />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_13rem]">
      <form onSubmit={submit} onKeyDown={enterNext} noValidate className="space-y-5">
        <Panel title="Person">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Name" error={errors.name?.message}>{(p) => <Input {...p} {...register('name')} autoFocus />}</Field></div>
            <Field label="Relation">{(p) => <Select {...p} {...register('relation')} className="capitalize">{RELATIONS.map((r) => <option key={r}>{r}</option>)}</Select>}</Field>
            <Field label="Gender">{(p) => <Select {...p} {...register('gender')}><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></Select>}</Field>
          </div>
        </Panel>
        <Panel title="Birth">
          <BirthFields form={form} />
        </Panel>
        <Panel title="Notes"><Field label="Private notes (optional)" error={errors.notes?.message}>{(p) => <textarea {...p} {...register('notes')} rows={3} className={control} />}</Field></Panel>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" disabled={isSubmitting}>{editing ? 'Save changes' : 'Save and generate'}</Button>
          {editing && <Button onClick={() => go('profiles')}>Cancel</Button>}
          <p className="text-sm text-muted"><kbd>Enter</kbd> next field, <kbd>Ctrl</kbd> + <kbd>Enter</kbd> save</p>
        </div>
      </form>
      <aside aria-label="Birth data progress" className="hud sticky top-8 hidden p-5 lg:block">
        <div className="flex justify-center"><Gauge value={done} max={needed.length}><p className="glow font-display text-3xl leading-none text-accent tabular-nums">{done}<span className="mt-1 block text-sm text-muted">of {needed.length}</span></p></Gauge></div>
        <ul className="mt-4 space-y-1.5 text-sm">{needed.map(([k, ok]) => <li key={k} className={`flex items-center gap-2.5 ${ok ? 'text-ink' : 'text-muted'}`}><span aria-hidden className={`size-2 rotate-45 border border-accent ${ok ? 'glow-box bg-accent' : ''}`} />{k}<span className="sr-only">{ok ? ' entered' : ' missing'}</span></li>)}</ul>
      </aside>
      </div>
    </>
  )
}
