import { useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays, format, parseISO, setHours, setMinutes } from 'date-fns'
import { BellRing, CalendarCheck, CalendarClock, CalendarX, Check, MapPin, Pencil, Stethoscope, Truck } from 'lucide-react'
import type { Appointment, AppointmentStatus } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fullName, localDT, uid } from '../../lib/format'
import { activeResidents, residentById } from '../../lib/selectors'
import { buildOutbound } from '../../lib/reminders'
import { Avatar, Badge, Button, Checkbox, EmptyState, Field, Input, Select, Textarea, cx, type BadgeColor } from '../../components/ui'
import { Modal, useConfirm } from '../../components/ui/Modal'

export const APPT_STATUS: Record<AppointmentStatus, { label: string; color: BadgeColor }> = {
  scheduled: { label: 'Scheduled', color: 'blue' },
  completed: { label: 'Completed', color: 'green' },
  cancelled: { label: 'Cancelled', color: 'slate' },
  missed: { label: 'Missed', color: 'red' },
}

export function AppointmentForm({ appt, residentId, onClose }: { appt?: Appointment; residentId?: string; onClose: () => void }) {
  const { db, insert, update, remove } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const defaults = db.settings.reminderDefaults
  const [a, setA] = useState<Appointment>(
    appt ?? {
      id: uid('ap'), residentId: residentId ?? '', datetime: setMinutes(setHours(addDays(new Date(), 1), 10), 0).toISOString(), doctor: '', specialty: '',
      location: '', purpose: '', transportation: 'House van', status: 'scheduled', outcome: '',
      reminder: { inApp: defaults.inApp, sms: defaults.sms, email: defaults.email, leadHours: defaults.leadHours },
    },
  )
  const set = <K extends keyof Appointment>(k: K, v: Appointment[K]) => setA((x) => ({ ...x, [k]: v }))
  const res = residentById(db, a.residentId)
  const save = () => {
    if (!a.residentId || !a.doctor.trim()) return toast('Resident and doctor are required', 'error')
    if (appt) update('appointments', a.id, a)
    else insert('appointments', a)
    toast(appt ? 'Appointment updated' : 'Appointment scheduled')
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={appt ? 'Edit appointment' : 'Schedule appointment'} footer={
      <>
        {appt && <Button variant="ghost" className="mr-auto text-red-600" onClick={async () => { if (await confirm({ title: 'Delete appointment?', message: 'This removes it from history.', danger: true, confirmLabel: 'Delete' })) { remove('appointments', a.id); onClose() } }}>Delete</Button>}
        <Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button>
      </>
    }>
      <div className="grid gap-4 sm:grid-cols-2">
        {!residentId && (
          <Field label="Resident" required className="sm:col-span-2">
            <Select value={a.residentId} onChange={(e) => set('residentId', e.target.value)}>
              <option value="">Select…</option>{activeResidents(db).map((r) => <option key={r.id} value={r.id}>{fullName(r)}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Date & time" required><Input type="datetime-local" value={localDT(parseISO(a.datetime))} onChange={(e) => e.target.value && set('datetime', new Date(e.target.value).toISOString())} /></Field>
        <Field label="Doctor / provider" required><Input value={a.doctor} onChange={(e) => set('doctor', e.target.value)} placeholder={res?.physician.name || 'Dr. …'} /></Field>
        <Field label="Specialty"><Input value={a.specialty} onChange={(e) => set('specialty', e.target.value)} placeholder="Primary care, Dental…" /></Field>
        <Field label="Purpose"><Input value={a.purpose} onChange={(e) => set('purpose', e.target.value)} placeholder="Follow-up, lab work…" /></Field>
        <Field label="Location" className="sm:col-span-2"><Input value={a.location} onChange={(e) => set('location', e.target.value)} /></Field>
        <Field label="Transportation">
          <Select value={a.transportation} onChange={(e) => set('transportation', e.target.value)}>
            {['House van', 'Family', 'Medicaid transport', 'Taxi / rideshare', 'Self', 'Other'].map((x) => <option key={x}>{x}</option>)}
          </Select>
        </Field>
        {appt && (
          <Field label="Status">
            <Select value={a.status} onChange={(e) => set('status', e.target.value as AppointmentStatus)}>
              {Object.entries(APPT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Select>
          </Field>
        )}
        {appt && a.status === 'completed' && <Field label="Outcome / notes" className="sm:col-span-2"><Textarea value={a.outcome} onChange={(e) => set('outcome', e.target.value)} /></Field>}
        <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-700"><BellRing className="size-4" /> Reminders</p>
          <div className="flex flex-wrap items-center gap-4">
            <Checkbox checked={a.reminder.inApp} onChange={(v) => set('reminder', { ...a.reminder, inApp: v })} label="In-app" />
            <Checkbox checked={a.reminder.sms} onChange={(v) => set('reminder', { ...a.reminder, sms: v })} label="Text message" />
            <Checkbox checked={a.reminder.email} onChange={(v) => set('reminder', { ...a.reminder, email: v })} label="Email" />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <Select value={a.reminder.leadHours} onChange={(e) => set('reminder', { ...a.reminder, leadHours: Number(e.target.value) })} className="w-auto py-1">
                {[2, 24, 48, 72].map((h) => <option key={h} value={h}>{h < 24 ? `${h} hours` : `${h / 24} day${h > 24 ? 's' : ''}`}</option>)}
              </Select>
              before
            </label>
          </div>
          <p className="mt-2 text-xs text-slate-400">Text/email go to the admin and the resident’s responsible party (simulated in this prototype).</p>
        </div>
      </div>
    </Modal>
  )
}

function OutcomeModal({ appt, onClose }: { appt: Appointment; onClose: () => void }) {
  const { update } = useStore()
  const toast = useToast()
  const [outcome, setOutcome] = useState(appt.outcome)
  return (
    <Modal open onClose={onClose} size="sm" title="Mark completed" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="success" icon={Check} onClick={() => { update('appointments', appt.id, { status: 'completed', outcome }); toast('Appointment completed'); onClose() }}>Complete</Button></>}>
      <Field label="Outcome / doctor's notes"><Textarea autoFocus value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Results, new prescriptions, next visit…" className="min-h-[120px]" /></Field>
    </Modal>
  )
}

export function AppointmentList({ list, showResident = true, readOnly }: { list: Appointment[]; showResident?: boolean; readOnly?: boolean }) {
  const { db, update, insert } = useStore()
  const toast = useToast()
  const [editing, setEditing] = useState<Appointment | null>(null)
  const [completing, setCompleting] = useState<Appointment | null>(null)

  if (!list.length) return <EmptyState icon={CalendarClock} title="No appointments" />

  const groups = new Map<string, Appointment[]>()
  list.forEach((a) => {
    const k = a.datetime.slice(0, 10)
    groups.set(k, [...(groups.get(k) ?? []), a])
  })

  const remind = (a: Appointment) => {
    const r = residentById(db, a.residentId)
    const reminder = { key: a.id, kind: 'appointment' as const, level: 'upcoming' as const, when: parseISO(a.datetime), refId: a.id, residentId: a.residentId, title: `${a.purpose || a.specialty} — ${fullName(r)}`, detail: `${format(parseISO(a.datetime), 'EEE MMM d, h:mm a')} with ${a.doctor}`, link: '' }
    const sent: string[] = []
    if (a.reminder.sms) { const l = buildOutbound(db, reminder, 'sms'); insert('reminderLogs', l); sent.push(`text to ${l.to}`) }
    if (a.reminder.email) { const l = buildOutbound(db, reminder, 'email'); insert('reminderLogs', l); sent.push(`email to ${l.to}`) }
    toast(sent.length ? `Reminder sent: ${sent.join(', ')} (simulated)` : 'Text/email reminders are off for this appointment', sent.length ? 'info' : 'error')
  }

  return (
    <div>
      {[...groups.entries()].map(([day, items]) => (
        <div key={day}>
          <p className="sticky top-[5.6rem] z-[1] border-y border-slate-100 bg-slate-50 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{format(parseISO(day), 'EEEE, MMMM d, yyyy')}</p>
          <ul className="divide-y divide-slate-100">
            {items.map((a) => {
              const r = residentById(db, a.residentId)
              return (
                <li key={a.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                  <div className="w-16 shrink-0 pt-0.5 text-sm font-semibold text-slate-700">{format(parseISO(a.datetime), 'h:mm a')}</div>
                  {showResident && r && <Avatar name={fullName(r)} photo={r.photo} size="sm" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-800">
                      {showResident && r && <Link to={`/residents/${r.id}?tab=appointments`} className="hover:text-brand-700">{fullName(r)} · </Link>}
                      {a.purpose || a.specialty}
                      <Badge color={APPT_STATUS[a.status].color} className="ml-2">{APPT_STATUS[a.status].label}</Badge>
                    </p>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1"><Stethoscope className="size-3" />{a.doctor}{a.specialty && ` (${a.specialty})`}</span>
                      {a.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{a.location}</span>}
                      <span className="inline-flex items-center gap-1"><Truck className="size-3" />{a.transportation}</span>
                    </p>
                    {a.outcome && <p className="mt-1 rounded bg-slate-50 px-2 py-1 text-xs text-slate-600">{a.outcome}</p>}
                  </div>
                  {!readOnly && (
                    <div className={cx('flex flex-wrap gap-1.5', 'w-full justify-end sm:w-auto')}>
                      {a.status === 'scheduled' && (
                        <>
                          <Button size="sm" variant="ghost" icon={BellRing} onClick={() => remind(a)} title="Send reminder now">Remind</Button>
                          <Button size="sm" variant="secondary" icon={CalendarCheck} onClick={() => setCompleting(a)}>Done</Button>
                          <Button size="sm" variant="ghost" icon={CalendarX} onClick={() => { update('appointments', a.id, { status: 'missed' }); toast('Marked missed', 'info') }}>Missed</Button>
                        </>
                      )}
                      <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(a)} aria-label="Edit" />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {editing && <AppointmentForm appt={editing} onClose={() => setEditing(null)} />}
      {completing && <OutcomeModal appt={completing} onClose={() => setCompleting(null)} />}
    </div>
  )
}
