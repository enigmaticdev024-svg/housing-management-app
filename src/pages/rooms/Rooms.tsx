import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BedDouble, DoorOpen, MoreVertical, Pencil, Plus, Trash2, UserMinus, UserPlus, Wrench } from 'lucide-react'
import type { Bed, BedStatus, Room } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fullName, money, uid } from '../../lib/format'
import { activeResidents, bedLabel, bedOccupant, bedState, occupancy, type BedState } from '../../lib/selectors'
import { Avatar, Badge, Button, Card, Field, Input, PageHeader, Select, Stat, Textarea, cx, type BadgeColor } from '../../components/ui'
import { Modal, useConfirm } from '../../components/ui/Modal'

export const BED_STATE: Record<BedState, { label: string; color: BadgeColor; card: string }> = {
  occupied: { label: 'Occupied', color: 'teal', card: 'border-brand-200 bg-brand-50/50' },
  available: { label: 'Available', color: 'green', card: 'border-emerald-300 border-dashed bg-white' },
  reserved: { label: 'Reserved', color: 'amber', card: 'border-amber-200 bg-amber-50/60' },
  maintenance: { label: 'Maintenance', color: 'slate', card: 'border-slate-200 bg-slate-100' },
}

export default function Rooms() {
  const { db, update, remove } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const occ = occupancy(db)
  const [filter, setFilter] = useState<BedState | ''>('')
  const [roomModal, setRoomModal] = useState<Room | 'new' | null>(null)
  const [bedModal, setBedModal] = useState<{ bed?: Bed; roomId: string } | null>(null)
  const [assignBed, setAssignBed] = useState<Bed | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const rooms = db.rooms.filter((r) => r.locationId === db.settings.activeLocationId)
  const unassigned = activeResidents(db).filter((r) => !r.bedId)

  const release = async (bed: Bed) => {
    const r = bedOccupant(db, bed.id)
    if (!r) return
    if (await confirm({ title: 'Release bed?', message: <>Remove <b>{fullName(r)}</b> from {bedLabel(db, bed.id)}? They stay an active resident without a bed. To move someone out, use <b>Move out</b> on their profile.</>, confirmLabel: 'Release' })) {
      update('residents', r.id, { bedId: undefined })
      toast('Bed released')
    }
  }
  const setStatus = (bed: Bed, status: BedStatus) => {
    update('beds', bed.id, { status })
    toast(`${bedLabel(db, bed.id)} marked ${status === 'active' ? 'available' : status}`)
  }

  return (
    <div onClick={() => menu && setMenu(null)}>
      <PageHeader
        title="Rooms & Beds"
        subtitle="Assignments, availability and occupancy."
        actions={<Button icon={Plus} onClick={() => setRoomModal('new')}>Add room</Button>}
      />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat icon={BedDouble} label="Occupancy rate" value={`${occ.rate}%`} sub={`${occ.occupied} of ${occ.total - occ.maintenance} usable beds`} />
        {(['occupied', 'available', 'reserved', 'maintenance'] as const).map((s) => (
          <button key={s} onClick={() => setFilter(filter === s ? '' : s)} className={cx('rounded-xl border bg-white p-4 text-left shadow-sm transition', filter === s ? 'border-brand-500 ring-2 ring-brand-500/20' : 'border-slate-200 hover:border-brand-300')}>
            <p className="text-xs font-medium text-slate-500">{BED_STATE[s].label}</p>
            <p className="text-xl font-bold text-slate-900">{occ[s]}</p>
            <p className="text-xs text-slate-400">{filter === s ? 'Showing only — tap to clear' : 'Tap to filter'}</p>
          </button>
        ))}
      </div>

      {unassigned.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <b>Waiting for a bed:</b>
          {unassigned.map((r) => <Link key={r.id} to={`/residents/${r.id}`} className="underline">{fullName(r)}</Link>)}
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {rooms.map((room) => {
          const beds = db.beds.filter((b) => b.roomId === room.id).filter((b) => !filter || bedState(db, b) === filter)
          if (filter && !beds.length) return null
          return (
            <Card key={room.id} title={<span>{room.name} <span className="font-normal text-slate-400">· {room.floor} floor</span></span>} actions={
              <>
                <Button size="sm" variant="ghost" icon={Plus} onClick={() => setBedModal({ roomId: room.id })}>Bed</Button>
                <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setRoomModal(room)}>Edit</Button>
              </>
            }>
              {room.notes && <p className="-mt-1 mb-3 text-xs text-slate-500">{room.notes}</p>}
              <div className="space-y-2">
                {beds.map((bed) => {
                  const st = bedState(db, bed)
                  const r = bedOccupant(db, bed.id)
                  return (
                    <div key={bed.id} className={cx('relative flex items-center gap-3 rounded-lg border p-3', BED_STATE[st].card)}>
                      {r ? <Avatar name={fullName(r)} photo={r.photo} size="sm" /> : <div className="flex size-8 items-center justify-center rounded-full bg-white ring-1 ring-slate-200">{st === 'maintenance' ? <Wrench className="size-4 text-slate-400" /> : <BedDouble className="size-4 text-slate-400" />}</div>}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-800">{bed.label} <span className="font-normal text-slate-500">· {money(bed.monthlyRate)}/mo</span></p>
                        {r ? <Link to={`/residents/${r.id}`} className="text-sm text-brand-700 hover:underline">{fullName(r)}</Link> : <Badge color={BED_STATE[st].color}>{BED_STATE[st].label}</Badge>}
                      </div>
                      {(st === 'available' || st === 'reserved') && <Button size="sm" icon={UserPlus} onClick={() => setAssignBed(bed)}>Assign</Button>}
                      <button className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700" onClick={(e) => { e.stopPropagation(); setMenu(menu === bed.id ? null : bed.id) }} aria-label="Bed actions"><MoreVertical className="size-4" /></button>
                      {menu === bed.id && (
                        <div className="absolute right-2 top-12 z-10 w-48 rounded-lg border border-slate-200 bg-white py-1 text-sm shadow-lg" onClick={(e) => e.stopPropagation()}>
                          {r && <MenuItem icon={UserMinus} onClick={() => { setMenu(null); release(bed) }}>Release bed</MenuItem>}
                          {r && <MenuItem icon={DoorOpen} to={`/move-outs/new/${r.id}`}>Move out resident</MenuItem>}
                          {!r && st !== 'available' && <MenuItem icon={BedDouble} onClick={() => { setMenu(null); setStatus(bed, 'active') }}>Mark available</MenuItem>}
                          {!r && st !== 'reserved' && <MenuItem icon={BedDouble} onClick={() => { setMenu(null); setStatus(bed, 'reserved') }}>Mark reserved</MenuItem>}
                          {!r && st !== 'maintenance' && <MenuItem icon={Wrench} onClick={() => { setMenu(null); setStatus(bed, 'maintenance') }}>Out for maintenance</MenuItem>}
                          <MenuItem icon={Pencil} onClick={() => { setMenu(null); setBedModal({ bed, roomId: room.id }) }}>Edit bed</MenuItem>
                          {!r && (
                            <MenuItem icon={Trash2} danger onClick={async () => {
                              setMenu(null)
                              if (await confirm({ title: 'Delete bed?', message: bedLabel(db, bed.id), danger: true, confirmLabel: 'Delete' })) { remove('beds', bed.id); toast('Bed deleted') }
                            }}>Delete bed</MenuItem>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
                {!beds.length && <p className="text-sm text-slate-500">No beds in this room yet.</p>}
              </div>
            </Card>
          )
        })}
      </div>

      {roomModal && <RoomModal room={roomModal === 'new' ? undefined : roomModal} onClose={() => setRoomModal(null)} />}
      {bedModal && <BedModal {...bedModal} onClose={() => setBedModal(null)} />}
      {assignBed && <AssignModal bed={assignBed} onClose={() => setAssignBed(null)} />}
    </div>
  )
}

function MenuItem({ icon: Icon, children, onClick, danger, to }: { icon: typeof Plus; children: React.ReactNode; onClick?: () => void; danger?: boolean; to?: string }) {
  const cls = cx('flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-slate-50', danger ? 'text-red-600' : 'text-slate-700')
  return to ? <Link to={to} className={cls}><Icon className="size-4" />{children}</Link> : <button className={cls} onClick={onClick}><Icon className="size-4" />{children}</button>
}

function RoomModal({ room, onClose }: { room?: Room; onClose: () => void }) {
  const { db, insert, update, remove } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const [r, setR] = useState<Room>(room ?? { id: uid('room'), locationId: db.settings.activeLocationId, name: '', floor: 'Main', notes: '' })
  const hasBeds = db.beds.some((b) => b.roomId === r.id)
  const save = () => {
    if (!r.name.trim()) return toast('Room name is required', 'error')
    if (room) update('rooms', r.id, r)
    else insert('rooms', r)
    toast(room ? 'Room updated' : 'Room added — now add beds')
    onClose()
  }
  return (
    <Modal open onClose={onClose} size="sm" title={room ? 'Edit room' : 'Add room'} footer={
      <>
        {room && !hasBeds && <Button variant="ghost" className="mr-auto text-red-600" onClick={async () => { if (await confirm({ title: 'Delete room?', message: r.name, danger: true, confirmLabel: 'Delete' })) { remove('rooms', r.id); onClose() } }}>Delete</Button>}
        <Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button>
      </>
    }>
      <div className="space-y-4">
        <Field label="Room name" required><Input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="Room 5 — Cedar" /></Field>
        <Field label="Floor"><Input value={r.floor} onChange={(e) => setR({ ...r, floor: e.target.value })} /></Field>
        <Field label="Notes"><Textarea value={r.notes} onChange={(e) => setR({ ...r, notes: e.target.value })} placeholder="Accessibility, features…" /></Field>
      </div>
    </Modal>
  )
}

function BedModal({ bed, roomId, onClose }: { bed?: Bed; roomId: string; onClose: () => void }) {
  const { db, insert, update } = useStore()
  const toast = useToast()
  const [b, setB] = useState<Bed>(bed ?? { id: uid('bed'), locationId: db.settings.activeLocationId, roomId, label: `Bed ${String.fromCharCode(65 + db.beds.filter((x) => x.roomId === roomId).length)}`, status: 'active', monthlyRate: 800 })
  const save = () => {
    if (!b.label.trim()) return toast('Bed label is required', 'error')
    if (bed) update('beds', b.id, b)
    else insert('beds', b)
    toast(bed ? 'Bed updated' : 'Bed added')
    onClose()
  }
  return (
    <Modal open onClose={onClose} size="sm" title={bed ? 'Edit bed' : 'Add bed'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <div className="space-y-4">
        <Field label="Label" required><Input value={b.label} onChange={(e) => setB({ ...b, label: e.target.value })} /></Field>
        <Field label="Room">
          <Select value={b.roomId} onChange={(e) => setB({ ...b, roomId: e.target.value })}>
            {db.rooms.filter((r) => r.locationId === db.settings.activeLocationId).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        </Field>
        <Field label="Monthly rate ($)"><Input type="number" min={0} value={b.monthlyRate} onChange={(e) => setB({ ...b, monthlyRate: Number(e.target.value) })} /></Field>
        <Field label="Status" hint="Occupancy is set by assigning a resident.">
          <Select value={b.status} onChange={(e) => setB({ ...b, status: e.target.value as BedStatus })}>
            <option value="active">Available / in service</option><option value="reserved">Reserved</option><option value="maintenance">Out for maintenance</option>
          </Select>
        </Field>
      </div>
    </Modal>
  )
}

function AssignModal({ bed, onClose }: { bed: Bed; onClose: () => void }) {
  const { db, update } = useStore()
  const toast = useToast()
  const residents = activeResidents(db)
  const [rid, setRid] = useState(residents.find((r) => !r.bedId)?.id ?? '')
  const [updateRent, setUpdateRent] = useState(true)
  const r = residents.find((x) => x.id === rid)
  const save = () => {
    if (!r) return
    update('residents', r.id, { bedId: bed.id, ...(updateRent ? { monthlyRent: bed.monthlyRate } : {}) })
    if (bed.status === 'reserved') update('beds', bed.id, { status: 'active' })
    toast(`${fullName(r)} assigned to ${bedLabel(db, bed.id)}`)
    onClose()
  }
  return (
    <Modal open onClose={onClose} size="sm" title={`Assign ${bedLabel(db, bed.id)}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!r} onClick={save}>Assign</Button></>}>
      <div className="space-y-4">
        <Field label="Resident" hint="Residents with a bed will be transferred from their current bed.">
          <Select value={rid} onChange={(e) => setRid(e.target.value)}>
            <option value="">Select resident…</option>
            {residents.map((x) => <option key={x.id} value={x.id}>{fullName(x)} — {x.bedId ? bedLabel(db, x.bedId) : 'no bed'}</option>)}
          </Select>
        </Field>
        {r && r.monthlyRent !== bed.monthlyRate && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={updateRent} onChange={(e) => setUpdateRent(e.target.checked)} className="accent-brand-600" />
            Update rent from {money(r.monthlyRent)} to {money(bed.monthlyRate)}
          </label>
        )}
        <p className="text-xs text-slate-500">New applicant? Admit them from <Link to="/intake" className="text-brand-700 underline">Intake</Link> to create their profile and assign a bed in one step.</p>
      </div>
    </Modal>
  )
}
