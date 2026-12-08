import { getAccessToken } from './supabase';

export const API_BASE = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

export const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function dayNumberToName(dayNum) {
  return DAY_NAMES[Number(dayNum)] || 'Monday';
}

export function dayNameToNumber(dayName) {
  const idx = DAY_NAMES.findIndex((d) => d.toLowerCase() === String(dayName || '').toLowerCase());
  return idx > 0 ? idx : 1;
}

export function toApiTime(timeStr) {
  const clean = String(timeStr || '07:00').trim();
  const parts = clean.split(':');
  const hh = String(parts[0] || '07').padStart(2, '0');
  const mm = String(parts[1] || '00').padStart(2, '0');
  const ss = String(parts[2] || '00').padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function toUiTime(timeStr) {
  return String(timeStr || '07:00:00').slice(0, 5);
}

async function apiFetch(path, options = {}) {
  const token = await getAccessToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  let payload;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const detail =
      typeof payload?.detail === 'string'
        ? payload.detail
        : Array.isArray(payload?.detail)
          ? payload.detail.map((d) => d.msg).join('; ')
          : `Request failed (${res.status})`;
    const err = new Error(detail);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }

  return payload;
}

export function checkHealth() {
  return apiFetch('/', { method: 'GET' });
}

export function autoPlotSchedule({
  termId,
  assignments,
  saveDraft = true,
  timeLimitSeconds = 10.0,
}) {
  return apiFetch('/api/v1/schedule/auto-plot', {
    method: 'POST',
    body: JSON.stringify({
      term_id: Number(termId),
      assignments: assignments.map((a) => ({
        section_id: Number(a.section_id),
        subject_id: Number(a.subject_id),
      })),
      save_draft: saveDraft,
      time_limit_seconds: timeLimitSeconds,
    }),
  });
}

export function validateScheduleBlock({
  entryId = null,
  termId,
  subjectId,
  sectionId,
  facultyId,
  roomId,
  dayOfWeek,
  startTime,
  endTime,
}) {
  return apiFetch('/api/v1/schedule/validate', {
    method: 'POST',
    body: JSON.stringify({
      entry_id: entryId ? Number(entryId) : null,
      term_id: Number(termId),
      subject_id: Number(subjectId),
      section_id: Number(sectionId),
      faculty_id: Number(facultyId),
      room_id: Number(roomId),
      day_of_week: typeof dayOfWeek === 'number' ? dayNumberToName(dayOfWeek) : dayOfWeek,
      start_time: toApiTime(startTime),
      end_time: toApiTime(endTime),
    }),
  });
}

export function publishSchedule(termId) {
  return apiFetch('/api/v1/schedule/publish', {
    method: 'POST',
    body: JSON.stringify({
      term_id: Number(termId),
    }),
  });
}
