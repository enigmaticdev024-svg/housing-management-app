import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { DB, Row, Settings, TableName } from '../types'
import { buildSeed, DB_VERSION } from '../data/seed'
import { useToast } from './toast'

const KEY = 'aha-demo-db-v1'

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DB
      if (parsed.version === DB_VERSION) return parsed
    }
  } catch {
    /* fall through to seed */
  }
  return buildSeed()
}

interface StoreApi {
  db: DB
  insert: <T extends TableName>(table: T, row: Row<T>) => void
  update: <T extends TableName>(table: T, id: string, patch: Partial<Row<T>>) => void
  remove: (table: TableName, id: string) => void
  /** Apply several changes atomically (e.g. admit applicant, move-out). */
  transact: (fn: (db: DB) => DB) => void
  setSettings: (patch: Partial<Settings>) => void
  resetDemo: () => void
}

const Ctx = createContext<StoreApi | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(load)
  const toast = useToast()
  const warned = useRef(false)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db))
      warned.current = false
    } catch {
      if (!warned.current) {
        warned.current = true
        toast('Browser demo storage is full — remove some uploaded files. (A real deployment stores files in the cloud.)', 'error')
      }
    }
  }, [db, toast])

  const insert = useCallback(<T extends TableName>(table: T, row: Row<T>) => {
    setDb((d) => ({ ...d, [table]: [row, ...(d[table] as Row<T>[])] }))
  }, [])

  const update = useCallback(<T extends TableName>(table: T, id: string, patch: Partial<Row<T>>) => {
    setDb((d) => ({
      ...d,
      [table]: (d[table] as Row<T>[]).map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }))
  }, [])

  const remove = useCallback((table: TableName, id: string) => {
    setDb((d) => ({ ...d, [table]: (d[table] as { id: string }[]).filter((r) => r.id !== id) }))
  }, [])

  const transact = useCallback((fn: (db: DB) => DB) => setDb((d) => fn(d)), [])

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setDb((d) => ({ ...d, settings: { ...d.settings, ...patch } }))
  }, [])

  const resetDemo = useCallback(() => setDb(buildSeed()), [])

  const api = useMemo(
    () => ({ db, insert, update, remove, transact, setSettings, resetDemo }),
    [db, insert, update, remove, transact, setSettings, resetDemo],
  )
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore outside StoreProvider')
  return v
}

export const useDB = () => useStore().db
