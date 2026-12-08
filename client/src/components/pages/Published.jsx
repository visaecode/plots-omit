import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileText } from 'lucide-react';
import { db } from '../../db/database';
import { exportSchedulePDF } from '../../lib/scheduleUtils';
import Timetable from '../../common/Timetable';

export default function Published() {
  const fac = useLiveQuery(() => db.faculty.toArray(), [], []);
  const blocks = useLiveQuery(
    () => db.blocks.where('status').equals('published').toArray(),
    [],
    []
  );
  const [section, setSection] = useState('');

  const facMap = Object.fromEntries(fac.map((x) => [x.id, x]));
  const sections = [...new Set(blocks.map((b) => b.section).filter(Boolean))];
  const filtered = blocks.filter((b) => !section || b.section === section);

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <h2>Published Semester Schedule</h2>
          {/* <p className="muted">
            Official OMIT class timetable visible to faculty members and students.
          </p> */}
        </div>

        <div className="action-bar">
          <label className="inline-label">
            <span>Section</span>
            <select
              className="form-control input-sm"
              value={section}
              onChange={(e) => setSection(e.target.value)}
            >
              <option value="">All Sections</option>
              {sections.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!filtered.length}
            onClick={() =>
              exportSchedulePDF(
                filtered,
                facMap,
                section ? `Published Schedule — ${section}` : 'Published OMIT Schedule'
              )
            }
          >
            <FileText size={15} />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      <div className="card-panel">
        {filtered.length ? (
          <Timetable blocks={filtered} fac={facMap} />
        ) : (
          <p className="empty">No published schedule blocks available yet.</p>
        )}
      </div>
    </div>
  );
}
