import { useParams } from 'react-router-dom'
import { Building2, Handshake, Rocket, Truck, UtensilsCrossed } from 'lucide-react'
import { Badge, Card, PageHeader } from '../components/ui'

const FEATURES: Record<string, { title: string; icon: typeof Rocket; points: string[]; mock: { cols: string[]; rows: string[][] } }> = {
  pantry: {
    title: 'Food Pantry Directory',
    icon: UtensilsCrossed,
    points: ['Pantry addresses, hours, policies and delivery locations', 'Green / yellow / red stock status per pantry', 'Automatic restock alert 2 weeks after each delivery — in-app, text or email'],
    mock: { cols: ['Pantry', 'Schedule', 'Last delivery', 'Stock'], rows: [['Grace Community Pantry', 'Tue & Thu 10–2', '9 days ago', '🟢 Good'], ['Northside Food Bank', 'Sat 9–12', '13 days ago', '🟡 Low soon'], ['St. Luke’s Pantry', '1st Mon', '16 days ago', '🔴 Restock']] },
  },
  vendors: {
    title: 'Vendor Records',
    icon: Truck,
    points: ['Vendor contacts and services', 'Work done, cost and date for each job', 'Performance rating to compare vendors'],
    mock: { cols: ['Vendor', 'Last job', 'Cost', 'Rating'], rows: [['Ace Plumbing', 'Water heater repair', '$420', '★★★★★'], ['GreenLawn Co.', 'Monthly lawn care', '$95', '★★★★☆']] },
  },
  referrals: {
    title: 'Referral Sources',
    icon: Handshake,
    points: ['Hospitals, case managers and agencies that refer residents', 'Contact history log', 'Green flag on sources that have referred before'],
    mock: { cols: ['Source', 'Contact', 'Referrals', 'Flag'], rows: [['Springfield Rehab Center', 'Discharge planner', '3', '🟢'], ['County Social Services', 'Case manager', '1', '🟢'], ['Mercy Hospital', '—', '0', '—']] },
  },
  locations: {
    title: 'Multiple Locations, Divisions & Staff',
    icon: Building2,
    points: ['Add homes and divisions: Personal Care Home, Assisted Living, Durable Medical Equipment', 'Staff accounts with roles (admin, house manager, caregiver) and per-location access', 'Payroll software integration'],
    mock: { cols: ['Location', 'Division', 'Beds', 'Manager'], rows: [['AHA! Home 1', 'Independent Living', '8', 'Owner'], ['AHA! Home 2 (planned)', 'Personal Care Home', '—', '—']] },
  },
}

export default function Future() {
  const { feature = 'pantry' } = useParams()
  const f = FEATURES[feature] ?? FEATURES.pantry
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={<span className="flex items-center gap-2">{f.title} <Badge color="violet">Future phase</Badge></span>} subtitle="Not included in Phase 1 — shown here to illustrate how the app grows." />
      <Card>
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-violet-50 p-3 text-violet-600"><f.icon className="size-6" /></div>
          <ul className="space-y-1.5 text-sm text-slate-700">{f.points.map((p) => <li key={p}>• {p}</li>)}</ul>
        </div>
      </Card>
      <Card className="mt-5 opacity-70" title="Preview (mock data)" padded={false}>
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">{f.mock.cols.map((c) => <th key={c} className="px-4 py-2">{c}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{f.mock.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-4 py-2.5 text-slate-700">{c}</td>)}</tr>)}</tbody>
        </table>
      </Card>
      <p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Rocket className="size-4" /> The Phase 1 data structure already reserves space for these modules (location/division on every record).</p>
    </div>
  )
}
