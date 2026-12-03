import { useState } from 'react'
import { Pencil, Pill, Plus } from 'lucide-react'
import type { Medication, Resident } from '../../types'
import { useDB } from '../../store/store'
import { fmtDate, fmtDateTime } from '../../lib/format'
import { Badge, Button, Card, EmptyState } from '../../components/ui'
import { MedForm } from './MedForm'
import { MedSchedule } from './Medications'
import { LOG_STATUS } from './MedPass'

export function ResidentMeds({ resident }: { resident: Resident }) {
  const db = useDB()
  const [editing, setEditing] = useState<Medication | 'new' | null>(null)
  const meds = db.medications.filter((m) => m.residentId === resident.id).sort((a, b) => Number(b.active) - Number(a.active))
  const logs = db.medLogs.filter((l) => l.residentId === resident.id).sort((a, b) => b.scheduledFor.localeCompare(a.scheduledFor)).slice(0, 25)
  const ro = resident.status !== 'active'
  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="lg:col-span-3" title="Medication list" padded={false} actions={!ro && <Button size="sm" icon={Plus} onClick={() => setEditing('new')}>Add</Button>}>
        {meds.length ? (
          <ul className="divide-y divide-slate-100">
            {meds.map((m) => (
              <li key={m.id} className="flex items-start gap-3 px-4 py-3">
                <div className="mt-0.5 rounded-lg bg-violet-50 p-1.5 text-violet-600"><Pill className="size-4" /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800">{m.name} <span className="font-normal text-slate-500">{m.dosage} · {m.route}</span> {!m.active && <Badge>Discontinued</Badge>}</p>
                  <p className="text-xs text-slate-500"><MedSchedule m={m} /> · Since {fmtDate(m.startDate)}{m.prescriber && ` · ${m.prescriber}`}</p>
                  {m.instructions && <p className="text-xs text-slate-500">{m.instructions}</p>}
                </div>
                {!ro && <button onClick={() => setEditing(m)} className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-700" aria-label="Edit"><Pencil className="size-4" /></button>}
              </li>
            ))}
          </ul>
        ) : <EmptyState icon={Pill} title="No medications" />}
      </Card>
      <Card className="lg:col-span-2" title="Recent administration log" padded={false}>
        {logs.length ? (
          <ul className="max-h-[28rem] divide-y divide-slate-100 overflow-y-auto">
            {logs.map((l) => {
              const m = db.medications.find((x) => x.id === l.medicationId)
              return (
                <li key={l.id} className="flex items-center gap-2 px-4 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-slate-800">{m?.name} {m?.dosage}</p>
                    <p className="text-xs text-slate-500">{fmtDateTime(l.scheduledFor)}{l.notes && ` · ${l.notes}`}</p>
                  </div>
                  <Badge color={LOG_STATUS[l.status].color}>{LOG_STATUS[l.status].label}</Badge>
                </li>
              )
            })}
          </ul>
        ) : <p className="p-4 text-sm text-slate-500">No doses logged yet.</p>}
      </Card>
      {editing && <MedForm med={editing === 'new' ? undefined : editing} residentId={resident.id} onClose={() => setEditing(null)} />}
    </div>
  )
}
