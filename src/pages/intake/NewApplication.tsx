import { useNavigate } from 'react-router-dom'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { uid } from '../../lib/format'
import { PageHeader } from '../../components/ui'
import { ApplicationForm, type AppDraft } from './ApplicationForm'

/** Internal intake — staff fill in the application with/for the applicant. */
export default function NewApplication() {
  const { db, insert } = useStore()
  const nav = useNavigate()
  const toast = useToast()
  const submit = (d: AppDraft) => {
    const id = uid('app')
    insert('applications', { ...d, id, locationId: db.settings.activeLocationId, source: 'internal', status: 'reviewing', submittedAt: new Date().toISOString(), adminNotes: '' })
    toast('Intake saved')
    nav(`/intake/${id}`)
  }
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New intake" subtitle="Complete an application in person or over the phone." back={{ to: '/intake', label: 'Intake & Applications' }} />
      <ApplicationForm fundingSources={db.settings.fundingSources} onSubmit={submit} submitLabel="Save intake" />
    </div>
  )
}
