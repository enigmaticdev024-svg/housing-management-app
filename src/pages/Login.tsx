import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Lock, ShieldCheck } from 'lucide-react'
import { DEMO_USER, useAuth } from '../store/auth'
import { Button, Field, Input } from '../components/ui'

export default function Login() {
  const { user, login } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const from = (loc.state as { from?: string } | null)?.from ?? '/'

  if (user) return <Navigate to={from} replace />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (login(email, password)) nav(from, { replace: true })
    else setError('Incorrect email or password.')
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-slate-100 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-brand-600 text-xl font-black text-white shadow-lg">A!</div>
          <h1 className="text-xl font-bold text-slate-900">AHA! Housing Manager</h1>
          <p className="text-sm text-slate-500">Advanced Healthcare &amp; Allied Services, Inc.</p>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <Field label="Email">
            <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Password">
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" className="w-full" icon={Lock}>Sign in</Button>
          <button
            type="button"
            onClick={() => { setEmail(DEMO_USER.email); setPassword(DEMO_USER.password); setError('') }}
            className="w-full rounded-lg bg-amber-50 px-3 py-2 text-left text-xs text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
          >
            <b>Demo login</b> (tap to fill): {DEMO_USER.email} / {DEMO_USER.password}
          </button>
        </form>
        <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="size-3.5" /> Prototype with sample data only — no real resident information.
        </div>
        <p className="mt-3 text-center text-sm">
          <Link to="/apply" className="font-medium text-brand-700 hover:underline">Public application form →</Link>
        </p>
      </div>
    </div>
  )
}
