import { format, parseISO } from 'date-fns'
import type { Application, DB, Resident } from '../types'
import { uid } from './format'

export interface AdmitInput {
  bedId?: string
  moveInDate: string
  monthlyRent: number
  deposit: number
  chargeFirstMonth: boolean
}

/** Convert an approved application into an active resident (multi-table change). */
export function admitApplication(db: DB, app: Application, input: AdmitInput, residentId: string): DB {
  const physicianName = app.physician
  const self = !app.responsibleParty.name.trim()
  const resident: Resident = {
    id: residentId, locationId: app.locationId, status: 'active', firstName: app.firstName, lastName: app.lastName, preferredName: '',
    dob: app.dob, gender: app.gender, phone: app.phone, email: app.email, bedId: input.bedId, moveInDate: input.moveInDate,
    emergencyContact: app.emergencyContact,
    responsibleParty: self ? { name: `${app.firstName} ${app.lastName}`, relation: 'Self', phone: app.phone, email: app.email } : app.responsibleParty,
    physician: { name: physicianName, phone: '' }, fundingSource: app.fundingSource, monthlyRent: input.monthlyRent,
    allergies: '', diagnoses: app.disabilities, notes: [app.mobilityNeeds && `Mobility: ${app.mobilityNeeds}`, app.medicationsSummary && `Meds at intake: ${app.medicationsSummary}`].filter(Boolean).join('\n'),
    applicationId: app.id,
  }
  const charges = [...db.charges]
  if (input.chargeFirstMonth && input.monthlyRent > 0) {
    charges.unshift({ id: uid('ch'), residentId, date: input.moveInDate, type: 'rent', description: `Rent — ${format(parseISO(input.moveInDate), 'MMMM yyyy')}`, amount: input.monthlyRent })
  }
  if (input.deposit > 0) charges.unshift({ id: uid('ch'), residentId, date: input.moveInDate, type: 'deposit', description: 'Security deposit', amount: input.deposit })

  const docs = (app.attachments ?? []).map((a) => ({ ...a, id: uid('doc'), residentId, uploadedAt: app.submittedAt, notes: 'Submitted with application' }))

  return {
      ...db,
      residents: [resident, ...db.residents],
      applications: db.applications.map((a) => (a.id === app.id ? { ...a, status: 'admitted', residentId } : a)),
      beds: db.beds.map((b) => (b.id === input.bedId && b.status === 'reserved' ? { ...b, status: 'active' } : b)),
      charges,
      documents: [...docs, ...db.documents],
  }
}
