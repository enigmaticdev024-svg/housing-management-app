import { format, parseISO, isValid, differenceInYears } from 'date-fns'

export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

const toDate = (v: string | Date | undefined | null): Date | null => {
  if (!v) return null
  const d = typeof v === 'string' ? parseISO(v) : v
  return isValid(d) ? d : null
}

export const fmtDate = (v?: string | Date | null) => {
  const d = toDate(v)
  return d ? format(d, 'MMM d, yyyy') : '—'
}

export const fmtDateTime = (v?: string | Date | null) => {
  const d = toDate(v)
  return d ? format(d, 'MMM d, yyyy h:mm a') : '—'
}

export const fmtTime = (v?: string | Date | null) => {
  const d = toDate(v)
  return d ? format(d, 'h:mm a') : '—'
}

/** "08:00" -> "8:00 AM" */
export const fmtClock = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date()
  d.setHours(h, m, 0, 0)
  return format(d, 'h:mm a')
}

export const ymd = (d: Date = new Date()) => format(d, 'yyyy-MM-dd')
/** Value for <input type="datetime-local"> */
export const localDT = (d: Date = new Date()) => format(d, "yyyy-MM-dd'T'HH:mm")

export const money = (n: number) =>
  (n < 0 ? '-' : '') +
  '$' +
  Math.abs(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const age = (dob?: string) => {
  const d = toDate(dob)
  return d ? differenceInYears(new Date(), d) : null
}

export const fullName = (p?: { firstName: string; lastName: string } | null) =>
  p ? `${p.firstName} ${p.lastName}`.trim() : 'Unknown'

export const initials = (p?: { firstName: string; lastName: string } | null) =>
  p ? `${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`.toUpperCase() : '?'

export const fileSize = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

export const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export const sum = (xs: number[]) => xs.reduce((a, b) => a + (Number(b) || 0), 0)
