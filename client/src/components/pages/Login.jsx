import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ShieldCheck } from 'lucide-react';
import { db } from '../../db/database';
import { useAuth } from '../../lib/auth';
import logo from '../../assets/logo.png';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const fac = useLiveQuery(() => db.faculty.toArray(), [], []);
  const [role, setRole] = useState('head');
  const [fid, setFid] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const selectedFac = fac.find((x) => x.id === Number(fid));
    login({
      role,
      name:
        role === 'faculty'
          ? selectedFac?.name || name || 'Faculty Member'
          : name.trim() || 'OMIT Chairperson',
      facultyId: selectedFac?.id,
    });
    navigate('/');
  };

  return (
    <div className="login-wrapper">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-brand">
          <img src={logo} alt="PLOTS Logo" className="login-logo" />
        </div>
        <div className="login-heading">
          <h1>PLOTS</h1>
          <p>PUP-ITECH OMIT Scheduling Management</p>
        </div>

        <label className="form-label">
          <span>Workspace Role</span>
          <select
            className="form-control"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            {/* <option value="superadmin">Superadmin (Developer)</option> */}
            <option value="head">Department Head</option>
            <option value="assistant">Student Assistant</option>
            <option value="faculty">Faculty Member</option>
          </select>
        </label>

        {role === 'faculty' ? (
          <label className="form-label">
            <span>Instructor Profile</span>
            <select
              required
              className="form-control"
              value={fid}
              onChange={(e) => setFid(e.target.value)}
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
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}

        <label className="form-label">
          <span>Password</span>
          <input
            type="password"
            className="form-control"
            placeholder="Offline demo mode (any password)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        <button type="submit" className="btn btn-primary btn-block">
          Enter Workspace
        </button>

        <div className="login-hint">
          <ShieldCheck size={15} />
          <span>Offline-first enabled and syncs when online.</span>
        </div>
      </form>
    </div>
  );
}
