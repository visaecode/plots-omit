import { useMemo, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import interactionPlugin from '@fullcalendar/react/interaction';
import '@fullcalendar/react/skeleton.css';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Sparkles,
  Copy,
  Send,
  Plus,
  Pin,
  PinOff,
  Trash2,
  X,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import {
  db,
  queue,
  sync,
  hydrateFromServer,
  resolveActiveAndPrevTerms,
} from '../../db/database';
import { useAuth, isAdminRole } from '../../lib/roles';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  autoPlotSchedule,
  dayNumberToName,
  publishSchedule,
  validateScheduleBlock,
} from '../../lib/api';
import { DAYS, hasConflict, getConflictReasons } from '../../lib/scheduleUtils';

const REF = '2024-01-0';
const fmtClock = (d) => d.toTimeString().slice(0, 5);

const EMPTY_FORM = {
  subjectId: '',
  facultyId: '',
  roomId: '',
  sectionId: '',
  day: 1,
  start: '08:00',
  end: '10:00',
};

export default function Plotter() {
  const { user } = useAuth();
  const terms = useLiveQuery(() => db.terms.toArray(), [], []);
  const subjects = useLiveQuery(() => db.subjects.toArray(), [], []);
  const sections = useLiveQuery(() => db.sections.toArray(), [], []);
  const rooms = useLiveQuery(() => db.rooms.toArray(), [], []);
  const fac = useLiveQuery(() => db.faculty.toArray(), [], []);
  const all = useLiveQuery(() => db.blocks.toArray(), [], []);

  const { currentTerm } = useMemo(() => resolveActiveAndPrevTerms(terms), [terms]);
  const cur = all.filter((b) => b.term === 'current');
  const prev = all.filter((b) => b.term === 'prev');

  const [mode, setMode] = useState('room');
  const [val, setVal] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingBlock, setEditingBlock] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cmp, setCmp] = useState(false);
  const [notice, setNotice] = useState(null); // { type: 'error' | 'ok', text: string }

  // Auto-Plot assignments modal
  const [autoPlotOpen, setAutoPlotOpen] = useState(false);
  const [selectedPairs, setSelectedPairs] = useState(new Set());
  const [plotSectionFilter, setPlotSectionFilter] = useState('');

  const fname = Object.fromEntries(fac.map((x) => [x.id, x.name]));
  const subjectById = Object.fromEntries(subjects.map((s) => [s.subject_id, s]));
  const sectionById = Object.fromEntries(sections.map((s) => [s.section_id, s]));
  const roomById = Object.fromEntries(rooms.map((r) => [r.room_id, r]));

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

  const validateOnlineIfReady = async ({
    entryId = null,
    termId,
    subjectId,
    sectionId,
    facultyId,
    roomId,
    day,
    start,
    end,
  }) => {
    if (!isSupabaseConfigured || !navigator.onLine || !termId) return true;
    const res = await validateScheduleBlock({
      entryId,
      termId,
      subjectId,
      sectionId,
      facultyId,
      roomId,
      dayOfWeek: dayNumberToName(day),
      startTime: start,
      endTime: end,
    });
    if (!res.is_valid) {
      const msg = (res.conflicts || []).map((c) => c.message).join(' ');
      setNotice({ type: 'error', text: msg || 'Schedule validation failed.' });
      return false;
    }
    return true;
  };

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
    const block = all.find((x) => x.id === Number(info.event.id));
    if (!block) return;

    const s = info.event.start;
    const e = info.event.end;
    const nextDay = s.getDate();
    const nextStart = fmtClock(s);
    const nextEnd = fmtClock(e);

    setNotice(null);
    try {
      const ok = await validateOnlineIfReady({
        entryId: block.entry_id || null,
        termId: block.term_id || currentTerm?.term_id,
        subjectId: block.subject_id,
        sectionId: block.section_id,
        facultyId: block.facultyId,
        roomId: block.room_id,
        day: nextDay,
        start: nextStart,
        end: nextEnd,
      });
      if (!ok) {
        info.revert();
        return;
      }

      await db.blocks.update(block.id, {
        day: nextDay,
        day_of_week: dayNumberToName(nextDay),
        start: nextStart,
        end: nextEnd,
        status: 'draft',
      });
      await queue('blocks', 'update', { id: block.id });
      await sync();
    } catch (err) {
      info.revert();
      setNotice({ type: 'error', text: err?.message || 'Could not move class block.' });
    }
  };

  const handleEventClick = (info) => {
    const block = all.find((x) => x.id === Number(info.event.id));
    if (!block || block.ghost) return;
    setEditingBlock({
      ...block,
      subjectId: String(block.subject_id || ''),
      facultyId: String(block.facultyId || ''),
      roomId: String(block.room_id || ''),
      sectionId: String(block.section_id || ''),
    });
  };

  const handleEventDidMount = (info) => {
    const block = info.event.extendedProps?.block;
    if (!block || block.ghost) return;

    info.el.oncontextmenu = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const latest = await db.blocks.get(block.id);
      if (!latest) return;
      await db.blocks.update(block.id, { locked: !latest.locked, is_pinned: !latest.locked });
      await queue('blocks', 'lock', { id: block.id });
      await sync();
    };
  };

  const handleUpdateBlock = async (e) => {
    e.preventDefault();
    if (!editingBlock) return;
    setNotice(null);

    const subjectId = Number(editingBlock.subjectId || editingBlock.subject_id);
    const facultyId = Number(editingBlock.facultyId);
    const roomId = Number(editingBlock.roomId || editingBlock.room_id);
    const sectionId = Number(editingBlock.sectionId || editingBlock.section_id);
    const day = Number(editingBlock.day);
    const termId = Number(editingBlock.term_id || currentTerm?.term_id || 1);

    try {
      const ok = await validateOnlineIfReady({
        entryId: editingBlock.entry_id || null,
        termId,
        subjectId,
        sectionId,
        facultyId,
        roomId,
        day,
        start: editingBlock.start,
        end: editingBlock.end,
      });
      if (!ok) return;

      const subj = subjectById[subjectId];
      const sec = sectionById[sectionId];
      const rm = roomById[roomId];

      const updated = {
        ...editingBlock,
        term_id: termId,
        subject_id: subjectId,
        section_id: sectionId,
        faculty_id: facultyId,
        facultyId,
        room_id: roomId,
        subject: subj?.subject_code || editingBlock.subject,
        section: sec?.section_name || editingBlock.section,
        room: rm?.room_name || editingBlock.room,
        units: subj?.units || Number(editingBlock.units) || 3,
        day,
        day_of_week: dayNumberToName(day),
        status: 'draft',
      };
      delete updated.subjectId;
      delete updated.roomId;
      delete updated.sectionId;

      await db.blocks.put(updated);
      await queue('blocks', 'update', { id: updated.id });
      await sync();
      setEditingBlock(null);
    } catch (err) {
      setNotice({ type: 'error', text: err?.message || 'Failed to update block.' });
    }
  };

  const handleTogglePinModal = async () => {
    if (!editingBlock) return;
    const nextLocked = !editingBlock.locked;
    await db.blocks.update(editingBlock.id, { locked: nextLocked, is_pinned: nextLocked });
    await queue('blocks', 'lock', { id: editingBlock.id });
    await sync();
    setEditingBlock((prevBlock) => ({ ...prevBlock, locked: nextLocked }));
  };

  const handleDeleteBlock = async () => {
    if (!editingBlock) return;
    if (!window.confirm(`Remove ${editingBlock.subject} (${editingBlock.section}) from the schedule?`)) return;
    await db.blocks.delete(editingBlock.id);
    await queue('blocks', 'delete', { id: editingBlock.id, entry_id: editingBlock.entry_id });
    await sync();
    setEditingBlock(null);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setNotice(null);

    const subjectId = Number(form.subjectId);
    const facultyId = Number(form.facultyId);
    const roomId = Number(form.roomId);
    const sectionId = Number(form.sectionId);
    const day = Number(form.day);
    const termId = Number(currentTerm?.term_id || 1);

    if (!subjectId || !facultyId || !roomId || !sectionId) {
      setNotice({ type: 'error', text: 'Select a subject, instructor, room, and section.' });
      return;
    }

    try {
      const ok = await validateOnlineIfReady({
        entryId: null,
        termId,
        subjectId,
        sectionId,
        facultyId,
        roomId,
        day,
        start: form.start,
        end: form.end,
      });
      if (!ok) return;

      const subj = subjectById[subjectId];
      const sec = sectionById[sectionId];
      const rm = roomById[roomId];

      const id = await db.blocks.add({
        term_id: termId,
        subject_id: subjectId,
        section_id: sectionId,
        faculty_id: facultyId,
        facultyId,
        room_id: roomId,
        subject: subj?.subject_code || 'SUBJ',
        section: sec?.section_name || 'SEC',
        room: rm?.room_name || 'ROOM',
        units: subj?.units || 3,
        day,
        day_of_week: dayNumberToName(day),
        start: form.start,
        end: form.end,
        term: 'current',
        status: 'draft',
        locked: false,
        is_pinned: false,
      });

      await queue('blocks', 'add', { id });
      await sync();
      setForm(EMPTY_FORM);
    } catch (err) {
      setNotice({ type: 'error', text: err?.message || 'Failed to add class block.' });
    }
  };

  const handleDuplicatePrev = async () => {
    if (!window.confirm("Replace the current draft with last semester's schedule?")) return;
    const termId = Number(currentTerm?.term_id || 1);
    await db.blocks.where('term').equals('current').delete();
    const cloned = prev.map((b) => {
      const next = {
        ...b,
        term_id: termId,
        term: 'current',
        status: 'draft',
        locked: false,
        is_pinned: false,
      };
      delete next.id;
      delete next.entry_id;
      return next;
    });
    await db.blocks.bulkAdd(cloned);
    await queue('blocks', 'duplicate-prev', {
      entries: cloned.map((b) => ({
        term_id: termId,
        subject_id: Number(b.subject_id),
        section_id: Number(b.section_id),
        faculty_id: b.facultyId ? Number(b.facultyId) : null,
        room_id: b.room_id ? Number(b.room_id) : null,
        day_of_week: dayNumberToName(b.day),
        start_time: `${b.start}:00`,
        end_time: `${b.end}:00`,
        status: 'draft',
        is_pinned: false,
      })),
    });
    await sync();
  };

  const openAutoPlotModal = () => {
    const initial = new Set(
      cur
        .filter((b) => b.section_id && b.subject_id)
        .map((b) => `${b.section_id}:${b.subject_id}`)
    );
    setSelectedPairs(initial);
    setAutoPlotOpen(true);
  };

  const togglePair = (pairKey) => {
    setSelectedPairs((prevSet) => {
      const next = new Set(prevSet);
      if (next.has(pairKey)) next.delete(pairKey);
      else next.add(pairKey);
      return next;
    });
  };

  const handleRunAutoPlot = async (e) => {
    e.preventDefault();
    if (!currentTerm?.term_id) {
      setNotice({ type: 'error', text: 'No active term found. Sync with Supabase first.' });
      return;
    }

    const assignments = [...selectedPairs].map((k) => {
      const [section_id, subject_id] = k.split(':').map(Number);
      return { section_id, subject_id };
    });

    if (!assignments.length) {
      setNotice({ type: 'error', text: 'Select at least one section + subject pair to auto-plot.' });
      return;
    }

    setBusy(true);
    setNotice(null);
    try {
      const result = await autoPlotSchedule({
        termId: currentTerm.term_id,
        assignments,
        saveDraft: true,
        timeLimitSeconds: 15.0,
      });

      if (result.status !== 'OPTIMAL' && result.status !== 'FEASIBLE') {
        setNotice({
          type: 'error',
          text: result.reason || `Auto-plot returned ${result.status}.`,
        });
        return;
      }

      await hydrateFromServer();
      setAutoPlotOpen(false);
      setNotice({
        type: 'ok',
        text: `Auto-plot ${result.status}: generated ${result.generated_count} entries while preserving ${result.pinned_count} pinned/published blocks.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err?.message || 'Could not reach the auto-plot solver. Check your connection and try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    setNotice(null);
    const termId = currentTerm?.term_id;

    try {
      if (isSupabaseConfigured && navigator.onLine && termId) {
        const res = await publishSchedule(termId);
        await hydrateFromServer();
        setNotice({ type: 'ok', text: res.message });
      } else {
        await db.blocks.where('term').equals('current').modify({ status: 'published' });
        await queue('blocks', 'publish', { term_id: termId });
        setNotice({ type: 'ok', text: 'Queued publish for when you are back online.' });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err?.message || 'Publish failed.' });
    }
  };

  const isDraft = cur.some((b) => b.status === 'draft');
  const conflictCount = cur.filter((b) => hasConflict(b, cur)).length;
  const canPublish = isAdminRole(user?.role);

  const visibleSections = plotSectionFilter
    ? sections.filter((s) => String(s.section_id) === plotSectionFilter)
    : sections;

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <div className="title-with-pill">
            <h2>
              Schedule Plotter
              {currentTerm ? ` — ${currentTerm.school_year} (${currentTerm.semester})` : ''}
            </h2>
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
          <button
            type="button"
            className="btn btn-ghost"
            onClick={openAutoPlotModal}
            disabled={busy || !navigator.onLine}
          >
            <Sparkles size={14} />
            <span>{busy ? 'Plotting…' : 'Auto-Plot'}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canPublish || !isDraft || conflictCount > 0}
            title={conflictCount > 0 ? 'Resolve conflicts before publishing' : ''}
            onClick={handlePublish}
          >
            <Send size={14} />
            <span>Publish Semester</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`alert-banner ${notice.type === 'error' ? 'alert-danger' : 'alert-success'}`}
          role="alert"
        >
          {notice.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <div style={{ flex: 1 }}>
            <span>{notice.text}</span>
          </div>
          <button type="button" className="btn-icon" onClick={() => setNotice(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      <form className="card-panel filter-bar" onSubmit={handleAdd}>
        <select
          required
          className="form-control"
          value={form.subjectId}
          onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
        >
          <option value="">Select Subject</option>
          {subjects.map((s) => (
            <option key={s.subject_id} value={s.subject_id}>
              {s.subject_code} — {s.title}
            </option>
          ))}
        </select>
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
        <select
          required
          className="form-control input-sm"
          value={form.roomId}
          onChange={(e) => setForm({ ...form, roomId: e.target.value })}
        >
          <option value="">Select Room</option>
          {rooms.map((r) => (
            <option key={r.room_id} value={r.room_id}>
              {r.room_name} ({r.room_type})
            </option>
          ))}
        </select>
        <select
          required
          className="form-control input-sm"
          value={form.sectionId}
          onChange={(e) => setForm({ ...form, sectionId: e.target.value })}
        >
          <option value="">Select Section</option>
          {sections.map((sec) => (
            <option key={sec.section_id} value={sec.section_id}>
              {sec.section_name}
            </option>
          ))}
        </select>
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

      {/* Auto-Plot Assignments Modal */}
      {autoPlotOpen && (
        <div className="modal-backdrop" onClick={() => setAutoPlotOpen(false)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Auto-Plot Schedule (OR-Tools)</h3>
              <button type="button" className="btn-icon" onClick={() => setAutoPlotOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRunAutoPlot} className="modal-body">
              <p className="muted">
                Select the section and subject pairs to plot. Existing pinned and published blocks stay locked.
              </p>

              <label className="form-label">
                <span>Filter by Section</span>
                <select
                  className="form-control"
                  value={plotSectionFilter}
                  onChange={(e) => setPlotSectionFilter(e.target.value)}
                >
                  <option value="">All Sections</option>
                  {sections.map((sec) => (
                    <option key={sec.section_id} value={sec.section_id}>
                      {sec.section_name} ({sec.shift})
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ maxHeight: 280, overflowY: 'auto', display: 'grid', gap: 10 }}>
                {visibleSections.map((sec) => (
                  <div key={sec.section_id} style={{ border: '1px solid var(--border, #e2e8f0)', borderRadius: 8, padding: 10 }}>
                    <strong style={{ display: 'block', marginBottom: 6 }}>
                      {sec.section_name} ({sec.program} · {sec.shift})
                    </strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {subjects.map((subj) => {
                        const pairKey = `${sec.section_id}:${subj.subject_id}`;
                        const checked = selectedPairs.has(pairKey);
                        return (
                          <label key={pairKey} className="checkbox-label" style={{ fontSize: '0.85rem' }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => togglePair(pairKey)}
                            />
                            <span>{subj.subject_code}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setAutoPlotOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy || selectedPairs.size === 0}>
                  <Sparkles size={14} />
                  <span>{busy ? 'Solving…' : `Run Auto-Plot (${selectedPairs.size})`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                  <span>Subject *</span>
                  <select
                    required
                    className="form-control"
                    value={editingBlock.subjectId}
                    onChange={(e) => setEditingBlock({ ...editingBlock, subjectId: e.target.value })}
                  >
                    <option value="">Select Subject</option>
                    {subjects.map((s) => (
                      <option key={s.subject_id} value={s.subject_id}>
                        {s.subject_code} — {s.title}
                      </option>
                    ))}
                  </select>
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
                  <select
                    required
                    className="form-control"
                    value={editingBlock.roomId}
                    onChange={(e) => setEditingBlock({ ...editingBlock, roomId: e.target.value })}
                  >
                    <option value="">Select Room</option>
                    {rooms.map((r) => (
                      <option key={r.room_id} value={r.room_id}>
                        {r.room_name} ({r.room_type})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-label">
                  <span>Section *</span>
                  <select
                    required
                    className="form-control"
                    value={editingBlock.sectionId}
                    onChange={(e) => setEditingBlock({ ...editingBlock, sectionId: e.target.value })}
                  >
                    <option value="">Select Section</option>
                    {sections.map((sec) => (
                      <option key={sec.section_id} value={sec.section_id}>
                        {sec.section_name}
                      </option>
                    ))}
                  </select>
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
