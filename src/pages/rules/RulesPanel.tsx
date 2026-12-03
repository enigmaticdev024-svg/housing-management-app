import { useState } from 'react'
import { Download, FileSignature, PenLine } from 'lucide-react'
import type { Resident } from '../../types'
import { useDB } from '../../store/store'
import { fmtDateTime } from '../../lib/format'
import { currentRules } from '../../lib/selectors'
import { signedRulesPdf } from '../../lib/pdf'
import { Badge, Button, Card, EmptyState } from '../../components/ui'
import { SignRulesModal } from './SignRulesModal'

export function RulesPanel({ resident }: { resident: Resident }) {
  const db = useDB()
  const [signing, setSigning] = useState(false)
  const rules = currentRules(db)
  const sigs = db.signatures.filter((s) => s.residentId === resident.id).sort((a, b) => b.signedAt.localeCompare(a.signedAt))
  const signedCurrent = sigs.some((s) => s.rulesVersionId === rules?.id)

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <div className={`rounded-xl p-3 ${signedCurrent ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}><FileSignature className="size-6" /></div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900">{rules?.title} — version {rules?.version}</p>
            <p className="text-sm text-slate-500">{signedCurrent ? 'Signed for the current version.' : sigs.length ? 'Rules have changed since the last signature — a new signature is needed.' : 'Not signed yet.'}</p>
          </div>
          {resident.status === 'active' && <Button icon={PenLine} variant={signedCurrent ? 'secondary' : 'primary'} onClick={() => setSigning(true)}>{signedCurrent ? 'Sign again' : 'Sign now'}</Button>}
        </div>
      </Card>
      <Card title="Signed copies" padded={false}>
        {sigs.length ? (
          <ul className="divide-y divide-slate-100">
            {sigs.map((s) => {
              const v = db.houseRules.find((r) => r.id === s.rulesVersionId)
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <img src={s.signatureDataUrl} alt="Signature" className="h-10 w-28 rounded border border-slate-200 bg-white object-contain" />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-medium text-slate-800">{s.signerName} <span className="font-normal text-slate-500">({s.signerRole})</span></p>
                    <p className="text-xs text-slate-500">{fmtDateTime(s.signedAt)} · Version {v?.version}{s.witness && ` · Witness: ${s.witness}`}</p>
                  </div>
                  {s.rulesVersionId === rules?.id ? <Badge color="green">Current</Badge> : <Badge>Superseded</Badge>}
                  <Button size="sm" variant="secondary" icon={Download} onClick={() => signedRulesPdf(db, s)}>PDF</Button>
                </li>
              )
            })}
          </ul>
        ) : <EmptyState icon={FileSignature} title="No signatures on file" />}
      </Card>
      {signing && <SignRulesModal resident={resident} onClose={() => setSigning(false)} />}
    </div>
  )
}
