import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';

export default function Navbar({ onSyncClick }) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // this will automatically updates whenever items are added/cleared in sync_outbox
  const pendingCount = useLiveQuery(() => db.sync_outbox.count(), []) || 0;

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  return (
    <header style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem', background: '#1e293b', color: 'white' }}>
      <h2 style={{ margin: 0 }}>Department Auto-Scheduler</h2>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <span style={{
          padding: '4px 10px',
          borderRadius: '12px',
          fontSize: '0.85rem',
          background: isOnline ? '#16a34a' : '#d97706'
        }}>
          {isOnline ? 'Online' : 'Offline Mode (Saved Locally)'}
        </span>

        <button
          onClick={onSyncClick}
          disabled={!isOnline || pendingCount === 0}
          style={{ padding: '6px 12px', cursor: isOnline && pendingCount > 0 ? 'pointer' : 'not-allowed' }}
        >
          Sync Changes ({pendingCount})
        </button>
      </div>
    </header>
  );
}