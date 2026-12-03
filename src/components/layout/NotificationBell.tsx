import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CalendarClock, HandCoins, Mail, MessageSquare, Pill, ShieldAlert, X } from 'lucide-react'
import { computeReminders, type Reminder } from '../../lib/selectors'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { buildOutbound } from '../../lib/reminders'
import { cx } from '../ui'

export const reminderIcon = { medication: Pill, appointment: CalendarClock, follow_up: ShieldAlert, payment: HandCoins }
export const levelStyle = {
  overdue: 'bg-red-50 text-red-700',
  due: 'bg-amber-50 text-amber-700',
  upcoming: 'bg-sky-50 text-sky-700',
}

/** Re-render every minute so reminder states stay current. */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

export function ReminderRow({ r, compact, onNavigate }: { r: Reminder; compact?: boolean; onNavigate?: () => void }) {
  const { db, insert, setSettings } = useStore()
  const toast = useToast()
  const Icon = reminderIcon[r.kind]
  const send = (channel: 'sms' | 'email') => {
    const log = buildOutbound(db, r, channel)
    insert('reminderLogs', log)
    toast(`${channel === 'sms' ? 'Text' : 'Email'} sent to ${log.to} (simulated)`, 'info')
  }
  return (
    <div className="flex items-start gap-3 py-2.5">
      <div className={cx('rounded-lg p-1.5', levelStyle[r.level])}><Icon className="size-4" /></div>
      <Link to={r.link} onClick={onNavigate} className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">{r.title}</p>
        <p className="truncate text-xs text-slate-500">
          <span className={cx('font-semibold', r.level === 'overdue' ? 'text-red-600' : r.level === 'due' ? 'text-amber-700' : 'text-sky-700')}>{r.level.toUpperCase()}</span> · {r.detail}
        </p>
      </Link>
      {!compact && (
        <div className="flex shrink-0 gap-0.5">
          <button onClick={() => send('sms')} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-brand-700" title="Send text (simulated)"><MessageSquare className="size-4" /></button>
          <button onClick={() => send('email')} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-brand-700" title="Send email (simulated)"><Mail className="size-4" /></button>
          <button onClick={() => setSettings({ dismissedReminders: [...db.settings.dismissedReminders, r.key] })} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Dismiss"><X className="size-4" /></button>
        </div>
      )}
    </div>
  )
}

export function NotificationBell() {
  const { db } = useStore()
  const now = useNow()
  const reminders = useMemo(() => computeReminders(db, now), [db, now])
  const urgent = reminders.filter((r) => r.level !== 'upcoming').length
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Reminders">
        <Bell className="size-5" />
        {urgent > 0 && <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">{urgent > 9 ? '9+' : urgent}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-2 top-16 z-40 rounded-xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[26rem]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <p className="text-sm font-semibold text-slate-800">Reminders</p>
            <span className="text-xs text-slate-500">{reminders.length} active</span>
          </div>
          <div className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto px-4">
            {reminders.length ? reminders.map((r) => <ReminderRow key={r.key} r={r} onNavigate={() => setOpen(false)} />) : <p className="py-8 text-center text-sm text-slate-500">All caught up 🎉</p>}
          </div>
          <div className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
            Text/email buttons are simulated in this prototype and recorded under Settings → Reminder log.
          </div>
        </div>
      )}
    </div>
  )
}
