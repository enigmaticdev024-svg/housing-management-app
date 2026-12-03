import { format, parseISO, startOfMonth, subMonths } from 'date-fns'
import type { DB } from '../types'
import { sum } from './format'

export const monthKey = (iso: string) => iso.slice(0, 7)

export const RESIDENT_PAYMENTS = 'Resident Payments'

/** Unified ledger: resident payments count as income alongside other income/expense transactions. */
export function ledger(db: DB) {
  const locResidents = new Set(db.residents.filter((r) => r.locationId === db.settings.activeLocationId).map((r) => r.id))
  const pays = db.payments
    .filter((p) => locResidents.has(p.residentId))
    .map((p) => ({ id: p.id, date: p.date, kind: 'income' as const, category: RESIDENT_PAYMENTS, amount: p.amount }))
  const tx = db.transactions
    .filter((t) => t.locationId === db.settings.activeLocationId)
    .map((t) => ({ id: t.id, date: t.date, kind: t.kind, category: t.category, amount: t.amount }))
  return [...pays, ...tx]
}

export function monthlySummary(db: DB, months = 6, now = new Date()) {
  const rows = ledger(db)
  return Array.from({ length: months }, (_, i) => {
    const m = startOfMonth(subMonths(now, months - 1 - i))
    const key = format(m, 'yyyy-MM')
    const inMonth = rows.filter((r) => monthKey(r.date) === key)
    const income = sum(inMonth.filter((r) => r.kind === 'income').map((r) => r.amount))
    const expense = sum(inMonth.filter((r) => r.kind === 'expense').map((r) => r.amount))
    return { key, label: format(m, 'MMM'), income, expense, net: income - expense }
  })
}

export function byCategory(rows: { kind: string; category: string; amount: number }[], kind: 'income' | 'expense') {
  const map = new Map<string, number>()
  rows.filter((r) => r.kind === kind).forEach((r) => map.set(r.category, (map.get(r.category) ?? 0) + r.amount))
  return [...map.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount)
}

export const inRange = (iso: string, from?: string, to?: string) => (!from || iso >= from) && (!to || iso <= to)

export const monthLabel = (key: string) => format(parseISO(`${key}-01`), 'MMMM yyyy')
