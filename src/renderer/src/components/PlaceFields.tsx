import { useEffect, useId, useState } from 'react'
import type { Place } from '@shared/contracts'
import { Field, Input } from './ui'

type Errors = Partial<Record<keyof Place, string>>
let zones: string[] | undefined

/** City search over the bundled list, with every value open to manual editing. */
export function PlaceFields({ value, onChange, errors = {} }: { value: Place; onChange: (p: Place) => void; errors?: Errors }) {
  const listId = useId()
  const [cities, setCities] = useState<Place[]>([])
  useEffect(() => { void import('../lib/cities').then((m) => setCities(m.CITIES)) }, [])
  zones ??= Intl.supportedValuesOf('timeZone').map((z) => (z === 'Asia/Calcutta' ? 'Asia/Kolkata' : z))
  const num = (s: string) => (s === '' ? Number.NaN : Number(s))
  const shown = (n: number) => (Number.isNaN(n) ? '' : n)
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="Place" error={errors.placeName} hint="Pick a listed city to fill the coordinates, or type any place and enter them below.">
          {(p) => <Input {...p} list={`${listId}-c`} value={value.placeName} autoComplete="off" onChange={(e) => {
            const placeName = e.target.value
            onChange(cities.find((c) => c.placeName === placeName) ?? { ...value, placeName })
          }} />}
        </Field>
        <datalist id={`${listId}-c`}>{cities.map((c) => <option key={c.placeName} value={c.placeName} />)}</datalist>
      </div>
      <Field label="Latitude" error={errors.latitude} hint="South is negative">{(p) => <Input {...p} type="number" step="any" value={shown(value.latitude)} onChange={(e) => onChange({ ...value, latitude: num(e.target.value) })} />}</Field>
      <Field label="Longitude" error={errors.longitude} hint="West is negative">{(p) => <Input {...p} type="number" step="any" value={shown(value.longitude)} onChange={(e) => onChange({ ...value, longitude: num(e.target.value) })} />}</Field>
      <div className="sm:col-span-2">
        <Field label="Time zone" error={errors.timezone} hint="Historical daylight-saving changes are applied for named zones.">{(p) => <Input {...p} list={`${listId}-z`} value={value.timezone} autoComplete="off" onChange={(e) => onChange({ ...value, timezone: e.target.value })} />}</Field>
        <datalist id={`${listId}-z`}>{zones.map((z) => <option key={z} value={z} />)}</datalist>
      </div>
    </div>
  )
}
