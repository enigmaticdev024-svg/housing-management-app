import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { LogOut, Menu, MoreHorizontal, X } from 'lucide-react'
import { NAV_GROUPS, MOBILE_TABS, type NavItem } from './nav'
import { cx } from '../ui'
import { useAuth } from '../../store/auth'
import { useDB } from '../../store/store'
import { GlobalSearch } from './GlobalSearch'
import { NotificationBell } from './NotificationBell'

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-black text-white shadow-sm">A!</div>
      <div className="leading-tight">
        <p className="text-sm font-bold text-slate-900">AHA! Housing</p>
        <p className="text-[11px] text-slate-500">Resident Management</p>
      </div>
    </div>
  )
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const db = useDB()
  const newApps = db.applications.filter((a) => a.status === 'new').length
  const badge = (it: NavItem) => (it.to === '/intake' && newApps ? newApps : null)
  return (
    <nav className="space-y-5">
      {NAV_GROUPS.map((g) => (
        <div key={g.title}>
          <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{g.title}</p>
          <ul className="space-y-0.5">
            {g.items.map((it) => (
              <li key={it.to}>
                <NavLink
                  to={it.to}
                  end={it.to === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cx(
                      'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition',
                      isActive ? 'bg-brand-50 text-brand-800' : it.future ? 'text-slate-400 hover:bg-slate-50' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                    )
                  }
                >
                  <it.icon className="size-4 shrink-0" />
                  <span className="flex-1 truncate">{it.label}</span>
                  {it.future && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">Phase 2</span>}
                  {badge(it) && <span className="rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white">{badge(it)}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function AppShell() {
  const [drawer, setDrawer] = useState(false)
  const { logout, user } = useAuth()
  const db = useDB()
  const loc = useLocation()
  const location = db.locations.find((l) => l.id === db.settings.activeLocationId)

  useEffect(() => {
    setDrawer(false)
    window.scrollTo(0, 0)
  }, [loc.pathname])

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop / iPad landscape sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-100 px-5 py-4"><Logo /></div>
        <div className="flex-1 overflow-y-auto px-3 py-4"><NavLinks /></div>
        <div className="border-t border-slate-100 p-3">
          <div className="flex items-center gap-2 rounded-lg px-2 py-1.5">
            <div className="flex size-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-600">AD</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-800">{db.settings.adminName}</p>
              <p className="truncate text-xs text-slate-500">{user}</p>
            </div>
            <button onClick={logout} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Sign out"><LogOut className="size-4" /></button>
          </div>
        </div>
      </aside>

      {/* Mobile / tablet drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <Logo />
              <button onClick={() => setDrawer(false)} className="p-1 text-slate-500"><X className="size-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4"><NavLinks onNavigate={() => setDrawer(false)} /></div>
            <button onClick={logout} className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-sm text-slate-600"><LogOut className="size-4" /> Sign out</button>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur pt-[env(safe-area-inset-top)]">
          <div className="flex h-14 items-center gap-2 px-3 sm:px-6">
            <button className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setDrawer(true)} aria-label="Menu"><Menu className="size-5" /></button>
            <div className="lg:hidden"><span className="text-sm font-bold text-slate-900">AHA!</span></div>
            <div className="hidden text-sm text-slate-500 xl:block">{location?.name}</div>
            <div className="flex flex-1 justify-end gap-2">
              <GlobalSearch />
              <NotificationBell />
            </div>
          </div>
          <div className="bg-amber-50 px-3 py-1 text-center text-[11px] font-medium text-amber-800 sm:px-6">
            Prototype · sample data only · stored in this browser
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-3 py-5 pb-24 sm:px-6 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Phone / portrait-tablet bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="grid grid-cols-5">
          {MOBILE_TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium', isActive ? 'text-brand-700' : 'text-slate-500')}>
              <t.icon className="size-5" />
              {t.label}
            </NavLink>
          ))}
          <button onClick={() => setDrawer(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-slate-500">
            <MoreHorizontal className="size-5" />
            More
          </button>
        </div>
      </nav>
    </div>
  )
}
