import { useRef, useState } from 'react'
import { PenLine } from 'lucide-react'
import type { Resident, Signature } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fmtDate, fmtDateTime, fullName, uid } from '../../lib/format'
import { currentRules } from '../../lib/selectors'
import { signedRulesPdf } from '../../lib/pdf'
import { Button, Checkbox, Field, Input, Select } from '../../components/ui'
import { Modal } from '../../components/ui/Modal'
import { SignaturePad, type SignaturePadHandle } from '../../components/ui/SignaturePad'

/** Hand the iPad to the resident: read the rules, sign with a finger. */
export function SignRulesModal({ resident, onClose }: { resident: Resident; onClose: () => void }) {
  const { db, insert } = useStore()
  const toast = useToast()
  const rules = currentRules(db)!
  const pad = useRef<SignaturePadHandle>(null)
  const [name, setName] = useState(fullName(resident))
  const [role, setRole] = useState<Signature['signerRole']>('resident')
  const [witness, setWitness] = useState(db.settings.adminName)
  const [agree, setAgree] = useState(false)
  const [empty, setEmpty] = useState(true)
  const [error, setError] = useState('')

  const save = () => {
    if (!name.trim()) return setError('Enter the signer’s name.')
    if (!agree) return setError('Please check the acknowledgement box.')
    if (!pad.current || pad.current.isEmpty()) return setError('Please sign in the box.')
    const sig: Signature = {
      id: uid('sig'), residentId: resident.id, rulesVersionId: rules.id, signerName: name.trim(), signerRole: role,
      signatureDataUrl: pad.current.toDataURL(), signedAt: new Date().toISOString(), witness: witness.trim(),
    }
    insert('signatures', sig)
    toast('House rules signed — downloading signed copy')
    signedRulesPdf({ ...db, signatures: [sig, ...db.signatures] }, sig)
    onClose()
  }

  return (
    <Modal open onClose={onClose} size="lg" title={`Sign house rules — ${fullName(resident)}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={PenLine} onClick={save} disabled={empty || !agree}>Sign & save</Button></>}>
      <div className="space-y-4">
        <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-4">
          <p className="mb-1 font-semibold text-slate-900">{rules.title}</p>
          <p className="mb-3 text-xs text-slate-500">Version {rules.version} · Effective {fmtDate(rules.effectiveDate)}</p>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{rules.body}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Signer name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Signing as">
            <Select value={role} onChange={(e) => setRole(e.target.value as Signature['signerRole'])}>
              <option value="resident">Resident</option><option value="guardian">Legal guardian</option><option value="representative">Authorized representative</option>
            </Select>
          </Field>
          <Field label="Witness (staff)"><Input value={witness} onChange={(e) => setWitness(e.target.value)} /></Field>
        </div>
        <Checkbox checked={agree} onChange={setAgree} label={<>I have read, understand and agree to follow the {rules.title}{role !== 'resident' && ` on behalf of ${fullName(resident)}`}.</>} />
        <SignaturePad ref={pad} onChange={setEmpty} />
        <p className="text-xs text-slate-500">Will be dated {fmtDateTime(new Date())}. A signed PDF copy downloads automatically and stays available on the resident’s profile.</p>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  )
}
