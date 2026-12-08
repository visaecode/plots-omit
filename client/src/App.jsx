import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Sun, Moon } from 'lucide-react';
import { db, sync } from './db/database';
import { AuthProvider } from './lib/auth';
import { useAuth, isFacultyRole } from './lib/roles';

import Sidebar from './components/layouts/Sidebar';
import Navbar from './components/layouts/Navbar';
import Login from './components/pages/Login';
import Dashboard from './components/pages/Dashboard';
import Faculty from './components/pages/Faculty';
import Plotter from './components/pages/Plotter';
import LoadMatrix from './components/pages/LoadMatrix';
import Exports from './components/pages/Exports';
import Published from './components/pages/Published';
import Settings from './components/pages/Settings';
import { FacSchedule, Availability, Requests } from './components/pages/FacultyPortal';
import logo from './assets/logo.png';

const NAV = {
  head: [
    ['/head/dashboard', 'Dashboard'],
    ['/head/faculty', 'Faculty'],
    ['/head/plotter', 'Plotter'],
    ['/head/load-matrix', 'Load Matrix'],
    ['/head/exports', 'Exports'],
    ['/schedules/published', 'Published'],
    ['/settings', 'Settings'],
  ],
  faculty: [
    ['/faculty/schedule', 'My Schedule'],
    ['/faculty/availability', 'Availability'],
    ['/faculty/requests', 'Requests'],
    ['/schedules/published', 'Published'],
    ['/settings', 'Settings'],
  ],
};

const PAGE_TITLES = {
  '/head/dashboard': 'Command Dashboard',
  '/head/faculty': 'Faculty Directory',
  '/head/plotter': 'Schedule Plotter',
  '/head/load-matrix': 'Load Matrix & Requests',
  '/head/exports': 'Exports & Offline Sync',
  '/faculty/schedule': 'My Teaching Schedule',
  '/faculty/availability': 'Availability & Preferences',
  '/faculty/requests': 'Schedule Requests',
  '/schedules/published': 'Published Schedule',
  '/settings': 'Settings',
};

const home = (u) =>
  isFacultyRole(u?.role) ? '/faculty/schedule' : '/head/dashboard';

function Guard({ kind, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  const isFac = isFacultyRole(user.role);
  return (kind === 'head' && isFac) || (kind === 'faculty' && !isFac) ? (
    <Navigate to={home(user)} />
  ) : (
    children
  );
}

function Shell() {
  const { user, loading, logout } = useAuth();
  const location = useLocation();
  const [dark, setDark] = useState(
    () =>
      localStorage.getItem('plots-theme') === 'dark' ||
      (!localStorage.getItem('plots-theme') &&
        window.matchMedia('(prefers-color-scheme: dark)').matches)
  );
  const [online, setOnline] = useState(navigator.onLine);
  const pending = useLiveQuery(() => db.outbox.count(), [], 0);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('plots-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    document.title = `${PAGE_TITLES[location.pathname] || 'PLOTS'} | PLOTS`;
  }, [location.pathname]);

  useEffect(() => {
    const handleStatus = () => setOnline(navigator.onLine);
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);
    return () => {
      window.removeEventListener('online', handleStatus);
      window.removeEventListener('offline', handleStatus);
    };
  }, []);

  const userSyncKey = user?.authId || user?.userId || null;
  useEffect(() => {
    if (userSyncKey) {
      sync();
    }
  }, [userSyncKey]);

  if (loading) {
    return (
      <div className="auth-shell">
        <div className="login-wrapper">
          <div className="login-card">
            <p className="muted" style={{ textAlign: 'center' }}>Loading PLOTS workspace…</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="auth-shell">
        <header className="navbar">
          <div className="brand-group">
            <img src={logo} alt="PLOTS logo" className="system-logo" />
            <div className="brand-text">
              <span className="system-title">PLOTS</span>
              <span className="system-sub">PUP-ITECH OMIT</span>
            </div>
          </div>
          <button
            type="button"
            className="theme-btn"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={16} /> : <Moon size={16} />}
            <span>{dark ? 'Light' : 'Dark'}</span>
          </button>
        </header>
        <Routes>
          <Route path="*" element={<Login />} />
        </Routes>
      </div>
    );
  }

  const navItems = NAV[isFacultyRole(user.role) ? 'faculty' : 'head'];

  return (
    <div className="app-layout">
      <Sidebar navItems={navItems} user={user} onLogout={logout} />

      <div className="content-wrapper">
        <Navbar
          online={online}
          pending={pending}
          dark={dark}
          onToggleDark={() => setDark(!dark)}
          onSyncClick={sync}
          pageTitle={PAGE_TITLES[location.pathname] || 'PLOTS'}
        />

        <main className="main-content">
          <Routes>
            <Route
              path="/head/dashboard"
              element={
                <Guard kind="head">
                  <Dashboard />
                </Guard>
              }
            />
            <Route
              path="/head/faculty"
              element={
                <Guard kind="head">
                  <Faculty />
                </Guard>
              }
            />
            <Route
              path="/head/plotter"
              element={
                <Guard kind="head">
                  <Plotter />
                </Guard>
              }
            />
            <Route
              path="/head/load-matrix"
              element={
                <Guard kind="head">
                  <LoadMatrix />
                </Guard>
              }
            />
            <Route
              path="/head/exports"
              element={
                <Guard kind="head">
                  <Exports />
                </Guard>
              }
            />
            <Route
              path="/faculty/schedule"
              element={
                <Guard kind="faculty">
                  <FacSchedule />
                </Guard>
              }
            />
            <Route
              path="/faculty/availability"
              element={
                <Guard kind="faculty">
                  <Availability />
                </Guard>
              }
            />
            <Route
              path="/faculty/requests"
              element={
                <Guard kind="faculty">
                  <Requests />
                </Guard>
              }
            />
            <Route path="/schedules/published" element={<Published />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to={home(user)} />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
