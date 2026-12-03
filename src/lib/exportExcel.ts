import { format } from 'date-fns'

export type Sheet = { name: string; rows: Record<string, string | number | null | undefined>[] }

/** Download one or more sheets as an .xlsx workbook. */
export async function exportExcel(fileBase: string, sheets: Sheet[]) {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  for (const s of sheets) {
    const ws = XLSX.utils.json_to_sheet(s.rows.length ? s.rows : [{ Note: 'No records' }])
    const keys = Object.keys(s.rows[0] ?? { Note: '' })
    ws['!cols'] = keys.map((k) => ({ wch: Math.min(50, Math.max(k.length, ...s.rows.map((r) => String(r[k] ?? '').length)) + 2) }))
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31))
  }
  XLSX.writeFile(wb, `${fileBase}-${format(new Date(), 'yyyy-MM-dd')}.xlsx`)
}
