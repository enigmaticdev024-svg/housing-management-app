import { useState } from 'react'
import { CreditCard, Download, FileSpreadsheet, HandCoins, Plus, Trash2 } from 'lucide-react'
import type { Resident } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fmtDate, money } from '../../lib/format'
import { balanceFor } from '../../lib/selectors'
import { CHARGE_TYPES, PAYMENT_METHODS } from '../../lib/labels'
import { receiptPdf } from '../../lib/pdf'
import { exportExcel } from '../../lib/exportExcel'
import { Badge, Button, Card, EmptyState, KV, cx } from '../../components/ui'
import { useConfirm } from '../../components/ui/Modal'
import { ChargeModal, RecordPaymentModal } from './PaymentModals'

interface Line { id: string; date: string; kind: 'charge' | 'payment'; label: string; sub: string; debit: number; credit: number; balance: number }

export function ResidentLedger({ resident }: { resident: Resident }) {
  const { db, remove } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const [pay, setPay] = useState<null | 'manual' | 'online'>(null)
  const [charge, setCharge] = useState(false)
  const bal = balanceFor(db, resident.id)

  const raw = [
    ...db.charges.filter((c) => c.residentId === resident.id).map((c) => ({ id: c.id, date: c.date, kind: 'charge' as const, label: c.description, sub: CHARGE_TYPES[c.type], debit: c.amount, credit: 0 })),
    ...db.payments.filter((p) => p.residentId === resident.id).map((p) => ({ id: p.id, date: p.date, kind: 'payment' as const, label: `Payment — ${PAYMENT_METHODS[p.method]}`, sub: `${p.receiptNo}${p.payerName ? ` · ${p.payerName}` : ''}${p.reference ? ` · ${p.reference}` : ''}`, debit: 0, credit: p.amount })),
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'charge' ? -1 : 1))
  let running = 0
  const lines: Line[] = raw.map((l) => ({ ...l, balance: (running += l.debit - l.credit) })).reverse()

  const ro = resident.status !== 'active'

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="lg:col-span-2" padded={false} title="Account ledger" actions={
        <>
          <Button size="sm" variant="ghost" icon={FileSpreadsheet} onClick={() => exportExcel(`ledger-${resident.lastName}`, [{ name: 'Ledger', rows: [...lines].reverse().map((l) => ({ Date: l.date, Description: l.label, Detail: l.sub, Charges: l.debit || '', Payments: l.credit || '', Balance: Number(l.balance.toFixed(2)) })) }])}>Export</Button>
          {!ro && <Button size="sm" variant="secondary" icon={Plus} onClick={() => setCharge(true)}>Charge</Button>}
        </>
      }>
        {lines.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2">Date</th><th className="px-3 py-2">Description</th><th className="px-3 py-2 text-right">Charge</th><th className="px-3 py-2 text-right">Payment</th><th className="px-3 py-2 text-right">Balance</th><th />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((l) => {
                  const p = l.kind === 'payment' ? db.payments.find((x) => x.id === l.id) : undefined
                  return (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{fmtDate(l.date)}</td>
                      <td className="px-3 py-2.5"><p className="text-slate-800">{l.label}</p><p className="text-xs text-slate-500">{l.sub}</p></td>
                      <td className="px-3 py-2.5 text-right text-slate-700">{l.debit ? money(l.debit) : ''}</td>
                      <td className="px-3 py-2.5 text-right text-emerald-700">{l.credit ? money(l.credit) : ''}</td>
                      <td className={cx('px-3 py-2.5 text-right font-medium', l.balance > 0.005 ? 'text-red-600' : 'text-slate-600')}>{money(l.balance)}</td>
                      <td className="whitespace-nowrap px-2 py-2.5 text-right">
                        {p && <button className="rounded p-1 text-slate-400 hover:text-brand-700" title="Receipt PDF" onClick={() => receiptPdf(db, p)}><Download className="size-4" /></button>}
                        {!ro && <button className="rounded p-1 text-slate-400 hover:text-red-600" title="Delete" onClick={async () => {
                          if (await confirm({ title: `Delete ${l.kind}?`, message: `${l.label} — ${money(l.debit || l.credit)}`, danger: true, confirmLabel: 'Delete' })) { remove(l.kind === 'charge' ? 'charges' : 'payments', l.id); toast('Entry deleted') }
                        }}><Trash2 className="size-4" /></button>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon={HandCoins} title="No charges or payments yet" />}
      </Card>
      <div className="space-y-5">
        <Card title="Balance">
          <p className={cx('text-3xl font-bold', bal > 0.005 ? 'text-red-600' : 'text-emerald-600')}>{money(bal)}</p>
          <p className="text-sm text-slate-500">{bal > 0.005 ? 'Due' : bal < -0.005 ? 'Credit on account' : 'Paid in full'}</p>
          {!ro && (
            <div className="mt-4 flex flex-col gap-2">
              <Button icon={CreditCard} onClick={() => setPay('online')}>Take online payment</Button>
              <Button variant="secondary" icon={HandCoins} onClick={() => setPay('manual')}>Record Zelle / money order / cash</Button>
            </div>
          )}
        </Card>
        <Card title="Billing details">
          <dl className="space-y-3">
            <KV label="Monthly rent">{money(resident.monthlyRent)}</KV>
            <KV label="Responsible party">{resident.responsibleParty.name}{resident.responsibleParty.relation && <span className="text-slate-500"> ({resident.responsibleParty.relation})</span>}</KV>
            <KV label="Contact">{[resident.responsibleParty.phone, resident.responsibleParty.email].filter(Boolean).join(' · ')}</KV>
            <KV label="Funding source">{resident.fundingSource && <Badge color="blue">{resident.fundingSource}</Badge>}</KV>
          </dl>
        </Card>
      </div>
      {pay && <RecordPaymentModal residentId={resident.id} online={pay === 'online'} onClose={() => setPay(null)} />}
      {charge && <ChargeModal residentId={resident.id} onClose={() => setCharge(false)} />}
    </div>
  )
}
