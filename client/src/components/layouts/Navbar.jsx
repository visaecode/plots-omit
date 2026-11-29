import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import '../../styles/Navbar.css';

export default function Navbar({ onSyncClick }) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // automatically updates whenever items are added/cleared in sync_outbox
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
    <header className="navbar">
      <div className="navbar-actions">
      <div className="navbar-controls">
        <span className={`status-badge ${isOnline ? 'online' : 'offline'}`}>
          {isOnline ? 'Online' : 'Offline Mode (Saved Locally)'}
        </span>

        <button
          className="sync-btn"
          onClick={onSyncClick}
          disabled={!isOnline || pendingCount === 0}
        >
          Sync Changes ({pendingCount})
        </button>
      </div>
    </div>
    </header>
  );
}