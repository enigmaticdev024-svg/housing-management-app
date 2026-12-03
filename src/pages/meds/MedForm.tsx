import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import type { Medication } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fmtClock, fullName, uid, ymd } from '../../lib/format'
import { activeResidents } from '../../lib/selectors'
import { Button, Checkbox, Field, Input, Select, Textarea } from '../../components/ui'
import { Modal, useConfirm } from '../../components/ui/Modal'

export function MedForm({ med, residentId, onClose }: { med?: Medication; residentId?: string; onClose: () => void }) {
  const { db, insert, update, remove } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const [m, setM] = useState<Medication>(
    med ?? { id: uid('med'), residentId: residentId ?? '', name: '', dosage: '', route: 'Oral', times: ['08:00'], prn: false, prescriber: '', pharmacy: '', startDate: ymd(), instructions: '', active: true },
  )
  const [newTime, setNewTime] = useState('12:00')
  const set = <K extends keyof Medication>(k: K, v: Medication[K]) => setM((x) => ({ ...x, [k]: v }))
  const save = () => {
    if (!m.residentId || !m.name.trim() || !m.dosage.trim()) return toast('Resident, medication name and dosage are required', 'error')
    if (!m.prn && !m.times.length) return toast('Add at least one scheduled time, or mark as PRN', 'error')
    const final = { ...m, times: m.prn ? [] : [...m.times].sort() }
    if (med) update('medications', m.id, final)
    else insert('medications', final)
    toast(med ? 'Medication updated' : 'Medication added')
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={med ? 'Edit medication' : 'Add medication'} footer={
      <>
        {med && <Button variant="ghost" className="mr-auto text-red-600" onClick={async () => {
          if (await confirm({ title: 'Delete medication?', message: 'Deleting removes it from the list. To keep history, discontinue it instead (uncheck “Active”).', confirmLabel: 'Delete', danger: true })) { remove('medications', m.id); onClose() }
        }}>Delete</Button>}
        <Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button>
      </>
    }>
      <div className="grid gap-4 sm:grid-cols-2">
        {!residentId && (
          <Field label="Resident" required className="sm:col-span-2">
            <Select value={m.residentId} onChange={(e) => set('residentId', e.target.value)}>
              <option value="">Select…</option>
              {activeResidents(db).map((r) => <option key={r.id} value={r.id}>{fullName(r)}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Medication" required><Input value={m.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Metformin" /></Field>
        <Field label="Dosage" required><Input value={m.dosage} onChange={(e) => set('dosage', e.target.value)} placeholder="500 mg" /></Field>
        <Field label="Route">
          <Select value={m.route} onChange={(e) => set('route', e.target.value)}>
            {['Oral', 'Inhaled', 'Topical', 'Injection', 'Eye drops', 'Sublingual', 'Other'].map((x) => <option key={x}>{x}</option>)}
          </Select>
        </Field>
        <div className="flex items-end pb-2"><Checkbox checked={m.prn} onChange={(v) => set('prn', v)} label="PRN (as needed — no fixed schedule)" /></div>
        {!m.prn && (
          <Field label="Scheduled times" className="sm:col-span-2" hint="Reminders fire for each time daily.">
            <div className="flex flex-wrap items-center gap-2">
              {m.times.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-sm text-brand-800 ring-1 ring-brand-200">
                  {fmtClock(t)}
                  <button type="button" onClick={() => set('times', m.times.filter((x) => x !== t))} className="text-brand-500 hover:text-red-600"><X className="size-3.5" /></button>
                </span>
              ))}
              <Input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} className="w-32" />
              <Button size="sm" variant="secondary" icon={Plus} onClick={() => newTime && !m.times.includes(newTime) && set('times', [...m.times, newTime].sort())}>Add time</Button>
            </div>
          </Field>
        )}
        <Field label="Prescriber"><Input value={m.prescriber} onChange={(e) => set('prescriber', e.target.value)} /></Field>
        <Field label="Pharmacy"><Input value={m.pharmacy} onChange={(e) => set('pharmacy', e.target.value)} /></Field>
        <Field label="Start date"><Input type="date" value={m.startDate} onChange={(e) => set('startDate', e.target.value)} /></Field>
        <Field label="End date (optional)"><Input type="date" value={m.endDate ?? ''} onChange={(e) => set('endDate', e.target.value || undefined)} /></Field>
        <Field label="Instructions" className="sm:col-span-2"><Textarea value={m.instructions} onChange={(e) => set('instructions', e.target.value)} placeholder="Take with food…" /></Field>
        <Checkbox checked={m.active} onChange={(v) => set('active', v)} label="Active (uncheck to discontinue)" />
      </div>
    </Modal>
  )
}
