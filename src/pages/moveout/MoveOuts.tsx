import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Archive, DoorOpen, Download } from 'lucide-react'
import { useDB } from '../../store/store'
import { fmtDate, fullName, money } from '../../lib/format'
import { activeResidents, bedLabel, residentName } from '../../lib/selectors'
import { moveOutPdf } from '../../lib/pdf'
import { Badge, Button, Card, EmptyState, Field, PageHeader, Select } from '../../components/ui'
import { DataTable } from '../../components/ui/DataTable'
import { Modal } from '../../components/ui/Modal'

export default function MoveOuts() {
  const db = useDB()
  const nav = useNavigate()
  const [start, setStart] = useState(false)
  const [rid, setRid] = useState('')
  const archivedNoRecord = db.residents.filter((r) => r.status === 'archived' && !db.moveOuts.some((m) => m.residentId === r.id))

  return (
    <div>
      <PageHeader
        title="Move-outs"
        subtitle="Completed move-outs and archived resident records."
        actions={<Button icon={DoorOpen} onClick={() => setStart(true)}>Start move-out</Button>}
      />
      <Card padded={false}>
        <DataTable
          rows={db.moveOuts}
          onRowClick={(m) => nav(`/residents/${m.residentId}`)}
          initialSort={{ key: 'date', dir: 'desc' }}
          empty={<EmptyState icon={Archive} title="No move-outs yet">When a resident moves out, their record is archived here with the checklist, final balance and refund.</EmptyState>}
          columns={[
            { key: 'name', header: 'Resident', sortValue: (m) => residentName(db, m.residentId), render: (m) => <span className="font-medium text-slate-900">{residentName(db, m.residentId)}</span> },
            { key: 'date', header: 'Move-out', sortValue: (m) => m.date, render: (m) => fmtDate(m.date) },
            { key: 'reason', header: 'Reason', hideBelow: 'md', render: (m) => m.reasonCategory },
            { key: 'bed', header: 'Bed released', hideBelow: 'lg', render: (m) => (m.bedId ? bedLabel(db, m.bedId) : '—') },
            { key: 'check', header: 'Checklist', hideBelow: 'sm', render: (m) => { const d = m.checklist.filter((c) => c.done).length; return <Badge color={d === m.checklist.length ? 'green' : 'amber'}>{d}/{m.checklist.length}</Badge> } },
            { key: 'bal', header: 'Final bal.', className: 'text-right', sortValue: (m) => m.finalBalance, render: (m) => money(m.finalBalance) },
            { key: 'ref', header: 'Refund', className: 'text-right', hideBelow: 'sm', render: (m) => (m.refundAmount ? money(m.refundAmount) : '—') },
            { key: 'pdf', header: '', className: 'text-right', render: (m) => <button onClick={(e) => { e.stopPropagation(); moveOutPdf(db, m) }} className="rounded p-1 text-slate-400 hover:text-brand-700" title="Summary PDF"><Download className="size-4" /></button> },
          ]}
        />
      </Card>
      {archivedNoRecord.length > 0 && <p className="mt-3 text-xs text-slate-500">Also archived: {archivedNoRecord.map(fullName).join(', ')}</p>}

      <Modal open={start} onClose={() => setStart(false)} size="sm" title="Start move-out" footer={<><Button variant="secondary" onClick={() => setStart(false)}>Cancel</Button><Button disabled={!rid} onClick={() => nav(`/move-outs/new/${rid}`)}>Continue</Button></>}>
        <Field label="Resident">
          <Select value={rid} onChange={(e) => setRid(e.target.value)}>
            <option value="">Select…</option>
            {activeResidents(db).map((r) => <option key={r.id} value={r.id}>{fullName(r)} — {bedLabel(db, r.bedId)}</option>)}
          </Select>
        </Field>
      </Modal>
    </div>
  )
}
