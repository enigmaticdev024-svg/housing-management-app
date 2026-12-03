import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FileSpreadsheet, LayoutGrid, Plus, Table2, Users } from 'lucide-react'
import { useDB } from '../../store/store'
import { age, fmtDate, fullName, money } from '../../lib/format'
import { balanceFor, bedLabel, hasSignedCurrentRules } from '../../lib/selectors'
import { exportExcel } from '../../lib/exportExcel'
import { residentRows } from '../../lib/exports'
import { Avatar, Badge, Button, Card, EmptyState, PageHeader, SearchInput, Select, cx } from '../../components/ui'
import { DataTable } from '../../components/ui/DataTable'
import { ResidentForm } from './ResidentForm'

export default function ResidentList() {
  const db = useDB()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'active' | 'archived' | 'all'>('active')
  const [funding, setFunding] = useState('')
  const [flag, setFlag] = useState<'' | 'balance' | 'unsigned' | 'nobed'>('')
  const [view, setView] = useState<'table' | 'cards'>(() => (window.innerWidth < 768 ? 'cards' : 'table'))
  const [adding, setAdding] = useState(false)

  const rows = db.residents
    .filter((r) => r.locationId === db.settings.activeLocationId)
    .filter((r) => status === 'all' || r.status === status)
    .filter((r) => !funding || r.fundingSource === funding)
    .filter((r) => {
      if (flag === 'balance') return balanceFor(db, r.id) > 0.005
      if (flag === 'unsigned') return r.status === 'active' && !hasSignedCurrentRules(db, r.id)
      if (flag === 'nobed') return r.status === 'active' && !r.bedId
      return true
    })
    .filter((r) => {
      const s = q.trim().toLowerCase()
      return !s || [fullName(r), r.preferredName, r.phone, r.responsibleParty.name, r.diagnoses, bedLabel(db, r.bedId)].some((x) => x?.toLowerCase().includes(s))
    })

  return (
    <div>
      <PageHeader
        title="Residents"
        subtitle={`${db.residents.filter((r) => r.status === 'active').length} active · ${db.residents.filter((r) => r.status === 'archived').length} archived`}
        actions={
          <>
            <Button variant="secondary" icon={FileSpreadsheet} onClick={() => exportExcel('residents', [{ name: 'Residents', rows: residentRows(db, rows) }])}>Export Excel</Button>
            <Button icon={Plus} onClick={() => setAdding(true)}>Add resident</Button>
          </>
        }
      />

      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search name, phone, bed, diagnosis…" className="w-full sm:w-72" />
          <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="w-auto">
            <option value="active">Active</option><option value="archived">Archived</option><option value="all">All statuses</option>
          </Select>
          <Select value={funding} onChange={(e) => setFunding(e.target.value)} className="w-auto">
            <option value="">All funding sources</option>
            {db.settings.fundingSources.map((f) => <option key={f}>{f}</option>)}
          </Select>
          <Select value={flag} onChange={(e) => setFlag(e.target.value as typeof flag)} className="w-auto">
            <option value="">No flag filter</option><option value="balance">Has balance due</option><option value="unsigned">House rules unsigned</option><option value="nobed">No bed assigned</option>
          </Select>
          <div className="ml-auto flex rounded-lg border border-slate-200 p-0.5">
            {(['table', 'cards'] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} className={cx('rounded-md p-1.5', view === v ? 'bg-slate-100 text-slate-900' : 'text-slate-400')} aria-label={`${v} view`}>
                {v === 'table' ? <Table2 className="size-4" /> : <LayoutGrid className="size-4" />}
              </button>
            ))}
          </div>
        </div>

        {!rows.length ? (
          <EmptyState icon={Users} title="No residents match" action={<Button variant="secondary" onClick={() => { setQ(''); setFunding(''); setFlag(''); setStatus('active') }}>Clear filters</Button>} />
        ) : view === 'table' ? (
          <DataTable
            rows={rows}
            onRowClick={(r) => nav(`/residents/${r.id}`)}
            initialSort={{ key: 'name', dir: 'asc' }}
            columns={[
              { key: 'name', header: 'Resident', sortValue: (r) => r.lastName, render: (r) => (
                <div className="flex items-center gap-3">
                  <Avatar name={fullName(r)} photo={r.photo} size="sm" />
                  <div>
                    <p className="font-medium text-slate-900">{fullName(r)}{r.preferredName && <span className="font-normal text-slate-500"> “{r.preferredName}”</span>}</p>
                    <p className="text-xs text-slate-500">{age(r.dob)} yrs · {r.gender}</p>
                  </div>
                </div>
              ) },
              { key: 'bed', header: 'Bed', sortValue: (r) => bedLabel(db, r.bedId), render: (r) => (r.status === 'archived' ? <Badge>Archived</Badge> : r.bedId ? bedLabel(db, r.bedId) : <Badge color="amber">Unassigned</Badge>) },
              { key: 'funding', header: 'Funding', hideBelow: 'md', sortValue: (r) => r.fundingSource, render: (r) => r.fundingSource },
              { key: 'movein', header: 'Move-in', hideBelow: 'lg', sortValue: (r) => r.moveInDate, render: (r) => fmtDate(r.moveInDate) },
              { key: 'rules', header: 'Rules', hideBelow: 'lg', render: (r) => (hasSignedCurrentRules(db, r.id) ? <Badge color="green">Signed</Badge> : <Badge color="amber">Unsigned</Badge>) },
              { key: 'balance', header: 'Balance', className: 'text-right', sortValue: (r) => balanceFor(db, r.id), render: (r) => {
                const b = balanceFor(db, r.id)
                return <span className={cx('font-medium', b > 0.005 ? 'text-red-600' : b < -0.005 ? 'text-emerald-600' : 'text-slate-500')}>{money(b)}</span>
              } },
            ]}
          />
        ) : (
          <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((r) => {
              const b = balanceFor(db, r.id)
              return (
                <Link key={r.id} to={`/residents/${r.id}`} className="flex gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-brand-300 hover:shadow-sm">
                  <Avatar name={fullName(r)} photo={r.photo} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">{fullName(r)}</p>
                    <p className="text-xs text-slate-500">{r.status === 'archived' ? `Moved out ${fmtDate(r.moveOutDate)}` : bedLabel(db, r.bedId)}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {r.fundingSource && <Badge>{r.fundingSource}</Badge>}
                      {b > 0.005 && <Badge color="red">Owes {money(b)}</Badge>}
                      {r.status === 'active' && !hasSignedCurrentRules(db, r.id) && <Badge color="amber">Rules unsigned</Badge>}
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </Card>

      {adding && <ResidentForm onClose={() => setAdding(false)} onSaved={(id) => nav(`/residents/${id}`)} />}
    </div>
  )
}
