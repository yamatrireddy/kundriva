import { useState } from 'react'
import type { Profile } from '@shared/contracts'
import { Button, ConfirmDialog, Empty, Input, PageHeader, Table } from '../components/ui'
import { call } from '../lib/api'
import { useApp } from '../lib/store'

export default function Profiles() {
  const { profiles, go, edit, attempt, refreshProfiles, notify } = useApp()
  const [query, setQuery] = useState('')
  const [removing, setRemoving] = useState<Profile | null>(null)
  const q = query.trim().toLowerCase()
  const list = profiles.filter((p) => !q || [p.name, p.placeName, p.relation, p.birthDate].some((x) => x.toLowerCase().includes(q)))
  return (
    <>
      <PageHeader title="Saved Profiles" lead="Family members and others whose birth details are stored on this computer."><Button variant="primary" onClick={() => go('generate')}>Add profile</Button></PageHeader>
      {profiles.length === 0 ? <Empty title="No profiles yet" text="Profiles you add appear here." /> : (
        <>
          <Input type="search" aria-label="Search profiles" placeholder="Search by name, place, relation or date" value={query} onChange={(e) => setQuery(e.target.value)} className="mb-4 max-w-md" />
          {list.length ? <Table head={['Name', 'Relation', 'Born', 'Place', '']} rows={list.map((p) => ({ key: p.id, cells: [<b>{p.name}</b>, <span className="capitalize">{p.relation}</span>, `${p.birthDate} ${p.birthTime}`, p.placeName,
            <span className="flex justify-end gap-1"><Button variant="quiet" onClick={() => go('vedic', p.id)}>Vedic</Button><Button variant="quiet" onClick={() => go('lalkitab', p.id)}>Lal Kitab</Button><Button variant="quiet" aria-label={`Edit ${p.name}`} onClick={() => edit(p)}>Edit</Button><Button variant="quiet" aria-label={`Delete ${p.name}`} onClick={() => setRemoving(p)}>Delete</Button></span>] }))} /> : <p className="text-muted">No profile matches “{query}”.</p>}
        </>
      )}
      {removing && <ConfirmDialog title={`Delete ${removing.name}?`} text="This also deletes the Kundalis, matches and reports made for this person. It cannot be undone." action="Delete profile" onClose={() => setRemoving(null)}
        onConfirm={() => void attempt(async () => { await call('profiles:delete', { id: removing.id }); await refreshProfiles(); notify(`${removing.name} was deleted.`) })} />}
    </>
  )
}
