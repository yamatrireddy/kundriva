import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { profileInputSchema, type ProfileInput } from '@shared/contracts'
import { isValidTimezone, localToUtc } from '@engine/astro/time'
import { PlaceFields } from './PlaceFields'
import { Field, Input } from './ui'

export const useBirthForm = (defaultValues: ProfileInput) => useForm<ProfileInput>({ resolver: zodResolver(profileInputSchema), defaultValues })

/** Date, time and place of birth, shared by Kundali generation and matching. */
export function BirthFields({ form }: { form: UseFormReturn<ProfileInput> }) {
  const { register, watch, setValue, formState: { errors, isSubmitted } } = form
  const v = watch()
  const status = /^\d{4}-\d\d-\d\d$/.test(v.birthDate) && /^\d\d:\d\d/.test(v.birthTime) && isValidTimezone(v.timezone) ? localToUtc(v.birthDate, v.birthTime, v.timezone).status : 'ok'
  return (
    <>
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
    </>
  )
}
