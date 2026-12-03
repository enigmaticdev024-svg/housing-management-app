import { useState } from 'react'
import { Download, Eye, FileText, Trash2 } from 'lucide-react'
import type { DocumentCategory, ResidentDocument } from '../../types'
import { useStore } from '../../store/store'
import { useToast } from '../../store/toast'
import { fileSize, fmtDate, uid } from '../../lib/format'
import { DOC_CATEGORIES } from '../../lib/labels'
import { Badge, Card, EmptyState, Field, Input, Select } from '../../components/ui'
import { FileDrop, FilePreview, downloadDataUrl } from '../../components/ui/FileUpload'
import { useConfirm } from '../../components/ui/Modal'

export function DocumentsPanel({ residentId, readOnly }: { residentId: string; readOnly?: boolean }) {
  const { db, insert, remove } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const [cat, setCat] = useState<DocumentCategory>('id')
  const [note, setNote] = useState('')
  const [preview, setPreview] = useState<ResidentDocument | null>(null)
  const [filter, setFilter] = useState<DocumentCategory | ''>('')
  const docs = db.documents.filter((d) => d.residentId === residentId && (!filter || d.category === filter))
  const required: DocumentCategory[] = ['id', 'referral', 'discharge', 'medication_list']
  const have = new Set(db.documents.filter((d) => d.residentId === residentId).map((d) => d.category))

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <Card title="Documents" actions={
          <Select value={filter} onChange={(e) => setFilter(e.target.value as DocumentCategory | '')} className="w-auto py-1 text-xs">
            <option value="">All types</option>
            {Object.entries(DOC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        } padded={false}>
          {docs.length ? (
            <ul className="divide-y divide-slate-100">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                  {d.mimeType.startsWith('image/') ? <img src={d.dataUrl} alt="" className="size-10 rounded object-cover" /> : <div className="flex size-10 items-center justify-center rounded bg-slate-100"><FileText className="size-5 text-slate-400" /></div>}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{d.name}</p>
                    <p className="text-xs text-slate-500"><Badge color="teal" className="mr-1">{DOC_CATEGORIES[d.category]}</Badge> {fmtDate(d.uploadedAt)} · {fileSize(d.size)}{d.notes && ` · ${d.notes}`}</p>
                  </div>
                  <button className="p-1.5 text-slate-400 hover:text-brand-700" onClick={() => setPreview(d)} title="Preview"><Eye className="size-4" /></button>
                  <button className="p-1.5 text-slate-400 hover:text-brand-700" onClick={() => downloadDataUrl(d)} title="Download"><Download className="size-4" /></button>
                  {!readOnly && (
                    <button className="p-1.5 text-slate-400 hover:text-red-600" title="Delete" onClick={async () => {
                      if (await confirm({ title: 'Delete document?', message: d.name, confirmLabel: 'Delete', danger: true })) { remove('documents', d.id); toast('Document deleted') }
                    }}><Trash2 className="size-4" /></button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={FileText} title="No documents yet">Upload IDs, referral notes, discharge sheets and medication lists.</EmptyState>
          )}
        </Card>
      </div>
      <div className="space-y-5">
        {!readOnly && (
          <Card title="Upload">
            <div className="space-y-3">
              <Field label="Document type">
                <Select value={cat} onChange={(e) => setCat(e.target.value as DocumentCategory)}>
                  {Object.entries(DOC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </Field>
              <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. State ID, expires 2028" /></Field>
              <FileDrop onFiles={(files, errs) => {
                errs.forEach((m) => toast(m, 'error'))
                files.forEach((f) => insert('documents', { ...f, id: uid('doc'), residentId, category: cat, uploadedAt: new Date().toISOString(), notes: note }))
                if (files.length) { toast(`${files.length} file(s) uploaded`); setNote('') }
              }} />
            </div>
          </Card>
        )}
        <Card title="Checklist">
          <ul className="space-y-2 text-sm">
            {required.map((c) => (
              <li key={c} className="flex items-center justify-between">
                <span className="text-slate-700">{DOC_CATEGORIES[c]}</span>
                {have.has(c) ? <Badge color="green">On file</Badge> : <Badge color="amber">Missing</Badge>}
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <FilePreview file={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
