import { hoursOf } from './slots'

const overlap = (a, b) => a.start < b.end && b.start < a.end

// HARD constraints, checked instantly on the client (works offline).
// Returns Map<sessionId, string[]> of reasons. The solver enforces the same rules server-side.
export function findConflicts(sessions, faculty = []) {
  const bad = new Map()
  const mark = (id, why) => bad.set(id, [...(bad.get(id) || []), why])

  for (let i = 0; i < sessions.length; i++) 
    for (let j = i + 1; j < sessions.length; j++) {
      const a = sessions[i], b = sessions[j]
      if (!overlap(a, b)) continue
      for (const [key, why] of [['faculty','Faculty double-booked'], ['room','Room double-booked'], ['section','Section double-booked']])
        if (a[key] && a[key] === b[key]) { mark(a.id, why); mark(b.id, why) }
    }

  const load = {}
  sessions.forEach(s => { load[s.faculty] = (load[s.faculty] || 0) + hoursOf(s) })
  faculty.forEach(f => {
    if (load[f.name] > f.maxHours)
      sessions.filter(s => s.faculty === f.name).forEach(s => mark(s.id, `Over ${f.maxHours}h weekly load`))
  })
  return bad
}
