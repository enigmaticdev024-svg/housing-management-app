import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FileSpreadsheet, Pencil, Pill, Plus } from 'lucide-react'
import type { Medication, MedLogStatus } from '../../types'
import { useDB } from '../../store/store'
import { fmtClock, fmtDateTime, fullName } from '../../lib/format'
import { activeResidents, residentName } from '../../lib/selectors'
import { exportExcel } from '../../lib/exportExcel'
import { medLogRows } from '../../lib/exports'
import { inRange } from '../../lib/finance'
import { Avatar, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Tabs } from '../../components/ui'
import { DataTable } from '../../components/ui/DataTable'
import { MedPass, LOG_STATUS } from './MedPass'
import { MedForm } from './MedForm'

type Tab = 'pass' | 'list' | 'history'

export default function Medications() {
  const db = useDB()
  const [tab, setTab] = useState<Tab>('pass')
  const [editing, setEditing] = useState<Medication | 'new' | null>(null)
  return (
    <div>
      <PageHeader
        title="Medications"
        subtitle="Daily med pass, medication list and administration log."
        actions={<Button icon={Plus} onClick={() => setEditing('new')}>Add medication</Button>}
      />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { id: 'pass', label: 'Med pass' },
        { id: 'list', label: 'Medication list', count: db.medications.filter((m) => m.active).length },
        { id: 'history', label: 'Log history', count: db.medLogs.length },
      ]} />
      {tab === 'pass' && <MedPass />}
      {tab === 'list' && <MedList onEdit={setEditing} />}
      {tab === 'history' && <MedHistory />}
      {editing && <MedForm med={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

export function MedSchedule({ m }: { m: Medication }) {
  return m.prn ? <Badge color="violet">PRN</Badge> : <span className="text-sm text-slate-700">{m.times.map(fmtClock).join(', ')}</span>
}

function MedList({ onEdit }: { onEdit: (m: Medication) => void }) {
  const db = useDB()
  const [showInactive, setShowInactive] = useState(false)
  const residents = activeResidents(db)
  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="accent-brand-600" /> Show discontinued</label>
      <div className="grid gap-4 lg:grid-cols-2">
        {residents.map((r) => {
          const meds = db.medications.filter((m) => m.residentId === r.id && (showInactive || m.active))
          return (
            <Card key={r.id} padded={false} title={<Link to={`/residents/${r.id}?tab=meds`} className="flex items-center gap-2 hover:text-brand-700"><Avatar name={fullName(r)} photo={r.photo} size="sm" /> {fullName(r)}</Link>}
              actions={r.allergies && r.allergies !== 'None known' ? <Badge color="red">Allergy: {r.allergies}</Badge> : undefined}>
              {meds.length ? (
                <ul className="divide-y divide-slate-100">
                  {meds.map((m) => (
                    <li key={m.id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-800">{m.name} <span className="font-normal text-slate-500">{m.dosage} · {m.route}</span> {!m.active && <Badge>Discontinued</Badge>}</p>
                        <p className="text-xs text-slate-500"><MedSchedule m={m} />{m.instructions && ` · ${m.instructions}`}</p>
                      </div>
                      <button onClick={() => onEdit(m)} className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-700" aria-label="Edit"><Pencil className="size-4" /></button>
                    </li>
                  ))}
                </ul>
              ) : <p className="px-4 py-3 text-sm text-slate-500">No medications.</p>}
            </Card>
          )
        })}
      </div>
    </div>
  )
}

function MedHistory() {
  const db = useDB()
  const [rid, setRid] = useState('')
  const [status, setStatus] = useState<MedLogStatus | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const rows = db.medLogs
    .filter((l) => (!rid || l.residentId === rid) && (!status || l.status === status) && inRange(l.scheduledFor.slice(0, 10), from, to))
  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 p-3">
        <Field label="Resident" className="w-48">
          <Select value={rid} onChange={(e) => setRid(e.target.value)}><option value="">All residents</option>{db.residents.map((r) => <option key={r.id} value={r.id}>{fullName(r)}</option>)}</Select>
        </Field>
        <Field label="Status" className="w-36">
          <Select value={status} onChange={(e) => setStatus(e.target.value as MedLogStatus | '')}><option value="">All</option>{Object.entries(LOG_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        </Field>
        <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Button variant="secondary" icon={FileSpreadsheet} className="ml-auto" onClick={() => exportExcel('medication-log', [{ name: 'Medication log', rows: medLogRows(db, rows) }])}>Export</Button>
      </div>
      <DataTable
        rows={rows}
        dense
        initialSort={{ key: 'when', dir: 'desc' }}
        empty={<EmptyState icon={Pill} title="No log entries match" />}
        columns={[
          { key: 'when', header: 'Scheduled', sortValue: (l) => l.scheduledFor, render: (l) => fmtDateTime(l.scheduledFor) },
          { key: 'res', header: 'Resident', sortValue: (l) => residentName(db, l.residentId), render: (l) => residentName(db, l.residentId) },
          { key: 'med', header: 'Medication', render: (l) => { const m = db.medications.find((x) => x.id === l.medicationId); return m ? `${m.name} ${m.dosage}` : '—' } },
          { key: 'status', header: 'Status', sortValue: (l) => l.status, render: (l) => <Badge color={LOG_STATUS[l.status].color}>{LOG_STATUS[l.status].label}</Badge> },
          { key: 'by', header: 'Logged', hideBelow: 'md', render: (l) => <span className="text-xs text-slate-500">{fmtDateTime(l.loggedAt)} · {l.by}</span> },
          { key: 'notes', header: 'Notes', hideBelow: 'lg', render: (l) => <span className="text-xs">{l.notes}</span> },
        ]}
      />
    </Card>
  )
}
