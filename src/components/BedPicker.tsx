import { useDB } from '../store/store'
import { bedState, locationBeds } from '../lib/selectors'
import { money } from '../lib/format'
import { Select } from './ui'

/** Select an available (or reserved) bed. `current` stays selectable for transfers. */
export function BedPicker({ value, onChange, current, allowNone = true }: { value?: string; onChange: (bedId: string | undefined) => void; current?: string; allowNone?: boolean }) {
  const db = useDB()
  const beds = locationBeds(db).filter((b) => b.id === current || ['available', 'reserved'].includes(bedState(db, b)))
  return (
    <Select value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
      {allowNone && <option value="">— No bed yet —</option>}
      {db.rooms.filter((r) => r.locationId === db.settings.activeLocationId).map((room) => {
        const inRoom = beds.filter((b) => b.roomId === room.id)
        if (!inRoom.length) return null
        return (
          <optgroup key={room.id} label={room.name}>
            {inRoom.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label} · {money(b.monthlyRate)}/mo{b.id === current ? ' (current)' : bedState(db, b) === 'reserved' ? ' (reserved)' : ''}
              </option>
            ))}
          </optgroup>
        )
      })}
    </Select>
  )
}
