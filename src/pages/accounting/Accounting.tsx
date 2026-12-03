import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { endOfMonth, format, startOfMonth, startOfQuarter, startOfYear, subMonths } from 'date-fns'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { FileSpreadsheet, Paperclip, Pencil, Plus, TrendingDown, TrendingUp, UserRound, Wallet } from 'lucide-react'
import type { Employee, PayrollEntry, Transaction } from '../../types'
import { useDB } from '../../store/store'
import { fmtDate, money, sum, ymd } from '../../lib/format'
import { residentName } from '../../lib/selectors'
import { byCategory, inRange, ledger, monthlySummary, RESIDENT_PAYMENTS } from '../../lib/finance'
import { exportExcel } from '../../lib/exportExcel'
import { paymentRows, transactionRows } from '../../lib/exports'
import { Badge, Button, Card, EmptyState, Input, PageHeader, SearchInput, Select, Stat, Tabs, cx } from '../../components/ui'
import { DataTable } from '../../components/ui/DataTable'
import { EmployeeForm, PayrollForm, RESIDENT_EXPENSES, TransactionForm } from './AccountingForms'

type Tab = 'overview' | 'transactions' | 'resident' | 'payroll'
type Period = 'this' | 'last' | 'quarter' | 'ytd' | 'custom'

const COLORS = ['#0d9488', '#f59e0b', '#6366f1', '#ef4444', '#0ea5e9', '#a855f7', '#84cc16', '#64748b', '#ec4899']

function periodRange(p: Period, from: string, to: string): [string, string] {
  const now = new Date()
  switch (p) {
    case 'this': return [ymd(startOfMonth(now)), ymd(endOfMonth(now))]
    case 'last': { const m = subMonths(now, 1); return [ymd(startOfMonth(m)), ymd(endOfMonth(m))] }
    case 'quarter': return [ymd(startOfQuarter(now)), ymd(now)]
    case 'ytd': return [ymd(startOfYear(now)), ymd(now)]
    default: return [from, to]
  }
}

export default function Accounting() {
  const db = useDB()
  const [tab, setTab] = useState<Tab>('overview')
  const [period, setPeriod] = useState<Period>('this')
  const [cFrom, setCFrom] = useState(ymd(subMonths(new Date(), 3)))
  const [cTo, setCTo] = useState(ymd())
  const [from, to] = periodRange(period, cFrom, cTo)
  const [txForm, setTxForm] = useState<{ tx?: Transaction; defaults?: Partial<Transaction> } | null>(null)

  const rows = useMemo(() => ledger(db).filter((r) => inRange(r.date, from, to)), [db, from, to])
  const income = sum(rows.filter((r) => r.kind === 'income').map((r) => r.amount))
  const expense = sum(rows.filter((r) => r.kind === 'expense').map((r) => r.amount))
  const expCats = byCategory(rows, 'expense')
  const incCats = byCategory(rows, 'income')
  const months = useMemo(() => monthlySummary(db, 6), [db])
  const periodTx = db.transactions.filter((t) => t.locationId === db.settings.activeLocationId && inRange(t.date, from, to))

  const exportAll = () => {
    exportExcel(`accounting-${from}-to-${to}`, [
      { name: 'Summary', rows: [
        ...incCats.map((c) => ({ Type: 'Income', Category: c.category, Amount: Number(c.amount.toFixed(2)) })),
        { Type: 'Income', Category: 'TOTAL INCOME', Amount: Number(income.toFixed(2)) },
        ...expCats.map((c) => ({ Type: 'Expense', Category: c.category, Amount: Number(c.amount.toFixed(2)) })),
        { Type: 'Expense', Category: 'TOTAL EXPENSES', Amount: Number(expense.toFixed(2)) },
        { Type: 'Net', Category: 'NET INCOME', Amount: Number((income - expense).toFixed(2)) },
      ] },
      { name: 'Business transactions', rows: transactionRows(db, periodTx) },
      { name: 'Resident payments', rows: paymentRows(db, db.payments.filter((p) => inRange(p.date, from, to))) },
      { name: 'Payroll', rows: db.payroll.filter((p) => inRange(p.payDate, from, to)).map((p) => ({ 'Pay date': p.payDate, Employee: db.employees.find((e) => e.id === p.employeeId)?.name, 'Period': `${p.periodStart} – ${p.periodEnd}`, Hours: p.hours, Gross: p.gross, Withholdings: p.deductions, Net: p.net, Method: p.method })) },
    ])
  }

  return (
    <div>
      <PageHeader
        title="Accounting"
        subtitle={`${fmtDate(from)} – ${fmtDate(to)}`}
        actions={
          <>
            <Button variant="secondary" icon={FileSpreadsheet} onClick={exportAll}>Export to Excel</Button>
            <Button icon={Plus} onClick={() => setTxForm({})}>Add transaction</Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <div className="flex flex-wrap rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm">
          {([['this', 'This month'], ['last', 'Last month'], ['quarter', 'Quarter'], ['ytd', 'Year to date'], ['custom', 'Custom']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setPeriod(k)} className={cx('rounded-md px-3 py-1.5 text-sm font-medium', period === k ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100')}>{l}</button>
          ))}
        </div>
        {period === 'custom' && (
          <>
            <Input type="date" value={cFrom} onChange={(e) => setCFrom(e.target.value)} className="w-auto" />
            <Input type="date" value={cTo} onChange={(e) => setCTo(e.target.value)} className="w-auto" />
          </>
        )}
      </div>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat icon={TrendingUp} tone="green" label="Income" value={money(income)} sub={`${money(sum(rows.filter((r) => r.category === RESIDENT_PAYMENTS).map((r) => r.amount)))} from resident payments`} />
        <Stat icon={TrendingDown} tone="amber" label="Expenses" value={money(expense)} sub={`${expCats.length} categories`} />
        <Stat icon={Wallet} tone={income - expense >= 0 ? 'teal' : 'red'} label="Net" value={money(income - expense)} sub={income ? `${Math.round(((income - expense) / income) * 100)}% margin` : '—'} />
      </div>

      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { id: 'overview', label: 'Overview' },
        { id: 'transactions', label: 'Income & expenses', count: periodTx.length },
        { id: 'resident', label: 'Resident expenses' },
        { id: 'payroll', label: 'Payroll' },
      ]} />

      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Expenses by category">
            {expCats.length ? (
              <div className="grid items-center gap-4 sm:grid-cols-2">
                <div className="h-56">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={expCats} dataKey="amount" nameKey="category" innerRadius={50} outerRadius={85} paddingAngle={2}>
                        {expCats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v) => money(Number(v))} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="space-y-1.5 text-sm">
                  {expCats.map((c, i) => (
                    <li key={c.category} className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="flex-1 text-slate-700">{c.category}</span>
                      <span className="font-medium text-slate-900">{money(c.amount)}</span>
                      <span className="w-10 text-right text-xs text-slate-400">{Math.round((c.amount / expense) * 100)}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : <EmptyState icon={TrendingDown} title="No expenses in this period" />}
          </Card>
          <Card title="Monthly trend (last 6 months)">
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={months} margin={{ left: -10, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
                  <Tooltip formatter={(v) => money(Number(v))} cursor={{ fill: '#f1f5f9' }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="income" name="Income" fill="#0d9488" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" name="Expenses" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Profit & loss" className="lg:col-span-2" padded={false}>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {incCats.map((c) => <tr key={c.category}><td className="px-4 py-2 text-slate-700">{c.category}</td><td className="px-4 py-2 text-right font-medium">{money(c.amount)}</td></tr>)}
                {expCats.map((c) => <tr key={c.category}><td className="px-4 py-2 text-slate-500">{c.category} <span className="text-xs">(expense)</span></td><td className="px-4 py-2 text-right text-amber-700">-{money(c.amount)}</td></tr>)}
              </tbody>
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold"><tr><td className="px-4 py-2">Net income</td><td className={cx('px-4 py-2 text-right', income - expense < 0 && 'text-red-600')}>{money(income - expense)}</td></tr></tfoot>
            </table>
          </Card>
        </div>
      )}
      {tab === 'transactions' && <TransactionsTab list={periodTx} onEdit={(tx) => setTxForm({ tx })} />}
      {tab === 'resident' && <ResidentExpensesTab list={periodTx.filter((t) => t.category === RESIDENT_EXPENSES)} onAdd={() => setTxForm({ defaults: { kind: 'expense', category: RESIDENT_EXPENSES } })} onEdit={(tx) => setTxForm({ tx })} />}
      {tab === 'payroll' && <PayrollTab />}

      {txForm && <TransactionForm tx={txForm.tx} defaults={txForm.defaults} onClose={() => setTxForm(null)} />}
    </div>
  )
}

function TransactionsTab({ list, onEdit }: { list: Transaction[]; onEdit: (t: Transaction) => void }) {
  const db = useDB()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<'' | 'income' | 'expense'>('')
  const [cat, setCat] = useState('')
  const rows = list.filter((t) => (!kind || t.kind === kind) && (!cat || t.category === cat) && (!q || `${t.description} ${t.payee}`.toLowerCase().includes(q.toLowerCase())))
  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
        <SearchInput value={q} onChange={setQ} placeholder="Search description or payee…" className="w-full sm:w-64" />
        <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className="w-auto"><option value="">Income & expenses</option><option value="income">Income only</option><option value="expense">Expenses only</option></Select>
        <Select value={cat} onChange={(e) => setCat(e.target.value)} className="w-auto"><option value="">All categories</option>{[...db.settings.expenseCategories, ...db.settings.incomeCategories].map((c) => <option key={c}>{c}</option>)}</Select>
        <span className="ml-auto text-sm text-slate-600">{rows.length} items · Net <b>{money(sum(rows.map((t) => (t.kind === 'income' ? t.amount : -t.amount))))}</b></span>
      </div>
      <p className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs text-slate-500">Resident rent payments are counted as income automatically — see <Link to="/payments" className="text-brand-700 underline">Resident Payments</Link>.</p>
      <DataTable
        rows={rows}
        dense
        onRowClick={onEdit}
        initialSort={{ key: 'date', dir: 'desc' }}
        empty={<EmptyState icon={Wallet} title="No transactions" />}
        columns={[
          { key: 'date', header: 'Date', sortValue: (t) => t.date, render: (t) => fmtDate(t.date) },
          { key: 'desc', header: 'Description', render: (t) => <div><p className="text-slate-800">{t.description} {t.receipt && <Paperclip className="inline size-3.5 text-slate-400" />}</p><p className="text-xs text-slate-500">{t.payee}{t.residentId && ` · for ${residentName(db, t.residentId)}`}</p></div> },
          { key: 'cat', header: 'Category', sortValue: (t) => t.category, render: (t) => <Badge color={t.kind === 'income' ? 'green' : 'amber'}>{t.category}</Badge> },
          { key: 'method', header: 'Method', hideBelow: 'md', render: (t) => <span className="text-xs text-slate-500">{t.method}</span> },
          { key: 'amt', header: 'Amount', className: 'text-right', sortValue: (t) => (t.kind === 'income' ? t.amount : -t.amount), render: (t) => <span className={cx('font-medium', t.kind === 'income' ? 'text-emerald-700' : 'text-slate-800')}>{t.kind === 'income' ? '+' : '-'}{money(t.amount)}</span> },
        ]}
      />
    </Card>
  )
}

function ResidentExpensesTab({ list, onAdd, onEdit }: { list: Transaction[]; onAdd: () => void; onEdit: (t: Transaction) => void }) {
  const db = useDB()
  const byRes = new Map<string, Transaction[]>()
  list.forEach((t) => t.residentId && byRes.set(t.residentId, [...(byRes.get(t.residentId) ?? []), t]))
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Money spent on behalf of residents (copays, haircuts, supplies). Optionally bill it back to their account.</p>
        <Button icon={Plus} onClick={onAdd}>Add resident expense</Button>
      </div>
      {byRes.size ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[...byRes.entries()].map(([rid, items]) => (
            <Card key={rid} padded={false} title={<span className="flex items-center gap-2"><UserRound className="size-4 text-slate-400" /><Link to={`/residents/${rid}`} className="hover:text-brand-700">{residentName(db, rid)}</Link></span>} actions={<b className="text-sm">{money(sum(items.map((i) => i.amount)))}</b>}>
              <ul className="divide-y divide-slate-100">
                {items.map((t) => (
                  <li key={t.id} className="flex cursor-pointer items-center gap-3 px-4 py-2 text-sm hover:bg-slate-50" onClick={() => onEdit(t)}>
                    <span className="w-20 shrink-0 text-xs text-slate-500">{fmtDate(t.date)}</span>
                    <span className="flex-1 text-slate-700">{t.description}</span>
                    <span className="font-medium">{money(t.amount)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      ) : <Card><EmptyState icon={UserRound} title="No resident expenses in this period" /></Card>}
    </div>
  )
}

function PayrollTab() {
  const db = useDB()
  const [form, setForm] = useState<PayrollEntry | 'new' | null>(null)
  const [empForm, setEmpForm] = useState<Employee | 'new' | null>(null)
  const ytd = db.payroll.filter((p) => p.payDate >= format(new Date(), 'yyyy-01-01'))
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5">
        <Card title="Employees" actions={<Button size="sm" variant="ghost" icon={Plus} onClick={() => setEmpForm('new')}>Add</Button>}>
          <ul className="space-y-3">
            {db.employees.map((e) => (
              <li key={e.id} className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">{e.name.split(' ').map((x) => x[0]).join('')}</div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800">{e.name} {!e.active && <Badge>Inactive</Badge>}</p>
                  <p className="text-xs text-slate-500">{e.role} · {e.payType === 'hourly' ? `${money(e.payRate)}/hr` : `${money(e.payRate)}/period`}</p>
                </div>
                <button className="rounded p-1 text-slate-400 hover:text-brand-700" onClick={() => setEmpForm(e)}><Pencil className="size-4" /></button>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Year to date">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Gross pay</dt><dd className="font-semibold">{money(sum(ytd.map((p) => p.gross)))}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Withholdings</dt><dd>{money(sum(ytd.map((p) => p.deductions)))}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Net pay</dt><dd>{money(sum(ytd.map((p) => p.net)))}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Hours</dt><dd>{sum(ytd.map((p) => p.hours))}</dd></div>
          </dl>
        </Card>
      </div>
      <Card className="lg:col-span-2" padded={false} title="Payroll entries" actions={<Button size="sm" icon={Plus} onClick={() => setForm('new')}>Record payroll</Button>}>
        <DataTable
          rows={db.payroll}
          dense
          onRowClick={(p) => setForm(p)}
          initialSort={{ key: 'date', dir: 'desc' }}
          empty={<EmptyState icon={Wallet} title="No payroll recorded" />}
          columns={[
            { key: 'date', header: 'Pay date', sortValue: (p) => p.payDate, render: (p) => fmtDate(p.payDate) },
            { key: 'emp', header: 'Employee', render: (p) => db.employees.find((e) => e.id === p.employeeId)?.name ?? '—' },
            { key: 'period', header: 'Period', hideBelow: 'md', render: (p) => <span className="text-xs text-slate-500">{fmtDate(p.periodStart)} – {fmtDate(p.periodEnd)}</span> },
            { key: 'hrs', header: 'Hours', hideBelow: 'sm', className: 'text-right', render: (p) => p.hours || '—' },
            { key: 'gross', header: 'Gross', className: 'text-right', sortValue: (p) => p.gross, render: (p) => money(p.gross) },
            { key: 'net', header: 'Net', hideBelow: 'sm', className: 'text-right', render: (p) => money(p.net) },
          ]}
        />
        <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">Payroll is recorded for bookkeeping only. Payroll-software integration (e.g. Gusto) is planned for a future phase.</p>
      </Card>
      {form && <PayrollForm entry={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
      {empForm && <EmployeeForm employee={empForm === 'new' ? undefined : empForm} onClose={() => setEmpForm(null)} />}
    </div>
  )
}

