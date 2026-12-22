import { useEffect, useId, useState } from 'react'
import type { Place } from '@shared/contracts'
import { call } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { Combobox } from './Combobox'
import { Field, Input, Select } from './ui'

type Errors = Partial<Record<keyof Place, string>>
type Country = { code: string; name: string }
let zones: string[] | undefined
let countryList: Promise<Country[]> | undefined
/** Kept for the session. A failed load is tried again next time. */
const loadCountries = () => (countryList ??= call('places:countries').catch((e: unknown) => { countryList = undefined; throw e }))

const degrees = (v: number, plus: string, minus: string) => `${Math.abs(v).toFixed(4)}° ${v < 0 ? minus : plus}`

/** Country and city search over the bundled world list, with every value open to manual editing. */
export function PlaceFields({ value, onChange, errors = {} }: { value: Place; onChange: (p: Place) => void; errors?: Errors }) {
  const zoneList = useId()
  const countries = useQuery('countries', loadCountries)
  /** The last complete place: Escape returns to it. */
  const [settled, setSettled] = useState(value)
  /** A country the user chose. Null follows the place, and an empty string means every country. */
  const [chosen, setChosen] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const lastPart = settled.placeName.split(',').at(-1)!.trim()
  const own = countries.data?.find((c) => c.name === lastPart)?.code ?? ''
  const country = chosen ?? own
  const countryName = countries.data?.find((c) => c.code === country)?.name

  const [asked, setAsked] = useState('')
  useEffect(() => { const t = setTimeout(() => setAsked(query.trim()), 120); return () => clearTimeout(t) }, [query])
  const search = useQuery(asked.length > 1 ? `${country}|${asked}` : null, () => call('places:search', { query: asked.slice(0, 120), ...(country ? { country } : {}) }))
  const found = query.trim().length > 1 ? (search.data ?? []) : []
  const waiting = search.loading || asked !== query.trim()

  zones ??= Intl.supportedValuesOf('timeZone').map((z) => (z === 'Asia/Calcutta' ? 'Asia/Kolkata' : z))
  const num = (s: string) => (s === '' ? Number.NaN : Number(s))
  const shown = (n: number) => (Number.isNaN(n) ? '' : n)
  /** A new name must never keep the coordinates of the place that was there before. */
  const cleared = (placeName: string): Place => ({ placeName, latitude: Number.NaN, longitude: Number.NaN, timezone: '' })
  const type = (text: string) => {
    setQuery(text)
    onChange(text === settled.placeName ? settled : value.placeName === settled.placeName ? cleared(text) : { ...value, placeName: text })
  }

  return (
    <div className="@container"><div className="grid grid-cols-2 gap-4">
      <div className="col-span-2 @lg:col-span-1"><Field label="Country" error={countries.error ?? undefined}>{(p) => (
        <Select {...p} value={country} onChange={(e) => {
          const code = e.target.value
          setChosen(code)
          setQuery('')
          if (code && code !== own) { const none = cleared(''); setSettled(none); onChange(none) }
        }}>
          <option value="">All countries</option>
          {countries.data?.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </Select>
      )}</Field></div>
      <div className="col-span-2 @lg:col-span-1"><Field label="Place" error={errors.placeName} hint="Search for a city, town or village.">{(p) => (
        <Combobox {...p} text={value.placeName} onText={type} placeholder="Start typing a name"
          options={found.map((f) => ({ key: `${f.latitude},${f.longitude},${f.name}`, label: f.name, detail: `${[f.region, f.country].filter((x) => x && x !== f.name).join(', ')}${f.country === f.name && !f.region ? '' : ' · '}${degrees(f.latitude, 'N', 'S')}, ${degrees(f.longitude, 'E', 'W')}` }))}
          onPick={(i) => {
            const { placeName, latitude, longitude, timezone } = found[i]!
            const place = { placeName, latitude, longitude, timezone }
            setSettled(place); setChosen(null); setQuery(''); onChange(place)
          }}
          onCancel={() => { setQuery(''); onChange(settled) }}
          empty={query.trim().length < 2 ? null : waiting ? 'Searching…' : (
            <>Nothing found{countryName ? ` in ${countryName}` : ''}. {countryName && <button type="button" className="underline" onClick={() => setChosen('')}>Search all countries</button>} You can also keep this name and enter its coordinates below.</>
          )} />
      )}</Field></div>
      <Field label="Latitude" error={errors.latitude} hint="South is negative">{(p) => <Input {...p} type="number" step="any" value={shown(value.latitude)} onChange={(e) => onChange({ ...value, latitude: num(e.target.value) })} />}</Field>
      <Field label="Longitude" error={errors.longitude} hint="West is negative">{(p) => <Input {...p} type="number" step="any" value={shown(value.longitude)} onChange={(e) => onChange({ ...value, longitude: num(e.target.value) })} />}</Field>
      <div className="col-span-2">
        <Field label="Time zone" error={errors.timezone} hint="Historical daylight-saving changes are applied for named zones.">{(p) => <Input {...p} list={zoneList} value={value.timezone} autoComplete="off" onChange={(e) => onChange({ ...value, timezone: e.target.value })} />}</Field>
        <datalist id={zoneList}>{zones.map((z) => <option key={z} value={z} />)}</datalist>
      </div>
    </div></div>
  )
}
