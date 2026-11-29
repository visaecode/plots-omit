import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, saveFacultyOffline, deleteFacultyOffline } from '../../db/dexieClient';
import '../../styles/Faculty.css';

const PROGRAMS = ['DOMT', 'DIT'];

const INITIAL_FORM = {
  id: undefined,
  employeeCode: '',
  name: '',
  status: 'Full-Time',
  programs: ['DIT'],
  qualifiedCourses: [],
  maxUnits: 24,
  maxPreps: 4,
  availableSlots: {}
};

export default function FacultyManager() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [courseInput, setCourseInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [programFilter, setProgramFilter] = useState('ALL');

  // Live reactive queries from local Dexie IndexedDB
  const facultyList = useLiveQuery(() => db.faculty.toArray(), []) || [];
  const catalogCourses = useLiveQuery(() => db.courses?.toArray() || [], []) || [];

  const openAddModal = () => {
    setForm(INITIAL_FORM);
    setCourseInput('');
    setIsModalOpen(true);
  };

  const openEditModal = (faculty) => {
    setForm({
      ...INITIAL_FORM,
      ...faculty,
      programs: faculty.programs || [],
      qualifiedCourses: faculty.qualifiedCourses || [],
      availableSlots: faculty.availableSlots || {}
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
      maxUnits: newStatus === 'Full-Time' ? 24 : 12,
      maxPreps: newStatus === 'Full-Time' ? 4 : 2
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

  // supports single entry OR comma/newline-separated bulk paste
  const handleAddCourse = (e) => {
    if (e) e.preventDefault();
    const incoming = courseInput
      .split(/[\n,]+/)
      .map((code) => code.trim().replace(/\s+/g, ' ').toUpperCase())
      .filter((code) => code && !form.qualifiedCourses.includes(code));

    if (incoming.length === 0) return;

    setForm((prev) => ({
      ...prev,
      qualifiedCourses: [...new Set([...prev.qualifiedCourses, ...incoming])]
    }));
    setCourseInput('');
  };

  const removeCourse = (code) => {
    setForm((prev) => ({
      ...prev,
      qualifiedCourses: prev.qualifiedCourses.filter((c) => c !== code)
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    // catch any typed-but-not-yet-added course in the input box on submit
    let finalCourses = [...form.qualifiedCourses];
    if (courseInput.trim()) {
      const extra = courseInput
        .split(/[\n,]+/)
        .map((c) => c.trim().replace(/\s+/g, ' ').toUpperCase())
        .filter((c) => c && !finalCourses.includes(c));
      finalCourses = [...new Set([...finalCourses, ...extra])];
    }

    const recordToSave = {
      ...form,
      qualifiedCourses: finalCourses,
      maxUnits: Number(form.maxUnits) || 0,
      maxPreps: Number(form.maxPreps) || 1
    };
    if (!recordToSave.id) delete recordToSave.id;

    await saveFacultyOffline(recordToSave);
    closeModal();
  };

  // Quick inline unit update directly from the spreadsheet
  const handleInlineUnitChange = async (faculty, newUnits) => {
    const parsed = Math.max(1, Math.min(40, Number(newUnits) || 0));
    await saveFacultyOffline({ ...faculty, maxUnits: parsed });
  };

  // Export current filtered spreadsheet view to CSV
  const exportToCSV = () => {
    const headers = ['Faculty ID', 'Full Name', 'Status', 'Max Units', 'Max Preps', 'Programs', 'Qualified Courses'];
    const rows = filteredFaculty.map((f) => [
      f.employeeCode || '',
      `"${(f.name || '').replace(/"/g, '""')}"`,
      f.status,
      f.maxUnits,
      f.maxPreps || 4,
      `"${(f.programs || []).join(', ')}"`,
      `"${(f.qualifiedCourses || []).join(', ')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'OMIT_Faculty_Load_Sheet.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredFaculty = facultyList.filter((f) => {
    const matchesSearch =
      f.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (f.employeeCode || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (f.qualifiedCourses || []).some((c) =>
        c.toLowerCase().includes(searchTerm.toLowerCase())
      );

    const matchesStatus = statusFilter === 'ALL' || f.status === statusFilter;
    const matchesProgram =
      programFilter === 'ALL' || (f.programs || []).includes(programFilter);

    return matchesSearch && matchesStatus && matchesProgram;
  });

  const totalUnitsCapacity = filteredFaculty.reduce(
    (sum, f) => sum + (Number(f.maxUnits) || 0),
    0
  );

  return (
    <div className="faculty-page">
      {/* Top Action Header */}
      <div className="faculty-header">
        {/* <div>
          <h2>Faculty Load & Constraint Spreadsheet</h2>
          <p>
            Manage department instructors, unit caps, and qualified subjects for automated plotting.
          </p>
        </div> */}

        <div className="header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={exportToCSV}
            disabled={filteredFaculty.length === 0}
          >
            Export CSV
          </button>
          <button type="button" className="btn-primary" onClick={openAddModal}>
            + Add Faculty
          </button>
        </div>
      </div>

      {/* Full-Width Spreadsheet Card */}
      <section className="faculty-card spreadsheet-card">
        <div className="spreadsheet-toolbar">
          <div className="directory-controls">
            <input
              type="text"
              className="form-input"
              placeholder="Search name, ID, or course code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            <select
              className="form-select"
              value={programFilter}
              onChange={(e) => setProgramFilter(e.target.value)}
            >
              <option value="ALL">All Programs</option>
              {PROGRAMS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="Full-Time">Full-Time</option>
              <option value="Part-Time">Part-Time</option>
            </select>
          </div>

          <div className="sheet-summary-pills">
            <span className="summary-pill">
              Rows: <strong>{filteredFaculty.length}</strong>
            </span>
            <span className="summary-pill">
              Total Capacity: <strong>{totalUnitsCapacity} units</strong>
            </span>
          </div>
        </div>

        {filteredFaculty.length === 0 ? (
          <div className="empty-state">
            No faculty records match your filters. Click <strong>+ Add Faculty</strong> above to add an instructor.
          </div>
        ) : (
          <div className="spreadsheet-wrapper">
            <table className="spreadsheet-table">
              <thead>
                <tr>
                  <th className="col-row-num">#</th>
                  <th>Faculty ID</th>
                  <th>Instructor Name</th>
                  <th>Status</th>
                  <th>Programs</th>
                  <th>Max Units</th>
                  <th>Max Preps</th>
                  <th>Qualified Courses / Subjects</th>
                  <th className="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredFaculty.map((fac, index) => (
                  <tr key={fac.id}>
                    <td className="col-row-num">{index + 1}</td>
                    <td className="mono-cell">{fac.employeeCode || '—'}</td>
                    <td className="name-cell">{fac.name}</td>
                    <td>
                      <span
                        className={`status-badge ${
                          fac.status === 'Full-Time' ? 'full-time' : 'part-time'
                        }`}
                      >
                        {fac.status}
                      </span>
                    </td>
                    <td>{(fac.programs || []).join(', ') || '—'}</td>
                    <td className="numeric-cell">
                      <input
                        type="number"
                        min="1"
                        max="40"
                        className="inline-sheet-input"
                        value={fac.maxUnits}
                        onChange={(e) => handleInlineUnitChange(fac, e.target.value)}
                        title="Click to adjust max units directly"
                      />
                    </td>
                    <td className="numeric-cell">{fac.maxPreps || 4}</td>
                    <td>
                      <div className="chip-list" style={{ marginTop: 0 }}>
                        {(fac.qualifiedCourses || []).length > 0 ? (
                          <>
                            {fac.qualifiedCourses.slice(0, 4).map((c) => (
                              <span key={c} className="course-chip">{c}</span>
                            ))}
                            {fac.qualifiedCourses.length > 4 && (
                              <span
                                className="course-chip more-badge"
                                title={fac.qualifiedCourses.slice(4).join(', ')}
                              >
                                +{fac.qualifiedCourses.length - 4} more
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="muted-text">None set</span>
                        )}
                      </div>
                    </td>
                    <td className="col-actions">
                      <div className="table-actions">
                        <button className="btn-edit" onClick={() => openEditModal(fac)}>
                          Edit
                        </button>
                        <button
                          className="btn-delete"
                          onClick={() => deleteFacultyOffline(fac.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Pop-Up Modal */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{form.id ? 'Edit Faculty Profile' : 'Add Faculty Member'}</h3>
              <button type="button" className="modal-close-btn" onClick={closeModal}>
                ×
              </button>
            </div>

            <form onSubmit={handleSave} className="modal-body">
              <div className="form-row">
                <div className="form-group">
                  <label>Faculty ID / Code</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. FAC-012"
                    value={form.employeeCode}
                    onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Employment Status</label>
                  <select
                    className="form-select"
                    value={form.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                  >
                    <option value="Full-Time">Full-Time</option>
                    <option value="Part-Time">Part-Time</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  className="form-input"
                  placeholder="e.g. Prof. Juan Dela Cruz"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Max Allowed Units</label>
                  <input
                    type="number"
                    min="1"
                    max="40"
                    className="form-input"
                    value={form.maxUnits}
                    onChange={(e) => setForm({ ...form, maxUnits: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Max Preparations (Subjects)</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    className="form-input"
                    value={form.maxPreps}
                    onChange={(e) => setForm({ ...form, maxPreps: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Programs Handled</label>
                <div className="program-pills">
                  {PROGRAMS.map((prog) => (
                    <span
                      key={prog}
                      className={`program-pill ${form.programs.includes(prog) ? 'active' : ''}`}
                      onClick={() => toggleProgram(prog)}
                    >
                      {prog}
                    </span>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Qualified Courses / Subjects (comma-separated supported)</label>
                <div className="course-input-row">
                  <input
                    type="text"
                    list="course-catalog"
                    className="form-input"
                    placeholder="e.g. COMP 20133, COMP 20143"
                    value={courseInput}
                    onChange={(e) => setCourseInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCourse(e)}
                  />
                  <datalist id="course-catalog">
                    {catalogCourses.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.title}
                      </option>
                    ))}
                  </datalist>
                  <button type="button" className="btn-secondary" onClick={handleAddCourse}>
                    Add
                  </button>
                </div>

                <div className="chip-list">
                  {form.qualifiedCourses.map((code) => (
                    <span key={code} className="course-chip">
                      {code}
                      <button type="button" onClick={() => removeCourse(code)}>
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {form.id ? 'Update Faculty Profile' : 'Save Faculty Offline'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}