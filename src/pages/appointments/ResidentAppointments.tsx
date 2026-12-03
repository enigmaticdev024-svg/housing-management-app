import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { Resident } from '../../types'
import { useDB } from '../../store/store'
import { Button, Card } from '../../components/ui'
import { AppointmentForm, AppointmentList } from './AppointmentParts'

export function ResidentAppointments({ resident }: { resident: Resident }) {
  const db = useDB()
  const [adding, setAdding] = useState(false)
  const mine = db.appointments.filter((a) => a.residentId === resident.id)
  const upcoming = mine.filter((a) => a.status === 'scheduled').sort((a, b) => a.datetime.localeCompare(b.datetime))
  const history = mine.filter((a) => a.status !== 'scheduled').sort((a, b) => b.datetime.localeCompare(a.datetime))
  const ro = resident.status !== 'active'
  return (
    <div className="space-y-5">
      <Card title="Scheduled" padded={false} actions={!ro && <Button size="sm" icon={Plus} onClick={() => setAdding(true)}>Schedule</Button>}>
        <AppointmentList list={upcoming} showResident={false} readOnly={ro} />
      </Card>
      <Card title="Appointment history" padded={false}>
        <AppointmentList list={history} showResident={false} readOnly={ro} />
      </Card>
      {adding && <AppointmentForm residentId={resident.id} onClose={() => setAdding(false)} />}
    </div>
  )
}
