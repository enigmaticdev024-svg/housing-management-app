import { useState, type FormEvent, type ReactNode } from 'react'
import { Send } from 'lucide-react'
import type { Application, Contact, DocumentCategory } from '../../types'
import { Button, Checkbox, Field, Input, Select, Textarea } from '../../components/ui'
import { AttachmentList, FileDrop } from '../../components/ui/FileUpload'
import { DOC_CATEGORIES } from '../../lib/labels'
import { useToast } from '../../store/toast'

export type AppDraft = Omit<Application, 'id' | 'locationId' | 'source' | 'status' | 'submittedAt' | 'adminNotes' | 'residentId'>

const emptyContact = (): Contact => ({ name: '', relation: '', phone: '', email: '' })
export const emptyDraft = (): AppDraft => ({
  firstName: '', lastName: '', dob: '', gender: '', phone: '', email: '', currentAddress: '',
  emergencyContact: emptyContact(), responsibleParty: emptyContact(), referralSource: '', fundingSource: '', monthlyIncome: 0,
  desiredMoveIn: '', disabilities: '', medicationsSummary: '', physician: '', mobilityNeeds: '', reasonForHousing: '',
  backgroundConsent: false, applicantSignature: '', attachments: [],
})

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <legend className="sr-only">{title}</legend>
      <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <span className="flex size-6 items-center justify-center rounded-full bg-brand-600 text-xs text-white">{n}</span>
        {title}
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

function ContactFields({ value, onChange, prefix }: { value: Contact; onChange: (c: Contact) => void; prefix: string }) {
  const set = (k: keyof Contact) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value })
  return (
    <>
      <Field label={`${prefix} name`}><Input value={value.name} onChange={set('name')} /></Field>
      <Field label="Relationship"><Input value={value.relation} onChange={set('relation')} placeholder="e.g. Daughter, Case manager" /></Field>
      <Field label="Phone"><Input type="tel" value={value.phone} onChange={set('phone')} /></Field>
      <Field label="Email"><Input type="email" value={value.email} onChange={set('email')} /></Field>
    </>
  )
}

export function ApplicationForm({ fundingSources, onSubmit, submitLabel = 'Submit application', publicMode }: {
  fundingSources: string[]; onSubmit: (d: AppDraft) => void; submitLabel?: string; publicMode?: boolean
}) {
  const [d, setD] = useState<AppDraft>(emptyDraft)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [docCat, setDocCat] = useState<DocumentCategory>('id')
  const toast = useToast()
  const set = <K extends keyof AppDraft>(k: K, v: AppDraft[K]) => setD((x) => ({ ...x, [k]: v }))
  const txt = (k: keyof AppDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, e.target.value as never)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!d.firstName.trim()) errs.firstName = 'Required'
    if (!d.lastName.trim()) errs.lastName = 'Required'
    if (!d.dob) errs.dob = 'Required'
    if (!d.phone.trim() && !d.email.trim()) errs.phone = 'Provide a phone number or email'
    if (publicMode) {
      if (!d.backgroundConsent) errs.consent = 'Please confirm to continue'
      if (!d.applicantSignature.trim()) errs.signature = 'Type your full name to sign'
    }
    setErrors(errs)
    if (Object.keys(errs).length) {
      toast('Please fix the highlighted fields.', 'error')
      document.querySelector('[data-error="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    onSubmit(d)
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Section n={1} title="Applicant information">
        <Field label="First name" required error={errors.firstName}><Input data-error={!!errors.firstName} value={d.firstName} onChange={txt('firstName')} /></Field>
        <Field label="Last name" required error={errors.lastName}><Input data-error={!!errors.lastName} value={d.lastName} onChange={txt('lastName')} /></Field>
        <Field label="Date of birth" required error={errors.dob}><Input data-error={!!errors.dob} type="date" value={d.dob} onChange={txt('dob')} /></Field>
        <Field label="Gender">
          <Select value={d.gender} onChange={txt('gender')}>
            <option value="">Select…</option><option>Female</option><option>Male</option><option>Non-binary</option><option>Prefer not to say</option>
          </Select>
        </Field>
        <Field label="Phone" error={errors.phone}><Input data-error={!!errors.phone} type="tel" value={d.phone} onChange={txt('phone')} /></Field>
        <Field label="Email"><Input type="email" value={d.email} onChange={txt('email')} /></Field>
        <Field label="Current address / facility" className="sm:col-span-2"><Input value={d.currentAddress} onChange={txt('currentAddress')} /></Field>
      </Section>

      <Section n={2} title="Emergency contact">
        <ContactFields prefix="Contact" value={d.emergencyContact} onChange={(c) => set('emergencyContact', c)} />
      </Section>

      <Section n={3} title="Responsible party for payments">
        <p className="-mt-2 text-xs text-slate-500 sm:col-span-2">Leave blank if the applicant pays for themselves.</p>
        <ContactFields prefix="Responsible party" value={d.responsibleParty} onChange={(c) => set('responsibleParty', c)} />
      </Section>

      <Section n={4} title="Housing & funding">
        <Field label="Desired move-in date"><Input type="date" value={d.desiredMoveIn} onChange={txt('desiredMoveIn')} /></Field>
        <Field label="Funding source">
          <Select value={d.fundingSource} onChange={txt('fundingSource')}>
            <option value="">Select…</option>
            {fundingSources.map((f) => <option key={f}>{f}</option>)}
          </Select>
        </Field>
        <Field label="Monthly income ($)"><Input type="number" min={0} step="0.01" value={d.monthlyIncome || ''} onChange={(e) => set('monthlyIncome', Number(e.target.value))} /></Field>
        <Field label="How did you hear about us / referred by"><Input value={d.referralSource} onChange={txt('referralSource')} placeholder="Hospital, case manager, church…" /></Field>
        <Field label="Reason for seeking housing" className="sm:col-span-2"><Textarea value={d.reasonForHousing} onChange={txt('reasonForHousing')} /></Field>
      </Section>

      <Section n={5} title="Health & support needs">
        <Field label="Disabilities / diagnoses" className="sm:col-span-2"><Textarea value={d.disabilities} onChange={txt('disabilities')} /></Field>
        <Field label="Current medications"><Textarea value={d.medicationsSummary} onChange={txt('medicationsSummary')} /></Field>
        <Field label="Mobility / accessibility needs"><Textarea value={d.mobilityNeeds} onChange={txt('mobilityNeeds')} placeholder="Walker, wheelchair, first-floor room…" /></Field>
        <Field label="Primary physician" className="sm:col-span-2"><Input value={d.physician} onChange={txt('physician')} /></Field>
      </Section>

      <Section n={6} title="Documents (optional)">
        <div className="sm:col-span-2 space-y-3">
          <p className="text-xs text-slate-500">Photo ID, referral notes, hospital discharge sheet, medication list.</p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Document type:</span>
            <Select value={docCat} onChange={(e) => setDocCat(e.target.value as DocumentCategory)} className="w-auto">
              {Object.entries(DOC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </div>
          <FileDrop compact onFiles={(files, errs) => {
            errs.forEach((m) => toast(m, 'error'))
            set('attachments', [...(d.attachments ?? []), ...files.map((f) => ({ ...f, category: docCat }))])
          }} />
          <AttachmentList files={d.attachments ?? []} onRemove={(id) => set('attachments', d.attachments?.filter((a) => a.id !== id))} tag={(f) => DOC_CATEGORIES[f.category]} />
        </div>
      </Section>

      <Section n={7} title="Consent & signature">
        <div className="sm:col-span-2 space-y-3" data-error={!!errors.consent || !!errors.signature}>
          <Checkbox
            checked={d.backgroundConsent}
            onChange={(v) => set('backgroundConsent', v)}
            label="I certify the information above is true and complete, and I authorize AHA! to verify references and income for the purpose of this application."
          />
          {errors.consent && <p className="text-xs text-red-600">{errors.consent}</p>}
          <Field label="Signature — type full legal name" required={publicMode} error={errors.signature}>
            <Input value={d.applicantSignature} onChange={txt('applicantSignature')} className="font-serif italic" placeholder="Jane Q. Applicant" />
          </Field>
        </div>
      </Section>

      <div className="flex justify-end">
        <Button type="submit" icon={Send} className="w-full sm:w-auto">{submitLabel}</Button>
      </div>
    </form>
  )
}
