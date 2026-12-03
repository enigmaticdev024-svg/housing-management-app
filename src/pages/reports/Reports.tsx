import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarClock, FileSpreadsheet, HandCoins, Pill, Receipt, ShieldAlert, Users, Wallet, Package } from 'lucide-react'
import { useDB } from '../../store/store'
import { exportExcel } from '../../lib/exportExcel'
import { appointmentRows, chargeRows, incidentRows, medLogRows, paymentRows, residentRows, transactionRows } from '../../lib/exports'
import { Button, Card, PageHeader, SearchInput, Select, cx } from '../../components/ui'

export default function Reports() {
  const db = useDB()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'active' | 'archived' | 'all'>('all')
  const [funding, setFunding] = useState('')
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: 'Last name', dir: 1 })

  const list = db.residents.filter((r) => (status === 'all' || r.status === status) && (!funding || r.fundingSource === funding))
  const rows = useMemo(() => {
    const all = residentRows(db, list).map((row, i) => ({ ...row, _id: list[i].id }))
    const s = q.trim().toLowerCase()
    const filtered = s ? all.filter((r) => Object.values(r).some((v) => String(v).toLowerCase().includes(s))) : all
    return filtered.sort((a, b) => {
      const x = a[sort.key as keyof typeof a], y = b[sort.key as keyof typeof b]
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * sort.dir
    })
  }, [db, list, q, sort])
  const cols = rows[0] ? Object.keys(rows[0]).filter((k) => k !== '_id') : Object.keys(residentRows(db, db.residents.slice(0, 1))[0] ?? {})

  const exports = [
    { icon: Users, title: 'Residents', desc: 'All residents with contacts, beds, funding and balances', run: () => exportExcel('residents', [{ name: 'Residents', rows: residentRows(db, db.residents) }]) },
    { icon: HandCoins, title: 'Payments', desc: 'Every payment with receipt #, method and payer', run: () => exportExcel('payments', [{ name: 'Payments', rows: paymentRows(db) }]) },
    { icon: Receipt, title: 'Charges', desc: 'Rent, deposits, fees and refunds', run: () => exportExcel('charges', [{ name: 'Charges', rows: chargeRows(db) }]) },
    { icon: Wallet, title: 'Income & expenses', desc: 'Business transactions by category', run: () => exportExcel('transactions', [{ name: 'Transactions', rows: transactionRows(db) }]) },
    { icon: ShieldAlert, title: 'Incidents', desc: 'All incident reports and follow-ups', run: () => exportExcel('incidents', [{ name: 'Incidents', rows: incidentRows(db) }]) },
    { icon: Pill, title: 'Medication log', desc: 'Every logged dose with status and notes', run: () => exportExcel('medication-log', [{ name: 'Medication log', rows: medLogRows(db) }]) },
    { icon: CalendarClock, title: 'Appointments', desc: 'Upcoming and past appointments with outcomes', run: () => exportExcel('appointments', [{ name: 'Appointments', rows: appointmentRows(db) }]) },
    { icon: Package, title: 'Everything', desc: 'One workbook with a sheet for each of the above', run: () => exportExcel('aha-full-export', [
      { name: 'Residents', rows: residentRows(db, db.residents) }, { name: 'Payments', rows: paymentRows(db) }, { name: 'Charges', rows: chargeRows(db) },
      { name: 'Transactions', rows: transactionRows(db) }, { name: 'Incidents', rows: incidentRows(db) }, { name: 'Medication log', rows: medLogRows(db) },
      { name: 'Appointments', rows: appointmentRows(db) },
    ]) },
  ]

  return (
    <div>
      <PageHeader title="Search & Reports" subtitle="All-residents table, filters and Excel exports." />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {exports.map((e) => (
          <button key={e.title} onClick={e.run} className={cx('group flex items-start gap-3 rounded-xl border bg-white p-4 text-left shadow-sm transition hover:border-brand-300 hover:shadow', e.title === 'Everything' ? 'border-brand-200' : 'border-slate-200')}>
            <div className="rounded-lg bg-brand-50 p-2 text-brand-700"><e.icon className="size-5" /></div>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">{e.title} <FileSpreadsheet className="size-3.5 text-slate-400 group-hover:text-emerald-600" /></p>
              <p className="text-xs text-slate-500">{e.desc}</p>
            </div>
          </button>
        ))}
      </div>

      <Card padded={false} title={`All residents (${rows.length})`} actions={<Button size="sm" variant="secondary" icon={FileSpreadsheet} onClick={() => exportExcel('residents-filtered', [{ name: 'Residents', rows: rows.map(({ _id, ...r }) => r) }])}>Export this view</Button>}>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search any column…" className="w-full sm:w-72" />
          <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="w-auto"><option value="all">All statuses</option><option value="active">Active</option><option value="archived">Archived</option></Select>
          <Select value={funding} onChange={(e) => setFunding(e.target.value)} className="w-auto"><option value="">All funding sources</option>{db.settings.fundingSources.map((f) => <option key={f}>{f}</option>)}</Select>
          <span className="ml-auto text-xs text-slate-400">Tap a column header to sort · scroll sideways for more columns</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                {cols.map((c) => (
                  <th key={c} className="whitespace-nowrap px-3 py-2 font-semibold text-slate-600">
                    <button onClick={() => setSort({ key: c, dir: sort.key === c ? (-sort.dir as 1 | -1) : 1 })} className="hover:text-slate-900">
                      {c} {sort.key === c ? (sort.dir === 1 ? '▲' : '▼') : ''}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r._id} onClick={() => nav(`/residents/${r._id}`)} className="cursor-pointer hover:bg-brand-50/40">
                  {cols.map((c) => {
                    const v = r[c as keyof typeof r]
                    return <td key={c} className={cx('whitespace-nowrap px-3 py-2 text-slate-700', c === 'Balance' && Number(v) > 0 && 'font-semibold text-red-600')}>{c === 'Balance' || c === 'Monthly rent' ? `$${Number(v).toFixed(2)}` : String(v ?? '')}</td>
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
