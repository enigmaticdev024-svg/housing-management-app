import { useState } from 'react'
import { parseISO } from 'date-fns'
import type { Incident, IncidentSeverity } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fullName, localDT, uid } from '../../lib/format'
import { activeResidents } from '../../lib/selectors'
import { Button, Checkbox, Field, Input, Select, Textarea, cx } from '../../components/ui'
import { Modal } from '../../components/ui/Modal'
import { AttachmentList, FileDrop } from '../../components/ui/FileUpload'

export function IncidentForm({ incident, residentId, onClose, onSaved }: { incident?: Incident; residentId?: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const { db, insert, update } = useStore()
  const toast = useToast()
  const [i, setI] = useState<Incident>(
    incident ?? {
      id: uid('inc'), locationId: db.settings.activeLocationId, occurredAt: new Date().toISOString(), type: '', severity: 'low',
      residentIds: residentId ? [residentId] : [], otherPeople: '', place: '', description: '', actionTaken: '', followUpRequired: false,
      followUpDue: '', followUpNotes: '', followUpStatus: 'open', attachments: [], reportedBy: db.settings.adminName, createdAt: new Date().toISOString(),
    },
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof Incident>(k: K, v: Incident[K]) => setI((x) => ({ ...x, [k]: v }))
  const toggleRes = (id: string) => set('residentIds', i.residentIds.includes(id) ? i.residentIds.filter((x) => x !== id) : [...i.residentIds, id])
  const residents = [...activeResidents(db), ...db.residents.filter((r) => r.status !== 'active' && i.residentIds.includes(r.id))]

  const save = () => {
    const e: Record<string, string> = {}
    if (!i.type) e.type = 'Required'
    if (!i.description.trim()) e.description = 'Required'
    if (!i.residentIds.length && !i.otherPeople.trim()) e.people = 'Select at least one resident or list others involved'
    if (i.followUpRequired && !i.followUpDue) e.followUpDue = 'Set a due date'
    setErrors(e)
    if (Object.keys(e).length) return
    if (incident) update('incidents', i.id, i)
    else insert('incidents', i)
    toast(incident ? 'Incident updated' : 'Incident report filed')
    onSaved?.(i.id)
    onClose()
  }

  return (
    <Modal open onClose={onClose} size="lg" title={incident ? 'Edit incident report' : 'New incident report'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>{incident ? 'Save changes' : 'File report'}</Button></>}>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date & time" required><Input type="datetime-local" value={localDT(parseISO(i.occurredAt))} onChange={(e) => e.target.value && set('occurredAt', new Date(e.target.value).toISOString())} /></Field>
          <Field label="Type" required error={errors.type}>
            <Select value={i.type} onChange={(e) => set('type', e.target.value)}>
              <option value="">Select…</option>{db.settings.incidentTypes.map((t) => <option key={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="Severity">
            <div className="flex gap-1">
              {(['low', 'medium', 'high'] as IncidentSeverity[]).map((s) => (
                <button key={s} type="button" onClick={() => set('severity', s)} className={cx('flex-1 rounded-lg border px-2 py-2 text-sm font-medium capitalize',
                  i.severity === s ? (s === 'high' ? 'border-red-500 bg-red-50 text-red-700' : s === 'medium' ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-500 bg-slate-100 text-slate-800') : 'border-slate-200 text-slate-500')}>
                  {s}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <Field label="Residents involved" error={errors.people}>
          <div className="flex flex-wrap gap-2">
            {residents.map((r) => (
              <button key={r.id} type="button" onClick={() => toggleRes(r.id)} className={cx('rounded-full border px-3 py-1 text-sm', i.residentIds.includes(r.id) ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600 hover:border-slate-300')}>
                {fullName(r)}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Other people involved" hint="Staff, visitors, witnesses"><Input value={i.otherPeople} onChange={(e) => set('otherPeople', e.target.value)} /></Field>
          <Field label="Where it happened"><Input value={i.place} onChange={(e) => set('place', e.target.value)} placeholder="Kitchen, Room 2, front steps…" /></Field>
        </div>
        <Field label="Description" required error={errors.description}><Textarea value={i.description} onChange={(e) => set('description', e.target.value)} placeholder="What happened, in objective terms" className="min-h-[100px]" /></Field>
        <Field label="Action taken"><Textarea value={i.actionTaken} onChange={(e) => set('actionTaken', e.target.value)} placeholder="First aid, who was notified (family, physician, 911)…" /></Field>

        <div className="rounded-lg border border-slate-200 p-3">
          <Checkbox checked={i.followUpRequired} onChange={(v) => set('followUpRequired', v)} label={<b>Follow-up required</b>} />
          {i.followUpRequired && (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Field label="Due date" error={errors.followUpDue}><Input type="date" value={i.followUpDue} onChange={(e) => set('followUpDue', e.target.value)} /></Field>
              <Field label="Status">
                <Select value={i.followUpStatus} onChange={(e) => set('followUpStatus', e.target.value as Incident['followUpStatus'])}><option value="open">Open</option><option value="closed">Closed</option></Select>
              </Field>
              <Field label="Follow-up plan / notes" className="sm:col-span-3"><Textarea value={i.followUpNotes} onChange={(e) => set('followUpNotes', e.target.value)} /></Field>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-600">Attachments (photos, statements, hospital paperwork)</p>
          <FileDrop compact onFiles={(files, errs) => { errs.forEach((m) => toast(m, 'error')); set('attachments', [...i.attachments, ...files]) }} />
          <AttachmentList files={i.attachments} onRemove={(id) => set('attachments', i.attachments.filter((a) => a.id !== id))} />
        </div>
        <Field label="Reported by"><Input value={i.reportedBy} onChange={(e) => set('reportedBy', e.target.value)} /></Field>
      </div>
    </Modal>
  )
}
