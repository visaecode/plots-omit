import Dexie from 'dexie'

// Local-first store. Everything is written here FIRST; the cloud is a sync target.
export const db = new Dexie('FacultyScheduler')
db.version(1).stores({
  sessions: 'id, sheet, faculty, room, section, start, pinned, status', // status: 'draft' | 'live'
  faculty:  'id, name',
  requests: 'id, status',
  outbox:   '++seq', // actions waiting to sync when Wi-Fi returns
})
