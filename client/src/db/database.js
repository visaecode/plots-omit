import Dexie from 'dexie';
import { isSupabaseConfigured, supabase, getAccessToken } from '../lib/supabase';
import {
  dayNameToNumber,
  dayNumberToName,
  publishSchedule,
  toApiTime,
  toUiTime,
} from '../lib/api';

export const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export const db = new Dexie('plots');

db.version(2).stores({
  terms: 'term_id, status',
  subjects: 'subject_id, subject_code',
  sections: 'section_id, section_name, program',
  rooms: 'room_id, room_name, room_type',
  specializations: '[faculty_id+subject_id], faculty_id, subject_id',
  faculty: '++id, faculty_id, employeeCode, name, status, maxLoad',
  blocks: '++id, entry_id, term_id, subject_id, section_id, facultyId, room_id, room, section, term, status',
  avail: '[facultyId+day+hour], facultyId',
  requests: '++id, request_id, entry_id, facultyId, status',
  outbox: '++id, table, op, at',
});

db.on('populate', () => {
  if (isSupabaseConfigured) return;

  db.terms.bulkAdd([
    { term_id: 1, school_year: '2025-2026', semester: '2nd', status: 'archived' },
    { term_id: 2, school_year: '2026-2027', semester: '1st', status: 'active' },
  ]);

  db.subjects.bulkAdd([
    { subject_id: 1, subject_code: 'IT101', title: 'Introduction to Computing', units: 3, lec_hours: 2, lab_hours: 3 },
    { subject_id: 2, subject_code: 'IT205', title: 'Data Structures', units: 3, lec_hours: 2, lab_hours: 3 },
    { subject_id: 3, subject_code: 'IT310', title: 'Systems Integration', units: 3, lec_hours: 3, lab_hours: 0 },
  ]);

  db.sections.bulkAdd([
    { section_id: 1, program: 'DIT', year_level: 1, section_name: 'DIT 1-1', shift: 'AM' },
    { section_id: 2, program: 'DIT', year_level: 2, section_name: 'DIT 2-2', shift: 'AM' },
    { section_id: 3, program: 'DIT', year_level: 3, section_name: 'DIT 3-3', shift: 'PM' },
  ]);

  db.rooms.bulkAdd([
    { room_id: 1, room_name: 'R201', room_type: 'lecture', capacity: 40, building: 'Main' },
    { room_id: 2, room_name: 'Lab 1', room_type: 'lab', capacity: 40, building: 'Annex' },
  ]);

  db.faculty.bulkAdd([
    {
      id: 1,
      faculty_id: 1,
      employeeCode: 'FAC-001',
      name: 'Dr. A. Reyes',
      email: 'reyes@omit.edu.ph',
      status: 'Full-Time',
      programs: ['DIT', 'DOMT'],
      qualifiedCourses: ['IT101', 'COMP 20133'],
      maxLoad: 18,
      maxPreps: 4,
      preferred_shift: 'morning',
    },
    {
      id: 2,
      faculty_id: 2,
      employeeCode: 'FAC-002',
      name: 'Prof. B. Cruz',
      email: 'cruz@omit.edu.ph',
      status: 'Part-Time',
      programs: ['DIT'],
      qualifiedCourses: ['IT205', 'COMP 20143'],
      maxLoad: 12,
      maxPreps: 2,
      preferred_shift: 'any',
    },
    {
      id: 3,
      faculty_id: 3,
      employeeCode: 'FAC-003',
      name: 'Engr. C. Santos',
      email: 'santos@omit.edu.ph',
      status: 'Full-Time',
      programs: ['DIT', 'DOMT'],
      qualifiedCourses: ['IT310', 'ITEC 301'],
      maxLoad: 21,
      maxPreps: 4,
      preferred_shift: 'afternoon',
    },
  ]);

  const block = (entryId, termId, subjectId, sectionId, facultyId, roomId, subject, section, room, day, start, end, term = 'current') => ({
    entry_id: entryId,
    term_id: termId,
    subject_id: subjectId,
    section_id: sectionId,
    faculty_id: facultyId,
    facultyId,
    room_id: roomId,
    subject,
    section,
    room,
    day,
    day_of_week: dayNumberToName(day),
    start,
    end,
    units: 3,
    term,
    status: 'draft',
    locked: false,
    is_pinned: false,
  });

  db.blocks.bulkAdd([
    block(1, 2, 1, 1, 1, 1, 'IT101', 'DIT 1-1', 'R201', 1, '08:00', '10:00'),
    block(2, 2, 2, 2, 2, 1, 'IT205', 'DIT 2-2', 'R201', 1, '09:00', '11:00'),
    block(3, 2, 3, 3, 3, 2, 'IT310', 'DIT 3-3', 'Lab 1', 3, '13:00', '16:00'),
    block(4, 1, 1, 1, 1, 1, 'IT101', 'DIT 1-1', 'R201', 2, '08:00', '10:00', 'prev'),
  ]);

  db.requests.bulkAdd([
    {
      request_id: 1,
      entry_id: 2,
      facultyId: 2,
      type: 'Part-time schedule',
      details: 'Available Tuesday and Thursday, 8:00 AM – 3:00 PM only.',
      status: 'pending',
    },
    {
      request_id: 2,
      entry_id: 1,
      facultyId: 1,
      type: 'Conflict or emergency',
      details: 'Requesting Friday afternoon classes to be scheduled before 1:00 PM.',
      status: 'pending',
    },
  ]);
});

export function resolveActiveAndPrevTerms(terms) {
  if (!terms.length) return { currentTerm: null, prevTerm: null };
  const sorted = [...terms].sort((a, b) => b.term_id - a.term_id);
  const active =
    sorted.find((t) => ['active', 'current', 'ongoing'].includes((t.status || '').toLowerCase())) ||
    sorted[0];
  const prev = sorted.find((t) => t.term_id !== active.term_id) || null;
  return { currentTerm: active, prevTerm: prev };
}

function normalizeFacultyType(raw) {
  return String(raw || '').toLowerCase().includes('part') ? 'Part-Time' : 'Full-Time';
}

function toDbFacultyType(uiStatus) {
  return String(uiStatus || '').toLowerCase().includes('part') ? 'part-time' : 'full-time';
}

/**
 * Merge hourly availability flags into contiguous (day_of_week, start_time, end_time) windows.
 */
function buildAvailabilityWindows(facultyId, slotRows) {
  const availableByDay = new Map();
  for (const row of slotRows) {
    if (row.state === 'unavailable') continue;
    const day = Number(row.day);
    const hour = Number(row.hour);
    if (!availableByDay.has(day)) availableByDay.set(day, new Set());
    availableByDay.get(day).add(hour);
  }

  const windows = [];
  for (const [day, hourSet] of availableByDay.entries()) {
    const hours = [...hourSet].sort((a, b) => a - b);
    let rangeStart = null;
    let prev = null;
    for (const h of hours) {
      if (rangeStart === null) {
        rangeStart = h;
        prev = h;
      } else if (h === prev + 1) {
        prev = h;
      } else {
        windows.push({
          faculty_id: Number(facultyId),
          day_of_week: dayNumberToName(day),
          start_time: `${String(rangeStart).padStart(2, '0')}:00:00`,
          end_time: `${String(prev + 1).padStart(2, '0')}:00:00`,
        });
        rangeStart = h;
        prev = h;
      }
    }
    if (rangeStart !== null) {
      windows.push({
        faculty_id: Number(facultyId),
        day_of_week: dayNumberToName(day),
        start_time: `${String(rangeStart).padStart(2, '0')}:00:00`,
        end_time: `${String(prev + 1).padStart(2, '0')}:00:00`,
      });
    }
  }
  return windows;
}

export async function hydrateFromServer() {
  if (!supabase || !navigator.onLine) return false;
  const token = await getAccessToken();
  if (!token) return false;

  const [
    termsRes,
    subjectsRes,
    sectionsRes,
    roomsRes,
    facultyRes,
    specsRes,
    availRes,
    entriesRes,
    requestsRes,
    usersRes,
  ] = await Promise.all([
    supabase.from('term').select('*').order('term_id', { ascending: false }),
    supabase.from('subject').select('*').order('subject_code'),
    supabase.from('section').select('*').order('section_name'),
    supabase.from('room').select('*').order('room_name'),
    supabase.from('faculty').select('*').order('faculty_id'),
    supabase.from('faculty_specialization').select('*'),
    supabase.from('faculty_availability').select('*'),
    supabase.from('schedule_entry').select('*').order('entry_id'),
    supabase.from('schedule_request').select('*').order('request_id', { ascending: false }),
    supabase.from('user_account').select('user_id, username, faculty_id, role'),
  ]);

  const errors = [
    termsRes.error,
    subjectsRes.error,
    sectionsRes.error,
    roomsRes.error,
    facultyRes.error,
    specsRes.error,
    availRes.error,
    entriesRes.error,
    requestsRes.error,
  ].filter(Boolean);

  if (errors.length) {
    throw new Error(errors[0].message);
  }

  const terms = termsRes.data || [];
  const subjects = subjectsRes.data || [];
  const sections = sectionsRes.data || [];
  const rooms = roomsRes.data || [];
  const facultyRows = facultyRes.data || [];
  const specs = specsRes.data || [];
  const avails = availRes.data || [];
  const entries = entriesRes.data || [];
  const requests = requestsRes.data || [];
  const users = usersRes.data || [];

  const { currentTerm, prevTerm } = resolveActiveAndPrevTerms(terms);
  const subjectById = Object.fromEntries(subjects.map((s) => [s.subject_id, s]));
  const sectionById = Object.fromEntries(sections.map((s) => [s.section_id, s]));
  const roomById = Object.fromEntries(rooms.map((r) => [r.room_id, r]));
  const userById = Object.fromEntries(users.map((u) => [u.user_id, u]));

  const specsByFaculty = new Map();
  for (const sp of specs) {
    const code = subjectById[sp.subject_id]?.subject_code;
    if (!code) continue;
    if (!specsByFaculty.has(sp.faculty_id)) specsByFaculty.set(sp.faculty_id, []);
    specsByFaculty.get(sp.faculty_id).push(code);
  }

  const mappedFaculty = facultyRows.map((f) => ({
    id: f.faculty_id,
    faculty_id: f.faculty_id,
    employeeCode: `FAC-${String(f.faculty_id).padStart(3, '0')}`,
    name: f.full_name,
    full_name: f.full_name,
    email: '',
    status: normalizeFacultyType(f.faculty_type),
    faculty_type: f.faculty_type,
    programs: ['DIT', 'DOMT'],
    qualifiedCourses: specsByFaculty.get(f.faculty_id) || [],
    maxLoad: Number(f.load_limit_hrs) || 18,
    load_limit_hrs: Number(f.load_limit_hrs) || 18,
    maxPreps: normalizeFacultyType(f.faculty_type) === 'Part-Time' ? 2 : 4,
    eval_status: f.eval_status || 'active',
    preferred_shift: f.preferred_shift || 'any',
  }));

  const mappedBlocks = entries.map((e) => {
    const subj = subjectById[e.subject_id];
    const sec = sectionById[e.section_id];
    const rm = roomById[e.room_id];
    const termTag =
      currentTerm && e.term_id === currentTerm.term_id
        ? 'current'
        : prevTerm && e.term_id === prevTerm.term_id
          ? 'prev'
          : String(e.term_id);

    return {
      id: e.entry_id,
      entry_id: e.entry_id,
      term_id: e.term_id,
      subject_id: e.subject_id,
      section_id: e.section_id,
      faculty_id: e.faculty_id,
      facultyId: e.faculty_id,
      room_id: e.room_id,
      subject: subj?.subject_code || `SUB-${e.subject_id}`,
      section: sec?.section_name || `SEC-${e.section_id}`,
      room: rm?.room_name || 'TBA',
      units: subj?.units || 3,
      day: dayNameToNumber(e.day_of_week),
      day_of_week: e.day_of_week,
      start: toUiTime(e.start_time),
      end: toUiTime(e.end_time),
      term: termTag,
      status: (e.status || 'draft').toLowerCase(),
      locked: Boolean(e.is_pinned),
      is_pinned: Boolean(e.is_pinned),
    };
  });

  const mappedAvail = [];
  for (const av of avails) {
    const dayNum = dayNameToNumber(av.day_of_week);
    const startH = Number(String(av.start_time).split(':')[0]);
    const endH = Number(String(av.end_time).split(':')[0]);
    for (let h = startH; h < endH; h += 1) {
      mappedAvail.push({
        facultyId: av.faculty_id,
        day: dayNum,
        hour: h,
        state: 'available',
      });
    }
  }

  const mappedRequests = requests.map((r) => {
    const submitter = userById[r.submitted_by];
    return {
      id: r.request_id,
      request_id: r.request_id,
      entry_id: r.entry_id,
      submitted_by: r.submitted_by,
      facultyId: submitter?.faculty_id || null,
      type: r.request_type,
      details: r.reason,
      status: (r.status || 'Pending').toLowerCase(),
      remarks: r.remarks || '',
      decided_by: r.decided_by || null,
      decided_on: r.decided_on || null,
    };
  });

  await db.transaction(
    'rw',
    [db.terms, db.subjects, db.sections, db.rooms, db.specializations, db.faculty, db.blocks, db.avail, db.requests],
    async () => {
      await db.terms.clear();
      await db.subjects.clear();
      await db.sections.clear();
      await db.rooms.clear();
      await db.specializations.clear();
      await db.faculty.clear();
      await db.blocks.clear();
      await db.avail.clear();
      await db.requests.clear();

      if (terms.length) await db.terms.bulkPut(terms);
      if (subjects.length) await db.subjects.bulkPut(subjects);
      if (sections.length) await db.sections.bulkPut(sections);
      if (rooms.length) await db.rooms.bulkPut(rooms);
      if (specs.length) await db.specializations.bulkPut(specs);
      if (mappedFaculty.length) await db.faculty.bulkPut(mappedFaculty);
      if (mappedBlocks.length) await db.blocks.bulkPut(mappedBlocks);
      if (mappedAvail.length) await db.avail.bulkPut(mappedAvail);
      if (mappedRequests.length) await db.requests.bulkPut(mappedRequests);
    }
  );

  return true;
}

export async function queue(table, op, data) {
  await db.outbox.add({ table, op, data, at: Date.now() });
}

async function syncFacultySpecializations(facultyId, qualifiedCourses = []) {
  if (!supabase || !facultyId) return;
  const subjects = await db.subjects.toArray();
  const codeToId = new Map(subjects.map((s) => [s.subject_code.toUpperCase(), s.subject_id]));

  await supabase.from('faculty_specialization').delete().eq('faculty_id', facultyId);

  const rows = [...new Set(qualifiedCourses)]
    .map((code) => codeToId.get(String(code).trim().toUpperCase()))
    .filter(Boolean)
    .map((subject_id) => ({ faculty_id: Number(facultyId), subject_id }));

  if (rows.length) {
    const { error } = await supabase.from('faculty_specialization').insert(rows);
    if (error) throw new Error(error.message);
  }
}

async function replayOutboxItem(item) {
  const { table, op, data } = item;

  if (table === 'blocks') {
    if (op === 'publish') {
      const termId = data?.term_id;
      if (termId) await publishSchedule(termId);
      return;
    }

    if (op === 'delete') {
      const entryId = data?.entry_id;
      if (entryId) {
        const { error } = await supabase.from('schedule_entry').delete().eq('entry_id', entryId);
        if (error) throw new Error(error.message);
      }
      return;
    }

    if (op === 'duplicate-prev') {
      const entries = data?.entries || [];
      if (entries.length) {
        const { error } = await supabase.from('schedule_entry').insert(entries);
        if (error) throw new Error(error.message);
      }
      return;
    }

    const local = data?.id ? await db.blocks.get(data.id) : null;
    if (!local) return;

    const payload = {
      term_id: Number(local.term_id),
      subject_id: Number(local.subject_id),
      section_id: Number(local.section_id),
      faculty_id: local.facultyId ? Number(local.facultyId) : null,
      room_id: local.room_id ? Number(local.room_id) : null,
      day_of_week: dayNumberToName(local.day),
      start_time: toApiTime(local.start),
      end_time: toApiTime(local.end),
      status: local.status || 'draft',
      is_pinned: Boolean(local.locked),
    };

    if (local.entry_id) {
      const { error } = await supabase
        .from('schedule_entry')
        .update(op === 'lock' ? { is_pinned: Boolean(local.locked) } : payload)
        .eq('entry_id', local.entry_id);
      if (error) throw new Error(error.message);
    } else {
      const { data: inserted, error } = await supabase
        .from('schedule_entry')
        .insert(payload)
        .select('entry_id')
        .single();
      if (error) throw new Error(error.message);
      if (inserted?.entry_id) {
        await db.blocks.update(local.id, { entry_id: inserted.entry_id });
      }
    }
    return;
  }

  if (table === 'faculty') {
    if (op === 'delete') {
      const fid = data?.faculty_id;
      if (fid) {
        const { error } = await supabase.from('faculty').delete().eq('faculty_id', fid);
        if (error) throw new Error(error.message);
      }
      return;
    }

    if (op === 'import') {
      const rows = (data?.rows || []).map((r) => ({
        full_name: r.name,
        faculty_type: toDbFacultyType(r.status),
        load_limit_hrs: Number(r.maxLoad) || 18,
        eval_status: r.eval_status || 'active',
        preferred_shift: r.preferred_shift || 'any',
      }));
      if (rows.length) {
        const { error } = await supabase.from('faculty').insert(rows);
        if (error) throw new Error(error.message);
      }
      return;
    }

    const local = data?.id ? await db.faculty.get(data.id) : null;
    if (!local) return;

    const payload = {
      full_name: local.name,
      faculty_type: toDbFacultyType(local.status),
      load_limit_hrs: Number(local.maxLoad) || 18,
      eval_status: local.eval_status || 'active',
      preferred_shift: local.preferred_shift || 'any',
    };

    if (local.faculty_id) {
      const { error } = await supabase
        .from('faculty')
        .update(payload)
        .eq('faculty_id', local.faculty_id);
      if (error) throw new Error(error.message);
      await syncFacultySpecializations(local.faculty_id, local.qualifiedCourses || []);
    } else {
      const { data: inserted, error } = await supabase
        .from('faculty')
        .insert(payload)
        .select('faculty_id')
        .single();
      if (error) throw new Error(error.message);
      if (inserted?.faculty_id) {
        await db.faculty.update(local.id, { faculty_id: inserted.faculty_id });
        await syncFacultySpecializations(inserted.faculty_id, local.qualifiedCourses || []);
      }
    }
    return;
  }

  if (table === 'avail') {
    const facultyId = Number(data?.facultyId);
    if (!facultyId) return;

    if (data?.preferred_shift) {
      const { error: shiftErr } = await supabase
        .from('faculty')
        .update({ preferred_shift: data.preferred_shift })
        .eq('faculty_id', facultyId);
      if (shiftErr) {
        console.warn('Could not update preferred_shift (RLS):', shiftErr.message);
      }
    }

    const slots = await db.avail.where('facultyId').equals(facultyId).toArray();
    const windows = buildAvailabilityWindows(facultyId, slots);

    const { error: delErr } = await supabase
      .from('faculty_availability')
      .delete()
      .eq('faculty_id', facultyId);
    if (delErr) throw new Error(delErr.message);

    if (windows.length) {
      const { error: insErr } = await supabase.from('faculty_availability').insert(windows);
      if (insErr) throw new Error(insErr.message);
    }
    return;
  }

  if (table === 'requests') {
    const local = data?.id ? await db.requests.get(data.id) : null;
    if (op === 'update' && (data?.request_id || local?.request_id)) {
      const reqId = data?.request_id || local.request_id;
      const statusTitle =
        String(data?.status || local.status || 'pending').replace(/^\w/, (c) => c.toUpperCase());
      const { error } = await supabase
        .from('schedule_request')
        .update({
          status: statusTitle,
          remarks: data?.remarks ?? local?.remarks ?? null,
          decided_by: data?.decided_by ?? null,
          decided_on: new Date().toISOString(),
        })
        .eq('request_id', reqId);
      if (error) throw new Error(error.message);
      return;
    }

    if (op === 'add' && local) {
      const { data: inserted, error } = await supabase
        .from('schedule_request')
        .insert({
          entry_id: Number(local.entry_id),
          submitted_by: Number(local.submitted_by),
          request_type: local.type,
          reason: local.details,
          status: 'Pending',
        })
        .select('request_id')
        .single();
      if (error) throw new Error(error.message);
      if (inserted?.request_id) {
        await db.requests.update(local.id, { request_id: inserted.request_id });
      }
    }
  }
}

let isSyncing = false;
export async function sync() {
  if (!navigator.onLine || isSyncing || !supabase) return;
  const token = await getAccessToken();
  if (!token) return;

  isSyncing = true;
  try {
    const items = await db.outbox.orderBy('id').toArray();
    for (const item of items) {
      await replayOutboxItem(item);
      await db.outbox.delete(item.id);
    }
    await hydrateFromServer();
  } catch (err) {
    console.warn('Sync paused:', err?.message || err);
  } finally {
    isSyncing = false;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', sync);
}
