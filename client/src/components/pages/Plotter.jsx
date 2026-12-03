import { useMemo, useState } from 'react';
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import "@fullcalendar/react/skeleton.css";
import { useLiveQuery } from 'dexie-react-hooks';
import { Sparkles, Copy, Send, Plus, Pin, PinOff, Trash2, X, AlertTriangle } from 'lucide-react';
import { db, queue, API } from '../../db/database';
import { useAuth } from '../../lib/auth';
import { DAYS, hasConflict, getConflictReasons } from '../../lib/scheduleUtils';

const REF = '2024-01-0';
const fmtClock = (d) => d.toTimeString().slice(0, 5);

const EMPTY_FORM = {
  subject: '',
  facultyId: '',
  room: '',
  section: '',
  day: 1,
  start: '08:00',
  end: '10:00',
  units: 3,
};

export default function Plotter() {
  const { user } = useAuth();
  const fac = useLiveQuery(() => db.faculty.toArray(), [], []);
  const all = useLiveQuery(() => db.blocks.toArray(), [], []);

  const cur = all.filter((b) => b.term === 'current');
  const prev = all.filter((b) => b.term === 'prev');

  const [mode, setMode] = useState('room');
  const [val, setVal] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingBlock, setEditingBlock] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cmp, setCmp] = useState(false);

  const fname = Object.fromEntries(fac.map((x) => [x.id, x.name]));
  const key = (b) => (mode === 'faculty' ? String(b.facultyId) : b[mode]);
  const opts = [...new Set(cur.map(key).filter(Boolean))];

  const shown = (
    cmp ? [...cur, ...prev.map((b) => ({ ...b, ghost: true }))] : cur
  ).filter((b) => !val || key(b) === val);

  const events = useMemo(
    () =>
      shown.map((b) => {
        const reasons = !b.ghost ? getConflictReasons(b, cur) : [];
        const isConflict = reasons.length > 0;
        return {
          id: String(b.id),
          title: b.subject,
          start: `${REF}${b.day}T${b.start}`,
          end: `${REF}${b.day}T${b.end}`,
          backgroundColor: isConflict ? '#dc2626' : b.locked ? '#1e293b' : undefined,
          borderColor: isConflict ? '#991b1b' : b.locked ? '#0f172a' : undefined,
          editable: !b.locked && !b.ghost,
          extendedProps: {
            block: b,
            instructor: fname[b.facultyId] || 'Unassigned',
            isConflict,
            reasons,
          },
          classNames: [
            isConflict ? 'conflict' : '',
            b.locked ? 'locked' : '',
            b.ghost ? 'ghost' : '',
          ].filter(Boolean),
        };
      }),
    [shown, cur, fname]
  );

  // Custom renderer inside each FullCalendar block so Pin icon and Conflict badge show cleanly
  const renderEventContent = (arg) => {
    const { block, instructor, isConflict, reasons } = arg.event.extendedProps;
    return (
      <div style={{ padding: '2px 4px', fontSize: '0.78rem', lineHeight: 1.25, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', fontWeight: 700 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {block.subject}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
            {isConflict && <AlertTriangle size={13} title={reasons.join(', ')} />}
            {block.locked && <Pin size={12} title="Pinned (Locked from auto-plot)" color="#ef4444" fill="#ef4444" />}
          </span>
        </div>
        <div style={{ opacity: 0.92 }}>
          {block.section} · {block.room}
        </div>
        <div style={{ opacity: 0.85, fontSize: '0.72rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {instructor}
        </div>
        {isConflict && (
          <div style={{ fontSize: '0.68rem', fontWeight: 600, marginTop: '2px' }}>
            {reasons[0]}
          </div>
        )}
      </div>
    );
  };

  const handleMove = async (info) => {
    const s = info.event.start;
    const e = info.event.end;
    await db.blocks.update(Number(info.event.id), {
      day: s.getDate(),
      start: fmtClock(s),
      end: fmtClock(e),
      status: 'draft',
    });
    await queue('blocks', 'update', { id: Number(info.event.id) });
  };

  // Open Edit/Pin/Delete modal when clicking a class block
  const handleEventClick = (info) => {
    const block = all.find((x) => x.id === Number(info.event.id));
    if (!block || block.ghost) return;
    setEditingBlock({ ...block });
  };

  // Toggle pin/unpin on right-click (and block the browser's default right-click menu)
  const handleEventDidMount = (info) => {
    const block = info.event.extendedProps?.block;
    if (!block || block.ghost) return;

    info.el.oncontextmenu = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const latest = await db.blocks.get(block.id);
      if (!latest) return;
      await db.blocks.update(block.id, { locked: !latest.locked });
      await queue('blocks', 'lock', { id: block.id });
    };
  };

  const handleUpdateBlock = async (e) => {
    e.preventDefault();
    if (!editingBlock) return;
    const updated = {
      ...editingBlock,
      facultyId: Number(editingBlock.facultyId),
      day: Number(editingBlock.day),
      units: Number(editingBlock.units) || 3,
      status: 'draft',
    };
    await db.blocks.put(updated);
    await queue('blocks', 'update', { id: updated.id });
    setEditingBlock(null);
  };

  const handleTogglePinModal = async () => {
    if (!editingBlock) return;
    const nextLocked = !editingBlock.locked;
    await db.blocks.update(editingBlock.id, { locked: nextLocked });
    await queue('blocks', 'lock', { id: editingBlock.id });
    setEditingBlock((prev) => ({ ...prev, locked: nextLocked }));
  };

  const handleDeleteBlock = async () => {
    if (!editingBlock) return;
    if (!window.confirm(`Remove ${editingBlock.subject} (${editingBlock.section}) from the schedule?`)) return;
    await db.blocks.delete(editingBlock.id);
    await queue('blocks', 'delete', { id: editingBlock.id });
    setEditingBlock(null);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const id = await db.blocks.add({
      ...form,
      facultyId: Number(form.facultyId),
      day: Number(form.day),
      units: Number(form.units) || 3,
      term: 'current',
      status: 'draft',
      locked: false,
    });
    await queue('blocks', 'add', { id });
    setForm(EMPTY_FORM);
  };

  const handleDuplicatePrev = async () => {
    if (!window.confirm("Replace the current draft with last semester's schedule?")) return;
    await db.blocks.where('term').equals('current').delete();
    await db.blocks.bulkAdd(
      prev.map(({ id, ...b }) => ({
        ...b,
        term: 'current',
        status: 'draft',
        locked: false,
      }))
    );
    await queue('blocks', 'duplicate-prev', {});
  };

  const handleAutoPlot = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${API}/schedule/auto-plot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locked: cur.filter((b) => b.locked),
          open: cur.filter((b) => !b.locked),
          faculty: fac,
          availability: await db.avail.toArray(),
        }),
      });
      if (!res.ok) throw new Error('Solver error');
      const { blocks } = await res.json();
      await db.blocks.bulkPut(blocks);
    } catch {
      alert('Could not reach the auto-plot solver. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    await db.blocks.where('term').equals('current').modify({ status: 'published' });
    await queue('blocks', 'publish', { term: 'current' });
  };

  const isDraft = cur.some((b) => b.status === 'draft');
  const conflictCount = cur.filter((b) => hasConflict(b, cur)).length;

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <div className="title-with-pill">
            <h2>Schedule Plotter</h2>
            <span className={`badge-pill ${isDraft ? 'warn' : 'ok'}`}>
              {isDraft ? 'Draft (Private)' : 'Published'}
            </span>
          </div>
          <p className="muted">
            Drag or resize blocks to adjust time slots. Click any class block to edit, pin/unpin, or remove it.
          </p>
        </div>

        <div className="action-bar">
          <button type="button" className="btn btn-ghost" onClick={handleDuplicatePrev} disabled={!prev.length}>
            <Copy size={14} />
            <span>Duplicate Last Sem</span>
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleAutoPlot} disabled={busy}>
            <Sparkles size={14} />
            <span>{busy ? 'Plotting…' : 'Auto-Plot Open Slots'}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={user.role === 'assistant' || !isDraft || conflictCount > 0}
            title={conflictCount > 0 ? 'Resolve conflicts before publishing' : ''}
            onClick={handlePublish}
          >
            <Send size={14} />
            <span>Publish Semester</span>
          </button>
        </div>
      </div>

      <form className="card-panel filter-bar" onSubmit={handleAdd}>
        <input
          required
          className="form-control"
          placeholder="Subject (e.g. IT 301)"
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
        />
        <select
          required
          className="form-control"
          value={form.facultyId}
          onChange={(e) => setForm({ ...form, facultyId: e.target.value })}
        >
          <option value="">Select Instructor</option>
          {fac.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <input
          required
          className="form-control input-sm"
          placeholder="Room"
          value={form.room}
          onChange={(e) => setForm({ ...form, room: e.target.value })}
        />
        <input
          required
          className="form-control input-sm"
          placeholder="Section"
          value={form.section}
          onChange={(e) => setForm({ ...form, section: e.target.value })}
        />
        <select
          className="form-control input-xs"
          value={form.day}
          onChange={(e) => setForm({ ...form, day: e.target.value })}
        >
          {DAYS.slice(1).map((d, i) => (
            <option key={d} value={i + 1}>
              {d}
            </option>
          ))}
        </select>
        <input
          type="time"
          className="form-control input-time"
          value={form.start}
          onChange={(e) => setForm({ ...form, start: e.target.value })}
        />
        <input
          type="time"
          className="form-control input-time"
          value={form.end}
          onChange={(e) => setForm({ ...form, end: e.target.value })}
        />
        <button type="submit" className="btn btn-primary">
          <Plus size={15} />
          <span>Add Class</span>
        </button>
      </form>

      <div className="toolbar-row">
        <div className="filter-group">
          <label className="inline-label">
            <span>Filter by</span>
            <select
              className="form-control input-sm"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setVal('');
              }}
            >
              <option value="room">Room</option>
              <option value="faculty">Faculty</option>
              <option value="section">Section</option>
            </select>
          </label>

          <select
            className="form-control"
            value={val}
            onChange={(e) => setVal(e.target.value)}
          >
            <option value="">All ({cur.length})</option>
            {opts.map((o) => (
              <option key={o} value={o}>
                {mode === 'faculty' ? fname[o] : o}
              </option>
            ))}
          </select>
        </div>

        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={cmp}
            onChange={(e) => setCmp(e.target.checked)}
          />
          <span>Compare with last semester (ghost overlay)</span>
        </label>
      </div>

      <div className="cal">
<FullCalendar
          plugins={[timeGridPlugin, interactionPlugin]}
          initialView="timeGridWeek"
          initialDate="2024-01-01"
          headerToolbar={false}
          allDaySlot={false}
          hiddenDays={[0]}
          slotMinTime="07:00"
          slotMaxTime="21:00"
          dayHeaderFormat={{ weekday: 'short' }}
          height="auto"
          snapDuration="00:15:00"
          slotDuration="00:30:00"
          events={events}
          eventContent={renderEventContent}
          eventDidMount={handleEventDidMount}
          editable
          eventDrop={handleMove}
          eventResize={handleMove}
          eventClick={handleEventClick}
        />
      </div>

      {/* Interactive Edit / Pin / Delete Modal */}
      {editingBlock && (
        <div className="modal-backdrop" onClick={() => setEditingBlock(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3>Edit Class Schedule</h3>
                {editingBlock.locked && (
                  <span className="badge-pill ok" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Pin size={12} /> Pinned
                  </span>
                )}
              </div>
              <button type="button" className="btn-icon" onClick={() => setEditingBlock(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateBlock} className="modal-body">
              <div className="form-grid-2">
                <label className="form-label">
                  <span>Subject Code *</span>
                  <input
                    required
                    className="form-control"
                    value={editingBlock.subject}
                    onChange={(e) => setEditingBlock({ ...editingBlock, subject: e.target.value })}
                  />
                </label>

                <label className="form-label">
                  <span>Instructor *</span>
                  <select
                    required
                    className="form-control"
                    value={editingBlock.facultyId}
                    onChange={(e) => setEditingBlock({ ...editingBlock, facultyId: e.target.value })}
                  >
                    <option value="">Select Instructor</option>
                    {fac.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="form-grid-2">
                <label className="form-label">
                  <span>Room *</span>
                  <input
                    required
                    className="form-control"
                    value={editingBlock.room}
                    onChange={(e) => setEditingBlock({ ...editingBlock, room: e.target.value })}
                  />
                </label>

                <label className="form-label">
                  <span>Section *</span>
                  <input
                    required
                    className="form-control"
                    value={editingBlock.section}
                    onChange={(e) => setEditingBlock({ ...editingBlock, section: e.target.value })}
                  />
                </label>
              </div>

              <div className="form-grid-2">
                <label className="form-label">
                  <span>Day</span>
                  <select
                    className="form-control"
                    value={editingBlock.day}
                    onChange={(e) => setEditingBlock({ ...editingBlock, day: e.target.value })}
                  >
                    {DAYS.slice(1).map((d, i) => (
                      <option key={d} value={i + 1}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-label">
                  <span>Units</span>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    className="form-control"
                    value={editingBlock.units || 3}
                    onChange={(e) => setEditingBlock({ ...editingBlock, units: e.target.value })}
                  />
                </label>
              </div>

              <div className="form-grid-2">
                <label className="form-label">
                  <span>Start Time</span>
                  <input
                    type="time"
                    required
                    className="form-control"
                    value={editingBlock.start}
                    onChange={(e) => setEditingBlock({ ...editingBlock, start: e.target.value })}
                  />
                </label>

                <label className="form-label">
                  <span>End Time</span>
                  <input
                    type="time"
                    required
                    className="form-control"
                    value={editingBlock.end}
                    onChange={(e) => setEditingBlock({ ...editingBlock, end: e.target.value })}
                  />
                </label>
              </div>

              <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={handleTogglePinModal}
                    title="Pinned classes stay locked during Auto-Plot and cannot be dragged accidentally"
                  >
                    {editingBlock.locked ? <PinOff size={15} /> : <Pin size={15} />}
                    <span>{editingBlock.locked ? 'Unpin' : 'Pin Block'}</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ color: '#dc2626' }}
                    onClick={handleDeleteBlock}
                  >
                    <Trash2 size={15} />
                    <span>Remove</span>
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setEditingBlock(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Save Changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}