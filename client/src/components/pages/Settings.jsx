import { useState } from 'react';
import { Database, RotateCcw, RefreshCw, Activity } from 'lucide-react';
import { db, sync } from '../../db/database';
import { API_BASE, checkHealth } from '../../lib/api';
import { isSupabaseConfigured } from '../../lib/supabase';

export default function Settings() {
  const [statusMsg, setStatusMsg] = useState('');

  const handleResetDemo = async () => {
    if (!window.confirm('Reset local IndexedDB cache and reload?')) return;
    await db.delete();
    window.location.reload();
  };

  const handleTestBackend = async () => {
    setStatusMsg('Checking backend…');
    try {
      const res = await checkHealth();
      setStatusMsg(`Backend ${res.status}: ${res.message}`);
    } catch (err) {
      setStatusMsg(`Backend unreachable: ${err?.message || 'Error'}`);
    }
  };

  const handleForceSync = async () => {
    setStatusMsg('Syncing with Supabase…');
    await sync();
    setStatusMsg('Sync complete.');
  };

  return (
    <div className="page-section">
      <div className="page-header">
        <div>
          <h2>Workspace Settings</h2>
          <p className="muted">Configure local offline storage and solver connection preferences.</p>
        </div>
      </div>

      <div className="card-panel form-panel" style={{ display: 'grid', gap: 20 }}>
        <div className="settings-row">
          <div>
            <h3>
              <Activity size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              Backend & Supabase Connection
            </h3>
            <p className="muted">
              FastAPI Solver: <code>{API_BASE}</code> · Supabase:{' '}
              <strong>{isSupabaseConfigured ? 'Configured' : 'Not Configured (Demo Mode)'}</strong>
            </p>
            {statusMsg && <p className="muted" style={{ marginTop: 6 }}>{statusMsg}</p>}
          </div>
          <div className="action-bar">
            <button type="button" className="btn btn-ghost" onClick={handleTestBackend}>
              <Activity size={14} />
              <span>Test FastAPI</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={handleForceSync} disabled={!isSupabaseConfigured}>
              <RefreshCw size={14} />
              <span>Sync Now</span>
            </button>
          </div>
        </div>

        <div className="settings-row">
          <div>
            <h3>
              <Database size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              Local Offline Storage
            </h3>
            <p className="muted">
              All schedules, faculty profiles, and availability grids are cached locally on this device for offline resilience.
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={handleResetDemo}>
            <RotateCcw size={14} />
            <span>Reset Local Cache</span>
          </button>
        </div>
      </div>
    </div>
  );
}
