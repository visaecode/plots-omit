import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CalendarRange, Send } from 'lucide-react';
import { db, queue, hydrateFromServer, resolveActiveAndPrevTerms } from '../../db/database';
import { useAuth, isAdminRole } from '../../lib/roles';
import { isSupabaseConfigured } from '../../lib/supabase';
import { publishSchedule } from '../../lib/api';
import { hasConflict } from '../../lib/scheduleUtils';
import Timetable from '../../common/Timetable';

export default function Dashboard() {
  const { user } = useAuth();
  const terms = useLiveQuery(() => db.terms.toArray(), [], []);
  const fac = useLiveQuery(() => db.faculty.toArray(), [], []);
  const blocks = useLiveQuery(
    () => db.blocks.where('term').equals('current').toArray(),
    [],
    []
  );
  const pendingRequests = useLiveQuery(
    () => db.requests.where('status').equals('pending').count(),
    [],
    0
  );
  const [notice, setNotice] = useState('');

  const { currentTerm } = useMemo(() => resolveActiveAndPrevTerms(terms), [terms]);
  const facMap = Object.fromEntries(fac.map((x) => [x.id, x]));
  const conflictsCount = blocks.filter((b) => hasConflict(b, blocks)).length;
  const publishedCount = blocks.filter((b) => b.status === 'published').length;

  const publishSemester = async () => {
    setNotice('');
    const termId = currentTerm?.term_id;
    try {
      if (isSupabaseConfigured && navigator.onLine && termId) {
        const res = await publishSchedule(termId);
        await hydrateFromServer();
        setNotice(res.message);
      } else {
        await db.blocks.where('term').equals('current').modify({ status: 'published' });
        await queue('blocks', 'publish', { term_id: termId });
        setNotice('Publish queued for sync.');
      }
    } catch (err) {
      setNotice(err?.message || 'Publish failed.');
    }
  };

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          {currentTerm && (
            <p className="muted">
              Active Term: {currentTerm.school_year} · {currentTerm.semester} Semester
            </p>
          )}
        </div>

        <div className="action-bar">
          <Link to="/head/plotter" className="btn btn-ghost">
            <CalendarRange size={15} />
            <span>Open Plotter</span>
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!isAdminRole(user?.role) || conflictsCount > 0 || blocks.length === 0}
            title={conflictsCount > 0 ? 'Resolve all conflicts before publishing' : ''}
            onClick={publishSemester}
          >
            <Send size={15} />
            <span>Publish Semester</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="alert-banner alert-success">
          <CheckCircle2 size={18} />
          <span>{notice}</span>
        </div>
      )}

      {conflictsCount > 0 && (
        <div className="alert-banner alert-danger" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>
              {conflictsCount} conflicting class block{conflictsCount > 1 ? 's' : ''} detected
            </strong>
            <p>
              Resolve room, instructor, or section overlaps in the Schedule Plotter before publishing.
            </p>
          </div>
        </div>
      )}

      {conflictsCount === 0 && blocks.length > 0 && publishedCount === blocks.length && (
        <div className="alert-banner alert-success">
          <CheckCircle2 size={18} />
          <div>
            <strong>All {blocks.length} classes are conflict-free and published</strong>
            <p>Faculty and students can now view the live semester timetable.</p>
          </div>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Classes Plotted</span>
          <strong className="stat-value">{blocks.length}</strong>
          <span className="stat-sub">Current semester blocks</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Conflicting Blocks</span>
          <strong className={`stat-value ${conflictsCount ? 'text-danger' : 'text-ok'}`}>
            {conflictsCount}
          </strong>
          <span className="stat-sub">Room / Faculty / Section clashes</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Published Classes</span>
          <strong className="stat-value">{publishedCount}</strong>
          <span className="stat-sub">Visible to faculty & students</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Pending Requests</span>
          <strong className="stat-value">{pendingRequests}</strong>
          <span className="stat-sub">Faculty schedule concerns</span>
        </div>
      </div>

      <div className="card-panel">
        <div className="panel-head">
          <h3>Master Weekly Matrix (Current Term)</h3>
          <span className="muted">07:00 – 20:00 · Monday to Saturday</span>
        </div>
        <Timetable blocks={blocks} fac={facMap} />
      </div>
    </div>
  );
}
