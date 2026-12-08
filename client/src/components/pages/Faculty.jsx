import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import * as XLSX from 'xlsx';
import { Upload, UserPlus, Trash2, Edit3, X } from 'lucide-react';
import { db, queue, sync } from '../../db/database';

const PROGRAMS = ['DOMT', 'DIT'];

const INITIAL_FORM = {
  id: undefined,
  employeeCode: '',
  name: '',
  email: '',
  status: 'Full-Time',
  programs: ['DIT'],
  qualifiedCourses: [],
  maxLoad: 18,
  maxPreps: 4,
  preferred_shift: 'any',
};

export default function Faculty() {
  const facultyList = useLiveQuery(() => db.faculty.toArray(), [], []);
  const [form, setForm] = useState(INITIAL_FORM);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [courseInput, setCourseInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [programFilter, setProgramFilter] = useState('ALL');

  const openAddModal = () => {
    setForm(INITIAL_FORM);
    setCourseInput('');
    setIsModalOpen(true);
  };

  const openEditModal = (faculty) => {
    setForm({
      ...INITIAL_FORM,
      ...faculty,
      programs: faculty.programs || ['DIT'],
      qualifiedCourses: faculty.qualifiedCourses || [],
    });
    setCourseInput('');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setForm(INITIAL_FORM);
    setCourseInput('');
  };

  const handleStatusChange = (newStatus) => {
    setForm((prev) => ({
      ...prev,
      status: newStatus,
      maxLoad: newStatus === 'Full-Time' ? 18 : 12,
      maxPreps: newStatus === 'Full-Time' ? 4 : 2,
    }));
  };

  const toggleProgram = (prog) => {
    setForm((prev) => {
      const exists = prev.programs.includes(prog);
      const updated = exists
        ? prev.programs.filter((p) => p !== prog)
        : [...prev.programs, prog];
      return { ...prev, programs: updated };
    });
  };

  const handleAddCourse = (e) => {
    if (e) e.preventDefault();
    const incoming = courseInput
      .split(/[\n,]+/)
      .map((code) => code.trim().replace(/\s+/g, ' ').toUpperCase())
      .filter((code) => code && !form.qualifiedCourses.includes(code));

    if (incoming.length === 0) return;

    setForm((prev) => ({
      ...prev,
      qualifiedCourses: [...new Set([...prev.qualifiedCourses, ...incoming])],
    }));
    setCourseInput('');
  };

  const removeCourse = (code) => {
    setForm((prev) => ({
      ...prev,
      qualifiedCourses: prev.qualifiedCourses.filter((c) => c !== code),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    let finalCourses = [...form.qualifiedCourses];
    if (courseInput.trim()) {
      const extra = courseInput
        .split(/[\n,]+/)
        .map((c) => c.trim().replace(/\s+/g, ' ').toUpperCase())
        .filter((c) => c && !finalCourses.includes(c));
      finalCourses = [...new Set([...finalCourses, ...extra])];
    }

    const payload = {
      ...form,
      qualifiedCourses: finalCourses,
      maxLoad: Number(form.maxLoad) || 18,
      maxPreps: Number(form.maxPreps) || 4,
    };

    if (payload.id) {
      await db.faculty.put(payload);
      await queue('faculty', 'update', { id: payload.id });
    } else {
      delete payload.id;
      const id = await db.faculty.add(payload);
      await queue('faculty', 'add', { id });
    }
    await sync();

    closeModal();
  };

  const handleInlineUnitChange = async (fac, newUnits) => {
    const parsed = Math.max(1, Math.min(40, Number(newUnits) || 0));
    await db.faculty.update(fac.id, { maxLoad: parsed });
    await queue('faculty', 'update', { id: fac.id });
    await sync();
  };

  const handleDelete = async (fac) => {
    if (!window.confirm('Remove this faculty member from the directory?')) return;
    await db.faculty.delete(fac.id);
    await queue('faculty', 'delete', { id: fac.id, faculty_id: fac.faculty_id });
    await sync();
  };

  const handleExcelImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const wb = XLSX.read(await file.arrayBuffer());
    const rows = XLSX.utils
      .sheet_to_json(wb.Sheets[wb.SheetNames[0]])
      .map((r) => ({
        employeeCode: r.EmployeeCode || r.Code || '',
        name: r.Name || r.name,
        email: r.Email || r.email || '',
        status: r.Status || 'Full-Time',
        programs: r.Programs
          ? String(r.Programs).split(',').map((s) => s.trim())
          : ['DIT'],
        qualifiedCourses: r.Courses
          ? String(r.Courses).split(',').map((s) => s.trim().toUpperCase())
          : [],
        maxLoad: Number(r.MaxLoad || r.maxLoad || r.MaxUnits || 18),
        maxPreps: Number(r.MaxPreps || 4),
      }))
      .filter((r) => r.name);

    await db.faculty.bulkAdd(rows);
    await queue('faculty', 'import', { count: rows.length, rows });
    await sync();
    e.target.value = '';
  };

  const filteredFaculty = facultyList.filter((f) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      (f.name || '').toLowerCase().includes(q) ||
      (f.email || '').toLowerCase().includes(q) ||
      (f.employeeCode || '').toLowerCase().includes(q) ||
      (f.qualifiedCourses || []).some((c) => c.toLowerCase().includes(q));

    const matchesStatus = statusFilter === 'ALL' || f.status === statusFilter;
    const matchesProgram =
      programFilter === 'ALL' || (f.programs || []).includes(programFilter);

    return matchesSearch && matchesStatus && matchesProgram;
  });

  const totalUnitsCapacity = filteredFaculty.reduce(
    (sum, f) => sum + (Number(f.maxLoad) || 0),
    0
  );

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          {/* <h2>OMIT Faculty Directory</h2>
          <p className="muted">
            Manage instructors, unit caps, program assignments, and qualified subjects.
          </p> */}
        </div>

        <div className="action-bar">
          <label className="btn btn-ghost">
            <Upload size={15} />
            <span>Import Excel / CSV</span>
            <input hidden type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelImport} />
          </label>
          <button type="button" className="btn btn-primary" onClick={openAddModal}>
            <UserPlus size={15} />
            <span>Add Faculty</span>
          </button>
        </div>
      </div>

      <div className="card-panel">
        <div className="toolbar-row panel-toolbar">
          <div className="filter-group">
            <input
              type="text"
              className="form-control"
              placeholder="Search name, code, email, or subject..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <select
              className="form-control input-sm"
              value={programFilter}
              onChange={(e) => setProgramFilter(e.target.value)}
            >
              <option value="ALL">All Programs</option>
              {PROGRAMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              className="form-control input-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="Full-Time">Full-Time</option>
              <option value="Part-Time">Part-Time</option>
            </select>
          </div>

          <div className="summary-pills">
            <span className="summary-pill">
              Instructors: <strong>{filteredFaculty.length}</strong>
            </span>
            <span className="summary-pill">
              Total Capacity: <strong>{totalUnitsCapacity} units</strong>
            </span>
          </div>
        </div>

        <div className="sheet-wrap no-border-top">
          <table className="sheet">
            <thead>
              <tr>
                <th className="rn">#</th>
                <th>
                  <span className="cl">A</span>ID
                </th>
                <th>
                  <span className="cl">B</span>Instructor
                </th>
                <th>
                  <span className="cl">C</span>Email
                </th>
                <th>
                  <span className="cl">D</span>Status
                </th>
                <th>
                  <span className="cl">E</span>Programs
                </th>
                <th>
                  <span className="cl">F</span>Max Units
                </th>
                <th>
                  <span className="cl">G</span>Qualified Subjects
                </th>
                <th>
                  <span className="cl">H</span>Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredFaculty.map((fac, idx) => (
                <tr key={fac.id}>
                  <td className="rn">{idx + 1}</td>
                  <td className="mono">{fac.employeeCode || `FAC-${String(fac.id).padStart(3, '0')}`}</td>
                  <td>
                    <strong>{fac.name}</strong>
                  </td>
                  <td className="muted">{fac.email || '—'}</td>
                  <td>
                    <span
                      className={`badge-pill ${
                        fac.status === 'Part-Time' ? 'warn' : 'ok'
                      }`}
                    >
                      {fac.status || 'Full-Time'}
                    </span>
                  </td>
                  <td>{(fac.programs || ['DIT']).join(', ')}</td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      max="40"
                      className="inline-num"
                      value={fac.maxLoad}
                      onChange={(e) => handleInlineUnitChange(fac, e.target.value)}
                      title="Edit max units inline"
                    />
                  </td>
                  <td>
                    <div className="tag-list">
                      {(fac.qualifiedCourses || []).length > 0 ? (
                        fac.qualifiedCourses.map((c) => (
                          <span key={c} className="subject-tag">
                            {c}
                          </span>
                        ))
                      ) : (
                        <span className="muted">Any</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => openEditModal(fac)}
                        title="Edit faculty"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon danger"
                        onClick={() => handleDelete(fac)}
                        title="Delete faculty"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filteredFaculty.length && (
                <tr>
                  <td className="rn" />
                  <td className="empty" colSpan={8}>
                    No faculty records match your filter. Click "Add Faculty" or import an Excel sheet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{form.id ? 'Edit Faculty Profile' : 'Add Faculty Member'}</h3>
              <button type="button" className="btn-icon" onClick={closeModal}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="modal-body">
              <div className="form-grid-2">
                <label className="form-label">
                  <span>Faculty Code</span>
                  <input
                    className="form-control"
                    placeholder="e.g. FAC-012"
                    value={form.employeeCode}
                    onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                  />
                </label>

                <label className="form-label">
                  <span>Employment Status</span>
                  <select
                    className="form-control"
                    value={form.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                  >
                    <option value="Full-Time">Full-Time</option>
                    <option value="Part-Time">Part-Time</option>
                  </select>
                </label>
              </div>

              <div className="form-grid-2">
                <label className="form-label">
                  <span>Full Name *</span>
                  <input
                    required
                    className="form-control"
                    placeholder="e.g. Prof. Juan Dela Cruz"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </label>

                <label className="form-label">
                  <span>Email Address</span>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="jdelacruz@pup.edu.ph"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </label>
              </div>

              <div className="form-grid-2">
                <label className="form-label">
                  <span>Max Allowed Units</span>
                  <input
                    type="number"
                    min="1"
                    max="40"
                    className="form-control"
                    value={form.maxLoad}
                    onChange={(e) => setForm({ ...form, maxLoad: e.target.value })}
                  />
                </label>

                <label className="form-label">
                  <span>Preferred Shift</span>
                  <select
                    className="form-control"
                    value={form.preferred_shift || 'any'}
                    onChange={(e) => setForm({ ...form, preferred_shift: e.target.value })}
                  >
                    <option value="any">Any</option>
                    <option value="morning">Morning (AM)</option>
                    <option value="afternoon">Afternoon (PM)</option>
                  </select>
                </label>
              </div>

              <div className="form-label">
                <span>Programs Handled</span>
                <div className="pill-selector">
                  {PROGRAMS.map((prog) => (
                    <button
                      type="button"
                      key={prog}
                      className={`select-pill ${form.programs.includes(prog) ? 'active' : ''}`}
                      onClick={() => toggleProgram(prog)}
                    >
                      {prog}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-label">
                <span>Qualified Courses (comma-separated supported)</span>
                <div className="inline-add-row">
                  <input
                    className="form-control"
                    placeholder="e.g. COMP 20133, IT 301"
                    value={courseInput}
                    onChange={(e) => setCourseInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCourse(e)}
                  />
                  <button type="button" className="btn btn-ghost" onClick={handleAddCourse}>
                    Add
                  </button>
                </div>
                <div className="tag-list">
                  {form.qualifiedCourses.map((code) => (
                    <span key={code} className="subject-tag removable">
                      {code}
                      <button type="button" onClick={() => removeCourse(code)}>
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {form.id ? 'Update Profile' : 'Save Faculty'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
