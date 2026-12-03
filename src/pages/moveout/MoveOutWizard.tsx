import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Archive, ArrowLeft, ArrowRight, BedDouble, CheckCircle2, Download, UserX } from 'lucide-react'
import type { DB, MoveOut } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fmtDate, fullName, money, uid, ymd } from '../../lib/format'
import { balanceFor, bedLabel } from '../../lib/selectors'
import { moveOutPdf } from '../../lib/pdf'
import { Avatar, Button, Card, Checkbox, EmptyState, Field, Input, PageHeader, Select, Textarea, cx } from '../../components/ui'

const REASONS = ['Moved to family', 'Higher level of care needed', 'Hospitalization', 'Moved to own housing', 'Financial', 'Rule violation / eviction', 'Deceased', 'Other']
const STEPS = ['Date & reason', 'Checklist', 'Final balance', 'Review']

export function completeMoveOut(db: DB, m: MoveOut, finalCharge: { amount: number; description: string }): DB {
  const r = db.residents.find((x) => x.id === m.residentId)!
  const charges = [...db.charges]
  const transactions = [...db.transactions]
  if (finalCharge.amount > 0) charges.unshift({ id: uid('ch'), residentId: r.id, date: m.date, type: 'fee', description: finalCharge.description || 'Move-out charges', amount: finalCharge.amount })
  if (m.refundAmount > 0) {
    charges.unshift({ id: uid('ch'), residentId: r.id, date: m.date, type: 'refund', description: `Refund issued (${m.refundMethod})`, amount: m.refundAmount })
    transactions.unshift({ id: uid('tx'), locationId: r.locationId, date: m.date, kind: 'expense', category: 'Resident Refunds', description: `Move-out refund — ${fullName(r)}`, amount: m.refundAmount, payee: r.responsibleParty.name || fullName(r), method: m.refundMethod, residentId: r.id })
  }
  return {
    ...db,
    charges,
    transactions,
    moveOuts: [m, ...db.moveOuts],
    residents: db.residents.map((x) => (x.id === r.id ? { ...x, status: 'archived', moveOutDate: m.date, bedId: undefined } : x)),
    appointments: db.appointments.map((a) => (a.residentId === r.id && a.status === 'scheduled' ? { ...a, status: 'cancelled', outcome: 'Cancelled — resident moved out' } : a)),
    medications: db.medications.map((md) => (md.residentId === r.id && md.active ? { ...md, active: false, endDate: m.date } : md)),
  }
}

export default function MoveOutWizard() {
  const { residentId } = useParams()
  const { db, transact } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const r = db.residents.find((x) => x.id === residentId)
  const [step, setStep] = useState(0)
  const [date, setDate] = useState(ymd())
  const [reasonCategory, setReasonCategory] = useState('')
  const [reason, setReason] = useState('')
  const [forwarding, setForwarding] = useState('')
  const [checklist, setChecklist] = useState(() => db.settings.moveOutChecklist.map((item) => ({ item, done: false })))
  const [finalAmt, setFinalAmt] = useState(0)
  const [finalDesc, setFinalDesc] = useState('')
  const [refundMethod, setRefundMethod] = useState('Check')
  const [notes, setNotes] = useState('')
  const [done, setDone] = useState<MoveOut | null>(null)
  const currentBal = r ? balanceFor(db, r.id) : 0
  const finalBalance = currentBal + finalAmt
  const [refundOverride, setRefundOverride] = useState<number | null>(null)
  const refundAmount = refundOverride ?? Math.max(0, -finalBalance)
  const [error, setError] = useState('')

  if (!r) return <EmptyState icon={UserX} title="Resident not found" action={<Button to="/residents">Back</Button>} />
  if (r.status === 'archived' && !done) return <EmptyState icon={Archive} title={`${fullName(r)} has already moved out`} action={<Button to={`/residents/${r.id}`}>View archived record</Button>} />

  const next = () => {
    setError('')
    if (step === 0 && (!date || !reasonCategory)) return setError('Choose a move-out date and reason.')
    setStep((s) => s + 1)
  }

  const finish = () => {
    const m: MoveOut = {
      id: uid('mo'), residentId: r.id, bedId: r.bedId, date, reasonCategory, reason, checklist, finalBalance: Number(finalBalance.toFixed(2)),
      refundAmount, refundMethod, forwardingAddress: forwarding, notes, completedAt: new Date().toISOString(),
    }
    transact((d) => completeMoveOut(d, m, { amount: finalAmt, description: finalDesc }))
    toast(`${fullName(r)} moved out — ${r.bedId ? `${bedLabel(db, r.bedId)} released, ` : ''}record archived`)
    setDone(m)
  }

  if (done) {
    return (
      <div className="mx-auto max-w-lg py-8">
        <Card>
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto size-14 text-emerald-500" />
            <h1 className="mt-3 text-xl font-bold text-slate-900">Move-out complete</h1>
            <p className="mt-1 text-sm text-slate-600">{fullName(r)} · {fmtDate(done.date)}</p>
            <ul className="mx-auto mt-4 max-w-xs space-y-1 text-left text-sm text-slate-600">
              {done.bedId && <li>✓ {bedLabel(db, done.bedId)} released</li>}
              <li>✓ Record archived (still searchable)</li>
              <li>✓ Scheduled appointments cancelled, medications discontinued</li>
              {done.refundAmount > 0 && <li>✓ Refund of {money(done.refundAmount)} recorded</li>}
            </ul>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Button variant="secondary" icon={Download} onClick={() => moveOutPdf(db, done)}>Download summary PDF</Button>
              <Button onClick={() => nav(`/residents/${r.id}`)}>View archived record</Button>
            </div>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={{ to: `/residents/${r.id}`, label: fullName(r) }} title="Move-out" subtitle={`${fullName(r)} · ${bedLabel(db, r.bedId)} · since ${fmtDate(r.moveInDate)}`} />
      <ol className="mb-5 grid grid-cols-4 gap-2">
        {STEPS.map((s, i) => (
          <li key={s} className="text-center">
            <div className={cx('mx-auto mb-1 h-1.5 rounded-full', i <= step ? 'bg-brand-600' : 'bg-slate-200')} />
            <span className={cx('text-xs font-medium', i === step ? 'text-brand-700' : 'text-slate-400')}>{i + 1}. {s}</span>
          </li>
        ))}
      </ol>

      <Card>
        {step === 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Move-out date" required><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Reason" required>
              <Select value={reasonCategory} onChange={(e) => setReasonCategory(e.target.value)}><option value="">Select…</option>{REASONS.map((x) => <option key={x}>{x}</option>)}</Select>
            </Field>
            <Field label="Details" className="sm:col-span-2"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Where they're going, circumstances…" /></Field>
            <Field label="Forwarding address" className="sm:col-span-2"><Input value={forwarding} onChange={(e) => setForwarding(e.target.value)} /></Field>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-600">{checklist.filter((c) => c.done).length} of {checklist.length} complete</p>
              <button className="text-xs font-medium text-brand-700 hover:underline" onClick={() => setChecklist(checklist.map((c) => ({ ...c, done: true })))}>Mark all</button>
            </div>
            {checklist.map((c, i) => (
              <div key={c.item} className={cx('rounded-lg border px-3 py-2.5', c.done ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200')}>
                <Checkbox checked={c.done} onChange={(v) => setChecklist(checklist.map((x, j) => (j === i ? { ...x, done: v } : x)))} label={c.item} />
              </div>
            ))}
            <p className="text-xs text-slate-500">You can finish with open items — they’ll be noted on the move-out record. Edit the default list in Settings.</p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Current balance</p><p className={cx('text-lg font-bold', currentBal > 0.005 ? 'text-red-600' : 'text-slate-900')}>{money(currentBal)}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">+ Final charges</p><p className="text-lg font-bold text-slate-900">{money(finalAmt)}</p></div>
              <div className="rounded-lg bg-brand-50 p-3"><p className="text-xs text-brand-700">Final balance</p><p className={cx('text-lg font-bold', finalBalance > 0.005 ? 'text-red-600' : 'text-emerald-700')}>{money(finalBalance)}</p></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Final charges ($)" hint="Damages, cleaning, unpaid days…"><Input type="number" min={0} step="0.01" value={finalAmt || ''} onChange={(e) => setFinalAmt(Number(e.target.value))} /></Field>
              <Field label="Charge description"><Input value={finalDesc} onChange={(e) => setFinalDesc(e.target.value)} placeholder="Carpet cleaning" /></Field>
              <Field label="Refund to resident ($)" hint={finalBalance < -0.005 ? `Credit on account: ${money(-finalBalance)}` : 'No credit on account'}>
                <Input type="number" min={0} step="0.01" value={refundAmount || ''} onChange={(e) => setRefundOverride(Number(e.target.value))} />
              </Field>
              <Field label="Refund method">
                <Select value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)}>{['Check', 'Zelle', 'Cash', 'Money order', 'Card refund'].map((x) => <option key={x}>{x}</option>)}</Select>
              </Field>
            </div>
            {finalBalance > 0.005 && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{fullName(r)} will leave with {money(finalBalance)} owed. It remains on the archived ledger so you can record payments later.</p>}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar name={fullName(r)} photo={r.photo} />
              <div><p className="font-semibold text-slate-900">{fullName(r)}</p><p className="text-sm text-slate-500">Moving out {fmtDate(date)} · {reasonCategory}</p></div>
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">Bed to release</dt><dd className="flex items-center gap-1.5 font-medium"><BedDouble className="size-4" /> {bedLabel(db, r.bedId)}</dd></div>
              <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">Checklist</dt><dd className="font-medium">{checklist.filter((c) => c.done).length}/{checklist.length} complete</dd></div>
              <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">Final balance (before refund)</dt><dd className="font-medium">{money(finalBalance)}</dd></div>
              <div className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">Refund</dt><dd className="font-medium">{refundAmount ? `${money(refundAmount)} by ${refundMethod}` : 'None'}</dd></div>
            </dl>
            <Field label="Notes"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
            <p className="text-xs text-slate-500">Completing will archive the resident, release the bed, cancel scheduled appointments and discontinue medications. All history stays available.</p>
          </div>
        )}

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        <div className="mt-6 flex justify-between border-t border-slate-100 pt-4">
          <Button variant="secondary" icon={ArrowLeft} onClick={() => (step ? setStep(step - 1) : nav(-1))}>{step ? 'Back' : 'Cancel'}</Button>
          {step < STEPS.length - 1 ? <Button onClick={next}>Next <ArrowRight className="size-4" /></Button> : <Button variant="danger" icon={Archive} onClick={finish}>Complete move-out</Button>}
        </div>
      </Card>
    </div>
  )
}
