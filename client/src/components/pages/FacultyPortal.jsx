import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileText, Send } from 'lucide-react';
import { db, queue } from '../../db/database';
import { useAuth } from '../../lib/auth';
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
          {/* <h2>My Teaching Schedule</h2>
          <p className="muted">Your published class assignments for the current semester.</p> */}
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

const NEXT_STATE = {
  available: 'preferred',
  preferred: 'unavailable',
  unavailable: 'available',
};

export function Availability() {
  const { user } = useAuth();
  const rows = useLiveQuery(
    () =>
      user?.facultyId
        ? db.avail.where('facultyId').equals(user.facultyId).toArray()
        : [],
    [user?.facultyId],
    []
  );

  const getState = (day, hour) =>
    rows.find((r) => r.day === day && r.hour === hour)?.state || 'available';

  const handleToggle = async (day, hour) => {
    if (!user?.facultyId) return;
    const next = NEXT_STATE[getState(day, hour)];
    await db.avail.put({
      facultyId: user.facultyId,
      day,
      hour,
      state: next,
    });
    await queue('avail', 'put', { facultyId: user.facultyId, day, hour, state: next });
  };

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <h2>Availability & Time Preferences</h2>
          <p className="muted">
            Click any time slot to cycle between Available, Preferred, and Unavailable. Saved locally and synced automatically.
          </p>
        </div>

        <div className="legend-bar">
          <span className="legend-item">
            <i className="swatch available" /> Available
          </span>
          <span className="legend-item">
            <i className="swatch preferred" /> Preferred
          </span>
          <span className="legend-item">
            <i className="swatch unavailable" /> Unavailable
          </span>
        </div>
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
                        {st === 'available' ? 'Available' : st}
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
  const list = useLiveQuery(
    () =>
      user?.facultyId
        ? db.requests.where('facultyId').equals(user.facultyId).toArray()
        : [],
    [user?.facultyId],
    []
  );
  const [form, setForm] = useState({ type: 'New schedule', details: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user?.facultyId) return;
    const id = await db.requests.add({
      ...form,
      facultyId: user.facultyId,
      status: 'pending',
    });
    await queue('requests', 'add', { id });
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

        <button type="submit" className="btn btn-primary">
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
