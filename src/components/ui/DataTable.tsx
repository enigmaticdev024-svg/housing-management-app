import { useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, ChevronsUpDown } from 'lucide-react'
import { cx } from '.'

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  sortValue?: (row: T) => string | number
  className?: string
  /** hide below this breakpoint */
  hideBelow?: 'sm' | 'md' | 'lg'
}

const hide = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' }

export function DataTable<T extends { id: string }>({
  rows, columns, onRowClick, empty, initialSort, footer, dense,
}: {
  rows: T[]
  columns: Column<T>[]
  onRowClick?: (row: T) => void
  empty?: ReactNode
  initialSort?: { key: string; dir: 'asc' | 'desc' }
  footer?: ReactNode
  dense?: boolean
}) {
  const [sort, setSort] = useState(initialSort)
  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key)
    if (!col?.sortValue || !sort) return rows
    const sv = col.sortValue
    return [...rows].sort((a, b) => {
      const x = sv(a), y = sv(b)
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })
      return sort.dir === 'asc' ? r : -r
    })
  }, [rows, columns, sort])

  if (!rows.length && empty) return <>{empty}</>

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70">
            {columns.map((c) => {
              const active = sort?.key === c.key
              return (
                <th key={c.key} className={cx('px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap', c.hideBelow && hide[c.hideBelow], c.className)}>
                  {c.sortValue ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                      onClick={() => setSort({ key: c.key, dir: active && sort?.dir === 'asc' ? 'desc' : 'asc' })}
                    >
                      {c.header}
                      {active ? (sort?.dir === 'asc' ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />) : <ChevronsUpDown className="size-3.5 opacity-40" />}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {sorted.map((row) => (
            <tr key={row.id} onClick={onRowClick ? () => onRowClick(row) : undefined} className={cx(onRowClick && 'cursor-pointer hover:bg-brand-50/40')}>
              {columns.map((c) => (
                <td key={c.key} className={cx('px-3 align-middle text-slate-700', dense ? 'py-2' : 'py-3', c.hideBelow && hide[c.hideBelow], c.className)}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold">{footer}</tfoot>}
      </table>
    </div>
  )
}
