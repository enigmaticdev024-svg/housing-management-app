import { useState } from 'react'
import { Camera, Save } from 'lucide-react'
import type { Contact, Resident } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { uid, ymd } from '../../lib/format'
import { Avatar, Button, Field, Input, Select, Textarea } from '../../components/ui'
import { Modal } from '../../components/ui/Modal'
import { readFile } from '../../components/ui/FileUpload'
import { BedPicker } from '../../components/BedPicker'

const blankContact = (): Contact => ({ name: '', relation: '', phone: '', email: '' })

export function ResidentForm({ resident, onClose, onSaved }: { resident?: Resident; onClose: () => void; onSaved?: (id: string) => void }) {
  const { db, insert, update } = useStore()
  const toast = useToast()
  const [r, setR] = useState<Resident>(
    () =>
      resident ?? {
        id: uid('res'), locationId: db.settings.activeLocationId, status: 'active', firstName: '', lastName: '', preferredName: '', dob: '', gender: '',
        phone: '', email: '', moveInDate: ymd(), emergencyContact: blankContact(), responsibleParty: blankContact(), physician: { name: '', phone: '' },
        fundingSource: '', monthlyRent: 800, allergies: '', diagnoses: '', notes: '',
      },
  )
  const [err, setErr] = useState('')
  const set = <K extends keyof Resident>(k: K, v: Resident[K]) => setR((x) => ({ ...x, [k]: v }))
  const txt = (k: keyof Resident) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, e.target.value as never)
  const contact = (k: 'emergencyContact' | 'responsibleParty', f: keyof Contact) => (e: React.ChangeEvent<HTMLInputElement>) => set(k, { ...r[k], [f]: e.target.value })

  const save = () => {
    if (!r.firstName.trim() || !r.lastName.trim()) return setErr('First and last name are required.')
    const final = { ...r, responsibleParty: r.responsibleParty.name ? r.responsibleParty : { name: `${r.firstName} ${r.lastName}`, relation: 'Self', phone: r.phone, email: r.email } }
    if (resident) update('residents', r.id, final)
    else insert('residents', final)
    toast(resident ? 'Resident updated' : 'Resident added')
    onSaved?.(r.id)
    onClose()
  }

  const photo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    try { set('photo', (await readFile(f)).dataUrl) } catch (x) { toast((x as Error).message, 'error') }
  }

  return (
    <Modal open onClose={onClose} size="lg" title={resident ? 'Edit resident' : 'Add resident'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={Save} onClick={save}>Save</Button></>}>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Avatar name={`${r.firstName || '?'} ${r.lastName}`} photo={r.photo} size="lg" />
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
            <Camera className="size-4" /> {r.photo ? 'Change photo' : 'Add photo'}
            <input type="file" accept="image/*" className="hidden" onChange={photo} />
          </label>
          {r.photo && <button className="text-xs text-slate-500 hover:text-red-600" onClick={() => set('photo', undefined)}>Remove</button>}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="First name" required><Input value={r.firstName} onChange={txt('firstName')} /></Field>
          <Field label="Last name" required><Input value={r.lastName} onChange={txt('lastName')} /></Field>
          <Field label="Preferred name"><Input value={r.preferredName} onChange={txt('preferredName')} /></Field>
          <Field label="Date of birth"><Input type="date" value={r.dob} onChange={txt('dob')} /></Field>
          <Field label="Gender">
            <Select value={r.gender} onChange={txt('gender')}><option value="">—</option><option>Female</option><option>Male</option><option>Non-binary</option><option>Prefer not to say</option></Select>
          </Field>
          <Field label="Phone"><Input type="tel" value={r.phone} onChange={txt('phone')} /></Field>
          <Field label="Email" className="sm:col-span-2"><Input type="email" value={r.email} onChange={txt('email')} /></Field>
          <Field label="Move-in date"><Input type="date" value={r.moveInDate} onChange={txt('moveInDate')} /></Field>
        </div>

        {!resident && (
          <Field label="Bed"><BedPicker value={r.bedId} onChange={(b) => { set('bedId', b); const bed = db.beds.find((x) => x.id === b); if (bed) set('monthlyRent', bed.monthlyRate) }} /></Field>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Funding source">
            <Select value={r.fundingSource} onChange={txt('fundingSource')}><option value="">—</option>{db.settings.fundingSources.map((f) => <option key={f}>{f}</option>)}</Select>
          </Field>
          <Field label="Monthly rent ($)"><Input type="number" min={0} value={r.monthlyRent} onChange={(e) => set('monthlyRent', Number(e.target.value))} /></Field>
        </div>

        {(['emergencyContact', 'responsibleParty'] as const).map((k) => (
          <div key={k}>
            <p className="mb-2 text-sm font-semibold text-slate-700">{k === 'emergencyContact' ? 'Emergency contact' : 'Responsible party (billing)'}</p>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Name"><Input value={r[k].name} onChange={contact(k, 'name')} /></Field>
              <Field label="Relationship"><Input value={r[k].relation} onChange={contact(k, 'relation')} /></Field>
              <Field label="Phone"><Input value={r[k].phone} onChange={contact(k, 'phone')} /></Field>
              <Field label="Email"><Input value={r[k].email} onChange={contact(k, 'email')} /></Field>
            </div>
          </div>
        ))}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Primary physician"><Input value={r.physician.name} onChange={(e) => set('physician', { ...r.physician, name: e.target.value })} /></Field>
          <Field label="Physician phone"><Input value={r.physician.phone} onChange={(e) => set('physician', { ...r.physician, phone: e.target.value })} /></Field>
          <Field label="Allergies"><Input value={r.allergies} onChange={txt('allergies')} /></Field>
          <Field label="Diagnoses / conditions"><Input value={r.diagnoses} onChange={txt('diagnoses')} /></Field>
          <Field label="Notes" className="sm:col-span-2"><Textarea value={r.notes} onChange={txt('notes')} /></Field>
        </div>
        {err && <p className="text-sm text-red-600">{err}</p>}
      </div>
    </Modal>
  )
}
