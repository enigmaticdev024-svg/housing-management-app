import type { DB, Resident } from '../types'
import { age, fmtDate, fullName } from './format'
import { balanceFor, bedLabel, hasSignedCurrentRules, residentName } from './selectors'
import { CHARGE_TYPES, PAYMENT_METHODS } from './labels'

/** Shared row builders so every Excel export has consistent columns. */
export const residentRows = (db: DB, list: Resident[]) =>
  list.map((r) => ({
    'Last name': r.lastName,
    'First name': r.firstName,
    Status: r.status,
    Age: age(r.dob) ?? '',
    'Date of birth': r.dob,
    Gender: r.gender,
    Bed: r.status === 'active' ? bedLabel(db, r.bedId) : '',
    'Move-in': r.moveInDate,
    'Move-out': r.moveOutDate ?? '',
    Phone: r.phone,
    'Funding source': r.fundingSource,
    'Monthly rent': r.monthlyRent,
    Balance: Number(balanceFor(db, r.id).toFixed(2)),
    'Responsible party': r.responsibleParty.name,
    'Responsible phone': r.responsibleParty.phone,
    'Emergency contact': r.emergencyContact.name,
    'Emergency phone': r.emergencyContact.phone,
    Physician: r.physician.name,
    Allergies: r.allergies,
    'House rules signed': hasSignedCurrentRules(db, r.id) ? 'Yes' : 'No',
  }))

export const paymentRows = (db: DB, list = db.payments) =>
  list.map((p) => ({
    Date: p.date, Receipt: p.receiptNo, Resident: residentName(db, p.residentId), Payer: p.payerName, 'Funding source': p.fundingSource,
    Method: PAYMENT_METHODS[p.method], Reference: p.reference, Amount: p.amount, Online: p.online ? 'Yes' : 'No', Notes: p.notes,
  }))

export const chargeRows = (db: DB, list = db.charges) =>
  list.map((c) => ({ Date: c.date, Resident: residentName(db, c.residentId), Type: CHARGE_TYPES[c.type], Description: c.description, Amount: c.amount }))

export const transactionRows = (db: DB, list = db.transactions) =>
  list.map((t) => ({
    Date: t.date, Type: t.kind, Category: t.category, Description: t.description, Payee: t.payee, Method: t.method,
    Resident: t.residentId ? residentName(db, t.residentId) : '', Amount: t.amount,
  }))

export const incidentRows = (db: DB, list = db.incidents) =>
  list.map((i) => ({
    'Date/time': fmtDate(i.occurredAt) + ' ' + i.occurredAt.slice(11, 16), Type: i.type, Severity: i.severity,
    Residents: i.residentIds.map((id) => residentName(db, id)).join(', '), 'Others involved': i.otherPeople, Location: i.place,
    Description: i.description, 'Action taken': i.actionTaken, 'Follow-up': i.followUpRequired ? `${i.followUpStatus} (due ${i.followUpDue})` : 'None',
    'Follow-up notes': i.followUpNotes, 'Reported by': i.reportedBy, Attachments: i.attachments.length,
  }))

export const medLogRows = (db: DB, list = db.medLogs) =>
  list.map((l) => {
    const m = db.medications.find((x) => x.id === l.medicationId)
    return {
      Scheduled: l.scheduledFor.slice(0, 16).replace('T', ' '), Resident: residentName(db, l.residentId), Medication: m ? `${m.name} ${m.dosage}` : '',
      Status: l.status, 'Logged at': l.loggedAt.slice(0, 16).replace('T', ' '), By: l.by, Notes: l.notes,
    }
  })

export const appointmentRows = (db: DB, list = db.appointments) =>
  list.map((a) => ({
    'Date/time': a.datetime.slice(0, 16).replace('T', ' '), Resident: residentName(db, a.residentId), Doctor: a.doctor, Specialty: a.specialty,
    Purpose: a.purpose, Location: a.location, Status: a.status, Outcome: a.outcome,
  }))

export const fileName = (r: Resident) => fullName(r).replace(/\s+/g, '-')
