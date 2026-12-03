import { useState } from 'react'
import { FileSpreadsheet, Plus } from 'lucide-react'
import { useDB } from '../../store/store'
import { fullName } from '../../lib/format'
import { exportExcel } from '../../lib/exportExcel'
import { appointmentRows } from '../../lib/exports'
import { Button, Card, PageHeader, Select, Tabs } from '../../components/ui'
import { AppointmentForm, AppointmentList } from './AppointmentParts'

type Tab = 'upcoming' | 'history' | 'all'

export default function Appointments() {
  const db = useDB()
  const [tab, setTab] = useState<Tab>('upcoming')
  const [rid, setRid] = useState('')
  const [adding, setAdding] = useState(false)
  const nowIso = new Date().toISOString()
  const base = db.appointments.filter((a) => !rid || a.residentId === rid)
  const upcoming = base.filter((a) => a.status === 'scheduled').sort((a, b) => a.datetime.localeCompare(b.datetime))
  const history = base.filter((a) => a.status !== 'scheduled').sort((a, b) => b.datetime.localeCompare(a.datetime))
  const list = tab === 'upcoming' ? upcoming : tab === 'history' ? history : [...base].sort((a, b) => b.datetime.localeCompare(a.datetime))
  const overdue = upcoming.filter((a) => a.datetime < nowIso).length

  return (
    <div>
      <PageHeader
        title="Appointments"
        subtitle={`${upcoming.length} scheduled${overdue ? ` · ${overdue} past due — record outcome` : ''}`}
        actions={
          <>
            <Button variant="secondary" icon={FileSpreadsheet} onClick={() => exportExcel('appointments', [{ name: 'Appointments', rows: appointmentRows(db, list) }])}>Export</Button>
            <Button icon={Plus} onClick={() => setAdding(true)}>Schedule</Button>
          </>
        }
      />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { id: 'upcoming', label: 'Scheduled', count: upcoming.length },
        { id: 'history', label: 'History', count: history.length },
        { id: 'all', label: 'All' },
      ]} />
      <Card padded={false}>
        <div className="border-b border-slate-100 p-3">
          <Select value={rid} onChange={(e) => setRid(e.target.value)} className="w-full sm:w-64">
            <option value="">All residents</option>
            {db.residents.map((r) => <option key={r.id} value={r.id}>{fullName(r)}{r.status === 'archived' ? ' (archived)' : ''}</option>)}
          </Select>
        </div>
        <AppointmentList list={list} />
      </Card>
      {adding && <AppointmentForm residentId={rid || undefined} onClose={() => setAdding(false)} />}
    </div>
  )
}
