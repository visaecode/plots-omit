import { db } from './db'
import { slotToRange } from '../lib/slots'

// [day 0-4, slot 0-4, section, faculty, room]
const rows = [
  [0,0,'DIT 1-1','M. Santos','LAB-1'],[0,1,'DIT 2-1','J. Reyes','LAB-2'],[0,2,'DIT 3-1','A. Cruz','RM-201'],[0,3,'DIT 1-1','L. Garcia','RM-202'],[0,4,'DIT 2-1','M. Lim','LAB-1'],
  [1,0,'DIT 1-2','A. Cruz','LAB-2'],[1,1,'DIT 2-2','L. Garcia','RM-201'],[1,3,'DIT 1-2','M. Lim','RM-202'],[1,4,'DIT 2-2','M. Santos','LAB-1'],
  [2,1,'DIT 2-3','J. Reyes','LAB-2'],[2,2,'DIT 3-3','M. Santos','RM-201'],[2,4,'DIT 2-3','A. Cruz','LAB-2'],
  [3,0,'DIT 1-1','M. Santos','LAB-1'],[3,2,'DIT 3-1','M. Lim','LAB-2'],[3,3,'DIT 1-1','J. Reyes','RM-202'],
  [4,0,'DIT 1-2','M. Lim','LAB-1'],[4,1,'DIT 2-2','A. Cruz','RM-201'],[4,2,'DIT 3-2','L. Garcia','LAB-2'],[4,4,'DIT 2-2','J. Reyes','RM-202'],
  [2,1,'DIT 3-2','J. Reyes','RM-202'], // demo clash: Reyes is double-booked on Wed 10 AM
]

export async function seedIfEmpty() {
  if (await db.sessions.count()) return
  await db.sessions.bulkAdd(rows.map(([d, s, section, faculty, room], i) => ({
    id: `s${i}`, sheet: 'IT', section, faculty, room, subject: section,
    ...slotToRange(d, s), pinned: false, status: 'live',
  })))
  await db.faculty.bulkAdd(['M. Santos','J. Reyes','A. Cruz','L. Garcia','M. Lim']
    .map((name, i) => ({ id: `f${i}`, name, maxHours: 12, prefersMorning: i % 2 === 0 })))
  await db.requests.bulkAdd([
    { id: 'r1', status: 'pending', name: 'Prof. Ana Cruz', note: 'Available Tuesday and Thursday, 8 AM–3 PM' },
    { id: 'r2', status: 'pending', name: 'Dr. Luis Garcia', note: 'Requesting Friday classes to move before 1 PM' },
  ])
}
