import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, FileSignature, History, Pencil, PenLine } from 'lucide-react'
import type { Resident } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fmtDate, fmtDateTime, fullName, uid, ymd } from '../../lib/format'
import { activeResidents, currentRules } from '../../lib/selectors'
import { signedRulesPdf } from '../../lib/pdf'
import { Avatar, Badge, Button, Card, Field, Input, PageHeader, Textarea } from '../../components/ui'
import { Modal } from '../../components/ui/Modal'
import { SignRulesModal } from './SignRulesModal'

export default function HouseRules() {
  const { db, insert } = useStore()
  const toast = useToast()
  const rules = currentRules(db)!
  const [signFor, setSignFor] = useState<Resident | null>(null)
  const [editing, setEditing] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const residents = activeResidents(db)
  const latestSig = (rid: string) => db.signatures.filter((s) => s.residentId === rid && s.rulesVersionId === rules.id).sort((a, b) => b.signedAt.localeCompare(a.signedAt))[0]
  const signedCount = residents.filter((r) => latestSig(r.id)).length

  return (
    <div>
      <PageHeader
        title="House Rules"
        subtitle={`${signedCount} of ${residents.length} active residents have signed version ${rules.version}.`}
        actions={
          <>
            <Button variant="secondary" icon={History} onClick={() => setShowHistory(true)}>Versions</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Edit rules</Button>
          </>
        }
      />
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3" title={<>{rules.title} <Badge color="teal" className="ml-1">v{rules.version}</Badge></>} actions={<span className="text-xs text-slate-500">Effective {fmtDate(rules.effectiveDate)}</span>}>
          <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{rules.body}</div>
        </Card>
        <Card className="lg:col-span-2" title="Signature status" padded={false}>
          <ul className="divide-y divide-slate-100">
            {residents.map((r) => {
              const s = latestSig(r.id)
              return (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar name={fullName(r)} photo={r.photo} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/residents/${r.id}?tab=rules`} className="text-sm font-medium text-slate-800 hover:text-brand-700">{fullName(r)}</Link>
                    <p className="text-xs text-slate-500">{s ? `Signed ${fmtDateTime(s.signedAt)}` : 'Not signed'}</p>
                  </div>
                  {s ? (
                    <Button size="sm" variant="secondary" icon={Download} onClick={() => signedRulesPdf(db, s)}>PDF</Button>
                  ) : (
                    <Button size="sm" icon={PenLine} onClick={() => setSignFor(r)}>Sign</Button>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      {signFor && <SignRulesModal resident={signFor} onClose={() => setSignFor(null)} />}
      {editing && (
        <EditRulesModal
          onClose={() => setEditing(false)}
          onSave={(title, body, effectiveDate) => {
            insert('houseRules', { id: uid('rules'), locationId: db.settings.activeLocationId, version: rules.version + 1, title, body, effectiveDate })
            toast(`Version ${rules.version + 1} published — residents will need to re-sign`)
            setEditing(false)
          }}
          title={rules.title}
          body={rules.body}
        />
      )}
      <Modal open={showHistory} onClose={() => setShowHistory(false)} title="Rule versions" size="md">
        <ul className="divide-y divide-slate-100">
          {[...db.houseRules].sort((a, b) => b.version - a.version).map((v) => (
            <li key={v.id} className="py-3">
              <p className="text-sm font-medium text-slate-800">Version {v.version} — {v.title} {v.id === rules.id && <Badge color="teal">Current</Badge>}</p>
              <p className="text-xs text-slate-500">Effective {fmtDate(v.effectiveDate)} · {db.signatures.filter((s) => s.rulesVersionId === v.id).length} signature(s)</p>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  )
}

function EditRulesModal({ title, body, onSave, onClose }: { title: string; body: string; onSave: (t: string, b: string, d: string) => void; onClose: () => void }) {
  const [t, setT] = useState(title)
  const [b, setB] = useState(body)
  const [d, setD] = useState(ymd())
  return (
    <Modal open onClose={onClose} size="lg" title="Edit house rules"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={FileSignature} disabled={!t.trim() || !b.trim() || (t === title && b === body)} onClick={() => onSave(t.trim(), b.trim(), d)}>Publish new version</Button></>}>
      <div className="space-y-4">
        <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Saving creates a new version. Existing signed copies are kept for the old version; residents will show as “needs signature” for the new one.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title"><Input value={t} onChange={(e) => setT(e.target.value)} /></Field>
          <Field label="Effective date"><Input type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field>
        </div>
        <Field label="Rules text"><Textarea value={b} onChange={(e) => setB(e.target.value)} className="min-h-[320px] font-mono text-xs" /></Field>
      </div>
    </Modal>
  )
}
