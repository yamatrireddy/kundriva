import { RELATIONS, type ProfileInput } from '@shared/contracts'
import { BirthFields, useBirthForm } from '../components/BirthFields'
import { Button, Field, Input, PageHeader, Panel, Select } from '../components/ui'
import { call } from '../lib/api'
import { useApp } from '../lib/store'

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
  }))
  return (
    <>
      <PageHeader title={editing ? `Edit ${editing.name}` : 'Generate Kundali'} lead="The ascendant moves about one degree every four minutes, so use the most exact birth time you have." />
      <form onSubmit={submit} noValidate className="max-w-3xl space-y-5">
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
        <Panel title="Notes"><Field label="Private notes (optional)" error={errors.notes?.message}>{(p) => <textarea {...p} {...register('notes')} rows={3} className="w-full rounded-md border border-line bg-panel px-3 py-2" />}</Field></Panel>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" disabled={isSubmitting}>{editing ? 'Save changes' : 'Save and generate'}</Button>
          {editing && <Button onClick={() => go('profiles')}>Cancel</Button>}
        </div>
      </form>
    </>
  )
}
