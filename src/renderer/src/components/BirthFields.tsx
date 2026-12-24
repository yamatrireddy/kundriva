import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type FieldErrors, type UseFormReturn } from 'react-hook-form'
import { profileInputSchema, type ProfileInput } from '@shared/contracts'
import { isValidTimezone, localToUtc } from '@engine/astro/time'
import { DatePicker, TimePicker } from './DatePicker'
import { PlaceFields } from './PlaceFields'
import { Field } from './ui'

// The library would focus a wrong field twice, the second time on a timer that can pull a quick typist out of the next field.
export const useBirthForm = (defaultValues: ProfileInput) => useForm<ProfileInput>({ resolver: zodResolver(profileInputSchema), defaultValues, shouldFocusError: false })
/** Goes to the first field that needs attention, once and at once. */
export const focusFirst = (bad: FieldErrors<ProfileInput>) => [bad.name, bad.birthDate, bad.birthTime, bad.notes].find((e) => e?.ref?.focus)?.ref?.focus?.()

/** Date, time and place of birth, shared by Kundali generation and matching. */
export function BirthFields({ form }: { form: UseFormReturn<ProfileInput> }) {
  const { register, watch, setValue, formState: { errors, isSubmitted } } = form
  const v = watch()
  const status = /^\d{4}-\d\d-\d\d$/.test(v.birthDate) && /^\d\d:\d\d/.test(v.birthTime) && isValidTimezone(v.timezone) ? localToUtc(v.birthDate, v.birthTime, v.timezone).status : 'ok'
  const set = (k: 'birthDate' | 'birthTime') => (s: string) => setValue(k, s, { shouldValidate: isSubmitted, shouldDirty: true })
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Field label="Date of birth" error={errors.birthDate?.message} hint="Year-month-day, or use the calendar">{(p) => <DatePicker {...p} value={v.birthDate} onChange={set('birthDate')} inputRef={register('birthDate').ref} />}</Field>
        <Field label="Time of birth" error={errors.birthTime?.message} hint="Local clock time at the birthplace, such as 18:45 or 6:45 pm">{(p) => <TimePicker {...p} value={v.birthTime} onChange={set('birthTime')} inputRef={register('birthTime').ref} />}</Field>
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
