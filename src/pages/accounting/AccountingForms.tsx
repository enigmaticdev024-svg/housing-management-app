import { useState } from 'react'
import type { Employee, PayrollEntry, Transaction } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fullName, money, uid, ymd } from '../../lib/format'
import { Button, Checkbox, Field, Input, Select, cx } from '../../components/ui'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { AttachmentList, FileDrop } from '../../components/ui/FileUpload'

export const RESIDENT_EXPENSES = 'Resident Expenses'

export function TransactionForm({ tx, defaults, onClose }: { tx?: Transaction; defaults?: Partial<Transaction>; onClose: () => void }) {
  const { db, insert, update, remove } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const [t, setT] = useState<Transaction>(
    tx ?? { id: uid('tx'), locationId: db.settings.activeLocationId, date: ymd(), kind: 'expense', category: db.settings.expenseCategories[0], description: '', amount: 0, payee: '', method: 'Debit card', ...defaults },
  )
  const [billResident, setBillResident] = useState(false)
  const set = <K extends keyof Transaction>(k: K, v: Transaction[K]) => setT((x) => ({ ...x, [k]: v }))
  const cats = t.kind === 'income' ? db.settings.incomeCategories : db.settings.expenseCategories.filter((c) => c !== 'Payroll' || t.category === 'Payroll')
  const isResExp = t.category === RESIDENT_EXPENSES

  const save = () => {
    if (!t.description.trim() || !t.amount || t.amount <= 0) return toast('Description and a positive amount are required', 'error')
    if (isResExp && !t.residentId) return toast('Select the resident this expense is for', 'error')
    const final = { ...t, residentId: isResExp ? t.residentId : undefined }
    if (tx) update('transactions', t.id, final)
    else insert('transactions', final)
    if (billResident && isResExp && t.residentId) {
      insert('charges', { id: uid('ch'), residentId: t.residentId, date: t.date, type: 'other', description: `Reimbursable: ${t.description}`, amount: t.amount })
    }
    toast(tx ? 'Transaction updated' : `${t.kind === 'income' ? 'Income' : 'Expense'} recorded${billResident && isResExp ? ' and billed to resident' : ''}`)
    onClose()
  }

  return (
    <Modal open onClose={onClose} title={tx ? 'Edit transaction' : 'Add transaction'} footer={
      <>
        {tx && !tx.payrollId && <Button variant="ghost" className="mr-auto text-red-600" onClick={async () => { if (await confirm({ title: 'Delete transaction?', message: t.description, danger: true, confirmLabel: 'Delete' })) { remove('transactions', t.id); toast('Deleted'); onClose() } }}>Delete</Button>}
        <Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button>
      </>
    }>
      {t.payrollId ? (
        <p className="text-sm text-slate-600">This expense was created by a payroll entry. Edit it from the <b>Payroll</b> tab.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid grid-cols-2 gap-2 sm:col-span-2">
            {(['expense', 'income'] as const).map((k) => (
              <button key={k} type="button" onClick={() => setT((x) => ({ ...x, kind: k, category: (k === 'income' ? db.settings.incomeCategories : db.settings.expenseCategories)[0] }))}
                className={cx('rounded-lg border py-2 text-sm font-medium capitalize', t.kind === k ? (k === 'income' ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-amber-500 bg-amber-50 text-amber-800') : 'border-slate-200 text-slate-500')}>
                {k}
              </button>
            ))}
          </div>
          <Field label="Category">
            <Select value={t.category} onChange={(e) => set('category', e.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}</Select>
          </Field>
          <Field label="Date"><Input type="date" value={t.date} onChange={(e) => set('date', e.target.value)} /></Field>
          {isResExp && (
            <Field label="Resident" className="sm:col-span-2">
              <Select value={t.residentId ?? ''} onChange={(e) => set('residentId', e.target.value || undefined)}>
                <option value="">Select…</option>{db.residents.filter((r) => r.status === 'active' || r.id === t.residentId).map((r) => <option key={r.id} value={r.id}>{fullName(r)}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Description" className="sm:col-span-2"><Input value={t.description} onChange={(e) => set('description', e.target.value)} /></Field>
          <Field label="Amount ($)"><Input type="number" min={0} step="0.01" value={t.amount || ''} onChange={(e) => set('amount', Number(e.target.value))} /></Field>
          <Field label={t.kind === 'income' ? 'Received from' : 'Paid to'}><Input value={t.payee} onChange={(e) => set('payee', e.target.value)} /></Field>
          <Field label="Method">
            <Select value={t.method} onChange={(e) => set('method', e.target.value)}>{['Debit card', 'Credit card', 'Check', 'Cash', 'Autopay', 'Zelle', 'Bank transfer', 'Direct deposit'].map((m) => <option key={m}>{m}</option>)}</Select>
          </Field>
          {isResExp && !tx && <div className="flex items-end pb-2"><Checkbox checked={billResident} onChange={setBillResident} label="Also bill to resident’s account" /></div>}
          <div className="space-y-2 sm:col-span-2">
            <p className="text-xs font-semibold text-slate-600">Receipt</p>
            {t.receipt ? <AttachmentList files={[t.receipt]} onRemove={() => set('receipt', undefined)} /> : (
              <FileDrop compact multiple={false} label="Attach receipt photo or PDF" onFiles={(files, errs) => { errs.forEach((m) => toast(m, 'error')); if (files[0]) set('receipt', files[0]) }} />
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}

export function PayrollForm({ entry, onClose }: { entry?: PayrollEntry; onClose: () => void }) {
  const { db, transact } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const employees = db.employees.filter((e) => e.active || e.id === entry?.employeeId)
  const [p, setP] = useState<PayrollEntry>(entry ?? (() => {
    const emp = employees[0]
    const hours = emp?.payType === 'hourly' ? 80 : 0
    const gross = emp ? (emp.payType === 'hourly' ? hours * emp.payRate : emp.payRate) : 0
    return { id: uid('pr'), employeeId: emp?.id ?? '', periodStart: ymd(new Date(Date.now() - 13 * 864e5)), periodEnd: ymd(), payDate: ymd(), hours, gross, deductions: 0, net: gross, method: 'Direct deposit', notes: '' }
  })())
  const emp = db.employees.find((e) => e.id === p.employeeId)
  const set = (patch: Partial<PayrollEntry>) => setP((x) => {
    const n = { ...x, ...patch }
    const e = db.employees.find((x) => x.id === n.employeeId)
    if (('hours' in patch || 'employeeId' in patch) && e) n.gross = e.payType === 'hourly' ? Math.round(n.hours * e.payRate * 100) / 100 : e.payRate
    n.net = Math.round((n.gross - n.deductions) * 100) / 100
    return n
  })
  const save = () => {
    if (!p.employeeId || p.gross <= 0) return toast('Employee and gross pay are required', 'error')
    const desc = `Payroll — ${emp?.name}${p.hours ? ` (${p.hours} hrs)` : ''}`
    transact((d) => {
      const existingTx = d.transactions.find((t) => t.payrollId === p.id)
      const tx: Transaction = { id: existingTx?.id ?? uid('tx'), locationId: d.settings.activeLocationId, date: p.payDate, kind: 'expense', category: 'Payroll', description: desc, amount: p.gross, payee: emp?.name ?? '', method: p.method, payrollId: p.id }
      return {
        ...d,
        payroll: entry ? d.payroll.map((x) => (x.id === p.id ? p : x)) : [p, ...d.payroll],
        transactions: existingTx ? d.transactions.map((t) => (t.id === tx.id ? tx : t)) : [tx, ...d.transactions],
      }
    })
    toast(entry ? 'Payroll entry updated' : `Payroll recorded — ${money(p.gross)} added to expenses`)
    onClose()
  }
  const del = async () => {
    if (!(await confirm({ title: 'Delete payroll entry?', message: 'The linked payroll expense will also be removed.', danger: true, confirmLabel: 'Delete' }))) return
    transact((d) => ({ ...d, payroll: d.payroll.filter((x) => x.id !== p.id), transactions: d.transactions.filter((t) => t.payrollId !== p.id) }))
    toast('Payroll entry deleted')
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={entry ? 'Edit payroll entry' : 'Record payroll'} footer={<>{entry && <Button variant="ghost" className="mr-auto text-red-600" onClick={del}>Delete</Button>}<Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Employee" className="sm:col-span-3">
          <Select value={p.employeeId} onChange={(e) => set({ employeeId: e.target.value })}>{employees.map((e) => <option key={e.id} value={e.id}>{e.name} — {e.role} ({e.payType === 'hourly' ? `${money(e.payRate)}/hr` : `${money(e.payRate)}/period`})</option>)}</Select>
        </Field>
        <Field label="Period start"><Input type="date" value={p.periodStart} onChange={(e) => set({ periodStart: e.target.value })} /></Field>
        <Field label="Period end"><Input type="date" value={p.periodEnd} onChange={(e) => set({ periodEnd: e.target.value })} /></Field>
        <Field label="Pay date"><Input type="date" value={p.payDate} onChange={(e) => set({ payDate: e.target.value })} /></Field>
        <Field label="Hours"><Input type="number" min={0} step="0.25" value={p.hours || ''} onChange={(e) => set({ hours: Number(e.target.value) })} /></Field>
        <Field label="Gross pay ($)"><Input type="number" min={0} step="0.01" value={p.gross || ''} onChange={(e) => set({ gross: Number(e.target.value) })} /></Field>
        <Field label="Withholdings ($)" hint="Taxes, etc."><Input type="number" min={0} step="0.01" value={p.deductions || ''} onChange={(e) => set({ deductions: Number(e.target.value) })} /></Field>
        <Field label="Net pay"><Input value={money(p.net)} disabled /></Field>
        <Field label="Method"><Select value={p.method} onChange={(e) => set({ method: e.target.value })}>{['Direct deposit', 'Check', 'Cash', 'Zelle'].map((m) => <option key={m}>{m}</option>)}</Select></Field>
        <Field label="Notes"><Input value={p.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      </div>
      <p className="mt-4 text-xs text-slate-500">Payroll is recorded only — no paychecks are issued. Gross pay posts to the “Payroll” expense category.</p>
    </Modal>
  )
}

export function EmployeeForm({ employee, onClose }: { employee?: Employee; onClose: () => void }) {
  const { db, insert, update } = useStore()
  const toast = useToast()
  const [e, setE] = useState<Employee>(employee ?? { id: uid('emp'), locationId: db.settings.activeLocationId, name: '', role: '', payType: 'hourly', payRate: 15, active: true })
  const save = () => {
    if (!e.name.trim()) return toast('Name is required', 'error')
    if (employee) update('employees', e.id, e)
    else insert('employees', e)
    toast('Employee saved')
    onClose()
  }
  return (
    <Modal open onClose={onClose} size="sm" title={employee ? 'Edit employee' : 'Add employee'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <div className="space-y-4">
        <Field label="Name"><Input value={e.name} onChange={(x) => setE({ ...e, name: x.target.value })} /></Field>
        <Field label="Role"><Input value={e.role} onChange={(x) => setE({ ...e, role: x.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pay type"><Select value={e.payType} onChange={(x) => setE({ ...e, payType: x.target.value as Employee['payType'] })}><option value="hourly">Hourly</option><option value="salary">Salary (per period)</option></Select></Field>
          <Field label={e.payType === 'hourly' ? 'Rate ($/hr)' : 'Amount per period ($)'}><Input type="number" min={0} step="0.01" value={e.payRate} onChange={(x) => setE({ ...e, payRate: Number(x.target.value) })} /></Field>
        </div>
        <Checkbox checked={e.active} onChange={(v) => setE({ ...e, active: v })} label="Active" />
      </div>
    </Modal>
  )
}
