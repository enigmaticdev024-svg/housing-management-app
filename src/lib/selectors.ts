import { addDays, addHours, differenceInMinutes, format, isBefore, isSameDay, parseISO, setHours, setMinutes, startOfDay } from 'date-fns'
import type { Bed, DB, Medication, Resident } from '../types'
import { fmtClock, fullName, sum } from './format'

export const activeResidents = (db: DB) =>
  db.residents.filter((r) => r.status === 'active' && r.locationId === db.settings.activeLocationId)

export const residentById = (db: DB, id?: string) => db.residents.find((r) => r.id === id)

export const residentName = (db: DB, id?: string) => {
  const r = residentById(db, id)
  return r ? fullName(r) : 'Unknown'
}

export const balanceFor = (db: DB, residentId: string) =>
  sum(db.charges.filter((c) => c.residentId === residentId).map((c) => c.amount)) -
  sum(db.payments.filter((p) => p.residentId === residentId).map((p) => p.amount))

export const bedOccupant = (db: DB, bedId: string): Resident | undefined =>
  db.residents.find((r) => r.status === 'active' && r.bedId === bedId)

export const bedLabel = (db: DB, bedId?: string) => {
  if (!bedId) return 'Unassigned'
  const bed = db.beds.find((b) => b.id === bedId)
  const room = db.rooms.find((r) => r.id === bed?.roomId)
  return bed ? `${room?.name.split(' — ')[0] ?? 'Room'} · ${bed.label}` : 'Unassigned'
}

export type BedState = 'occupied' | 'available' | 'reserved' | 'maintenance'
export const bedState = (db: DB, bed: Bed): BedState =>
  bedOccupant(db, bed.id) ? 'occupied' : bed.status === 'active' ? 'available' : bed.status

export const locationBeds = (db: DB) => db.beds.filter((b) => b.locationId === db.settings.activeLocationId)

export function occupancy(db: DB) {
  const beds = locationBeds(db)
  const states = beds.map((b) => bedState(db, b))
  const count = (s: BedState) => states.filter((x) => x === s).length
  const usable = beds.length - count('maintenance')
  return {
    total: beds.length,
    occupied: count('occupied'),
    available: count('available'),
    reserved: count('reserved'),
    maintenance: count('maintenance'),
    rate: usable ? Math.round((count('occupied') / usable) * 100) : 0,
  }
}

export const currentRules = (db: DB) =>
  [...db.houseRules].filter((r) => r.locationId === db.settings.activeLocationId).sort((a, b) => b.version - a.version)[0]

/** Has the resident signed the current version of the house rules? */
export const hasSignedCurrentRules = (db: DB, residentId: string) => {
  const rules = currentRules(db)
  return !!rules && db.signatures.some((s) => s.residentId === residentId && s.rulesVersionId === rules.id)
}

// ---------- Medication schedule ----------

export const doseTime = (day: Date, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return setMinutes(setHours(startOfDay(day), h), m)
}
const doseKey = (medId: string, d: Date) => `${medId}|${format(d, 'yyyy-MM-dd HH:mm')}`

export interface Dose { med: Medication; resident: Resident; time: Date; key: string; log?: DB['medLogs'][number] }

/** Scheduled doses for a given day (active residents, active scheduled meds). */
export function dosesForDay(db: DB, day: Date): Dose[] {
  const logs = new Map(db.medLogs.map((l) => [doseKey(l.medicationId, parseISO(l.scheduledFor)), l]))
  const residents = new Map(activeResidents(db).map((r) => [r.id, r]))
  const out: Dose[] = []
  for (const med of db.medications) {
    const resident = residents.get(med.residentId)
    if (!resident || !med.active || med.prn) continue
    if (med.startDate && isBefore(day, startOfDay(parseISO(med.startDate)))) continue
    if (med.endDate && isBefore(startOfDay(parseISO(med.endDate)), startOfDay(day))) continue
    for (const t of med.times) {
      const time = doseTime(day, t)
      const key = doseKey(med.id, time)
      out.push({ med, resident, time, key, log: logs.get(key) })
    }
  }
  return out.sort((a, b) => a.time.getTime() - b.time.getTime() || fullName(a.resident).localeCompare(fullName(b.resident)))
}

// ---------- Reminders ----------

export type ReminderLevel = 'overdue' | 'due' | 'upcoming'
export interface Reminder {
  key: string
  kind: 'medication' | 'appointment' | 'follow_up' | 'payment'
  level: ReminderLevel
  title: string
  detail: string
  when: Date
  link: string
  refId: string
  residentId?: string
}

export function computeReminders(db: DB, now = new Date()): Reminder[] {
  const out: Reminder[] = []
  const lead = db.settings.reminderDefaults.medLeadMinutes

  for (const d of dosesForDay(db, now)) {
    if (d.log) continue
    const mins = differenceInMinutes(d.time, now)
    const level: ReminderLevel = mins < -60 ? 'overdue' : mins <= lead ? 'due' : 'upcoming'
    out.push({
      key: `med:${d.key}`, kind: 'medication', level, when: d.time, refId: d.med.id, residentId: d.resident.id,
      title: `${d.med.name} ${d.med.dosage} — ${fullName(d.resident)}`,
      detail: `${level === 'overdue' ? 'Not logged · was due' : 'Due'} at ${fmtClock(format(d.time, 'HH:mm'))}`,
      link: '/medications',
    })
  }

  for (const a of db.appointments) {
    const r = residentById(db, a.residentId)
    if (a.status !== 'scheduled' || r?.status !== 'active') continue
    const when = parseISO(a.datetime)
    const passed = isBefore(when, now)
    const soon = isBefore(when, addHours(now, Math.max(a.reminder.leadHours, 24)))
    if (!passed && !soon && !isSameDay(when, now)) continue
    out.push({
      key: `appt:${a.id}`, kind: 'appointment', level: passed ? 'overdue' : isSameDay(when, now) ? 'due' : 'upcoming', when,
      refId: a.id, residentId: a.residentId,
      title: `${a.purpose || a.specialty} — ${fullName(r)}`,
      detail: passed ? `Was ${format(when, 'MMM d, h:mm a')} · record outcome` : `${format(when, 'EEE MMM d, h:mm a')} with ${a.doctor}`,
      link: '/appointments',
    })
  }

  for (const i of db.incidents) {
    if (!i.followUpRequired || i.followUpStatus !== 'open' || !i.followUpDue) continue
    const due = parseISO(i.followUpDue)
    if (isBefore(addDays(now, 3), due)) continue
    out.push({
      key: `fu:${i.id}`, kind: 'follow_up', level: isBefore(due, startOfDay(now)) ? 'overdue' : 'due', when: due, refId: i.id,
      title: `Incident follow-up: ${i.type}`, detail: i.followUpNotes || 'Follow-up due', link: `/incidents/${i.id}`,
    })
  }

  for (const r of activeResidents(db)) {
    const bal = balanceFor(db, r.id)
    if (bal <= 0.005) continue
    out.push({
      key: `pay:${r.id}:${format(now, 'yyyy-MM')}`, kind: 'payment', level: now.getDate() > 5 ? 'overdue' : 'due', when: startOfDay(now),
      refId: r.id, residentId: r.id, title: `Balance due — ${fullName(r)}`, detail: `$${bal.toFixed(2)} outstanding`, link: `/residents/${r.id}?tab=payments`,
    })
  }

  const rank = { overdue: 0, due: 1, upcoming: 2 }
  return out
    .filter((x) => !db.settings.dismissedReminders.includes(x.key))
    .sort((a, b) => rank[a.level] - rank[b.level] || a.when.getTime() - b.when.getTime())
}
