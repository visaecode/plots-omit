import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CalendarRange,
  Table2,
  Download,
  CheckCircle2,
  CalendarCheck,
  Clock,
  MessageSquarePlus,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import logo from '../../assets/logo.png';
import '../../styles/Sidebar.css';

const ICONS = {
  '/head/dashboard': <LayoutDashboard size={18} />,
  '/head/faculty': <Users size={18} />,
  '/head/plotter': <CalendarRange size={18} />,
  '/head/load-matrix': <Table2 size={18} />,
  '/head/exports': <Download size={18} />,
  '/faculty/schedule': <CalendarCheck size={18} />,
  '/faculty/availability': <Clock size={18} />,
  '/faculty/requests': <MessageSquarePlus size={18} />,
  '/schedules/published': <CheckCircle2 size={18} />,
  '/settings': <Settings size={18} />,
};

const ROLE_LABELS = {
  superadmin: 'Superadmin (Dev)',
  head: 'Department Head',
  assistant: 'Student Assistant',
  faculty: 'Faculty Member',
};

export default function Sidebar({ navItems, user, onLogout }) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        {!isCollapsed && (
          <div className="brand-group">
            <img src={logo} alt="PLOTS logo" className="system-logo" />
            <div className="brand-text">
              <span className="system-title">PLOTS</span>
              <span className="system-sub">PUP-ITECH OMIT</span>
            </div>
          </div>
        )}
        <button
          type="button"
          className="toggle-btn"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        <ul>
          {navItems.map(([to, label]) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                title={isCollapsed ? label : ''}
              >
                <span className="nav-icon">{ICONS[to] || <CalendarRange size={18} />}</span>
                <span className="nav-label">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-footer">
        {!isCollapsed && user && (
          <div className="user-card">
            <div className="user-avatar">{(user.name || 'U')[0].toUpperCase()}</div>
            <div className="user-meta">
              <strong className="user-name">{user.name}</strong>
              <span className="user-role">{ROLE_LABELS[user.role] || user.role}</span>
            </div>
          </div>
        )}
        <button
          type="button"
          className="logout-btn"
          onClick={onLogout}
          title="Sign out"
        >
          <LogOut size={16} />
          {!isCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  );
}
