import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { findConflicts } from '../lib/constraints'
import * as api from '../lib/api'

// single source of truth for the UI. components never touch Dexie directly.
export function useSchedule(sheet) {
  const sessions = useLiveQuery(() => db.sessions.where('sheet').equals(sheet).toArray(), [sheet], [])
  const faculty  = useLiveQuery(() => db.faculty.toArray(), [], [])
  const requests = useLiveQuery(() => db.requests.where('status').equals('pending').toArray(), [], [])
  const [online, setOnline] = useState(navigator.onLine)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const on = () => { setOnline(true); flushOutbox() }, off = () => setOnline(false)
    addEventListener('online', on); addEventListener('offline', off)
    return () => { removeEventListener('online', on); removeEventListener('offline', off) }
  }, [])

  const conflicts = useMemo(() => findConflicts(sessions, faculty), [sessions, faculty])
  const draftCount = sessions.filter(s => s.status === 'draft').length

  // Every edit lands as DRAFT. Nobody is notified.
  const move = (id, start, end) => db.sessions.update(id, { start, end, status: 'draft' })
  const togglePin = s => db.sessions.update(s.id, { pinned: !s.pinned })
  const resolveRequest = (id, status) => db.requests.update(id, { status })

  // "Auto-generate remaining": pinned blocks stay fixed, the solver fills the rest.
  async function autoPlot() {
    setBusy(true)
    try {
      const placed = await api.solve(sessions, faculty)
      await db.transaction('rw', db.sessions, async () => {
        for (const p of placed) {
          const s = sessions.find(x => x.id === p.id)
          if (s && !s.pinned) await db.sessions.update(p.id, { start: p.start, end: p.end, status: 'draft' })
        }
      })
      setNotice('Re-plotted. Pinned blocks were not moved.')
    } catch (e) { setNotice(`Auto-plot unavailable: ${e.message}`) }
    setBusy(false)
  }

  async function publish() {
    const drafts = sessions.filter(s => s.status === 'draft')
    if (!online) return setNotice('Go online to publish. Your draft is safe on this device.')
    if (conflicts.size) return setNotice('Resolve the overlaps before publishing.')
    try {
      await api.publish(sessions)
      await db.sessions.bulkPut(drafts.map(s => ({ ...s, status: 'live' })))
      setNotice('Published. Faculty have been notified.')
    } catch {
      await db.outbox.add({ type: 'publish', at: Date.now() })
      setNotice('Queued. Will publish when the server is reachable.')
    }
  }

  async function flushOutbox() {
    // TODO: replay db.outbox items to FastAPI/Supabase, then clear them.
  }

  return { sessions, faculty, requests, conflicts, draftCount, online, busy, notice, setNotice, move, togglePin, resolveRequest, autoPlot, publish }
}
