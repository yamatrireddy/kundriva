import { useState, type ReactNode } from 'react'
import type { Profile } from '@shared/contracts'
import { call } from '../lib/api'
import { useApp } from '../lib/store'
import { Button, Empty, PageHeader, Select } from './ui'

export const NEW_PERSON = 'new'
export const ProfileSelect = ({ value, onChange, label = 'Profile', id, allowNew }: { value: string; onChange: (id: string) => void; label?: string; id?: string; allowNew?: boolean }) => {
  const profiles = useApp((s) => s.profiles)
  return (
    <Select id={id} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>Choose a profile</option>
      {allowNew && <option value={NEW_PERSON}>Enter new birth details</option>}
      {profiles.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.birthDate})</option>)}
    </Select>
  )
}

/** Page frame for screens that work on one saved profile. */
export function ProfileGate({ title, lead, children, actions }: { title: string; lead: string; children: (p: Profile) => ReactNode; actions?: (p: Profile) => ReactNode }) {
  const { profiles, profileId, select, go } = useApp()
  const profile = profiles.find((p) => p.id === profileId)
  return (
    <>
      <PageHeader title={title} lead={lead}>{profile && <><div className="w-56"><ProfileSelect value={profile.id} onChange={select} /></div>{actions?.(profile)}</>}</PageHeader>
      {profile ? children(profile) : <Empty title="No birth profiles yet" text="Add birth details once and every calculation can use them."><Button variant="primary" onClick={() => go('generate')}>Generate Kundali</Button></Empty>}
    </>
  )
}

type ReportInput = Parameters<typeof call<'reports:generate'>>[1]
export function ReportButton({ input }: { input: ReportInput }) {
  const { attempt, notify } = useApp()
  const [busy, setBusy] = useState(false)
  const create = async () => {
    setBusy(true)
    await attempt(async () => {
      const r = await call('reports:generate', input)
      const { path } = await call('reports:save', { id: r.id })
      notify(path ? `PDF saved to ${path}` : 'The report is ready under Reports.')
    })
    setBusy(false)
  }
  return <Button disabled={busy} aria-busy={busy} onClick={() => void create()}>{busy ? 'Creating PDF…' : 'Create PDF'}</Button>
}
