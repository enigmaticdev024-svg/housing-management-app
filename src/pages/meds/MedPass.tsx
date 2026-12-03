import { useMemo, useState } from 'react'
import { addDays, format, isToday, parseISO, subDays } from 'date-fns'
import { Check, ChevronLeft, ChevronRight, Ban, Clock, PauseCircle, Pill, Plus, Undo2 } from 'lucide-react'
import type { MedLogStatus } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fmtClock, fmtTime, fullName, uid, ymd } from '../../lib/format'
import { activeResidents, dosesForDay, type Dose } from '../../lib/selectors'
import { Avatar, Badge, Button, Card, EmptyState, Field, Input, Select, Textarea, cx, type BadgeColor } from '../../components/ui'
import { Modal } from '../../components/ui/Modal'
import { useNow } from '../../components/layout/NotificationBell'

export const LOG_STATUS: Record<MedLogStatus, { label: string; color: BadgeColor }> = {
  given: { label: 'Given', color: 'green' },
  refused: { label: 'Refused', color: 'red' },
  missed: { label: 'Missed', color: 'amber' },
  held: { label: 'Held', color: 'slate' },
}

/** Daily medication administration view (MAR-style). */
export function MedPass() {
  const { db, insert, remove } = useStore()
  const toast = useToast()
  const now = useNow()
  const [day, setDay] = useState(() => new Date())
  const [noteFor, setNoteFor] = useState<{ dose: Dose; status: MedLogStatus } | null>(null)
  const [prn, setPrn] = useState(false)
  const doses = useMemo(() => dosesForDay(db, day), [db, day])
  const prnLogs = db.medLogs.filter((l) => l.scheduledFor.slice(0, 10) === ymd(day) && db.medications.find((m) => m.id === l.medicationId)?.prn)

  const slots = useMemo(() => {
    const map = new Map<string, Dose[]>()
    doses.forEach((d) => {
      const k = format(d.time, 'HH:mm')
      map.set(k, [...(map.get(k) ?? []), d])
    })
    return [...map.entries()]
  }, [doses])

  const log = (d: Dose, status: MedLogStatus, notes = '') => {
    insert('medLogs', { id: uid('ml'), medicationId: d.med.id, residentId: d.resident.id, scheduledFor: d.time.toISOString(), status, loggedAt: new Date().toISOString(), by: db.settings.adminName, notes })
    toast(`${d.med.name} — ${fullName(d.resident)}: ${LOG_STATUS[status].label.toLowerCase()}`)
  }

  const done = doses.filter((d) => d.log).length
  const pct = doses.length ? Math.round((done / doses.length) * 100) : 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
          <button className="rounded p-1.5 hover:bg-slate-100" onClick={() => setDay(subDays(day, 1))} aria-label="Previous day"><ChevronLeft className="size-4" /></button>
          <Input type="date" value={ymd(day)} max={ymd()} onChange={(e) => e.target.value && setDay(parseISO(e.target.value))} className="w-40 border-0 py-1 shadow-none focus:ring-0" />
          <button className="rounded p-1.5 hover:bg-slate-100 disabled:opacity-30" disabled={isToday(day)} onClick={() => setDay(addDays(day, 1))} aria-label="Next day"><ChevronRight className="size-4" /></button>
        </div>
        {!isToday(day) && <Button size="sm" variant="ghost" onClick={() => setDay(new Date())}>Today</Button>}
        <div className="flex min-w-48 flex-1 items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${pct}%` }} /></div>
          <span className="text-sm font-medium text-slate-600">{done}/{doses.length} logged</span>
        </div>
        <Button variant="secondary" icon={Plus} onClick={() => setPrn(true)}>Log PRN dose</Button>
      </div>

      {!slots.length && <Card><EmptyState icon={Pill} title="No scheduled doses for this day" /></Card>}

      {slots.map(([time, list]) => {
        const slotTime = list[0].time
        const overdue = isToday(day) && slotTime.getTime() < now.getTime() - 60 * 60_000 && list.some((d) => !d.log)
        return (
          <Card key={time} padded={false} title={
            <span className="flex items-center gap-2"><Clock className="size-4 text-slate-400" /> {fmtClock(time)}
              {overdue && <Badge color="red">Overdue</Badge>}
              <span className="text-xs font-normal text-slate-500">{list.filter((d) => d.log).length}/{list.length} done</span>
            </span>
          }>
            <ul className="divide-y divide-slate-100">
              {list.map((d) => (
                <li key={d.key} className={cx('flex flex-wrap items-center gap-3 px-4 py-3', d.log && 'bg-slate-50/60')}>
                  <Avatar name={fullName(d.resident)} photo={d.resident.photo} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-800">{d.med.name} <span className="font-normal text-slate-600">{d.med.dosage} · {d.med.route}</span></p>
                    <p className="text-xs text-slate-500">{fullName(d.resident)}{d.med.instructions && ` · ${d.med.instructions}`}</p>
                    {d.log?.notes && <p className="mt-0.5 text-xs italic text-slate-500">“{d.log.notes}”</p>}
                  </div>
                  {d.log ? (
                    <div className="flex items-center gap-2">
                      <Badge color={LOG_STATUS[d.log.status].color}>{LOG_STATUS[d.log.status].label} · {fmtTime(d.log.loggedAt)}</Badge>
                      <button onClick={() => { remove('medLogs', d.log!.id); toast('Log entry undone', 'info') }} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Undo"><Undo2 className="size-4" /></button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="sm" variant="success" icon={Check} onClick={() => log(d, 'given')}>Given</Button>
                      <Button size="sm" variant="secondary" icon={Ban} onClick={() => setNoteFor({ dose: d, status: 'refused' })}>Refused</Button>
                      <Button size="sm" variant="secondary" icon={PauseCircle} onClick={() => setNoteFor({ dose: d, status: 'held' })}>Held</Button>
                      <Button size="sm" variant="ghost" onClick={() => setNoteFor({ dose: d, status: 'missed' })}>Missed</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )
      })}

      {prnLogs.length > 0 && (
        <Card title="PRN (as-needed) doses" padded={false}>
          <ul className="divide-y divide-slate-100">
            {prnLogs.map((l) => {
              const m = db.medications.find((x) => x.id === l.medicationId)
              const r = db.residents.find((x) => x.id === l.residentId)
              return (
                <li key={l.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <div className="flex-1"><b>{m?.name}</b> {m?.dosage} — {fullName(r)}<p className="text-xs text-slate-500">{fmtTime(l.scheduledFor)}{l.notes && ` · ${l.notes}`}</p></div>
                  <Badge color="green">Given</Badge>
                  <button onClick={() => remove('medLogs', l.id)} className="rounded p-1 text-slate-400 hover:text-slate-700" title="Undo"><Undo2 className="size-4" /></button>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {noteFor && (
        <NoteModal
          title={`${LOG_STATUS[noteFor.status].label}: ${noteFor.dose.med.name} — ${fullName(noteFor.dose.resident)}`}
          required={noteFor.status !== 'missed'}
          onClose={() => setNoteFor(null)}
          onSave={(notes) => { log(noteFor.dose, noteFor.status, notes); setNoteFor(null) }}
        />
      )}
      {prn && <PrnModal onClose={() => setPrn(false)} />}
    </div>
  )
}

function NoteModal({ title, onSave, onClose, required }: { title: string; onSave: (n: string) => void; onClose: () => void; required?: boolean }) {
  const [n, setN] = useState('')
  return (
    <Modal open onClose={onClose} size="sm" title={title} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={required && !n.trim()} onClick={() => onSave(n.trim())}>Save</Button></>}>
      <Field label={required ? 'Reason / notes (required)' : 'Notes'}><Textarea autoFocus value={n} onChange={(e) => setN(e.target.value)} placeholder="e.g. Resident said stomach upset; physician notified" /></Field>
    </Modal>
  )
}

function PrnModal({ onClose }: { onClose: () => void }) {
  const { db, insert } = useStore()
  const toast = useToast()
  const ids = new Set(activeResidents(db).map((r) => r.id))
  const prnMeds = db.medications.filter((m) => m.prn && m.active && ids.has(m.residentId))
  const [medId, setMedId] = useState(prnMeds[0]?.id ?? '')
  const [notes, setNotes] = useState('')
  const med = prnMeds.find((m) => m.id === medId)
  const save = () => {
    if (!med) return
    const t = new Date().toISOString()
    insert('medLogs', { id: uid('ml'), medicationId: med.id, residentId: med.residentId, scheduledFor: t, status: 'given', loggedAt: t, by: db.settings.adminName, notes })
    toast('PRN dose logged')
    onClose()
  }
  return (
    <Modal open onClose={onClose} size="sm" title="Log PRN dose" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!med} onClick={save}>Log dose</Button></>}>
      {prnMeds.length ? (
        <div className="space-y-4">
          <Field label="Medication">
            <Select value={medId} onChange={(e) => setMedId(e.target.value)}>
              {prnMeds.map((m) => <option key={m.id} value={m.id}>{fullName(db.residents.find((r) => r.id === m.residentId))} — {m.name} {m.dosage}</option>)}
            </Select>
          </Field>
          {med?.instructions && <p className="text-xs text-slate-500">{med.instructions}</p>}
          <Field label="Reason / notes"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reason given, effect…" /></Field>
        </div>
      ) : <p className="text-sm text-slate-500">No PRN medications on file. Add one with “PRN” checked.</p>}
    </Modal>
  )
}
