import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { useAuth } from './store/auth'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import IntakeList from './pages/intake/IntakeList'
import ApplicationDetail from './pages/intake/ApplicationDetail'
import NewApplication from './pages/intake/NewApplication'
import PublicApply from './pages/intake/PublicApply'
import ResidentList from './pages/residents/ResidentList'
import ResidentDetail from './pages/residents/ResidentDetail'
import Rooms from './pages/rooms/Rooms'
import HouseRules from './pages/rules/HouseRules'
import Medications from './pages/meds/Medications'
import Appointments from './pages/appointments/Appointments'
import IncidentList from './pages/incidents/IncidentList'
import IncidentDetail from './pages/incidents/IncidentDetail'
import Payments from './pages/payments/Payments'
import Accounting from './pages/accounting/Accounting'
import MoveOuts from './pages/moveout/MoveOuts'
import MoveOutWizard from './pages/moveout/MoveOutWizard'
import Reports from './pages/reports/Reports'
import Settings from './pages/settings/Settings'
import Future from './pages/Future'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const loc = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {/* Public, no login: linked/embedded from ahasinc.org */}
      <Route path="/apply" element={<PublicApply />} />
      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="intake" element={<IntakeList />} />
        <Route path="intake/new" element={<NewApplication />} />
        <Route path="intake/:id" element={<ApplicationDetail />} />
        <Route path="residents" element={<ResidentList />} />
        <Route path="residents/:id" element={<ResidentDetail />} />
        <Route path="rooms" element={<Rooms />} />
        <Route path="house-rules" element={<HouseRules />} />
        <Route path="medications" element={<Medications />} />
        <Route path="appointments" element={<Appointments />} />
        <Route path="incidents" element={<IncidentList />} />
        <Route path="incidents/:id" element={<IncidentDetail />} />
        <Route path="payments" element={<Payments />} />
        <Route path="accounting" element={<Accounting />} />
        <Route path="move-outs" element={<MoveOuts />} />
        <Route path="move-outs/new/:residentId" element={<MoveOutWizard />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="future/:feature" element={<Future />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
