import { Button, Empty, ErrorNote, Loading, PageHeader, Table } from '../components/ui'
import { call } from '../lib/api'
import { bytes, when } from '../lib/format'
import { useApp } from '../lib/store'
import { useQuery } from '../lib/useQuery'

const KIND: Record<string, string> = { kundali: 'Vedic Kundali', lalkitab: 'Lal Kitab', varshphal: 'Varshphal', matching: 'Matching' }
export default function Reports() {
  const { attempt, notify, go } = useApp()
  const q = useQuery('reports', () => call('reports:list'))
  return (
    <>
      <PageHeader title="Reports" lead="PDF reports are kept inside the local database. Save a copy to print or share it." />
      {q.error && <ErrorNote text={q.error} retry={q.reload} />}
      {!q.data && q.loading && <Loading screen label="Reading" />}
      {q.data?.length === 0 && <Empty title="No reports yet" text="Use Create PDF on a Kundali, Lal Kitab, Varshphal or Matching screen."><Button onClick={() => go('vedic')}>Open Vedic Astrology</Button></Empty>}
      {!!q.data?.length && <Table numeric={[2]} head={['Report', 'Type', 'Size', 'Created', '']} rows={q.data.map((r) => ({ key: r.id, cells: [<b>{r.title}</b>, KIND[r.kind], bytes(r.size), when(r.createdAt),
        <span className="flex justify-end gap-1"><Button variant="quiet" onClick={() => void attempt(async () => { const x = await call('reports:save', { id: r.id }); if (x.path) notify(`PDF saved to ${x.path}`) })}>Save copy</Button><Button variant="quiet" aria-label={`Delete ${r.title}`} onClick={() => void attempt(async () => { await call('reports:delete', { id: r.id }); q.reload() })}>Delete</Button></span>] }))} />}
    </>
  )
}
