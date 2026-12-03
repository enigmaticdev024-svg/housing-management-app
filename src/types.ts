// Data model for the AHA! Housing Manager prototype.
// Every operational record carries a locationId (and locations carry a divisionId)
// so future phases (multiple homes, Personal Care Home, Assisted Living, DME)
// can be added without restructuring.

export type ID = string

export interface Division {
  id: ID
  name: string
  kind: 'independent_living' | 'personal_care' | 'assisted_living' | 'dme'
}

export interface Location {
  id: ID
  divisionId: ID
  name: string
  address: string
  phone: string
  capacity: number
}

export interface Room {
  id: ID
  locationId: ID
  name: string
  floor: string
  notes: string
}

export type BedStatus = 'active' | 'reserved' | 'maintenance'

export interface Bed {
  id: ID
  locationId: ID
  roomId: ID
  label: string
  status: BedStatus
  monthlyRate: number
}

export interface Contact {
  name: string
  relation: string
  phone: string
  email: string
}

export type ApplicationStatus = 'new' | 'reviewing' | 'approved' | 'denied' | 'admitted'

export interface Application {
  id: ID
  locationId: ID
  source: 'website' | 'internal'
  status: ApplicationStatus
  submittedAt: string
  firstName: string
  lastName: string
  dob: string
  gender: string
  phone: string
  email: string
  currentAddress: string
  emergencyContact: Contact
  responsibleParty: Contact
  referralSource: string
  fundingSource: string
  monthlyIncome: number
  desiredMoveIn: string
  disabilities: string
  medicationsSummary: string
  physician: string
  mobilityNeeds: string
  reasonForHousing: string
  backgroundConsent: boolean
  applicantSignature: string
  adminNotes: string
  attachments?: (Attachment & { category: DocumentCategory })[]
  residentId?: ID
}

export type ResidentStatus = 'active' | 'archived'

export interface Resident {
  id: ID
  locationId: ID
  status: ResidentStatus
  firstName: string
  lastName: string
  preferredName: string
  dob: string
  gender: string
  phone: string
  email: string
  photo?: string
  bedId?: ID
  moveInDate: string
  moveOutDate?: string
  emergencyContact: Contact
  responsibleParty: Contact
  physician: { name: string; phone: string }
  fundingSource: string
  monthlyRent: number
  allergies: string
  diagnoses: string
  notes: string
  applicationId?: ID
}

export type DocumentCategory = 'id' | 'referral' | 'discharge' | 'medication_list' | 'insurance' | 'other'

export interface Attachment {
  id: ID
  name: string
  mimeType: string
  size: number
  dataUrl: string
}

export interface ResidentDocument extends Attachment {
  residentId: ID
  category: DocumentCategory
  uploadedAt: string
  notes: string
}

export interface HouseRulesVersion {
  id: ID
  locationId: ID
  version: number
  title: string
  body: string
  effectiveDate: string
}

export interface Signature {
  id: ID
  residentId: ID
  rulesVersionId: ID
  signerName: string
  signerRole: 'resident' | 'guardian' | 'representative'
  signatureDataUrl: string
  signedAt: string
  witness: string
}

export interface Medication {
  id: ID
  residentId: ID
  name: string
  dosage: string
  route: string
  times: string[] // "08:00", "20:00"
  prn: boolean
  prescriber: string
  pharmacy: string
  startDate: string
  endDate?: string
  instructions: string
  active: boolean
}

export type MedLogStatus = 'given' | 'refused' | 'missed' | 'held'

export interface MedLog {
  id: ID
  medicationId: ID
  residentId: ID
  scheduledFor: string // ISO datetime
  status: MedLogStatus
  loggedAt: string
  by: string
  notes: string
}

export interface ReminderPrefs {
  inApp: boolean
  sms: boolean
  email: boolean
  leadHours: number
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'missed'

export interface Appointment {
  id: ID
  residentId: ID
  datetime: string
  doctor: string
  specialty: string
  location: string
  purpose: string
  transportation: string
  status: AppointmentStatus
  outcome: string
  reminder: ReminderPrefs
}

export type IncidentSeverity = 'low' | 'medium' | 'high'

export interface Incident {
  id: ID
  locationId: ID
  occurredAt: string
  type: string
  severity: IncidentSeverity
  residentIds: ID[]
  otherPeople: string
  place: string
  description: string
  actionTaken: string
  followUpRequired: boolean
  followUpDue: string
  followUpNotes: string
  followUpStatus: 'open' | 'closed'
  attachments: Attachment[]
  reportedBy: string
  createdAt: string
}

export type ChargeType = 'rent' | 'deposit' | 'fee' | 'refund' | 'other'

export interface Charge {
  id: ID
  residentId: ID
  date: string
  type: ChargeType
  description: string
  amount: number
}

export type PaymentMethod = 'card' | 'bank' | 'cashapp' | 'zelle' | 'money_order' | 'cash' | 'check'

export interface Payment {
  id: ID
  residentId: ID
  date: string
  amount: number
  method: PaymentMethod
  payerName: string
  fundingSource: string
  reference: string
  notes: string
  receiptNo: string
  online: boolean
}

export interface Transaction {
  id: ID
  locationId: ID
  date: string
  kind: 'income' | 'expense'
  category: string
  description: string
  amount: number
  payee: string
  method: string
  residentId?: ID
  payrollId?: ID
  receipt?: Attachment
}

export interface Employee {
  id: ID
  locationId: ID
  name: string
  role: string
  payType: 'hourly' | 'salary'
  payRate: number
  active: boolean
}

export interface PayrollEntry {
  id: ID
  employeeId: ID
  periodStart: string
  periodEnd: string
  payDate: string
  hours: number
  gross: number
  deductions: number
  net: number
  method: string
  notes: string
}

export interface MoveOut {
  id: ID
  residentId: ID
  bedId?: ID
  date: string
  reasonCategory: string
  reason: string
  checklist: { item: string; done: boolean }[]
  finalBalance: number
  refundAmount: number
  refundMethod: string
  forwardingAddress: string
  notes: string
  completedAt: string
}

export interface ReminderLog {
  id: ID
  channel: 'sms' | 'email' | 'in_app'
  to: string
  message: string
  sentAt: string
  refType: 'medication' | 'appointment' | 'follow_up' | 'payment'
  refId: ID
}

export interface Settings {
  orgName: string
  website: string
  adminName: string
  adminEmail: string
  adminPhone: string
  activeLocationId: ID
  expenseCategories: string[]
  incomeCategories: string[]
  fundingSources: string[]
  incidentTypes: string[]
  moveOutChecklist: string[]
  reminderDefaults: ReminderPrefs & { medLeadMinutes: number }
  dismissedReminders: string[]
}

export interface DB {
  version: number
  divisions: Division[]
  locations: Location[]
  rooms: Room[]
  beds: Bed[]
  applications: Application[]
  residents: Resident[]
  documents: ResidentDocument[]
  houseRules: HouseRulesVersion[]
  signatures: Signature[]
  medications: Medication[]
  medLogs: MedLog[]
  appointments: Appointment[]
  incidents: Incident[]
  charges: Charge[]
  payments: Payment[]
  transactions: Transaction[]
  employees: Employee[]
  payroll: PayrollEntry[]
  moveOuts: MoveOut[]
  reminderLogs: ReminderLog[]
  settings: Settings
}

export type TableName = Exclude<keyof DB, 'version' | 'settings'>
export type Row<T extends TableName> = DB[T][number]
