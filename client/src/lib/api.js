import { rangeToSlot, slotToRange } from './slots'

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

// Ask the OR-Tools solver to place everything. Pinned blocks are sent as fixed.
export async function solve(sessions, faculty) {
  const payload = {
    sessions: sessions.map(s => ({ id: s.id, faculty: s.faculty, room: s.room, section: s.section, pinned: s.pinned, ...rangeToSlot(s) })),
    faculty,
  }
  const res = await fetch(`${BASE}/solve`, json(payload))
  if (!res.ok) throw new Error((await res.json()).detail || 'Solver failed')
  const { placements } = await res.json()
  return placements.map(p => ({ id: p.id, ...slotToRange(p.day, p.slot) }))
}

// Publishing is the ONLY moment faculty get notified.
export async function publish(sessions) {
  const res = await fetch(`${BASE}/publish`, json({ sessions }))
  if (!res.ok) throw new Error('Publish failed')
  return res.json()
}
