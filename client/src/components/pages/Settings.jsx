import { Database, RotateCcw } from 'lucide-react';
import { db } from '../../db/database';

export default function Settings() {
  const handleResetDemo = async () => {
    if (!window.confirm('Reset local IndexedDB workspace and reload demo seed data?')) return;
    await db.delete();
    window.location.reload();
  };

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <h2>Workspace Settings</h2>
          <p className="muted">Configure local offline storage and solver connection preferences.</p>
        </div>
      </div>

      <div className="card-panel form-panel">
        <div className="settings-row">
          <div>
            <h3>
              <Database size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              Local Offline Storage (Dexie IndexedDB)
            </h3>
            <p className="muted">
              All schedules, faculty profiles, and availability grids are cached locally on this device for offline resilience.
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={handleResetDemo}>
            <RotateCcw size={14} />
            <span>Reset Local Demo Data</span>
          </button>
        </div>
      </div>
    </div>
  );
}
