import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { db, sync } from '../../db/database';
import { useAuth } from '../../lib/roles';
import logo from '../../assets/logo.png';

export default function Login() {
  const { login, loginDemo, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();
  const fac = useLiveQuery(() => db.faculty.toArray(), [], []);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Offline / unconfigured demo fallback state
  const [demoRole, setDemoRole] = useState('dept_head');
  const [demoFid, setDemoFid] = useState('');
  const [demoName, setDemoName] = useState('');

  const handleSupabaseLogin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      await sync();
      navigate('/');
    } catch (err) {
      setError(err?.message || 'Sign-in failed. Check your credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoSubmit = (e) => {
    e.preventDefault();
    const selectedFac = fac.find((x) => x.id === Number(demoFid));
    loginDemo({
      userId: selectedFac?.id || 1,
      role: demoRole,
      name:
        demoRole === 'faculty'
          ? selectedFac?.name || demoName || 'Faculty Member'
          : demoName.trim() || 'OMIT Chairperson',
      facultyId: selectedFac?.faculty_id || selectedFac?.id || null,
    });
    navigate('/');
  };

  return (
    <div className="login-wrapper">
      {isSupabaseConfigured ? (
        <form className="login-card" onSubmit={handleSupabaseLogin}>
          <div className="login-brand">
            <img src={logo} alt="PLOTS Logo" className="login-logo" />
          </div>
          <div className="login-heading">
            <h1>PLOTS</h1>
            <p>PUP-ITECH OMIT Scheduling Management</p>
          </div>

          {error && (
            <div className="alert-banner alert-danger" role="alert">
              <AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          <label className="form-label">
            <span>Email Address</span>
            <input
              type="email"
              required
              className="form-control"
              placeholder="name@pup.edu.ph"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="form-label">
            <span>Password</span>
            <input
              type="password"
              required
              className="form-control"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign In'}
          </button>

          <div className="login-hint">
            <ShieldCheck size={15} />
            <span>Authenticated via Supabase · Offline-resilient local cache enabled.</span>
          </div>
        </form>
      ) : (
        <form className="login-card" onSubmit={handleDemoSubmit}>
          <div className="login-brand">
            <img src={logo} alt="PLOTS Logo" className="login-logo" />
          </div>
          <div className="login-heading">
            <h1>PLOTS</h1>
            <p>PUP-ITECH OMIT Scheduling Management</p>
          </div>

          <div className="alert-banner alert-danger" role="alert">
            <AlertTriangle size={16} />
            <span>
              Supabase `.env` not configured (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`). Running in local offline demo mode.
            </span>
          </div>

          <label className="form-label">
            <span>Workspace Role</span>
            <select
              className="form-control"
              value={demoRole}
              onChange={(e) => setDemoRole(e.target.value)}
            >
              <option value="dept_head">Department Head</option>
              <option value="admin">Admin</option>
              <option value="faculty">Faculty Member</option>
            </select>
          </label>

          {demoRole === 'faculty' ? (
            <label className="form-label">
              <span>Instructor Profile</span>
              <select
                required
                className="form-control"
                value={demoFid}
                onChange={(e) => setDemoFid(e.target.value)}
              >
                <option value="">Select your name</option>
                {fac.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="form-label">
              <span>Display Name</span>
              <input
                className="form-control"
                placeholder="e.g. Prof. Maria Santos"
                value={demoName}
                onChange={(e) => setDemoName(e.target.value)}
              />
            </label>
          )}

          <button type="submit" className="btn btn-primary btn-block">
            Enter Offline Demo
          </button>
        </form>
      )}
    </div>
  );
}
