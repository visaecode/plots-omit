import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileText, Send, Save } from 'lucide-react';
import { db, queue, sync } from '../../db/database';
import { useAuth } from '../../lib/roles';
import { exportSchedulePDF, DAYS, HOURS } from '../../lib/scheduleUtils';
import Sheet from '../../common/Sheet';
import Timetable from '../../common/Timetable';

export function FacSchedule() {
  const { user } = useAuth();
  const blocks = useLiveQuery(
    () =>
      user?.facultyId
        ? db.blocks
            .where('facultyId')
            .equals(user.facultyId)
            .filter((b) => b.term === 'current' && b.status === 'published')
            .toArray()
        : [],
    [user?.facultyId],
    []
  );

  const facMap = user?.facultyId ? { [user.facultyId]: { name: user.name } } : {};

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <h2>My Teaching Schedule</h2>
          <p className="muted">Your published class assignments for the current semester.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!blocks.length}
          onClick={() => exportSchedulePDF(blocks, facMap, `${user.name} Teaching Schedule`)}
        >
          <FileText size={15} />
          <span>Export PDF</span>
        </button>
      </div>

      <div className="card-panel">
        {blocks.length ? (
          <Timetable blocks={blocks} fac={facMap} />
        ) : (
          <p className="empty">No published classes have been assigned to you yet.</p>
        )}
      </div>
    </div>
  );
}

export function Availability() {
  const { user } = useAuth();
  const facRecord = useLiveQuery(
    () => (user?.facultyId ? db.faculty.where('faculty_id').equals(user.facultyId).first() : null),
    [user?.facultyId],
    null
  );
  const rows = useLiveQuery(
    () =>
      user?.facultyId
        ? db.avail.where('facultyId').equals(user.facultyId).toArray()
        : [],
    [user?.facultyId],
    []
  );
  const [savedMsg, setSavedMsg] = useState('');
  const syncTimer = useRef(null);

  const getState = (day, hour) =>
    rows.find((r) => r.day === day && r.hour === hour)?.state || 'unavailable';

  const scheduleSync = (preferredShift) => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(async () => {
      await db.outbox
        .where('table')
        .equals('avail')
        .filter((x) => x.data?.facultyId === user.facultyId)
        .delete();
      await queue('avail', 'sync-faculty', {
        facultyId: user.facultyId,
        preferred_shift: preferredShift,
      });
      await sync();
      setSavedMsg('Availability synced.');
    }, 500);
  };

  const handleToggle = async (day, hour) => {
    if (!user?.facultyId) return;
    setSavedMsg('');
    const current = getState(day, hour);
    const next = current === 'available' ? 'unavailable' : 'available';
    await db.avail.put({
      facultyId: user.facultyId,
      day,
      hour,
      state: next,
    });
    scheduleSync(undefined);
  };

  const handleShiftChange = async (nextShift) => {
    if (!user?.facultyId) return;
    setSavedMsg('');
    if (facRecord?.id) {
      await db.faculty.update(facRecord.id, { preferred_shift: nextShift });
    }
    scheduleSync(nextShift);
  };

  const handleSaveNow = async () => {
    if (!user?.facultyId) return;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    await db.outbox
      .where('table')
      .equals('avail')
      .filter((x) => x.data?.facultyId === user.facultyId)
      .delete();
    await queue('avail', 'sync-faculty', {
      facultyId: user.facultyId,
      preferred_shift: facRecord?.preferred_shift,
    });
    await sync();
    setSavedMsg('Availability saved and synced.');
  };

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <h2>Availability & Time Preferences</h2>
          <p className="muted">
            Click any time slot to toggle Available vs. Unavailable. Contiguous hours sync to your official availability windows.
          </p>
        </div>

        <div className="action-bar">
          <label className="inline-label">
            <span>Preferred Shift</span>
            <select
              className="form-control input-sm"
              value={facRecord?.preferred_shift || 'any'}
              onChange={(e) => handleShiftChange(e.target.value)}
            >
              <option value="any">Any</option>
              <option value="morning">Morning (AM)</option>
              <option value="afternoon">Afternoon (PM)</option>
            </select>
          </label>
          <button type="button" className="btn btn-primary" onClick={handleSaveNow}>
            <Save size={14} />
            <span>Save & Sync</span>
          </button>
        </div>
      </div>

      {savedMsg && <p className="muted">{savedMsg}</p>}

      <div className="legend-bar" style={{ marginBottom: 12 }}>
        <span className="legend-item">
          <i className="swatch available" /> Available
        </span>
        <span className="legend-item">
          <i className="swatch unavailable" /> Unavailable
        </span>
      </div>

      <div className="card-panel">
        <div className="sheet-wrap no-border-top">
          <table className="sheet av">
            <thead>
              <tr>
                <th className="rn">Time</th>
                {DAYS.slice(1).map((d) => (
                  <th key={d}>{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {HOURS.map((h) => (
                <tr key={h}>
                  <td className="rn">{String(h).padStart(2, '0')}:00</td>
                  {DAYS.slice(1).map((_, i) => {
                    const st = getState(i + 1, h);
                    return (
                      <td
                        key={i}
                        className={`slot ${st}`}
                        onClick={() => handleToggle(i + 1, h)}
                      >
                        {st === 'available' ? 'Available' : 'Unavailable'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function Requests() {
  const { user } = useAuth();
  const blocks = useLiveQuery(
    () =>
      db.blocks
        .where('term')
        .equals('current')
        .filter((b) => Boolean(b.entry_id))
        .toArray(),
    [],
    []
  );
  const myBlocks = blocks.filter((b) => b.facultyId === user?.facultyId);
  const entryChoices = myBlocks.length ? myBlocks : blocks;

  const list = useLiveQuery(
    () =>
      user?.facultyId
        ? db.requests.where('facultyId').equals(user.facultyId).toArray()
        : [],
    [user?.facultyId],
    []
  );
  const [form, setForm] = useState({ entryId: '', type: 'New schedule', details: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user?.facultyId || !form.entryId) return;
    const id = await db.requests.add({
      entry_id: Number(form.entryId),
      submitted_by: user.userId,
      facultyId: user.facultyId,
      type: form.type,
      details: form.details,
      status: 'pending',
    });
    await queue('requests', 'add', { id });
    await sync();
    setForm({ ...form, details: '' });
  };

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <h2>Schedule Concern or Request</h2>
          <p className="muted">
            Submit scheduling preferences, part-time availability notes, or conflict reports to the department head.
          </p>
        </div>
      </div>

      <form className="card-panel form-panel" onSubmit={handleSubmit}>
        <label className="form-label">
          <span>Related Class Entry *</span>
          <select
            required
            className="form-control"
            value={form.entryId}
            onChange={(e) => setForm({ ...form, entryId: e.target.value })}
          >
            <option value="">Select class block</option>
            {entryChoices.map((b) => (
              <option key={b.entry_id} value={b.entry_id}>
                {b.subject} · {b.section} ({DAYS[b.day]} {b.start}–{b.end} · {b.room})
              </option>
            ))}
          </select>
        </label>

        <label className="form-label">
          <span>Request Type</span>
          <select
            className="form-control"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
          >
            <option>New schedule</option>
            <option>Part-time schedule</option>
            <option>Conflict or emergency</option>
            <option>Other</option>
          </select>
        </label>

        <label className="form-label">
          <span>Details *</span>
          <textarea
            required
            rows="4"
            className="form-control"
            placeholder="Describe your preferred days, time constraints, or schedule conflict..."
            value={form.details}
            onChange={(e) => setForm({ ...form, details: e.target.value })}
          />
        </label>

        <button type="submit" className="btn btn-primary" disabled={!entryChoices.length}>
          <Send size={15} />
          <span>Send to Department Head</span>
        </button>
      </form>

      <div className="card-panel">
        <div className="panel-head">
          <h3>My Submitted Requests</h3>
          <span className="muted">{list.length} total</span>
        </div>
        <Sheet
          rows={list}
          emptyText="You have not submitted any schedule requests."
          cols={[
            { k: 'type', label: 'Type' },
            { k: 'details', label: 'Details' },
            {
              k: 'status',
              label: 'Status',
              cls: (r) =>
                r.status === 'approved'
                  ? 'cell-ok'
                  : r.status === 'declined'
                    ? 'cell-bad'
                    : 'cell-warn',
            },
          ]}
        />
      </div>
    </div>
  );
}
