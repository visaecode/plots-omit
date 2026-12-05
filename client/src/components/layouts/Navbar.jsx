import { Wifi, WifiOff, RefreshCw, Sun, Moon } from 'lucide-react';
import '../../styles/Navbar.css';

export default function Navbar({
  online,
  pending = 0,
  dark,
  onToggleDark,
  onSyncClick,
  pageTitle,
}) {
  return (
    <header className="navbar">
      <div className="navbar-left">
        <span className="navbar-breadcrumb">PUP-ITECH OMIT</span>
        <h1 className="navbar-title">{pageTitle}</h1>
      </div>

      <div className="navbar-controls">
        <span className={`status-pill ${online ? 'online' : 'offline'}`}>
          {online ? <Wifi size={14} /> : <WifiOff size={14} />}
          {online ? 'Online' : 'Offline Mode (Local)'}
        </span>

        {pending > 0 && (
          <button
            type="button"
            className="sync-btn"
            onClick={onSyncClick}
            disabled={!online}
            title={online ? 'Sync pending offline changes now' : 'Will sync automatically when online'}
          >
            <RefreshCw size={14} />
            <span>Sync ({pending})</span>
          </button>
        )}

        <button
          type="button"
          className="theme-btn"
          onClick={onToggleDark}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={dark ? 'Light mode' : 'Dark mode'}
        >
          {dark ? <Sun size={16} /> : <Moon size={16} />}
          {/* <span>{dark ? 'Light' : 'Dark'}</span> */}
        </button>
      </div>
    </header>
  );
}
