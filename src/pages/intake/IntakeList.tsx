import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClipboardList, ExternalLink, Globe, Link2, Plus } from 'lucide-react'
import type { Application, ApplicationStatus } from '../../types'
import { useDB } from '../../store/store'
import { useToast } from '../../store/toast'
import { age, fmtDate } from '../../lib/format'
import { Badge, Button, Card, EmptyState, PageHeader, SearchInput, Tabs, type BadgeColor } from '../../components/ui'
import { DataTable } from '../../components/ui/DataTable'

export const APP_STATUS: Record<ApplicationStatus, { label: string; color: BadgeColor }> = {
  new: { label: 'New', color: 'blue' },
  reviewing: { label: 'Reviewing', color: 'amber' },
  approved: { label: 'Approved', color: 'green' },
  denied: { label: 'Denied', color: 'red' },
  admitted: { label: 'Admitted', color: 'teal' },
}

type Filter = 'open' | 'admitted' | 'denied' | 'all'

export default function IntakeList() {
  const db = useDB()
  const nav = useNavigate()
  const toast = useToast()
  const [tab, setTab] = useState<Filter>('open')
  const [q, setQ] = useState('')
  const apps = db.applications.filter((a) => a.locationId === db.settings.activeLocationId)
  const match = (a: Application) => {
    if (tab === 'open' && !['new', 'reviewing', 'approved'].includes(a.status)) return false
    if (tab === 'admitted' && a.status !== 'admitted') return false
    if (tab === 'denied' && a.status !== 'denied') return false
    const s = q.toLowerCase()
    return !s || `${a.firstName} ${a.lastName} ${a.referralSource} ${a.phone}`.toLowerCase().includes(s)
  }
  const rows = apps.filter(match)
  const publicUrl = `${window.location.origin}/apply`

  return (
    <div>
      <PageHeader
        title="Intake & Applications"
        subtitle="Applications submitted from the website and intakes completed by staff."
        actions={<Button icon={Plus} to="/intake/new">New intake</Button>}
      />

      <Card className="mb-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg bg-brand-50 p-2 text-brand-700"><Globe className="size-5" /></div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800">Public application form</p>
            <p className="truncate text-xs text-slate-500">Link this from ahasinc.org — applicants don't need an account: <span className="font-mono">{publicUrl}</span></p>
          </div>
          <Button variant="secondary" size="sm" icon={Link2} onClick={() => { navigator.clipboard?.writeText(publicUrl); toast('Link copied') }}>Copy link</Button>
          <a href="/apply" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50">
            <ExternalLink className="size-3.5" /> Open form
          </a>
        </div>
      </Card>

      <Tabs<Filter>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'open', label: 'In progress', count: apps.filter((a) => ['new', 'reviewing', 'approved'].includes(a.status)).length },
          { id: 'admitted', label: 'Admitted', count: apps.filter((a) => a.status === 'admitted').length },
          { id: 'denied', label: 'Denied', count: apps.filter((a) => a.status === 'denied').length },
          { id: 'all', label: 'All', count: apps.length },
        ]}
      />
      <Card padded={false}>
        <div className="border-b border-slate-100 p-3"><SearchInput value={q} onChange={setQ} placeholder="Search by name, phone, referral source…" className="max-w-sm" /></div>
        <DataTable
          rows={rows}
          onRowClick={(a) => nav(`/intake/${a.id}`)}
          initialSort={{ key: 'submitted', dir: 'desc' }}
          empty={<EmptyState icon={ClipboardList} title="No applications here">New website applications will appear automatically.</EmptyState>}
          columns={[
            { key: 'name', header: 'Applicant', sortValue: (a) => a.lastName, render: (a) => (
              <div>
                <p className="font-medium text-slate-900">{a.firstName} {a.lastName}</p>
                <p className="text-xs text-slate-500">{age(a.dob) ?? '—'} yrs · {a.phone || a.email}</p>
              </div>
            ) },
            { key: 'status', header: 'Status', sortValue: (a) => a.status, render: (a) => <Badge color={APP_STATUS[a.status].color}>{APP_STATUS[a.status].label}</Badge> },
            { key: 'source', header: 'Source', hideBelow: 'md', render: (a) => (a.source === 'website' ? 'Website' : 'Staff intake') },
            { key: 'funding', header: 'Funding', hideBelow: 'lg', render: (a) => a.fundingSource || '—' },
            { key: 'movein', header: 'Desired move-in', hideBelow: 'md', sortValue: (a) => a.desiredMoveIn, render: (a) => fmtDate(a.desiredMoveIn) },
            { key: 'submitted', header: 'Submitted', sortValue: (a) => a.submittedAt, render: (a) => fmtDate(a.submittedAt) },
          ]}
        />
      </Card>
    </div>
  )
}
