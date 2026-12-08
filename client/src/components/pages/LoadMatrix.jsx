import { useLiveQuery } from 'dexie-react-hooks';
import { Check, X } from 'lucide-react';
import { db, queue, sync } from '../../db/database';
import { useAuth } from '../../lib/roles';
import Sheet from '../../common/Sheet';

export default function LoadMatrix() {
  const { user } = useAuth();
  const fac = useLiveQuery(() => db.faculty.toArray(), [], []);
  const blocks = useLiveQuery(
    () => db.blocks.where('term').equals('current').toArray(),
    [],
    []
  );
  const requests = useLiveQuery(() => db.requests.toArray(), [], []);

  const loadRows = fac.map((f) => {
    const assigned = blocks
      .filter((b) => b.facultyId === f.id)
      .reduce((sum, b) => sum + (b.units || 0), 0);

    const status =
      assigned > f.maxLoad
        ? 'Overloaded'
        : assigned < f.maxLoad * 0.6
          ? 'Underloaded'
          : 'Balanced';

    return {
      ...f,
      units: assigned,
      remaining: Math.max(0, f.maxLoad - assigned),
      status,
    };
  });

  const facNameMap = Object.fromEntries(fac.map((f) => [f.id, f.name]));

  const resolveRequest = async (req, status) => {
    await db.requests.update(req.id, { status });
    await queue('requests', 'update', {
      id: req.id,
      request_id: req.request_id,
      status,
      decided_by: user?.userId || null,
    });
    await sync();
  };

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          {/* <h2>Faculty Load Matrix & Requests</h2>
          <p className="muted">
            Audit teaching unit distribution across OMIT instructors and review schedule requests.
          </p> */}
        </div>
      </div>

      <div className="card-panel">
        <div className="panel-head">
          <h3>Teaching Unit Load Audit</h3>
          <span className="muted">{fac.length} faculty members</span>
        </div>
        <Sheet
          rows={loadRows}
          cols={[
            { k: 'name', label: 'Instructor' },
            { k: 'status', label: 'Employment', render: (r) => r.status === 'Balanced' || r.status === 'Overloaded' || r.status === 'Underloaded' ? (fac.find((x) => x.id === r.id)?.status || 'Full-Time') : 'Full-Time' },
            { k: 'units', label: 'Assigned Units' },
            { k: 'maxLoad', label: 'Max Units' },
            { k: 'remaining', label: 'Remaining' },
            {
              k: 'loadStatus',
              label: 'Load Status',
              cls: (r) =>
                r.status === 'Balanced'
                  ? 'cell-ok'
                  : r.status === 'Overloaded'
                    ? 'cell-bad'
                    : 'cell-warn',
              render: (r) => r.status,
            },
          ]}
        />
      </div>

      <div className="card-panel">
        <div className="panel-head">
          <h3>Faculty Schedule Change Requests</h3>
          <span className="muted">
            {requests.filter((r) => r.status === 'pending').length} pending
          </span>
        </div>
        <Sheet
          rows={requests}
          emptyText="No faculty schedule requests submitted yet."
          cols={[
            {
              k: 'facultyId',
              label: 'Faculty',
              render: (r) => facNameMap[r.facultyId] || 'Instructor',
            },
            { k: 'type', label: 'Request Type' },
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
            {
              k: 'actions',
              label: 'Action',
              render: (r) =>
                r.status === 'pending' ? (
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => resolveRequest(r, 'approved')}
                    >
                      <Check size={13} />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => resolveRequest(r, 'declined')}
                    >
                      <X size={13} />
                      <span>Decline</span>
                    </button>
                  </div>
                ) : (
                  <span className="muted">Resolved</span>
                ),
            },
          ]}
        />
      </div>
    </div>
  );
}
