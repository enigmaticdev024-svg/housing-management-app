import { addDays, setHours, setMinutes, startOfHour, startOfMonth, subDays, subMonths, subYears } from 'date-fns'
import type {
  Appointment, Bed, Charge, DB, Employee, MedLog, Medication, Payment, PayrollEntry, Resident, Room, Transaction,
} from '../types'
import { ymd } from '../lib/format'

export const DB_VERSION = 1
const LOC = 'loc_home1'

export const DEFAULT_RULES = `1. Quiet hours are 10:00 PM to 7:00 AM. Please keep TVs, music and conversations at a respectful volume.
2. No smoking, vaping, alcohol or illegal drugs anywhere inside the home or on the property.
3. Visitors are welcome from 9:00 AM to 8:00 PM and must sign in at the front desk. Overnight guests are not permitted.
4. Residents are responsible for keeping their room and shared spaces clean and tidy. Chore assignments are posted weekly.
5. Medications must be stored in the locked medication cabinet unless your physician approves self-storage.
6. Rent is due on the 1st of each month. A late notice is issued after the 5th.
7. Treat all residents, staff and visitors with respect. Threats, harassment or violence will result in immediate review of your residency.
8. Report any maintenance issue, injury or safety concern to staff right away.
9. Please let staff know if you will be away overnight or will miss a meal.
10. Thirty (30) days written notice is requested before moving out.`

const contact = (name: string, relation: string, phone: string, email = '') => ({ name, relation, phone, email })

export function buildSeed(): DB {
  const now = new Date()
  const at = (d: Date, h: number, m = 0) => setMinutes(setHours(d, h), m).toISOString()

  const rooms: Room[] = [
    { id: 'room_1', locationId: LOC, name: 'Room 1 — Garden', floor: 'Main', notes: 'Wheelchair accessible, near bathroom' },
    { id: 'room_2', locationId: LOC, name: 'Room 2 — Maple', floor: 'Main', notes: '' },
    { id: 'room_3', locationId: LOC, name: 'Room 3 — Oak', floor: 'Upper', notes: '' },
    { id: 'room_4', locationId: LOC, name: 'Room 4 — Willow', floor: 'Upper', notes: 'Private room' },
  ]
  const beds: Bed[] = [
    { id: 'bed_1a', locationId: LOC, roomId: 'room_1', label: 'Bed A', status: 'active', monthlyRate: 850 },
    { id: 'bed_1b', locationId: LOC, roomId: 'room_1', label: 'Bed B', status: 'active', monthlyRate: 850 },
    { id: 'bed_2a', locationId: LOC, roomId: 'room_2', label: 'Bed A', status: 'active', monthlyRate: 800 },
    { id: 'bed_2b', locationId: LOC, roomId: 'room_2', label: 'Bed B', status: 'active', monthlyRate: 800 },
    { id: 'bed_3a', locationId: LOC, roomId: 'room_3', label: 'Bed A', status: 'active', monthlyRate: 800 },
    { id: 'bed_3b', locationId: LOC, roomId: 'room_3', label: 'Bed B', status: 'reserved', monthlyRate: 800 },
    { id: 'bed_4a', locationId: LOC, roomId: 'room_4', label: 'Private', status: 'active', monthlyRate: 1100 },
    { id: 'bed_5a', locationId: LOC, roomId: 'room_3', label: 'Bed C', status: 'maintenance', monthlyRate: 800 },
  ]

  const r = (
    id: string, firstName: string, lastName: string, dob: string, gender: string, bedId: string | undefined,
    monthsAgo: number, fundingSource: string, rent: number, extra: Partial<Resident> = {},
  ): Resident => ({
    id, locationId: LOC, status: 'active', firstName, lastName, preferredName: '', dob, gender, phone: '', email: '',
    bedId, moveInDate: ymd(subMonths(now, monthsAgo)),
    emergencyContact: contact('', '', ''), responsibleParty: contact(`${firstName} ${lastName}`, 'Self', ''),
    physician: { name: '', phone: '' }, fundingSource, monthlyRent: rent, allergies: 'None known', diagnoses: '', notes: '',
    ...extra,
  })

  const residents: Resident[] = [
    r('res_1', 'Dorothy', 'Mitchell', '1951-03-14', 'Female', 'bed_1a', 14, 'SSI', 850, {
      phone: '(555) 201-3344', allergies: 'Penicillin', diagnoses: 'Type 2 diabetes, hypertension',
      emergencyContact: contact('Karen Mitchell', 'Daughter', '(555) 201-9988', 'karen.m@example.com'),
      responsibleParty: contact('Karen Mitchell', 'Daughter', '(555) 201-9988', 'karen.m@example.com'),
      physician: { name: 'Dr. Alan Brooks', phone: '(555) 300-1200' }, notes: 'Prefers to be called "Dot". Walker for long distances.',
      preferredName: 'Dot',
    }),
    r('res_2', 'Harold', 'Jenkins', '1948-11-02', 'Male', 'bed_1b', 9, 'Medicaid Waiver', 850, {
      allergies: 'Shellfish', diagnoses: 'COPD, mild cognitive impairment',
      emergencyContact: contact('Rev. Samuel Jenkins', 'Brother', '(555) 410-2231'),
      responsibleParty: contact('County Social Services', 'Case manager', '(555) 400-7000', 'casework@example.org'),
      physician: { name: 'Dr. Maria Santos', phone: '(555) 300-4455' },
    }),
    r('res_3', 'Linda', 'Okafor', '1962-07-21', 'Female', 'bed_2a', 6, 'Private Pay', 800, {
      phone: '(555) 222-8812', email: 'linda.okafor@example.com', diagnoses: 'Multiple sclerosis',
      emergencyContact: contact('Chidi Okafor', 'Son', '(555) 222-0101'),
      physician: { name: 'Dr. Alan Brooks', phone: '(555) 300-1200' },
    }),
    r('res_4', 'Marcus', 'Bell', '1979-01-30', 'Male', 'bed_2b', 4, 'SSDI', 800, {
      phone: '(555) 233-4500', diagnoses: 'Spinal cord injury (T10), uses wheelchair',
      emergencyContact: contact('Tanya Bell', 'Sister', '(555) 233-9000'),
      physician: { name: 'Dr. Priya Nair', phone: '(555) 300-8800' },
    }),
    r('res_5', 'Ruth', 'Alvarez', '1955-09-09', 'Female', 'bed_3a', 3, 'SSI', 800, {
      allergies: 'Latex', diagnoses: 'Arthritis, depression',
      emergencyContact: contact('Miguel Alvarez', 'Nephew', '(555) 260-7711'),
      responsibleParty: contact('Miguel Alvarez', 'Nephew', '(555) 260-7711', 'm.alvarez@example.com'),
      physician: { name: 'Dr. Maria Santos', phone: '(555) 300-4455' },
    }),
    r('res_6', 'George', 'Thompson', '1946-05-17', 'Male', 'bed_4a', 2, 'Veterans Benefits', 1100, {
      diagnoses: 'Hearing loss, hypertension', notes: 'U.S. Army veteran. Hearing aids — check batteries weekly.',
      emergencyContact: contact('Patricia Thompson', 'Wife (lives in care facility)', '(555) 288-1122'),
      responsibleParty: contact('George Thompson', 'Self', '(555) 288-3030'),
      physician: { name: 'VA Clinic — Dr. Evans', phone: '(555) 390-0000' },
    }),
  ]

  const med = (id: string, residentId: string, name: string, dosage: string, times: string[], instructions = '', prn = false): Medication => ({
    id, residentId, name, dosage, route: 'Oral', times, prn, prescriber: '', pharmacy: 'Main Street Pharmacy',
    startDate: ymd(subMonths(now, 3)), instructions, active: true,
  })
  const medications: Medication[] = [
    med('med_1', 'res_1', 'Metformin', '500 mg', ['08:00', '18:00'], 'Take with meals'),
    med('med_2', 'res_1', 'Lisinopril', '10 mg', ['08:00']),
    med('med_3', 'res_2', 'Albuterol inhaler', '2 puffs', [], 'As needed for shortness of breath', true),
    med('med_4', 'res_2', 'Donepezil', '5 mg', ['21:00']),
    med('med_5', 'res_3', 'Baclofen', '10 mg', ['08:00', '14:00', '20:00']),
    med('med_6', 'res_4', 'Oxybutynin', '5 mg', ['09:00']),
    med('med_7', 'res_5', 'Sertraline', '50 mg', ['08:00']),
    med('med_8', 'res_5', 'Meloxicam', '7.5 mg', ['12:00'], 'Take with food'),
    med('med_9', 'res_6', 'Amlodipine', '5 mg', ['08:00']),
  ]
  medications.forEach((m) => (m.prescriber = residents.find((x) => x.id === m.residentId)!.physician.name))

  // Medication logs for the previous 3 days, all doses given (a couple refused) + this morning partially.
  const medLogs: MedLog[] = []
  for (let back = 3; back >= 1; back--) {
    const day = subDays(now, back)
    medications.filter((m) => !m.prn).forEach((m) =>
      m.times.forEach((t) => {
        const [h, mi] = t.split(':').map(Number)
        const refused = back === 2 && m.id === 'med_7'
        medLogs.push({
          id: `ml_${m.id}_${back}_${t}`, medicationId: m.id, residentId: m.residentId, scheduledFor: at(day, h, mi),
          status: refused ? 'refused' : 'given', loggedAt: at(day, h, mi + 10), by: 'Admin',
          notes: refused ? 'Said stomach was upset; physician notified.' : '',
        })
      }),
    )
  }

  const appt = (id: string, residentId: string, d: Date, doctor: string, specialty: string, purpose: string, status: Appointment['status'], outcome = ''): Appointment => ({
    id, residentId, datetime: startOfHour(d).toISOString(), doctor, specialty, location: 'Community Health Center, 45 Clinic Rd', purpose,
    transportation: 'House van', status, outcome, reminder: { inApp: true, sms: true, email: false, leadHours: 24 },
  })
  const appointments: Appointment[] = [
    appt('ap_1', 'res_1', setHours(addDays(now, 1), 10), 'Dr. Alan Brooks', 'Primary care', 'A1C follow-up', 'scheduled'),
    appt('ap_2', 'res_4', setHours(addDays(now, 3), 14), 'Dr. Priya Nair', 'Physiatry', 'Wheelchair assessment', 'scheduled'),
    appt('ap_3', 'res_6', setHours(addDays(now, 6), 9), 'VA Clinic — Dr. Evans', 'Audiology', 'Hearing aid adjustment', 'scheduled'),
    appt('ap_4', 'res_2', setHours(now, 15), 'Dr. Maria Santos', 'Pulmonology', 'COPD check', 'scheduled'),
    appt('ap_5', 'res_3', setHours(subDays(now, 12), 11), 'Dr. Alan Brooks', 'Neurology referral', 'MS symptom review', 'completed', 'Stable. Continue Baclofen. Return in 3 months.'),
    appt('ap_6', 'res_5', setHours(subDays(now, 20), 13), 'Dr. Maria Santos', 'Primary care', 'Annual physical', 'completed', 'Labs ordered. All vitals normal.'),
    appt('ap_7', 'res_1', setHours(subDays(now, 35), 10), 'Eye Care Associates', 'Ophthalmology', 'Diabetic eye exam', 'completed', 'No retinopathy.'),
  ]

  // Billing: rent for the last 3 months + current month.
  const charges: Charge[] = []
  const payments: Payment[] = []
  let receipt = 1001
  residents.forEach((res) => {
    const moveIn = new Date(res.moveInDate)
    for (let mBack = 3; mBack >= 0; mBack--) {
      const month = startOfMonth(subMonths(now, mBack))
      if (month < startOfMonth(moveIn)) continue
      const label = month.toLocaleString('en-US', { month: 'long', year: 'numeric' })
      charges.push({ id: `ch_${res.id}_${mBack}`, residentId: res.id, date: ymd(month), type: 'rent', description: `Rent — ${label}`, amount: res.monthlyRent })
      // Leave current month unpaid for two residents, and a partial payment for one.
      if (mBack === 0 && (res.id === 'res_2' || res.id === 'res_5')) continue
      const partial = mBack === 1 && res.id === 'res_4'
      const method = (['zelle', 'money_order', 'card', 'bank', 'zelle', 'cashapp'] as const)[Number(res.id.slice(-1)) - 1]
      payments.push({
        id: `pay_${res.id}_${mBack}`, residentId: res.id, date: ymd(addDays(month, 2)), amount: partial ? 500 : res.monthlyRent,
        method, payerName: res.responsibleParty.name || `${res.firstName} ${res.lastName}`, fundingSource: res.fundingSource,
        reference: method === 'money_order' ? `MO-${48800 + receipt}` : method === 'zelle' ? `ZL${receipt}X` : '',
        notes: partial ? 'Partial payment — balance agreed next month' : '', receiptNo: `R-${receipt++}`,
        online: ['card', 'bank', 'cashapp'].includes(method),
      })
    }
  })
  charges.push({ id: 'ch_dep_6', residentId: 'res_6', date: residents[5].moveInDate, type: 'deposit', description: 'Security deposit', amount: 500 })
  payments.push({ id: 'pay_dep_6', residentId: 'res_6', date: residents[5].moveInDate, amount: 500, method: 'check', payerName: 'George Thompson', fundingSource: 'Veterans Benefits', reference: 'Check #2213', notes: '', receiptNo: `R-${receipt++}`, online: false })

  const employees: Employee[] = [
    { id: 'emp_1', locationId: LOC, name: 'Angela Carter', role: 'House Manager / Caregiver', payType: 'hourly', payRate: 17.5, active: true },
  ]

  // Business transactions for the last 3 months.
  const transactions: Transaction[] = []
  const payroll: PayrollEntry[] = []
  for (let mBack = 2; mBack >= 0; mBack--) {
    const m = startOfMonth(subMonths(now, mBack))
    const add = (day: number, kind: Transaction['kind'], category: string, description: string, amount: number, payee: string, method = 'Debit card', residentId?: string) => {
      const d = addDays(m, day - 1)
      if (d > now) return
      transactions.push({ id: `tx_${mBack}_${transactions.length}`, locationId: LOC, date: ymd(d), kind, category, description, amount, payee, method, residentId })
    }
    add(3, 'expense', 'Food', 'Weekly groceries', 312.45, 'FreshMart')
    add(10, 'expense', 'Food', 'Weekly groceries', 287.9, 'FreshMart')
    add(17, 'expense', 'Food', 'Weekly groceries', 301.15, 'FreshMart')
    add(24, 'expense', 'Food', 'Weekly groceries', 295.6, 'FreshMart')
    add(5, 'expense', 'Utilities', 'Electric bill', 268.4 + mBack * 12, 'City Power Co.', 'Autopay')
    add(8, 'expense', 'Utilities', 'Water & sewer', 94.2, 'City Water', 'Autopay')
    add(12, 'expense', 'Utilities', 'Internet & phone', 119.99, 'ConnectNet', 'Autopay')
    add(6, 'expense', 'Transportation', 'Van fuel', 86.3, 'QuickFuel')
    add(20, 'expense', 'Transportation', 'Van fuel', 79.85, 'QuickFuel')
    add(2, 'expense', 'Tithe', 'Monthly tithe', 450, 'Grace Community Church', 'Check')
    add(15, 'expense', 'Miscellaneous', 'Cleaning supplies & paper goods', 64.75, 'Dollar Depot')
    add(18, 'expense', 'Resident Expenses', 'Pharmacy copay — Dorothy', 12.5, 'Main Street Pharmacy', 'Debit card', 'res_1')
    add(22, 'expense', 'Resident Expenses', 'Haircut — George', 18, 'Main St Barber', 'Cash', 'res_6')
    if (mBack === 1) add(14, 'income', 'Grants & Donations', 'Community foundation micro-grant', 1500, 'Hometown Foundation', 'Check')
    if (mBack === 0) add(1, 'income', 'Other Income', 'Laundry machine coins', 42, '', 'Cash')

    for (const half of [0, 1]) {
      const payDate = addDays(m, half ? 27 : 13)
      if (payDate > now) continue
      const hours = 80
      const gross = hours * employees[0].payRate
      const deductions = Math.round(gross * 0.153 * 100) / 100
      const id = `pr_${mBack}_${half}`
      payroll.push({
        id, employeeId: 'emp_1', periodStart: ymd(subDays(payDate, 13)), periodEnd: ymd(payDate), payDate: ymd(payDate),
        hours, gross, deductions, net: gross - deductions, method: 'Direct deposit', notes: '',
      })
      transactions.push({
        id: `tx_${id}`, locationId: LOC, date: ymd(payDate), kind: 'expense', category: 'Payroll',
        description: `Payroll — Angela Carter (${hours} hrs)`, amount: gross, payee: 'Angela Carter', method: 'Direct deposit', payrollId: id,
      })
    }
  }

  return {
    version: DB_VERSION,
    divisions: [
      { id: 'div_il', name: 'Supportive Independent Living', kind: 'independent_living' },
    ],
    locations: [
      { id: LOC, divisionId: 'div_il', name: 'AHA! Home 1', address: '1200 Sample Avenue, Springfield', phone: '(555) 100-2000', capacity: 8 },
    ],
    rooms,
    beds,
    applications: [
      {
        id: 'app_1', locationId: LOC, source: 'website', status: 'new', submittedAt: subDays(now, 1).toISOString(),
        firstName: 'Evelyn', lastName: 'Price', dob: '1958-02-11', gender: 'Female', phone: '(555) 345-6789', email: 'evelyn.price@example.com',
        currentAddress: 'Springfield Rehab Center, Room 214', emergencyContact: contact('Daniel Price', 'Son', '(555) 345-0000'),
        responsibleParty: contact('Daniel Price', 'Son', '(555) 345-0000', 'dprice@example.com'),
        referralSource: 'Springfield Rehab Center — discharge planner', fundingSource: 'SSI', monthlyIncome: 943,
        desiredMoveIn: ymd(addDays(now, 10)), disabilities: 'Recovering from hip replacement; uses walker', medicationsSummary: 'Eliquis, Tylenol PRN',
        physician: 'Dr. Alan Brooks', mobilityNeeds: 'Walker, needs first-floor room', reasonForHousing: 'Being discharged from rehab; cannot return to 2nd-floor apartment.',
        backgroundConsent: true, applicantSignature: 'Evelyn Price', adminNotes: '',
      },
      {
        id: 'app_2', locationId: LOC, source: 'website', status: 'reviewing', submittedAt: subDays(now, 5).toISOString(),
        firstName: 'Thomas', lastName: 'Reed', dob: '1970-06-30', gender: 'Male', phone: '(555) 377-1200', email: '',
        currentAddress: 'Lives with cousin, 88 Elm St', emergencyContact: contact('Rachel Reed', 'Cousin', '(555) 377-8800'),
        responsibleParty: contact('Thomas Reed', 'Self', '(555) 377-1200'),
        referralSource: 'County Social Services', fundingSource: 'SSDI', monthlyIncome: 1320, desiredMoveIn: ymd(addDays(now, 3)),
        disabilities: 'Epilepsy, controlled with medication', medicationsSummary: 'Levetiracetam 500 mg BID', physician: 'Dr. Priya Nair',
        mobilityNeeds: 'None', reasonForHousing: 'Cousin is relocating out of state.', backgroundConsent: true, applicantSignature: 'Thomas Reed',
        adminNotes: 'Called case manager — paperwork in progress. Bed 3B reserved.',
      },
      {
        id: 'app_3', locationId: LOC, source: 'internal', status: 'denied', submittedAt: subDays(now, 40).toISOString(),
        firstName: 'Paul', lastName: 'Garner', dob: '1966-12-01', gender: 'Male', phone: '(555) 390-4411', email: '',
        currentAddress: '', emergencyContact: contact('', '', ''), responsibleParty: contact('Paul Garner', 'Self', ''),
        referralSource: 'Walk-in', fundingSource: 'Private Pay', monthlyIncome: 0, desiredMoveIn: '', disabilities: '',
        medicationsSummary: '', physician: '', mobilityNeeds: '', reasonForHousing: '', backgroundConsent: false, applicantSignature: '',
        adminNotes: 'Needs 24-hour skilled nursing — referred to personal care home.',
      },
    ],
    residents,
    documents: [],
    houseRules: [
      { id: 'rules_v1', locationId: LOC, version: 1, title: 'AHA! House Rules', body: DEFAULT_RULES, effectiveDate: ymd(subYears(now, 1)) },
    ],
    signatures: [],
    medications,
    medLogs,
    appointments,
    incidents: [
      {
        id: 'inc_1', locationId: LOC, occurredAt: at(subDays(now, 9), 19, 40), type: 'Fall', severity: 'medium', residentIds: ['res_1'],
        otherPeople: 'Angela Carter (staff)', place: 'Hallway near Room 1',
        description: 'Resident lost balance while walking to bathroom without walker. Fell onto left side. Alert and talking.',
        actionTaken: 'Assisted to chair, checked for injuries — small bruise on left hip. Daughter notified at 8:05 PM. Physician office notified next morning.',
        followUpRequired: true, followUpDue: ymd(addDays(now, 2)), followUpNotes: 'Install night light in hallway; review walker use at next appointment.',
        followUpStatus: 'open', attachments: [], reportedBy: 'Angela Carter', createdAt: at(subDays(now, 9), 20, 30),
      },
      {
        id: 'inc_2', locationId: LOC, occurredAt: at(subDays(now, 21), 13, 15), type: 'Resident conflict', severity: 'low', residentIds: ['res_2', 'res_4'],
        otherPeople: '', place: 'Living room', description: 'Verbal disagreement over TV channel.',
        actionTaken: 'Separated residents, set up TV schedule posted on fridge.', followUpRequired: false, followUpDue: '', followUpNotes: '',
        followUpStatus: 'closed', attachments: [], reportedBy: 'Admin', createdAt: at(subDays(now, 21), 14, 0),
      },
      {
        id: 'inc_3', locationId: LOC, occurredAt: at(subDays(now, 3), 8, 20), type: 'Medication error', severity: 'high', residentIds: ['res_5'],
        otherPeople: '', place: 'Medication cabinet', description: 'Morning Sertraline dose refused — resident reported nausea.',
        actionTaken: 'Dose documented as refused. Physician office called; advised to monitor and try with food tomorrow.',
        followUpRequired: true, followUpDue: ymd(subDays(now, 1)), followUpNotes: 'Confirm dose tolerated with food.',
        followUpStatus: 'open', attachments: [], reportedBy: 'Admin', createdAt: at(subDays(now, 3), 9, 0),
      },
    ],
    charges,
    payments,
    transactions,
    employees,
    payroll,
    moveOuts: [],
    reminderLogs: [],
    settings: {
      orgName: 'Advanced Healthcare & Allied Services, Inc. (AHA!)',
      website: 'https://ahasinc.org',
      adminName: 'Admin',
      adminEmail: 'admin@example.org',
      adminPhone: '(555) 100-2000',
      activeLocationId: LOC,
      expenseCategories: ['Food', 'Utilities', 'Transportation', 'Tithe', 'Payroll', 'Resident Expenses', 'Maintenance', 'Resident Refunds', 'Miscellaneous'],
      incomeCategories: ['Grants & Donations', 'Other Income'],
      fundingSources: ['SSI', 'SSDI', 'Medicaid Waiver', 'Veterans Benefits', 'Private Pay', 'Family', 'Housing Voucher', 'Other'],
      incidentTypes: ['Fall', 'Injury', 'Medication error', 'Behavioral', 'Resident conflict', 'Property damage', 'Elopement / missing', 'Hospital visit', 'Other'],
      moveOutChecklist: [
        'Written notice received',
        'Room inspected for damage',
        'Keys / fob returned',
        'Personal belongings removed',
        'Medications returned or transferred',
        'Forwarding address recorded',
        'Final balance reviewed with responsible party',
        'Documents archived',
      ],
      reminderDefaults: { inApp: true, sms: true, email: false, leadHours: 24, medLeadMinutes: 30 },
      dismissedReminders: [],
    },
  }
}

