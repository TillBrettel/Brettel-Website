import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

/**
 * Lädt Daten und hält sie per Supabase Realtime aktuell.
 *
 * @param {() => Promise<{data, error}>} queryFn   Supabase-Abfrage
 * @param {object}   opts
 * @param {string[]} opts.tables     Tabellen, deren Änderungen ein Neuladen auslösen
 * @param {string}   opts.filter     Realtime-Filter, z. B. `family_id=eq.<id>`
 * @param {any[]}    opts.deps       Abhängigkeiten der Abfrage
 * @param {boolean}  opts.enabled
 */
export function useRealtimeQuery(queryFn, { tables = [], filter, deps = [], enabled = true } = {}) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const fnRef = useRef(queryFn)
  fnRef.current = queryFn
  const timer = useRef()

  const load = useCallback(async () => {
    if (!enabled) return
    const { data, error } = await fnRef.current()
    setError(error ?? null)
    if (!error) setData(data)
    setLoading(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps])

  useEffect(() => {
    setLoading(true)
    load()
  }, [load])

  // Mehrere Events in kurzer Folge bündeln
  const scheduleReload = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(load, 120)
  }, [load])

  const tableKey = tables.join(',')
  useEffect(() => {
    if (!enabled || !tables.length) return
    let ch = supabase.channel(`rq-${tableKey}-${filter ?? 'all'}-${Math.random().toString(36).slice(2, 8)}`)
    for (const table of tables) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, scheduleReload)
    }
    ch.subscribe()
    return () => { clearTimeout(timer.current); supabase.removeChannel(ch) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, tableKey, filter, scheduleReload])

  return { data, setData, error, loading, reload: load }
}
