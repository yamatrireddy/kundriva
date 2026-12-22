import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { profileInputSchema, RELATIONS, type ProfileInput } from '@shared/contracts'
import { localToUtc, isValidTimezone } from '@engine/astro/time'
import { PlaceFields } from '../components/PlaceFields'
import { Button, Field, Input, PageHeader, Panel, Select } from '../components/ui'
import { call } from '../lib/api'
import { useApp } from '../lib/store'

export default function Generate() {
  const { editing, settings, go, refreshProfiles, attempt } = useApp()
  const defaults: ProfileInput = editing
    ? (({ id: _i, createdAt: _c, updatedAt: _u, ...rest }) => rest)(editing)
    : { ...settings.place, name: '', relation: 'self', gender: 'female', birthDate: '', birthTime: '', notes: '' }
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting, isSubmitted } } = useForm<ProfileInput>({ resolver: zodResolver(profileInputSchema), defaultValues: defaults })
  const v = watch()
  const status = /^\d{4}-\d\d-\d\d$/.test(v.birthDate) && /^\d\d:\d\d/.test(v.birthTime) && isValidTimezone(v.timezone) ? localToUtc(v.birthDate, v.birthTime, v.timezone).status : 'ok'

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
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <Field label="Date of birth" error={errors.birthDate?.message}>{(p) => <Input {...p} type="date" min="1800-01-01" max="2100-12-31" {...register('birthDate')} />}</Field>
            <Field label="Time of birth" error={errors.birthTime?.message} hint="Local clock time at the birthplace">{(p) => <Input {...p} type="time" step="1" {...register('birthTime')} />}</Field>
          </div>
          {status !== 'ok' && (
            <p role="status" className="mb-4 rounded-md bg-warn-soft p-3 text-sm text-warn">
              {status === 'ambiguous' ? 'Clocks went back that day, so this time happened twice. The earlier one is used. Enter a fixed offset such as -05:00 as the time zone to choose the other.' : 'Clocks went forward that day and skipped this time. Please check the birth time.'}
            </p>
          )}
          <PlaceFields value={{ placeName: v.placeName, latitude: v.latitude, longitude: v.longitude, timezone: v.timezone }}
            errors={{ placeName: errors.placeName?.message, latitude: errors.latitude?.message, longitude: errors.longitude?.message, timezone: errors.timezone?.message }}
            onChange={(p) => { for (const k of ['placeName', 'latitude', 'longitude', 'timezone'] as const) setValue(k, p[k], { shouldValidate: isSubmitted, shouldDirty: true }) }} />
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
