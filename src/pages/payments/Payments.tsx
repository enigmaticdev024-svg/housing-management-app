import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { CalendarPlus, CreditCard, Download, FileSpreadsheet, HandCoins, Plus, Receipt, Wallet } from 'lucide-react'
import type { PaymentMethod } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fmtDate, fullName, money, sum } from '../../lib/format'
import { activeResidents, balanceFor, residentName } from '../../lib/selectors'
import { CHARGE_TYPES, PAYMENT_METHODS } from '../../lib/labels'
import { receiptPdf } from '../../lib/pdf'
import { exportExcel } from '../../lib/exportExcel'
import { chargeRows, paymentRows } from '../../lib/exports'
import { inRange } from '../../lib/finance'
import { Avatar, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Stat, Tabs, cx } from '../../components/ui'
import { DataTable } from '../../components/ui/DataTable'
import { useConfirm } from '../../components/ui/Modal'
import { ChargeModal, RecordPaymentModal, postMonthlyRent } from './PaymentModals'

type Tab = 'balances' | 'payments' | 'charges'

export default function Payments() {
  const { db, transact } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<Tab>('balances')
  const [pay, setPay] = useState<{ residentId?: string; online?: boolean } | null>(null)
  const [charge, setCharge] = useState(false)

  useEffect(() => {
    if (params.get('new')) { setPay({}); setParams({}, { replace: true }) }
  }, [params, setParams])

  const monthKey = format(new Date(), 'yyyy-MM')
  const residents = activeResidents(db)
  const collected = sum(db.payments.filter((p) => p.date.startsWith(monthKey)).map((p) => p.amount))
  const billed = sum(db.charges.filter((c) => c.date.startsWith(monthKey) && c.type === 'rent').map((c) => c.amount))
  const outstanding = sum(residents.map((r) => Math.max(0, balanceFor(db, r.id))))
  const onlineShare = db.payments.length ? Math.round((db.payments.filter((p) => p.online).length / db.payments.length) * 100) : 0

  const postRent = async () => {
    const preview = postMonthlyRent(db)
    if (!preview.count) return toast(`Rent for ${format(new Date(), 'MMMM')} is already posted for all residents`, 'info')
    if (await confirm({ title: `Post ${format(new Date(), 'MMMM yyyy')} rent?`, message: `Adds a rent charge for ${preview.count} resident(s) who haven’t been billed this month.`, confirmLabel: 'Post rent' })) {
      transact((d) => ({ ...d, charges: postMonthlyRent(d).charges }))
      toast(`Rent posted for ${preview.count} resident(s)`)
    }
  }

  return (
    <div>
      <PageHeader
        title="Resident Payments"
        subtitle="Balances, online and manual payments, receipts."
        actions={
          <>
            <Button variant="secondary" icon={CalendarPlus} onClick={postRent}>Post monthly rent</Button>
            <Button variant="secondary" icon={CreditCard} onClick={() => setPay({ online: true })}>Online payment</Button>
            <Button icon={HandCoins} onClick={() => setPay({})}>Record payment</Button>
          </>
        }
      />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Wallet} label={`Collected in ${format(new Date(), 'MMMM')}`} value={money(collected)} sub={`of ${money(billed)} rent billed`} tone="green" />
        <Stat icon={HandCoins} label="Outstanding" value={money(outstanding)} sub={`${residents.filter((r) => balanceFor(db, r.id) > 0.005).length} resident(s)`} tone={outstanding ? 'amber' : 'green'} />
        <Stat icon={Receipt} label="Payments recorded" value={db.payments.length} sub="all time" tone="blue" />
        <Stat icon={CreditCard} label="Paid online" value={`${onlineShare}%`} sub="card, bank, Cash App" tone="violet" />
      </div>
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { id: 'balances', label: 'Balances' },
        { id: 'payments', label: 'Payment history', count: db.payments.length },
        { id: 'charges', label: 'Charges', count: db.charges.length },
      ]} />

      {tab === 'balances' && (
        <Card padded={false}>
          <DataTable
            rows={residents}
            onRowClick={(r) => nav(`/residents/${r.id}?tab=payments`)}
            initialSort={{ key: 'bal', dir: 'desc' }}
            columns={[
              { key: 'name', header: 'Resident', sortValue: (r) => r.lastName, render: (r) => <div className="flex items-center gap-2"><Avatar name={fullName(r)} photo={r.photo} size="sm" /><span className="font-medium text-slate-900">{fullName(r)}</span></div> },
              { key: 'party', header: 'Responsible party', hideBelow: 'md', render: (r) => <div><p>{r.responsibleParty.name}</p><p className="text-xs text-slate-500">{r.responsibleParty.relation}</p></div> },
              { key: 'funding', header: 'Funding', hideBelow: 'lg', sortValue: (r) => r.fundingSource, render: (r) => <Badge color="blue">{r.fundingSource || '—'}</Badge> },
              { key: 'rent', header: 'Rent', hideBelow: 'sm', className: 'text-right', sortValue: (r) => r.monthlyRent, render: (r) => money(r.monthlyRent) },
              { key: 'bal', header: 'Balance', className: 'text-right', sortValue: (r) => balanceFor(db, r.id), render: (r) => { const b = balanceFor(db, r.id); return <span className={cx('font-semibold', b > 0.005 ? 'text-red-600' : 'text-emerald-600')}>{money(b)}</span> } },
              { key: 'act', header: '', className: 'text-right', render: (r) => <span onClick={(e) => e.stopPropagation()}><Button size="sm" variant="secondary" onClick={() => setPay({ residentId: r.id })}>Pay</Button></span> },
            ]}
          />
        </Card>
      )}
      {tab === 'payments' && <PaymentHistory />}
      {tab === 'charges' && (
        <Card padded={false} title="All charges" actions={
          <>
            <Button size="sm" variant="ghost" icon={FileSpreadsheet} onClick={() => exportExcel('charges', [{ name: 'Charges', rows: chargeRows(db) }])}>Export</Button>
            <Button size="sm" icon={Plus} onClick={() => setCharge(true)}>Add charge</Button>
          </>
        }>
          <DataTable
            rows={db.charges}
            dense
            initialSort={{ key: 'date', dir: 'desc' }}
            columns={[
              { key: 'date', header: 'Date', sortValue: (c) => c.date, render: (c) => fmtDate(c.date) },
              { key: 'res', header: 'Resident', sortValue: (c) => residentName(db, c.residentId), render: (c) => <Link to={`/residents/${c.residentId}?tab=payments`} className="hover:text-brand-700">{residentName(db, c.residentId)}</Link> },
              { key: 'type', header: 'Type', hideBelow: 'sm', render: (c) => <Badge color={c.type === 'refund' ? 'violet' : 'slate'}>{CHARGE_TYPES[c.type]}</Badge> },
              { key: 'desc', header: 'Description', hideBelow: 'md', render: (c) => c.description },
              { key: 'amt', header: 'Amount', className: 'text-right', sortValue: (c) => c.amount, render: (c) => money(c.amount) },
            ]}
          />
        </Card>
      )}

      {pay && <RecordPaymentModal residentId={pay.residentId} online={pay.online} onClose={() => setPay(null)} />}
      {charge && <ChargeModal onClose={() => setCharge(false)} />}
    </div>
  )
}

function PaymentHistory() {
  const { db } = useStore()
  const [rid, setRid] = useState('')
  const [method, setMethod] = useState<PaymentMethod | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const rows = db.payments.filter((p) => (!rid || p.residentId === rid) && (!method || p.method === method) && inRange(p.date, from, to))
  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 p-3">
        <Field label="Resident" className="w-48"><Select value={rid} onChange={(e) => setRid(e.target.value)}><option value="">All</option>{db.residents.map((r) => <option key={r.id} value={r.id}>{fullName(r)}</option>)}</Select></Field>
        <Field label="Method" className="w-44"><Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod | '')}><option value="">All methods</option>{Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-sm text-slate-600">Total <b>{money(sum(rows.map((p) => p.amount)))}</b></span>
          <Button variant="secondary" icon={FileSpreadsheet} onClick={() => exportExcel('payments', [{ name: 'Payments', rows: paymentRows(db, rows) }])}>Export</Button>
        </div>
      </div>
      <DataTable
        rows={rows}
        dense
        initialSort={{ key: 'date', dir: 'desc' }}
        empty={<EmptyState icon={Receipt} title="No payments match" />}
        columns={[
          { key: 'date', header: 'Date', sortValue: (p) => p.date, render: (p) => fmtDate(p.date) },
          { key: 'rec', header: 'Receipt', sortValue: (p) => p.receiptNo, render: (p) => <span className="font-mono text-xs">{p.receiptNo}</span> },
          { key: 'res', header: 'Resident', sortValue: (p) => residentName(db, p.residentId), render: (p) => residentName(db, p.residentId) },
          { key: 'payer', header: 'Paid by', hideBelow: 'lg', render: (p) => p.payerName },
          { key: 'method', header: 'Method', hideBelow: 'md', sortValue: (p) => p.method, render: (p) => <span className="flex items-center gap-1.5">{PAYMENT_METHODS[p.method]} {p.online && <Badge color="violet">Online</Badge>}</span> },
          { key: 'amt', header: 'Amount', className: 'text-right', sortValue: (p) => p.amount, render: (p) => <span className="font-medium">{money(p.amount)}</span> },
          { key: 'pdf', header: '', className: 'text-right', render: (p) => <button className="rounded p-1 text-slate-400 hover:text-brand-700" title="Download receipt" onClick={() => receiptPdf(db, p)}><Download className="size-4" /></button> },
        ]}
      />
    </Card>
  )
}
