import { useState } from 'react'
import { Building2, Code2, Copy, Database, Download, Lock, Mail, MessageSquare, Plus, RotateCcw, X } from 'lucide-react'
import type { Settings as SettingsT } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fmtDateTime } from '../../lib/format'
import { Badge, Button, Card, Checkbox, Field, Input, PageHeader, Select, Tabs } from '../../components/ui'
import { useConfirm } from '../../components/ui/Modal'
import { DataTable } from '../../components/ui/DataTable'

type Tab = 'general' | 'lists' | 'reminders' | 'website' | 'data'

export default function Settings() {
  const [tab, setTab] = useState<Tab>('general')
  return (
    <div>
      <PageHeader title="Settings" subtitle="Organization, lists, reminders, website integration and demo data." />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { id: 'general', label: 'General' },
        { id: 'lists', label: 'Lists & categories' },
        { id: 'reminders', label: 'Reminders' },
        { id: 'website', label: 'Website' },
        { id: 'data', label: 'Data & security' },
      ]} />
      {tab === 'general' && <General />}
      {tab === 'lists' && <Lists />}
      {tab === 'reminders' && <Reminders />}
      {tab === 'website' && <Website />}
      {tab === 'data' && <DataTab />}
    </div>
  )
}

function General() {
  const { db, setSettings, update } = useStore()
  const toast = useToast()
  const [s, setS] = useState(db.settings)
  const loc = db.locations.find((l) => l.id === db.settings.activeLocationId)!
  const [l, setL] = useState(loc)
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Organization & admin" actions={<Button size="sm" onClick={() => { setSettings({ orgName: s.orgName, website: s.website, adminName: s.adminName, adminEmail: s.adminEmail, adminPhone: s.adminPhone }); toast('Saved') }}>Save</Button>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organization name" className="sm:col-span-2"><Input value={s.orgName} onChange={(e) => setS({ ...s, orgName: e.target.value })} /></Field>
          <Field label="Website"><Input value={s.website} onChange={(e) => setS({ ...s, website: e.target.value })} /></Field>
          <Field label="Admin display name"><Input value={s.adminName} onChange={(e) => setS({ ...s, adminName: e.target.value })} /></Field>
          <Field label="Admin email (reminders)"><Input value={s.adminEmail} onChange={(e) => setS({ ...s, adminEmail: e.target.value })} /></Field>
          <Field label="Admin mobile (text reminders)"><Input value={s.adminPhone} onChange={(e) => setS({ ...s, adminPhone: e.target.value })} /></Field>
        </div>
      </Card>
      <Card title="Location" actions={<Button size="sm" onClick={() => { update('locations', l.id, l); toast('Location saved') }}>Save</Button>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Home name"><Input value={l.name} onChange={(e) => setL({ ...l, name: e.target.value })} /></Field>
          <Field label="Phone"><Input value={l.phone} onChange={(e) => setL({ ...l, phone: e.target.value })} /></Field>
          <Field label="Address" className="sm:col-span-2"><Input value={l.address} onChange={(e) => setL({ ...l, address: e.target.value })} /></Field>
          <Field label="Division"><Input value={db.divisions.find((d) => d.id === l.divisionId)?.name ?? ''} disabled /></Field>
          <Field label="Licensed capacity"><Input type="number" value={l.capacity} onChange={(e) => setL({ ...l, capacity: Number(e.target.value) })} /></Field>
        </div>
        <div className="mt-4 flex items-start gap-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <Building2 className="mt-0.5 size-4 shrink-0 text-slate-400" />
          <p>Every record (rooms, residents, incidents, transactions…) is tagged with its location and division, so adding a second home, Personal Care Home, Assisted Living or DME division later is a configuration change — not a rebuild.</p>
        </div>
      </Card>
    </div>
  )
}

function ListEditor({ label, k, hint }: { label: string; k: keyof Pick<SettingsT, 'fundingSources' | 'expenseCategories' | 'incomeCategories' | 'incidentTypes' | 'moveOutChecklist'>; hint?: string }) {
  const { db, setSettings } = useStore()
  const [v, setV] = useState('')
  const list = db.settings[k]
  const add = () => {
    const t = v.trim()
    if (!t || list.includes(t)) return
    setSettings({ [k]: [...list, t] })
    setV('')
  }
  return (
    <Card title={label}>
      {hint && <p className="-mt-1 mb-3 text-xs text-slate-500">{hint}</p>}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {list.map((x) => (
          <span key={x} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1.5 text-sm text-slate-700">
            {x}
            <button onClick={() => setSettings({ [k]: list.filter((y) => y !== x) })} className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-red-600" aria-label={`Remove ${x}`}><X className="size-3.5" /></button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <Input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="Add…" />
        <Button variant="secondary" icon={Plus} onClick={add}>Add</Button>
      </div>
    </Card>
  )
}

function Lists() {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <ListEditor label="Expense categories" k="expenseCategories" hint="Used in Accounting. “Payroll” and “Resident Expenses” have special behavior — keep them." />
      <ListEditor label="Other income categories" k="incomeCategories" hint="Resident payments are tracked automatically." />
      <ListEditor label="Funding sources" k="fundingSources" />
      <ListEditor label="Incident types" k="incidentTypes" />
      <ListEditor label="Move-out checklist" k="moveOutChecklist" />
    </div>
  )
}

function Reminders() {
  const { db, setSettings } = useStore()
  const toast = useToast()
  const r = db.settings.reminderDefaults
  const set = (patch: Partial<typeof r>) => setSettings({ reminderDefaults: { ...r, ...patch } })
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Default reminder channels">
          <div className="space-y-3">
            <Checkbox checked={r.inApp} onChange={(v) => set({ inApp: v })} label="In-app (bell + dashboard) — free" />
            <Checkbox checked={r.sms} onChange={(v) => set({ sms: v })} label="Text message (SMS)" />
            <Checkbox checked={r.email} onChange={(v) => set({ email: v })} label="Email" />
            <div className="grid grid-cols-2 gap-3 pt-2">
              <Field label="Appointment reminder lead">
                <Select value={r.leadHours} onChange={(e) => set({ leadHours: Number(e.target.value) })}>{[2, 24, 48, 72].map((h) => <option key={h} value={h}>{h} hours before</option>)}</Select>
              </Field>
              <Field label="Medication “due” window">
                <Select value={r.medLeadMinutes} onChange={(e) => set({ medLeadMinutes: Number(e.target.value) })}>{[15, 30, 60].map((m) => <option key={m} value={m}>{m} min before</option>)}</Select>
              </Field>
            </div>
          </div>
        </Card>
        <Card title="How reminders work in production">
          <ul className="space-y-2 text-sm text-slate-600">
            <li className="flex gap-2"><Badge color="teal">In-app</Badge> Shown on the dashboard and bell — no cost.</li>
            <li className="flex gap-2"><MessageSquare className="size-4 shrink-0 text-slate-400" /> Texts via a HIPAA-eligible SMS provider (e.g. Twilio) — roughly $0.01 per message.</li>
            <li className="flex gap-2"><Mail className="size-4 shrink-0 text-slate-400" /> Email via a transactional email service — free tier usually covers a single home.</li>
            <li className="text-xs text-slate-500">In this prototype, text/email are simulated and recorded in the log below.</li>
          </ul>
          {db.settings.dismissedReminders.length > 0 && (
            <Button size="sm" variant="secondary" className="mt-4" onClick={() => { setSettings({ dismissedReminders: [] }); toast('Dismissed reminders restored') }}>Restore {db.settings.dismissedReminders.length} dismissed reminder(s)</Button>
          )}
        </Card>
      </div>
      <Card title={`Reminder log (${db.reminderLogs.length})`} padded={false}>
        <DataTable
          rows={db.reminderLogs}
          dense
          initialSort={{ key: 'at', dir: 'desc' }}
          empty={<p className="p-6 text-center text-sm text-slate-500">No text or email reminders sent yet. Use the 💬 / ✉️ buttons on any reminder.</p>}
          columns={[
            { key: 'at', header: 'Sent', sortValue: (l) => l.sentAt, render: (l) => fmtDateTime(l.sentAt) },
            { key: 'ch', header: 'Channel', render: (l) => <Badge color={l.channel === 'sms' ? 'violet' : 'blue'}>{l.channel === 'sms' ? 'Text' : 'Email'}</Badge> },
            { key: 'to', header: 'To', render: (l) => l.to },
            { key: 'msg', header: 'Message', hideBelow: 'md', render: (l) => <span className="text-xs">{l.message}</span> },
          ]}
        />
      </Card>
    </div>
  )
}

function Website() {
  const toast = useToast()
  const url = `${window.location.origin}/apply`
  const snippets = [
    { title: 'Button link', desc: 'Add an “Apply now” button to any page on ahasinc.org.', code: `<a href="${url}" style="background:#0d9488;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Apply for housing</a>` },
    { title: 'Embedded form', desc: 'Show the application form directly inside a page.', code: `<iframe src="${url}" title="AHA! Housing Application" style="width:100%;min-height:1400px;border:0"></iframe>` },
    { title: 'Staff app link', desc: 'Link for the owner to open the app from the website (login required).', code: `<a href="${window.location.origin}/login">Staff login</a>` },
  ]
  return (
    <div className="space-y-5">
      <Card>
        <p className="text-sm text-slate-600">Public application page (no login): <a href="/apply" target="_blank" rel="noreferrer" className="font-mono text-brand-700 underline">{url}</a></p>
        <p className="mt-1 text-xs text-slate-500">On iPad/iPhone, open the app in Safari and choose <b>Share → Add to Home Screen</b> for an app-like icon.</p>
      </Card>
      {snippets.map((s) => (
        <Card key={s.title} title={<span className="flex items-center gap-2"><Code2 className="size-4 text-slate-400" />{s.title}</span>} actions={<Button size="sm" variant="secondary" icon={Copy} onClick={() => { navigator.clipboard?.writeText(s.code); toast('Copied') }}>Copy</Button>}>
          <p className="mb-2 text-xs text-slate-500">{s.desc}</p>
          <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{s.code}</pre>
        </Card>
      ))}
    </div>
  )
}

function DataTab() {
  const { db, resetDemo } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const bytes = new Blob([JSON.stringify(db)]).size
  const backup = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }))
    a.download = `aha-demo-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Demo data">
        <p className="text-sm text-slate-600">Everything you enter is saved in this browser only (about <b>{(bytes / 1024).toFixed(0)} KB</b> of ~5 MB used).</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" icon={Download} onClick={backup}>Download JSON backup</Button>
          <Button variant="danger" icon={RotateCcw} onClick={async () => {
            if (await confirm({ title: 'Reset demo data?', message: 'All changes are erased and the sample residents, rooms and transactions are restored.', danger: true, confirmLabel: 'Reset' })) { resetDemo(); toast('Demo data reset') }
          }}>Reset demo data</Button>
        </div>
      </Card>
      <Card title={<span className="flex items-center gap-2"><Lock className="size-4 text-slate-400" /> Security & HIPAA readiness</span>}>
        <ul className="space-y-2 text-sm text-slate-600">
          <li className="flex gap-2"><Database className="size-4 shrink-0 text-slate-400" /> Data model already separates locations, divisions and staff for role-based access later.</li>
          <li>• Production build: hosted on a HIPAA-eligible platform with a signed BAA, encrypted at rest and in transit.</li>
          <li>• Secure login with MFA, automatic session timeout, and an audit log of who viewed/changed records.</li>
          <li>• Files stored in private, encrypted storage — not in the browser.</li>
          <li>• Payments handled entirely by the processor (card data never touches AHA! systems).</li>
        </ul>
        <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">This prototype is for demonstration with sample data only — do not enter real resident information.</p>
      </Card>
    </div>
  )
}
