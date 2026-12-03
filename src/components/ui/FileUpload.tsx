import { useRef, useState } from 'react'
import { Download, Eye, FileText, Paperclip, Trash2, UploadCloud } from 'lucide-react'
import type { Attachment } from '../../types'
import { fileSize, uid } from '../../lib/format'
import { cx } from '.'
import { Modal } from './Modal'

const MAX = 1.5 * 1024 * 1024 // demo limit — browser storage only

export const readFile = (file: File) =>
  new Promise<Attachment>((resolve, reject) => {
    if (file.size > MAX) return reject(new Error(`${file.name} is ${fileSize(file.size)} — the demo limit is 1.5 MB per file.`))
    const reader = new FileReader()
    reader.onload = () => resolve({ id: uid('file'), name: file.name, mimeType: file.type || 'application/octet-stream', size: file.size, dataUrl: String(reader.result) })
    reader.onerror = () => reject(new Error('Could not read file'))
    reader.readAsDataURL(file)
  })

export function FileDrop({ onFiles, accept, multiple = true, label = 'Upload files', compact }: {
  onFiles: (files: Attachment[], errors: string[]) => void; accept?: string; multiple?: boolean; label?: string; compact?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const handle = async (list: FileList | null) => {
    if (!list?.length) return
    const ok: Attachment[] = []
    const errors: string[] = []
    for (const f of Array.from(list)) {
      try { ok.push(await readFile(f)) } catch (e) { errors.push((e as Error).message) }
    }
    onFiles(ok, errors)
    if (input.current) input.current.value = ''
  }
  return (
    <div
      onClick={() => input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files) }}
      className={cx(
        'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-center transition',
        compact ? 'p-3' : 'p-6',
        over ? 'border-brand-500 bg-brand-50' : 'border-slate-300 hover:border-brand-400 hover:bg-slate-50',
      )}
    >
      <UploadCloud className={cx('text-slate-400', compact ? 'size-5' : 'size-7')} />
      <p className="mt-1 text-sm font-medium text-slate-700">{label}</p>
      <p className="text-xs text-slate-400">Tap to choose, take a photo, or drag & drop · PDF, images, Word · max 1.5 MB (demo)</p>
      <input ref={input} type="file" className="hidden" accept={accept} multiple={multiple} onChange={(e) => handle(e.target.files)} />
    </div>
  )
}

export const downloadDataUrl = (a: { dataUrl: string; name: string }) => {
  const link = document.createElement('a')
  link.href = a.dataUrl
  link.download = a.name
  link.click()
}

export function FilePreview({ file, onClose }: { file: Attachment | null; onClose: () => void }) {
  if (!file) return null
  const isImg = file.mimeType.startsWith('image/')
  const isPdf = file.mimeType === 'application/pdf'
  return (
    <Modal open onClose={onClose} title={file.name} size="lg">
      {isImg ? (
        <img src={file.dataUrl} alt={file.name} className="mx-auto max-h-[70vh] rounded" />
      ) : isPdf ? (
        <iframe src={file.dataUrl} title={file.name} className="h-[70vh] w-full rounded border" />
      ) : (
        <div className="py-10 text-center text-sm text-slate-500">
          <FileText className="mx-auto mb-2 size-10 text-slate-300" />
          Preview not available for this file type.
          <div className="mt-3"><button className="text-brand-700 underline" onClick={() => downloadDataUrl(file)}>Download file</button></div>
        </div>
      )}
    </Modal>
  )
}

export function AttachmentList<T extends Attachment>({ files, onRemove, tag }: { files: T[]; onRemove?: (id: string) => void; tag?: (f: T) => string }) {
  const [preview, setPreview] = useState<Attachment | null>(null)
  if (!files.length) return null
  return (
    <>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {files.map((f) => (
          <li key={f.id} className="flex items-center gap-3 px-3 py-2 text-sm">
            {f.mimeType.startsWith('image/') ? <img src={f.dataUrl} alt="" className="size-8 rounded object-cover" /> : <Paperclip className="size-4 text-slate-400" />}
            <span className="min-w-0 flex-1 truncate text-slate-700">{f.name}{tag && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500">{tag(f)}</span>}</span>
            <span className="text-xs text-slate-400">{fileSize(f.size)}</span>
            <button type="button" className="p-1 text-slate-400 hover:text-brand-700" onClick={() => setPreview(f)} aria-label="Preview"><Eye className="size-4" /></button>
            <button type="button" className="p-1 text-slate-400 hover:text-brand-700" onClick={() => downloadDataUrl(f)} aria-label="Download"><Download className="size-4" /></button>
            {onRemove && <button type="button" className="p-1 text-slate-400 hover:text-red-600" onClick={() => onRemove(f.id)} aria-label="Remove"><Trash2 className="size-4" /></button>}
          </li>
        ))}
      </ul>
      <FilePreview file={preview} onClose={() => setPreview(null)} />
    </>
  )
}
