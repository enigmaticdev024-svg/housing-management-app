import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Home, Lock } from 'lucide-react'
import { useStore } from '../../store/store'
import { uid } from '../../lib/format'
import { ApplicationForm, type AppDraft } from './ApplicationForm'

/** Public application page — linked from (or embedded in) ahasinc.org. No login required. */
export default function PublicApply() {
  const { db, insert } = useStore()
  const [done, setDone] = useState<string | null>(null)
  const loc = db.locations.find((l) => l.id === db.settings.activeLocationId)

  const submit = (d: AppDraft) => {
    const id = uid('app')
    insert('applications', { ...d, id, locationId: db.settings.activeLocationId, source: 'website', status: 'new', submittedAt: new Date().toISOString(), adminNotes: '' })
    setDone(id.slice(-6).toUpperCase())
    window.scrollTo(0, 0)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50 to-slate-50">
      <header className="border-b border-brand-100 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
          <div className="flex size-10 items-center justify-center rounded-xl bg-brand-600 font-black text-white">A!</div>
          <div>
            <p className="font-bold text-slate-900">Advanced Healthcare &amp; Allied Services, Inc.</p>
            <p className="text-xs text-slate-500">Supportive independent living for seniors &amp; individuals with disabilities</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        {done ? (
          <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
            <CheckCircle2 className="mx-auto size-14 text-emerald-500" />
            <h1 className="mt-3 text-2xl font-bold text-slate-900">Application received</h1>
            <p className="mt-2 text-slate-600">Thank you! Our team will review your application and contact you within 2 business days.</p>
            <p className="mt-4 inline-block rounded-lg bg-slate-100 px-4 py-2 font-mono text-sm text-slate-700">Confirmation # {done}</p>
            <p className="mt-6 text-sm text-slate-500">Questions? Call {loc?.phone}.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm">
              <button className="font-medium text-brand-700 hover:underline" onClick={() => setDone(null)}>Submit another application</button>
              <span className="text-slate-300">|</span>
              <Link to="/login" className="font-medium text-brand-700 hover:underline">Staff sign-in (demo)</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-5">
              <h1 className="text-2xl font-bold text-slate-900">Housing application</h1>
              <p className="mt-1 text-sm text-slate-600">
                {loc?.name} · {loc?.address}. Takes about 10 minutes. Fields marked <span className="text-red-500">*</span> are required.
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><Lock className="size-3.5" /> Your information is kept confidential. (Prototype: sample data only — please don't enter real personal information.)</p>
            </div>
            <ApplicationForm publicMode fundingSources={db.settings.fundingSources} onSubmit={submit} />
          </>
        )}
      </main>
      <footer className="pb-8 text-center text-xs text-slate-400">
        <Home className="mr-1 inline size-3" /> ahasinc.org
      </footer>
    </div>
  )
}
