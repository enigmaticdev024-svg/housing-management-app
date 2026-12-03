import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClipboardList, HandCoins, Search, ShieldAlert, User, X } from 'lucide-react'
import { useDB } from '../../store/store'
import { fmtDate, fullName, money } from '../../lib/format'
import { residentName } from '../../lib/selectors'
import { cx } from '../ui'

interface Hit { id: string; icon: typeof User; title: string; sub: string; to: string }

export function GlobalSearch() {
  const db = useDB()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [mobile, setMobile] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false)
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setMobile(true)
        setTimeout(() => input.current?.focus(), 0)
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', key)
    }
  }, [])

  const hits = useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase()
    if (s.length < 2) return []
    const has = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(s))
    const out: Hit[] = []
    db.residents.forEach((r) => {
      if (has(fullName(r), r.preferredName, r.phone, r.email, r.responsibleParty.name, r.fundingSource))
        out.push({ id: r.id, icon: User, title: fullName(r), sub: `${r.status === 'archived' ? 'Archived resident' : 'Resident'} · ${r.fundingSource}`, to: `/residents/${r.id}` })
    })
    db.applications.forEach((a) => {
      if (a.status !== 'admitted' && has(`${a.firstName} ${a.lastName}`, a.phone, a.email, a.referralSource))
        out.push({ id: a.id, icon: ClipboardList, title: `${a.firstName} ${a.lastName}`, sub: `Application · ${a.status}`, to: `/intake/${a.id}` })
    })
    db.incidents.forEach((i) => {
      if (has(i.type, i.description, i.place, ...i.residentIds.map((id) => residentName(db, id))))
        out.push({ id: i.id, icon: ShieldAlert, title: `${i.type} — ${fmtDate(i.occurredAt)}`, sub: i.description.slice(0, 60), to: `/incidents/${i.id}` })
    })
    db.payments.forEach((p) => {
      if (has(p.receiptNo, p.reference, p.payerName))
        out.push({ id: p.id, icon: HandCoins, title: `${p.receiptNo} · ${money(p.amount)}`, sub: `${residentName(db, p.residentId)} · ${fmtDate(p.date)}`, to: `/residents/${p.residentId}?tab=payments` })
    })
    return out.slice(0, 12)
  }, [q, db])

  const go = (h: Hit) => {
    nav(h.to)
    setQ('')
    setOpen(false)
    setMobile(false)
  }

  return (
    <>
      <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden" onClick={() => { setMobile(true); setTimeout(() => input.current?.focus(), 0) }} aria-label="Search">
        <Search className="size-5" />
      </button>
      <div
        ref={box}
        className={cx(
          'md:relative md:block md:w-80',
          mobile ? 'fixed inset-x-0 top-0 z-50 block bg-white p-3 shadow-lg' : 'hidden',
        )}
      >
        <div className="relative flex items-center gap-2">
          <Search className="pointer-events-none absolute left-3 size-4 text-slate-400" />
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setOpen(true) }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) go(hits[0]); if (e.key === 'Escape') { setOpen(false); setMobile(false) } }}
            placeholder="Search residents, receipts, incidents…"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          {mobile && <button onClick={() => setMobile(false)} className="p-1 text-slate-500 md:hidden"><X className="size-5" /></button>}
        </div>
        {open && q.trim().length >= 2 && (
          <div className="absolute inset-x-3 top-full mt-1 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl md:inset-x-0">
            {hits.length ? hits.map((h) => (
              <button key={h.id} onClick={() => go(h)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50">
                <h.icon className="size-4 shrink-0 text-slate-400" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-800">{h.title}</span>
                  <span className="block truncate text-xs text-slate-500">{h.sub}</span>
                </span>
              </button>
            )) : <p className="px-3 py-4 text-center text-sm text-slate-500">No matches for “{q}”</p>}
          </div>
        )}
      </div>
    </>
  )
}
