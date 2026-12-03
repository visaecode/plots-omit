import Dexie from 'dexie';

export const API = import.meta.env.VITE_API_URL || '/api';

export const db = new Dexie('plots');

db.version(1).stores({
  faculty: '++id, employeeCode, name, email, status, maxLoad',
  blocks: '++id, facultyId, room, section, term, status', // term: current|prev, status: draft|published
  avail: '[facultyId+day+hour], facultyId',               // state: preferred|available|unavailable
  requests: '++id, facultyId, status',
  outbox: '++id, table, at',
});

db.on('populate', () => {
  db.faculty.bulkAdd([
    {
      employeeCode: 'FAC-001',
      name: 'Dr. A. Reyes',
      email: 'reyes@omit.edu.ph',
      status: 'Full-Time',
      programs: ['DIT', 'DOMT'],
      qualifiedCourses: ['IT101', 'COMP 20133'],
      maxLoad: 18,
      maxPreps: 4,
    },
    {
      employeeCode: 'FAC-002',
      name: 'Prof. B. Cruz',
      email: 'cruz@omit.edu.ph',
      status: 'Part-Time',
      programs: ['DIT'],
      qualifiedCourses: ['IT205', 'COMP 20143'],
      maxLoad: 12,
      maxPreps: 2,
    },
    {
      employeeCode: 'FAC-003',
      name: 'Engr. C. Santos',
      email: 'santos@omit.edu.ph',
      status: 'Full-Time',
      programs: ['DIT', 'DOMT'],
      qualifiedCourses: ['IT310', 'ITEC 301'],
      maxLoad: 21,
      maxPreps: 4,
    },
  ]);

  const block = (facultyId, subject, section, room, day, start, end, term = 'current') => ({
    facultyId,
    subject,
    section,
    room,
    day,
    start,
    end,
    units: 3,
    term,
    status: 'draft',
    locked: false,
  });

  db.blocks.bulkAdd([
    block(1, 'IT101', 'DIT 1-1', 'R201', 1, '08:00', '10:00'),
    block(2, 'IT205', 'DIT 2-2', 'R201', 1, '09:00', '11:00'),
    block(3, 'IT310', 'DIT 3-3', 'Lab 1', 3, '13:00', '16:00'),
    block(1, 'IT101', 'DIT 1-1', 'R201', 2, '08:00', '10:00', 'prev'),
  ]);

  db.requests.bulkAdd([
    {
      facultyId: 2,
      type: 'Part-time schedule',
      details: 'Available Tuesday and Thursday, 8:00 AM – 3:00 PM only.',
      status: 'pending',
    },
    {
      facultyId: 1,
      type: 'Conflict or emergency',
      details: 'Requesting Friday afternoon classes to be scheduled before 1:00 PM.',
      status: 'pending',
    },
  ]);
});

export async function queue(table, op, data) {
  await db.outbox.add({ table, op, data, at: Date.now() });
}

let isSyncing = false;
export async function sync() {
  if (!navigator.onLine || isSyncing) return;
  const items = await db.outbox.toArray();
  if (!items.length) return;

  isSyncing = true;
  try {
    const res = await fetch(`${API}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(items),
    });
    if (res.ok) {
      await db.outbox.bulkDelete(items.map((item) => item.id));
    }
  } catch {
    // Keep queued in IndexedDB for next retry
  } finally {
    isSyncing = false;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', sync);
}
