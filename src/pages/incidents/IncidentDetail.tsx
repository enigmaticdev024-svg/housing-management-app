import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, Pencil, Printer, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fmtDate, fmtDateTime } from '../../lib/format'
import { residentName } from '../../lib/selectors'
import { Badge, Button, Card, EmptyState, KV, PageHeader } from '../../components/ui'
import { useConfirm } from '../../components/ui/Modal'
import { AttachmentList, FileDrop } from '../../components/ui/FileUpload'
import { IncidentForm } from './IncidentForm'
import { SEVERITY } from './IncidentList'

export default function IncidentDetail() {
  const { id } = useParams()
  const { db, update, remove } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const nav = useNavigate()
  const [editing, setEditing] = useState(false)
  const i = db.incidents.find((x) => x.id === id)
  if (!i) return <EmptyState icon={ShieldAlert} title="Incident not found" action={<Button to="/incidents">Back</Button>} />

  return (
    <div>
      <PageHeader
        back={{ to: '/incidents', label: 'Incident Reports' }}
        title={<span className="flex flex-wrap items-center gap-2">{i.type} <Badge color={SEVERITY[i.severity].color}>{SEVERITY[i.severity].label} severity</Badge></span>}
        subtitle={`${fmtDateTime(i.occurredAt)}${i.place ? ` · ${i.place}` : ''}`}
        actions={
          <>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()} className="no-print">Print</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Edit</Button>
          </>
        }
      />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card title="What happened">
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{i.description}</p>
          </Card>
          <Card title="Action taken">
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{i.actionTaken || '—'}</p>
          </Card>
          <Card title={`Attachments (${i.attachments.length})`}>
            <div className="space-y-3">
              <AttachmentList files={i.attachments} onRemove={(aid) => update('incidents', i.id, { attachments: i.attachments.filter((a) => a.id !== aid) })} />
              <div className="no-print">
                <FileDrop compact label="Add attachment" onFiles={(files, errs) => {
                  errs.forEach((m) => toast(m, 'error'))
                  if (files.length) { update('incidents', i.id, { attachments: [...i.attachments, ...files] }); toast('Attachment added') }
                }} />
              </div>
            </div>
          </Card>
        </div>
        <div className="space-y-5">
          <Card title="People involved">
            <ul className="space-y-1 text-sm">
              {i.residentIds.map((rid) => <li key={rid}><Link to={`/residents/${rid}?tab=incidents`} className="font-medium text-brand-700 hover:underline">{residentName(db, rid)}</Link></li>)}
            </ul>
            {i.otherPeople && <p className="mt-2 text-sm text-slate-600">Others: {i.otherPeople}</p>}
          </Card>
          <Card title="Follow-up">
            {i.followUpRequired ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge color={i.followUpStatus === 'open' ? 'amber' : 'green'}>{i.followUpStatus === 'open' ? 'Open' : 'Closed'}</Badge>
                  <span className="text-sm text-slate-600">Due {fmtDate(i.followUpDue)}</span>
                </div>
                {i.followUpNotes && <p className="text-sm text-slate-700">{i.followUpNotes}</p>}
                {i.followUpStatus === 'open' ? (
                  <Button variant="success" size="sm" icon={CheckCircle2} className="no-print" onClick={() => { update('incidents', i.id, { followUpStatus: 'closed' }); toast('Follow-up closed') }}>Mark follow-up complete</Button>
                ) : (
                  <Button variant="ghost" size="sm" icon={RotateCcw} className="no-print" onClick={() => update('incidents', i.id, { followUpStatus: 'open' })}>Reopen</Button>
                )}
              </div>
            ) : <p className="text-sm text-slate-500">No follow-up required.</p>}
          </Card>
          <Card title="Record">
            <dl className="space-y-3">
              <KV label="Reported by">{i.reportedBy}</KV>
              <KV label="Report filed">{fmtDateTime(i.createdAt)}</KV>
            </dl>
          </Card>
          <button className="no-print flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-600" onClick={async () => {
            if (await confirm({ title: 'Delete incident report?', message: 'This cannot be undone.', danger: true, confirmLabel: 'Delete' })) { remove('incidents', i.id); toast('Incident deleted'); nav('/incidents') }
          }}><Trash2 className="size-3.5" /> Delete report</button>
        </div>
      </div>
      {editing && <IncidentForm incident={i} onClose={() => setEditing(false)} />}
    </div>
  )
}
