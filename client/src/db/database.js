import Dexie from 'dexie';

export const db = new Dexie('DeptSchedulerDB');

// Define tables and indexed fields (fields you will search or filter by)
db.version(1).stores({
  faculty: '++id, name, maxUnits',
  rooms: '++id, code, type, capacity',
  subjects: '++id, code, title, units, roomType, section',
  schedule_blocks: '++id, subjectId, facultyId, roomId, day, startTime, endTime, isPinned, status',
  sync_outbox: '++id, tableName, recordId, action, timestamp'
});

// Helper function: saves a schedule change locally AND queues it for Node.js sync
export async function saveScheduleBlockOffline(blockData) {
  return await db.transaction('rw', db.schedule_blocks, db.sync_outbox, async () => {
    const id = await db.schedule_blocks.put({
      ...blockData,
      status: blockData.status || 'draft',
      updatedAt: new Date().toISOString()
    });

    await db.sync_outbox.add({
      tableName: 'schedule_blocks',
      recordId: id,
      action: blockData.id ? 'UPDATE' : 'CREATE',
      payload: { ...blockData, id },
      timestamp: Date.now()
    });

    return id;
  });
}