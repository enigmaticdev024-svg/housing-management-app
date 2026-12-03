import { useEffect, useState } from 'react'
import { format, startOfMonth } from 'date-fns'
import { Building2, CheckCircle2, CreditCard, Download, Loader2, Lock, Smartphone } from 'lucide-react'
import type { Charge, ChargeType, DB, Payment, PaymentMethod } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fullName, money, uid, ymd } from '../../lib/format'
import { activeResidents, balanceFor, residentById } from '../../lib/selectors'
import { CHARGE_TYPES, ONLINE_METHODS, PAYMENT_METHODS } from '../../lib/labels'
import { receiptPdf } from '../../lib/pdf'
import { Button, Field, Input, Select, Textarea, cx } from '../../components/ui'
import { Modal } from '../../components/ui/Modal'

export const nextReceiptNo = (db: DB) => `R-${Math.max(1000, ...db.payments.map((p) => Number(p.receiptNo.replace(/\D/g, '')) || 0)) + 1}`

const defaultAmount = (b: number, rent = 0) => (b > 0.005 ? Number(b.toFixed(2)) : rent)

export function RecordPaymentModal({ residentId, onClose, online }: { residentId?: string; onClose: () => void; online?: boolean }) {
  const { db, insert } = useStore()
  const toast = useToast()
  const residents = db.residents.filter((r) => r.status === 'active' || r.id === residentId)
  const [rid, setRid] = useState(residentId ?? residents[0]?.id ?? '')
  const res = residentById(db, rid)
  const bal = res ? balanceFor(db, res.id) : 0
  const [amount, setAmount] = useState(defaultAmount(bal, res?.monthlyRent))
  const [method, setMethod] = useState<PaymentMethod>(online ? 'card' : 'zelle')
  const [date, setDate] = useState(ymd())
  const [payer, setPayer] = useState(res?.responsibleParty.name ?? '')
  const [funding, setFunding] = useState(res?.fundingSource ?? '')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [checkout, setCheckout] = useState(false)
  const [done, setDone] = useState<Payment | null>(null)

  useEffect(() => {
    if (!res) return
    setPayer(res.responsibleParty.name)
    setFunding(res.fundingSource)
    setAmount(defaultAmount(balanceFor(db, res.id), res.monthlyRent))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rid])

  const isOnline = ONLINE_METHODS.includes(method)

  const finalize = (ref: string) => {
    const p: Payment = {
      id: uid('pay'), residentId: rid, date, amount, method, payerName: payer, fundingSource: funding, reference: ref, notes,
      receiptNo: nextReceiptNo(db), online: isOnline,
    }
    insert('payments', p)
    toast(`Payment of ${money(amount)} recorded · ${p.receiptNo}`)
    setDone(p)
    setCheckout(false)
  }

  const submit = () => {
    if (!rid || amount <= 0) return toast('Choose a resident and an amount greater than $0', 'error')
    if (isOnline) setCheckout(true)
    else finalize(reference)
  }

  if (done) {
    return (
      <Modal open onClose={onClose} size="sm" title="Payment recorded" footer={<><Button variant="secondary" onClick={onClose}>Close</Button><Button icon={Download} onClick={() => receiptPdf({ ...db, payments: [done, ...db.payments.filter((x) => x.id !== done.id)] }, done)}>Download receipt</Button></>}>
        <div className="py-4 text-center">
          <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
          <p className="mt-2 text-2xl font-bold text-slate-900">{money(done.amount)}</p>
          <p className="text-sm text-slate-500">{PAYMENT_METHODS[done.method]} · {done.receiptNo}</p>
          <p className="mt-3 text-sm text-slate-600">New balance for {fullName(res)}: <b>{money(balanceFor(db, rid))}</b></p>
        </div>
      </Modal>
    )
  }

  if (checkout && res) return <CheckoutModal amount={amount} method={method} payer={payer} residentName={fullName(res)} onBack={() => setCheckout(false)} onPaid={finalize} />

  return (
    <Modal open onClose={onClose} title={online ? 'Take online payment' : 'Record payment'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>{isOnline ? `Continue to checkout · ${money(amount)}` : `Record ${money(amount)}`}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Resident" className="sm:col-span-2">
          <Select value={rid} onChange={(e) => setRid(e.target.value)} disabled={!!residentId}>
            {residents.map((r) => <option key={r.id} value={r.id}>{fullName(r)} — balance {money(balanceFor(db, r.id))}</option>)}
          </Select>
        </Field>
        <Field label="Amount ($)" required hint={`Current balance ${money(bal)}`}><Input type="number" min={0} step="0.01" value={amount || ''} onChange={(e) => setAmount(Number(e.target.value))} /></Field>
        <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Payment method" className="sm:col-span-2">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((m) => (
              <button key={m} type="button" onClick={() => setMethod(m)} className={cx('rounded-lg border px-2 py-2 text-xs font-medium', method === m ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600 hover:border-slate-300')}>
                {PAYMENT_METHODS[m]}
                <span className="block text-[10px] font-normal text-slate-400">{ONLINE_METHODS.includes(m) ? 'Online' : 'Manual entry'}</span>
              </button>
            ))}
          </div>
        </Field>
        <Field label="Paid by (responsible party)"><Input value={payer} onChange={(e) => setPayer(e.target.value)} /></Field>
        <Field label="Funding source">
          <Select value={funding} onChange={(e) => setFunding(e.target.value)}><option value="">—</option>{db.settings.fundingSources.map((f) => <option key={f}>{f}</option>)}</Select>
        </Field>
        {!isOnline && (
          <Field label={method === 'money_order' ? 'Money order #' : method === 'check' ? 'Check #' : method === 'zelle' ? 'Zelle confirmation #' : 'Reference'} className="sm:col-span-2">
            <Input value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
        )}
        <Field label="Notes" className="sm:col-span-2"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-[60px]" /></Field>
      </div>
    </Modal>
  )
}

/** Simulated payment processor checkout (Stripe/Square-style). No real charge is made. */
function CheckoutModal({ amount, method, payer, residentName, onBack, onPaid }: { amount: number; method: PaymentMethod; payer: string; residentName: string; onBack: () => void; onPaid: (ref: string) => void }) {
  const [tab, setTab] = useState<PaymentMethod>(method)
  const [card, setCard] = useState({ number: '', exp: '', cvc: '', zip: '' })
  const [bank, setBank] = useState({ name: payer, routing: '', account: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const digits = card.number.replace(/\D/g, '')

  const pay = () => {
    setErr('')
    if (tab === 'card' && (digits.length < 15 || !/^\d{2}\/\d{2}$/.test(card.exp) || card.cvc.length < 3)) return setErr('Enter a valid card number, expiry (MM/YY) and CVC.')
    if (tab === 'card' && digits.endsWith('0002')) return setErr('Your card was declined. (Demo: try 4242 4242 4242 4242.)')
    if (tab === 'bank' && (bank.routing.length !== 9 || bank.account.length < 4)) return setErr('Routing number must be 9 digits and account at least 4 digits.')
    setBusy(true)
    setTimeout(() => {
      const ref = tab === 'card' ? `Card •••• ${digits.slice(-4)} · ch_${Math.random().toString(36).slice(2, 10)}` : tab === 'bank' ? `ACH •••• ${bank.account.slice(-4)} · py_${Math.random().toString(36).slice(2, 10)}` : `Cash App Pay · $cashtag · ca_${Math.random().toString(36).slice(2, 10)}`
      onPaid(ref)
    }, 1400)
  }

  const fmtCard = (v: string) => v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ')
  const fmtExp = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d }

  return (
    <Modal open onClose={onBack} size="sm" title="Secure checkout" footer={<><Button variant="secondary" onClick={onBack} disabled={busy}>Back</Button><Button onClick={pay} disabled={busy} icon={busy ? Loader2 : Lock} className={busy ? '[&>svg]:animate-spin' : ''}>{busy ? 'Processing…' : `Pay ${money(amount)}`}</Button></>}>
      <div className="space-y-4">
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <p className="text-slate-500">Payment to AHA! for</p>
          <p className="font-semibold text-slate-900">{residentName} · {money(amount)}</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {([['card', CreditCard, 'Card'], ['bank', Building2, 'Bank'], ['cashapp', Smartphone, 'Cash App']] as const).map(([m, Icon, label]) => (
            <button key={m} type="button" onClick={() => setTab(m)} className={cx('flex flex-col items-center gap-1 rounded-lg border py-2 text-xs font-medium', tab === m ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600')}>
              <Icon className="size-5" />{label}
            </button>
          ))}
        </div>
        {tab === 'card' && (
          <div className="space-y-3">
            <Field label="Card number"><Input inputMode="numeric" placeholder="4242 4242 4242 4242" value={card.number} onChange={(e) => setCard({ ...card, number: fmtCard(e.target.value) })} /></Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Expiry"><Input inputMode="numeric" placeholder="MM/YY" value={card.exp} onChange={(e) => setCard({ ...card, exp: fmtExp(e.target.value) })} /></Field>
              <Field label="CVC"><Input inputMode="numeric" placeholder="123" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></Field>
              <Field label="ZIP"><Input inputMode="numeric" value={card.zip} onChange={(e) => setCard({ ...card, zip: e.target.value.replace(/\D/g, '').slice(0, 5) })} /></Field>
            </div>
            <button type="button" className="text-xs text-brand-700 underline" onClick={() => setCard({ number: '4242 4242 4242 4242', exp: '12/29', cvc: '123', zip: '12345' })}>Fill demo card</button>
          </div>
        )}
        {tab === 'bank' && (
          <div className="space-y-3">
            <Field label="Account holder"><Input value={bank.name} onChange={(e) => setBank({ ...bank, name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Routing #"><Input inputMode="numeric" value={bank.routing} onChange={(e) => setBank({ ...bank, routing: e.target.value.replace(/\D/g, '').slice(0, 9) })} /></Field>
              <Field label="Account #"><Input inputMode="numeric" value={bank.account} onChange={(e) => setBank({ ...bank, account: e.target.value.replace(/\D/g, '').slice(0, 17) })} /></Field>
            </div>
            <p className="text-xs text-slate-500">ACH payments typically settle in 3–5 business days. <button type="button" className="text-brand-700 underline" onClick={() => setBank({ ...bank, routing: '110000000', account: '000123456789' })}>Fill demo bank</button></p>
          </div>
        )}
        {tab === 'cashapp' && (
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <div className="grid size-36 grid-cols-9 gap-0.5 rounded-lg border-4 border-emerald-500 bg-white p-2">
              {Array.from({ length: 81 }, (_, i) => <span key={i} className={((i * 7) % 5 < 2 || [0, 1, 2, 9, 18, 6, 7, 8, 17, 26, 54, 63, 72, 73, 74].includes(i)) ? 'bg-slate-900' : ''} />)}
            </div>
            <p className="text-sm text-slate-600">Scan with Cash App, or tap Pay to simulate approval.</p>
            <p className="text-xs text-slate-400">Cash App Pay is available through processors such as Square and Stripe.</p>
          </div>
        )}
        {err && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
        <p className="flex items-center gap-1.5 text-[11px] text-slate-400"><Lock className="size-3" /> Demo checkout — no real payment is processed. Card data would be handled by the processor, never stored by AHA!.</p>
      </div>
    </Modal>
  )
}

export function ChargeModal({ residentId, charge, onClose }: { residentId?: string; charge?: Charge; onClose: () => void }) {
  const { db, insert, update } = useStore()
  const toast = useToast()
  const [c, setC] = useState<Charge>(charge ?? { id: uid('ch'), residentId: residentId ?? activeResidents(db)[0]?.id ?? '', date: ymd(), type: 'fee', description: '', amount: 0 })
  const save = () => {
    if (!c.residentId || !c.amount || !c.description.trim()) return toast('Resident, description and amount are required', 'error')
    if (charge) update('charges', c.id, c)
    else insert('charges', c)
    toast(charge ? 'Charge updated' : 'Charge added')
    onClose()
  }
  return (
    <Modal open onClose={onClose} size="sm" title={charge ? 'Edit charge' : 'Add charge'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <div className="space-y-4">
        {!residentId && (
          <Field label="Resident">
            <Select value={c.residentId} onChange={(e) => setC({ ...c, residentId: e.target.value })}>{activeResidents(db).map((r) => <option key={r.id} value={r.id}>{fullName(r)}</option>)}</Select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <Select value={c.type} onChange={(e) => setC({ ...c, type: e.target.value as ChargeType })}>{Object.entries(CHARGE_TYPES).filter(([k]) => k !== 'refund').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </Field>
          <Field label="Date"><Input type="date" value={c.date} onChange={(e) => setC({ ...c, date: e.target.value })} /></Field>
        </div>
        <Field label="Description"><Input value={c.description} onChange={(e) => setC({ ...c, description: e.target.value })} placeholder="Late fee, key replacement…" /></Field>
        <Field label="Amount ($)" hint="Use a negative amount for a credit/adjustment."><Input type="number" step="0.01" value={c.amount || ''} onChange={(e) => setC({ ...c, amount: Number(e.target.value) })} /></Field>
      </div>
    </Modal>
  )
}

/** Post this month's rent for every active resident who hasn't been charged yet. */
export function postMonthlyRent(db: DB): { charges: Charge[]; count: number } {
  const month = startOfMonth(new Date())
  const label = format(month, 'MMMM yyyy')
  const key = format(month, 'yyyy-MM')
  const add: Charge[] = []
  activeResidents(db).forEach((r) => {
    if (db.charges.some((c) => c.residentId === r.id && c.type === 'rent' && c.date.startsWith(key))) return
    add.push({ id: uid('ch'), residentId: r.id, date: ymd(month), type: 'rent', description: `Rent — ${label}`, amount: r.monthlyRent })
  })
  return { charges: [...add, ...db.charges], count: add.length }
}
