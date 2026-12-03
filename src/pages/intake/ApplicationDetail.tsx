import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, Eye, Trash2, UserPlus, XCircle } from 'lucide-react'
import type { ApplicationStatus } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { age, fmtDate, fmtDateTime, money, uid, ymd } from '../../lib/format'
import { admitApplication, type AdmitInput } from '../../lib/actions'
import { DOC_CATEGORIES } from '../../lib/labels'
import { Badge, Button, Card, Checkbox, EmptyState, Field, Input, KV, PageHeader, Textarea } from '../../components/ui'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { AttachmentList } from '../../components/ui/FileUpload'
import { BedPicker } from '../../components/BedPicker'
import { APP_STATUS } from './IntakeList'

export default function ApplicationDetail() {
  const { id } = useParams()
  const { db, update, remove, transact } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const nav = useNavigate()
  const app = db.applications.find((a) => a.id === id)
  const [notes, setNotes] = useState(app?.adminNotes ?? '')
  const [admitOpen, setAdmitOpen] = useState(false)

  if (!app) return <EmptyState icon={XCircle} title="Application not found" action={<Button to="/intake">Back to applications</Button>} />

  const setStatus = (status: ApplicationStatus) => {
    update('applications', app.id, { status })
    toast(`Marked as ${APP_STATUS[status].label.toLowerCase()}`)
  }
  const del = async () => {
    if (await confirm({ title: 'Delete application?', message: `This permanently removes ${app.firstName} ${app.lastName}'s application.`, confirmLabel: 'Delete', danger: true })) {
      remove('applications', app.id)
      toast('Application deleted')
      nav('/intake')
    }
  }

  const c = (x: { name: string; relation: string; phone: string; email: string }) =>
    x.name ? <>{x.name}{x.relation && ` (${x.relation})`}<br /><span className="text-slate-500">{[x.phone, x.email].filter(Boolean).join(' · ')}</span></> : null

  return (
    <div>
      <PageHeader
        back={{ to: '/intake', label: 'Intake & Applications' }}
        title={<span className="flex flex-wrap items-center gap-2">{app.firstName} {app.lastName} <Badge color={APP_STATUS[app.status].color}>{APP_STATUS[app.status].label}</Badge></span>}
        subtitle={`${app.source === 'website' ? 'Submitted online' : 'Staff intake'} · ${fmtDateTime(app.submittedAt)}`}
        actions={
          app.status === 'admitted' ? (
            <Button icon={Eye} to={`/residents/${app.residentId}`}>View resident</Button>
          ) : (
            <>
              {app.status === 'new' && <Button variant="secondary" onClick={() => setStatus('reviewing')}>Start review</Button>}
              {app.status !== 'denied' && <Button variant="secondary" icon={XCircle} onClick={() => setStatus('denied')}>Deny</Button>}
              {app.status === 'denied' && <Button variant="secondary" onClick={() => setStatus('reviewing')}>Reopen</Button>}
              {['new', 'reviewing'].includes(app.status) && <Button variant="success" icon={CheckCircle2} onClick={() => setStatus('approved')}>Approve</Button>}
              {app.status === 'approved' && <Button icon={UserPlus} onClick={() => setAdmitOpen(true)}>Admit as resident</Button>}
            </>
          )
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card title="Applicant">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <KV label="Date of birth">{fmtDate(app.dob)} ({age(app.dob) ?? '?'} yrs)</KV>
              <KV label="Gender">{app.gender}</KV>
              <KV label="Phone">{app.phone}</KV>
              <KV label="Email">{app.email}</KV>
              <KV label="Current address">{app.currentAddress}</KV>
              <KV label="Desired move-in">{fmtDate(app.desiredMoveIn)}</KV>
            </dl>
          </Card>
          <Card title="Contacts">
            <dl className="grid gap-4 sm:grid-cols-2">
              <KV label="Emergency contact">{c(app.emergencyContact)}</KV>
              <KV label="Responsible party">{c(app.responsibleParty) ?? 'Self'}</KV>
            </dl>
          </Card>
          <Card title="Housing, funding & needs">
            <dl className="grid gap-4 sm:grid-cols-2">
              <KV label="Funding source">{app.fundingSource}</KV>
              <KV label="Monthly income">{app.monthlyIncome ? money(app.monthlyIncome) : ''}</KV>
              <KV label="Referral source">{app.referralSource}</KV>
              <KV label="Primary physician">{app.physician}</KV>
              <KV label="Disabilities / diagnoses">{app.disabilities}</KV>
              <KV label="Current medications">{app.medicationsSummary}</KV>
              <KV label="Mobility needs">{app.mobilityNeeds}</KV>
              <KV label="Reason for housing">{app.reasonForHousing}</KV>
            </dl>
          </Card>
          <Card title="Documents submitted">
            {app.attachments?.length ? <AttachmentList files={app.attachments} tag={(f) => DOC_CATEGORIES[f.category]} /> : <p className="text-sm text-slate-500">No documents were attached.</p>}
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Consent & signature">
            <p className="text-sm">{app.backgroundConsent ? '✅ Certified & authorized verification' : '⚠️ Consent not given'}</p>
            {app.applicantSignature && <p className="mt-3 border-b border-slate-300 pb-1 font-serif text-xl italic text-slate-800">{app.applicantSignature}</p>}
            <p className="mt-1 text-xs text-slate-500">Signed electronically {fmtDateTime(app.submittedAt)}</p>
          </Card>
          <Card title="Admin notes" actions={<Button size="sm" variant="secondary" onClick={() => { update('applications', app.id, { adminNotes: notes }); toast('Notes saved') }} disabled={notes === app.adminNotes}>Save</Button>}>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Calls, verification, decisions…" className="min-h-[120px]" />
          </Card>
          {app.status !== 'admitted' && (
            <button onClick={del} className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-600"><Trash2 className="size-3.5" /> Delete application</button>
          )}
          {app.status === 'admitted' && (
            <p className="text-sm text-slate-500">Admitted — see <Link className="text-brand-700 underline" to={`/residents/${app.residentId}`}>resident profile</Link>.</p>
          )}
        </div>
      </div>

      {admitOpen && (
        <AdmitModal
          onClose={() => setAdmitOpen(false)}
          onAdmit={(input) => {
            const newId = uid('res')
            transact((d) => admitApplication(d, app, input, newId))
            toast(`${app.firstName} ${app.lastName} admitted. Next: sign house rules.`)
            nav(`/residents/${newId}?tab=rules`)
          }}
        />
      )}
    </div>
  )
}

function AdmitModal({ onClose, onAdmit }: { onClose: () => void; onAdmit: (i: AdmitInput) => void }) {
  const { db } = useStore()
  const [bedId, setBedId] = useState<string | undefined>()
  const [moveInDate, setMoveIn] = useState(ymd())
  const [rent, setRent] = useState(800)
  const [deposit, setDeposit] = useState(0)
  const [chargeFirst, setChargeFirst] = useState(true)
  return (
    <Modal
      open
      onClose={onClose}
      title="Admit as resident"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={UserPlus} onClick={() => onAdmit({ bedId, moveInDate, monthlyRent: rent, deposit, chargeFirstMonth: chargeFirst })}>Admit</Button></>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Assign bed" className="sm:col-span-2" hint="Available and reserved beds are shown.">
          <BedPicker value={bedId} onChange={(b) => { setBedId(b); const bed = db.beds.find((x) => x.id === b); if (bed) setRent(bed.monthlyRate) }} />
        </Field>
        <Field label="Move-in date"><Input type="date" value={moveInDate} onChange={(e) => setMoveIn(e.target.value)} /></Field>
        <Field label="Monthly rent ($)"><Input type="number" min={0} value={rent} onChange={(e) => setRent(Number(e.target.value))} /></Field>
        <Field label="Security deposit ($)"><Input type="number" min={0} value={deposit} onChange={(e) => setDeposit(Number(e.target.value))} /></Field>
        <div className="flex items-end pb-2"><Checkbox checked={chargeFirst} onChange={setChargeFirst} label="Charge first month's rent now" /></div>
      </div>
      <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
        Creates the resident profile, copies submitted documents, posts the charges to their account and marks the bed occupied.
      </p>
    </Modal>
  )
}
