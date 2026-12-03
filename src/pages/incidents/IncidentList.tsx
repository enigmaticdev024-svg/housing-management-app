import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FileSpreadsheet, Paperclip, Plus, ShieldAlert } from 'lucide-react'
import type { IncidentSeverity } from '../../types'
import { useDB } from '../../store/store'
import { fmtDate, fmtDateTime, fullName } from '../../lib/format'
import { residentName } from '../../lib/selectors'
import { exportExcel } from '../../lib/exportExcel'
import { incidentRows } from '../../lib/exports'
import { inRange } from '../../lib/finance'
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, SearchInput, Select, type BadgeColor } from '../../components/ui'
import { DataTable } from '../../components/ui/DataTable'
import { IncidentForm } from './IncidentForm'

export const SEVERITY: Record<IncidentSeverity, { label: string; color: BadgeColor }> = {
  low: { label: 'Low', color: 'slate' },
  medium: { label: 'Medium', color: 'amber' },
  high: { label: 'High', color: 'red' },
}

export default function IncidentList() {
  const db = useDB()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState<{ residentId?: string } | null>(null)
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [sev, setSev] = useState<IncidentSeverity | ''>('')
  const [fu, setFu] = useState<'' | 'open' | 'closed' | 'none'>('')
  const [rid, setRid] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  useEffect(() => {
    if (params.get('new')) {
      setAdding({ residentId: params.get('resident') ?? undefined })
      setParams({}, { replace: true })
    }
  }, [params, setParams])

  const rows = db.incidents
    .filter((i) => i.locationId === db.settings.activeLocationId)
    .filter((i) => (!type || i.type === type) && (!sev || i.severity === sev) && (!rid || i.residentIds.includes(rid)) && inRange(i.occurredAt.slice(0, 10), from, to))
    .filter((i) => !fu || (fu === 'none' ? !i.followUpRequired : i.followUpRequired && i.followUpStatus === fu))
    .filter((i) => {
      const s = q.trim().toLowerCase()
      return !s || [i.description, i.actionTaken, i.place, i.otherPeople, ...i.residentIds.map((x) => residentName(db, x))].some((t) => t.toLowerCase().includes(s))
    })
  const openCount = db.incidents.filter((i) => i.followUpRequired && i.followUpStatus === 'open').length

  return (
    <div>
      <PageHeader
        title="Incident Reports"
        subtitle={`${db.incidents.length} on record · ${openCount} open follow-up${openCount === 1 ? '' : 's'}`}
        actions={
          <>
            <Button variant="secondary" icon={FileSpreadsheet} onClick={() => exportExcel('incidents', [{ name: 'Incidents', rows: incidentRows(db, rows) }])}>Export</Button>
            <Button icon={Plus} onClick={() => setAdding({})}>New report</Button>
          </>
        }
      />
      <Card padded={false}>
        <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 p-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search description, people, place…" className="w-full sm:w-64" />
          <Select value={type} onChange={(e) => setType(e.target.value)} className="w-auto"><option value="">All types</option>{db.settings.incidentTypes.map((t) => <option key={t}>{t}</option>)}</Select>
          <Select value={sev} onChange={(e) => setSev(e.target.value as IncidentSeverity | '')} className="w-auto"><option value="">Any severity</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select>
          <Select value={fu} onChange={(e) => setFu(e.target.value as typeof fu)} className="w-auto"><option value="">Any follow-up</option><option value="open">Follow-up open</option><option value="closed">Follow-up closed</option><option value="none">No follow-up</option></Select>
          <Select value={rid} onChange={(e) => setRid(e.target.value)} className="w-auto"><option value="">All residents</option>{db.residents.map((r) => <option key={r.id} value={r.id}>{fullName(r)}</option>)}</Select>
          <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
        <DataTable
          rows={rows}
          onRowClick={(i) => nav(`/incidents/${i.id}`)}
          initialSort={{ key: 'when', dir: 'desc' }}
          empty={<EmptyState icon={ShieldAlert} title="No incidents match" />}
          columns={[
            { key: 'when', header: 'Date', sortValue: (i) => i.occurredAt, render: (i) => <span className="whitespace-nowrap">{fmtDateTime(i.occurredAt)}</span> },
            { key: 'type', header: 'Incident', sortValue: (i) => i.type, render: (i) => (
              <div className="min-w-[12rem]">
                <p className="font-medium text-slate-900">{i.type} {i.attachments.length > 0 && <Paperclip className="inline size-3.5 text-slate-400" />}</p>
                <p className="line-clamp-1 text-xs text-slate-500">{i.description}</p>
              </div>
            ) },
            { key: 'people', header: 'Residents', hideBelow: 'md', render: (i) => i.residentIds.map((x) => residentName(db, x)).join(', ') || '—' },
            { key: 'sev', header: 'Severity', sortValue: (i) => ['low', 'medium', 'high'].indexOf(i.severity), render: (i) => <Badge color={SEVERITY[i.severity].color}>{SEVERITY[i.severity].label}</Badge> },
            { key: 'fu', header: 'Follow-up', hideBelow: 'sm', sortValue: (i) => i.followUpDue, render: (i) => i.followUpRequired ? <Badge color={i.followUpStatus === 'open' ? 'amber' : 'green'}>{i.followUpStatus === 'open' ? `Due ${fmtDate(i.followUpDue)}` : 'Closed'}</Badge> : <span className="text-xs text-slate-400">None</span> },
          ]}
        />
      </Card>
      {adding && <IncidentForm residentId={adding.residentId} onClose={() => setAdding(null)} onSaved={(id) => nav(`/incidents/${id}`)} />}
    </div>
  )
}
