import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, BedDouble, DoorOpen, Pencil, Phone, ShieldAlert, UserX } from 'lucide-react'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { age, fmtDate, fmtDateTime, fullName, money } from '../../lib/format'
import { balanceFor, bedLabel, hasSignedCurrentRules } from '../../lib/selectors'
import { Avatar, Badge, Button, Card, EmptyState, Field, KV, Tabs } from '../../components/ui'
import { Modal } from '../../components/ui/Modal'
import { BedPicker } from '../../components/BedPicker'
import { ResidentForm } from './ResidentForm'
import { DocumentsPanel } from './DocumentsPanel'
import { RulesPanel } from '../rules/RulesPanel'
import { ResidentMeds } from '../meds/ResidentMeds'
import { ResidentAppointments } from '../appointments/ResidentAppointments'
import { ResidentLedger } from '../payments/ResidentLedger'
import { SEVERITY } from '../incidents/IncidentList'

type Tab = 'overview' | 'documents' | 'rules' | 'meds' | 'appointments' | 'incidents' | 'payments'

export default function ResidentDetail() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const { db } = useStore()
  const nav = useNavigate()
  const [editing, setEditing] = useState(false)
  const [moving, setMoving] = useState(false)
  const r = db.residents.find((x) => x.id === id)
  const tab = (params.get('tab') as Tab) || 'overview'
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })

  if (!r) return <EmptyState icon={UserX} title="Resident not found" action={<Button to="/residents">Back to residents</Button>} />

  const archived = r.status === 'archived'
  const bal = balanceFor(db, r.id)
  const incidents = db.incidents.filter((i) => i.residentIds.includes(r.id))
  const moveOut = db.moveOuts.find((m) => m.residentId === r.id)

  return (
    <div>
      <Link to="/residents" className="mb-2 inline-block text-xs font-medium text-brand-700 hover:underline">← Residents</Link>
      <div className="mb-5 flex flex-wrap items-start gap-4">
        <Avatar name={fullName(r)} photo={r.photo} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-slate-900">{fullName(r)}{r.preferredName && <span className="text-lg font-normal text-slate-500"> “{r.preferredName}”</span>}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <span>{age(r.dob)} yrs</span>·<span>{archived ? `Moved out ${fmtDate(r.moveOutDate)}` : bedLabel(db, r.bedId)}</span>·<span>Since {fmtDate(r.moveInDate)}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {archived ? <Badge>Archived</Badge> : <Badge color="green">Active</Badge>}
            {r.fundingSource && <Badge color="blue">{r.fundingSource}</Badge>}
            {bal > 0.005 && <Badge color="red">Balance {money(bal)}</Badge>}
            {!archived && !hasSignedCurrentRules(db, r.id) && <Badge color="amber">House rules unsigned</Badge>}
            {r.allergies && r.allergies !== 'None known' && <Badge color="red">Allergy: {r.allergies}</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!archived && <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Edit</Button>}
          {!archived && <Button variant="secondary" icon={ArrowLeftRight} onClick={() => setMoving(true)}>{r.bedId ? 'Transfer bed' : 'Assign bed'}</Button>}
          {!archived && <Button variant="secondary" icon={DoorOpen} onClick={() => nav(`/move-outs/new/${r.id}`)}>Move out</Button>}
        </div>
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'documents', label: 'Documents', count: db.documents.filter((d) => d.residentId === r.id).length },
          { id: 'rules', label: 'House rules' },
          { id: 'meds', label: 'Medications', count: db.medications.filter((m) => m.residentId === r.id && m.active).length },
          { id: 'appointments', label: 'Appointments', count: db.appointments.filter((a) => a.residentId === r.id).length },
          { id: 'incidents', label: 'Incidents', count: incidents.length },
          { id: 'payments', label: 'Payments' },
        ]}
      />

      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            {moveOut && (
              <Card title="Move-out record" className="border-slate-300 bg-slate-50">
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <KV label="Date">{fmtDate(moveOut.date)}</KV>
                  <KV label="Reason">{moveOut.reasonCategory}</KV>
                  <KV label="Final balance">{money(moveOut.finalBalance)}</KV>
                  <KV label="Refund">{moveOut.refundAmount ? `${money(moveOut.refundAmount)} via ${moveOut.refundMethod}` : 'None'}</KV>
                  <KV label="Forwarding address">{moveOut.forwardingAddress}</KV>
                  <KV label="Details">{moveOut.reason}</KV>
                </dl>
              </Card>
            )}
            <Card title="Personal details">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <KV label="Date of birth">{fmtDate(r.dob)}</KV>
                <KV label="Gender">{r.gender}</KV>
                <KV label="Phone">{r.phone}</KV>
                <KV label="Email">{r.email}</KV>
                <KV label="Move-in date">{fmtDate(r.moveInDate)}</KV>
                <KV label="Monthly rent">{money(r.monthlyRent)}</KV>
              </dl>
            </Card>
            <Card title="Health">
              <dl className="grid gap-4 sm:grid-cols-2">
                <KV label="Primary physician">{r.physician.name}{r.physician.phone && <span className="text-slate-500"> · {r.physician.phone}</span>}</KV>
                <KV label="Allergies">{r.allergies}</KV>
                <KV label="Diagnoses / conditions">{r.diagnoses}</KV>
                <KV label="Notes"><span className="whitespace-pre-line">{r.notes}</span></KV>
              </dl>
            </Card>
          </div>
          <div className="space-y-5">
            {[{ t: 'Emergency contact', c: r.emergencyContact }, { t: 'Responsible party (billing)', c: r.responsibleParty }].map(({ t, c }) => (
              <Card key={t} title={t}>
                {c.name ? (
                  <div className="text-sm">
                    <p className="font-medium text-slate-900">{c.name}</p>
                    <p className="text-slate-500">{c.relation}</p>
                    {c.phone && <a href={`tel:${c.phone}`} className="mt-2 flex items-center gap-1.5 text-brand-700"><Phone className="size-3.5" /> {c.phone}</a>}
                    {c.email && <p className="text-slate-600">{c.email}</p>}
                  </div>
                ) : <p className="text-sm text-slate-500">Not provided</p>}
              </Card>
            ))}
            <Card title="Account">
              <p className={`text-2xl font-bold ${bal > 0.005 ? 'text-red-600' : 'text-emerald-600'}`}>{money(bal)}</p>
              <p className="text-xs text-slate-500">{bal > 0.005 ? 'Balance due' : bal < -0.005 ? 'Credit on account' : 'Paid in full'}</p>
              <Button size="sm" variant="secondary" className="mt-3" onClick={() => setTab('payments')}>View ledger</Button>
            </Card>
          </div>
        </div>
      )}
      {tab === 'documents' && <DocumentsPanel residentId={r.id} readOnly={archived} />}
      {tab === 'rules' && <RulesPanel resident={r} />}
      {tab === 'meds' && <ResidentMeds resident={r} />}
      {tab === 'appointments' && <ResidentAppointments resident={r} />}
      {tab === 'incidents' && (
        <Card padded={false} title="Incidents involving this resident" actions={!archived && <Button size="sm" icon={ShieldAlert} to={`/incidents?new=1&resident=${r.id}`}>Report incident</Button>}>
          {incidents.length ? (
            <ul className="divide-y divide-slate-100">
              {incidents.map((i) => (
                <li key={i.id}>
                  <Link to={`/incidents/${i.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800">{i.type} <Badge color={SEVERITY[i.severity].color} className="ml-1">{SEVERITY[i.severity].label}</Badge></p>
                      <p className="truncate text-xs text-slate-500">{fmtDateTime(i.occurredAt)} · {i.description}</p>
                    </div>
                    {i.followUpRequired && <Badge color={i.followUpStatus === 'open' ? 'amber' : 'green'}>Follow-up {i.followUpStatus}</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={ShieldAlert} title="No incidents on record" />}
        </Card>
      )}
      {tab === 'payments' && <ResidentLedger resident={r} />}

      {editing && <ResidentForm resident={r} onClose={() => setEditing(false)} />}
      {moving && <TransferModal residentId={r.id} onClose={() => setMoving(false)} />}
    </div>
  )
}

export function TransferModal({ residentId, onClose }: { residentId: string; onClose: () => void }) {
  const { db, update } = useStore()
  const toast = useToast()
  const r = db.residents.find((x) => x.id === residentId)!
  const [bedId, setBedId] = useState(r.bedId)
  const [updateRent, setUpdateRent] = useState(true)
  const newBed = db.beds.find((b) => b.id === bedId)
  const save = () => {
    update('residents', r.id, { bedId, ...(updateRent && newBed ? { monthlyRent: newBed.monthlyRate } : {}) })
    if (newBed?.status === 'reserved') update('beds', newBed.id, { status: 'active' })
    toast(bedId ? `${fullName(r)} → ${bedLabel(db, bedId)}` : 'Bed released')
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={r.bedId ? `Transfer ${fullName(r)}` : `Assign bed — ${fullName(r)}`} size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={BedDouble} onClick={save}>Save</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-slate-600">Current: <b>{bedLabel(db, r.bedId)}</b></p>
        <Field label="New bed"><BedPicker value={bedId} current={r.bedId} onChange={setBedId} /></Field>
        {newBed && newBed.monthlyRate !== r.monthlyRent && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={updateRent} onChange={(e) => setUpdateRent(e.target.checked)} className="accent-brand-600" />
            Update monthly rent from {money(r.monthlyRent)} to {money(newBed.monthlyRate)}
          </label>
        )}
      </div>
    </Modal>
  )
}
