import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { format, isAfter, parseISO } from 'date-fns'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BedDouble, CalendarClock, ClipboardList, HandCoins, Pill, Plus, ShieldAlert, Users } from 'lucide-react'
import { useDB } from '../store/store'
import { activeResidents, balanceFor, bedState, computeReminders, dosesForDay, hasSignedCurrentRules, locationBeds, occupancy, residentName } from '../lib/selectors'
import { monthlySummary } from '../lib/finance'
import { fmtDateTime, fullName, money, sum } from '../lib/format'
import { Badge, Button, Card, EmptyState, Stat, cx } from '../components/ui'
import { ReminderRow, useNow } from '../components/layout/NotificationBell'

export default function Dashboard() {
  const db = useDB()
  const now = useNow()
  const occ = occupancy(db)
  const residents = activeResidents(db)
  const reminders = useMemo(() => computeReminders(db, now), [db, now])
  const doses = useMemo(() => dosesForDay(db, now), [db, now])
  const dosesDone = doses.filter((d) => d.log).length
  const upcoming = db.appointments
    .filter((a) => a.status === 'scheduled' && isAfter(parseISO(a.datetime), now))
    .sort((a, b) => a.datetime.localeCompare(b.datetime))
    .slice(0, 4)
  const openIncidents = db.incidents.filter((i) => i.followUpRequired && i.followUpStatus === 'open')
  const balances = residents.map((r) => ({ r, bal: balanceFor(db, r.id) })).filter((x) => x.bal > 0.005)
  const outstanding = sum(balances.map((b) => b.bal))
  const newApps = db.applications.filter((a) => a.status === 'new' || a.status === 'reviewing')
  const months = useMemo(() => monthlySummary(db, 6, now), [db, now])
  const beds = locationBeds(db)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{format(now, 'EEEE, MMMM d')}</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Good {now.getHours() < 12 ? 'morning' : now.getHours() < 17 ? 'afternoon' : 'evening'}, {db.settings.adminName}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={ShieldAlert} to="/incidents?new=1">Report incident</Button>
          <Button variant="secondary" icon={HandCoins} to="/payments?new=1">Record payment</Button>
          <Button icon={Plus} to="/intake/new">New intake</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Users} label="Active residents" value={residents.length} sub={`${newApps.length} application${newApps.length === 1 ? '' : 's'} pending`} to="/residents" />
        <Stat icon={BedDouble} tone="blue" label="Occupancy" value={`${occ.rate}%`} sub={`${occ.occupied}/${occ.total - occ.maintenance} beds · ${occ.available} open`} to="/rooms" />
        <Stat icon={Pill} tone="violet" label="Meds given today" value={`${dosesDone}/${doses.length}`} sub={`${doses.length - dosesDone} remaining`} to="/medications" />
        <Stat icon={HandCoins} tone={outstanding > 0 ? 'amber' : 'green'} label="Outstanding balances" value={money(outstanding)} sub={`${balances.length} resident${balances.length === 1 ? '' : 's'}`} to="/payments" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2" title={<>Today's reminders <Badge color={reminders.some((r) => r.level === 'overdue') ? 'red' : 'slate'} className="ml-1">{reminders.length}</Badge></>} actions={<Link to="/medications" className="text-xs font-medium text-brand-700 hover:underline">Medication pass →</Link>}>
          {reminders.length ? (
            <div className="-my-2 max-h-[26rem] divide-y divide-slate-100 overflow-y-auto">
              {reminders.map((r) => <ReminderRow key={r.key} r={r} />)}
            </div>
          ) : (
            <EmptyState icon={CalendarClock} title="All caught up">No medication, appointment, follow-up or payment reminders right now.</EmptyState>
          )}
        </Card>

        <Card title="Bed board" actions={<Link to="/rooms" className="text-xs font-medium text-brand-700 hover:underline">Manage →</Link>}>
          <div className="grid grid-cols-2 gap-2">
            {beds.map((b) => {
              const st = bedState(db, b)
              const occ = db.residents.find((r) => r.status === 'active' && r.bedId === b.id)
              const room = db.rooms.find((r) => r.id === b.roomId)
              return (
                <div key={b.id} className={cx('rounded-lg border p-2 text-xs', {
                  occupied: 'border-brand-200 bg-brand-50', available: 'border-emerald-300 bg-white border-dashed', reserved: 'border-amber-200 bg-amber-50', maintenance: 'border-slate-200 bg-slate-100',
                }[st])}>
                  <p className="font-semibold text-slate-700">{room?.name.split(' — ')[0]} · {b.label}</p>
                  <p className={cx('truncate', st === 'occupied' ? 'text-slate-800' : 'text-slate-500')}>{occ ? fullName(occ) : st[0].toUpperCase() + st.slice(1)}</p>
                </div>
              )
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Income vs. expenses (last 6 months)" actions={<Link to="/accounting" className="text-xs font-medium text-brand-700 hover:underline">Accounting →</Link>}>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ left: -10, right: 8, top: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v) => money(Number(v))} cursor={{ fill: '#f1f5f9' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="income" name="Income" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="space-y-5">
          <Card title="Upcoming appointments" actions={<Link to="/appointments" className="text-xs font-medium text-brand-700 hover:underline">All →</Link>}>
            {upcoming.length ? (
              <ul className="-my-1 space-y-2">
                {upcoming.map((a) => (
                  <li key={a.id} className="text-sm">
                    <p className="font-medium text-slate-800">{residentName(db, a.residentId)}</p>
                    <p className="text-xs text-slate-500">{fmtDateTime(a.datetime)} · {a.doctor}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500">No upcoming appointments.</p>}
          </Card>
          <Card title="Needs attention">
            <ul className="space-y-2 text-sm">
              <li><Link to="/intake" className="flex items-center gap-2 hover:text-brand-700"><ClipboardList className="size-4 text-slate-400" /> {newApps.length} application(s) to review</Link></li>
              <li><Link to="/incidents" className="flex items-center gap-2 hover:text-brand-700"><ShieldAlert className="size-4 text-slate-400" /> {openIncidents.length} open incident follow-up(s)</Link></li>
              <li><Link to="/house-rules" className="flex items-center gap-2 hover:text-brand-700"><Users className="size-4 text-slate-400" /> {residents.filter((r) => !hasSignedCurrentRules(db, r.id)).length} resident(s) without signed house rules</Link></li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
