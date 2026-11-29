import Dexie from 'dexie';

export const db = new Dexie('DeptSchedulerDB');

db.version(1).stores({
  faculty: '++id, employeeCode, name, status, maxUnits',
  rooms: '++id, code, type, capacity',
  subjects: '++id, code, title, units, roomType, section, program',
  schedule_blocks: '++id, subjectId, facultyId, roomId, day, startTime, endTime, isPinned, status',
  sync_outbox: '++id, tableName, recordId, action, timestamp'
});

export async function saveFacultyOffline(facultyData) {
  return await db.transaction('rw', db.faculty, db.sync_outbox, async () => {
    const payload = {
      ...facultyData,
      updatedAt: new Date().toISOString()
    };

    const id = await db.faculty.put(payload);

    await db.sync_outbox.add({
      tableName: 'faculty',
      recordId: id,
      action: facultyData.id ? 'UPDATE' : 'CREATE',
      payload: { ...payload, id },
      timestamp: Date.now()
    });

    return id;
  });
}

export async function deleteFacultyOffline(id) {
  return await db.transaction('rw', db.faculty, db.sync_outbox, async () => {
    await db.faculty.delete(id);
    await db.sync_outbox.add({
      tableName: 'faculty',
      recordId: id,
      action: 'DELETE',
      payload: { id },
      timestamp: Date.now()
    });
  });
}