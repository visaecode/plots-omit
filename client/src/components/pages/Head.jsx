import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import * as XLSX from 'xlsx';
import { db, queue, useAuth, rowsOf, pdfOf, hr } from './lib';
import { Sheet, Timetable } from './ui';
const useFac = () => {
  const f = useLiveQuery(() => db.faculty.toArray(), [], []);
  return [f, Object.fromEntries(f.map((x) => [x.id, x]))];
};
const useBlocks = (status) =>
  useLiveQuery(
    () =>
      db.blocks
        .where('term')
        .equals('current')
        .filter((b) => !status || b.status === status)
        .toArray(),
    [status],
    []
  );

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [fac] = useFac();
  const [role, setRole] = useState('head');
  const [fid, setFid] = useState('');
  const [name, setName] = useState('');
  const go = (e) => {
    e.preventDefault();
    const f = fac.find((x) => x.id === +fid);
    login({
      role,
      name: role === 'faculty' ? f?.name || name : name || 'User',
      facultyId: f?.id,
    });
    nav('/');
  };
  return (
    <form className="login" onSubmit={go}>
      <h2>Sign in to PLOTS</h2>
      <label>
        Role
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="superadmin">Superadmin (Developer)</option>
          <option value="head">Department head</option>
          <option value="assistant">Student assistant</option>
          <option value="faculty">Faculty member</option>
        </select>
      </label>
      {role === 'faculty' ? (
        <label>
          Faculty
          <select required value={fid} onChange={(e) => setFid(e.target.value)}>
            <option value="">Select name</option>
            {fac.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      )}
      <label>
        Password
        <input type="password" placeholder="Not checked yet" />
      </label>
      <button className="primary">Sign in</button>
      <small>
        Works offline with your last cached workspace. Replace this form with
        POST /api/auth/login.
      </small>
    </form>
  );
}

export function Published() {
  const [fac, m] = useFac();
  const bs = useLiveQuery(
    () => db.blocks.where('status').equals('published').toArray(),
    [],
    []
  );
  const [sec, setSec] = useState('');
  const secs = [...new Set(bs.map((b) => b.section))];
  return (
    <>
      <h2>Published schedule</h2>
      <div className="bar">
        <label>
          Section{' '}
          <select value={sec} onChange={(e) => setSec(e.target.value)}>
            <option value="">All</option>
            {secs.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {bs.length ? (
        <Timetable
          blocks={bs.filter((b) => !sec || b.section === sec)}
          fac={m}
        />
      ) : (
        <p className="empty">No schedule has been published yet.</p>
      )}
    </>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const [, m] = useFac();
  const bs = useBlocks();
  const bad = bs.filter((b) =>
    bs.some(
      (o) =>
        o.id !== b.id &&
        o.day === b.day &&
        o.start < b.end &&
        b.start < o.end &&
        (o.room === b.room ||
          o.facultyId === b.facultyId ||
          o.section === b.section)
    )
  ).length;
  const publish = async () => {
    await db.blocks
      .where('term')
      .equals('current')
      .modify({ status: 'published' });
    await queue('blocks', 'publish', { term: 'current' });
  };
  return (
    <>
      <h2>Command dashboard</h2>
      <div className="stats">
        <div>
          <b>{bs.length}</b>Classes plotted
        </div>
        <div>
          <b className={bad ? 'red' : ''}>{bad}</b>Conflicting blocks
        </div>
        <div>
          <b>{bs.filter((b) => b.status === 'published').length}</b>Published
        </div>
      </div>
      <div className="bar">
        <button
          className="primary"
          disabled={user.role === 'assistant' || bad > 0}
          title={bad ? 'Resolve conflicts first' : ''}
          onClick={publish}
        >
          Publish semester
        </button>
        {bad > 0 && (
          <small>Resolve conflicts in the plotter before publishing.</small>
        )}
      </div>
      <h3>Timetable</h3>
      <Timetable blocks={bs} fac={m} />
    </>
  );
}

export function Faculty() {
  const [fac] = useFac();
  const [f, setF] = useState({ name: '', email: '', maxLoad: 18 });
  const add = async (e) => {
    e.preventDefault();
    const id = await db.faculty.add({ ...f, maxLoad: +f.maxLoad });
    queue('faculty', 'add', { id });
    setF({ name: '', email: '', maxLoad: 18 });
  };
  const imp = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const wb = XLSX.read(await file.arrayBuffer());
    const rows = XLSX.utils
      .sheet_to_json(wb.Sheets[wb.SheetNames[0]])
      .map((r) => ({
        name: r.Name || r.name,
        email: r.Email || r.email || '',
        maxLoad: +(r.MaxLoad || r.maxLoad || 18),
      }))
      .filter((r) => r.name);
    await db.faculty.bulkAdd(rows);
    queue('faculty', 'import', { n: rows.length });
    e.target.value = '';
  };
  const edit = async (r, k, v) => {
    await db.faculty.update(r.id, { [k]: k === 'maxLoad' ? +v : v });
    queue('faculty', 'update', { id: r.id });
  };
  return (
    <>
      <h2>OMIT faculty</h2>
      <form className="bar" onSubmit={add}>
        <input
          required
          placeholder="Full name"
          value={f.name}
          onChange={(e) => setF({ ...f, name: e.target.value })}
        />
        <input
          type="email"
          placeholder="Email"
          value={f.email}
          onChange={(e) => setF({ ...f, email: e.target.value })}
        />
        <input
          type="number"
          className="num"
          value={f.maxLoad}
          onChange={(e) => setF({ ...f, maxLoad: e.target.value })}
        />
        <button className="primary">Add faculty</button>
        <label className="btn">
          Import Excel
          <input hidden type="file" accept=".xlsx,.xls,.csv" onChange={imp} />
        </label>
      </form>
      <small>
        Excel columns: Name, Email, MaxLoad. Click any cell to edit.
      </small>
      <Sheet
        rows={fac}
        onEdit={edit}
        cols={[
          { k: 'name', label: 'Name', edit: 1 },
          { k: 'email', label: 'Email', edit: 1 },
          { k: 'maxLoad', label: 'Max units', edit: 1 },
        ]}
      />
    </>
  );
}

export function LoadMatrix() {
  const [fac] = useFac();
  const bs = useBlocks();
  const reqs = useLiveQuery(() => db.requests.toArray(), [], []);
  const rows = fac.map((f) => {
    const u = bs
      .filter((b) => b.facultyId === f.id)
      .reduce((s, b) => s + (b.units || 0), 0);
    return {
      ...f,
      units: u,
      status:
        u > f.maxLoad
          ? 'Overloaded'
          : u < f.maxLoad * 0.6
            ? 'Underloaded'
            : 'OK',
    };
  });
  const set = async (r, s) => {
    await db.requests.update(r.id, { status: s });
    queue('requests', 'update', { id: r.id });
  };
  const name = Object.fromEntries(fac.map((f) => [f.id, f.name]));
  return (
    <>
      <h2>Faculty load matrix</h2>
      <Sheet
        rows={rows}
        cols={[
          { k: 'name', label: 'Instructor' },
          { k: 'units', label: 'Assigned' },
          { k: 'maxLoad', label: 'Max' },
          {
            k: 'status',
            label: 'Status',
            cls: (r) =>
              r.status === 'OK'
                ? ''
                : r.status === 'Overloaded'
                  ? 'bad'
                  : 'warn',
          },
        ]}
      />
      <h3>Schedule change requests</h3>
      <Sheet
        rows={reqs}
        cols={[
          { k: 'f', label: 'Faculty', render: (r) => name[r.facultyId] },
          { k: 'type', label: 'Type' },
          { k: 'details', label: 'Details' },
          { k: 'status', label: 'Status' },
          {
            k: 'a',
            label: 'Action',
            render: (r) =>
              r.status === 'pending' ? (
                <>
                  <button onClick={() => set(r, 'approved')}>Approve</button>{' '}
                  <button onClick={() => set(r, 'declined')}>Decline</button>
                </>
              ) : (
                ''
              ),
          },
        ]}
      />
    </>
  );
}

export function Exports() {
  const [, m] = useFac();
  const bs = useBlocks();
  const out = useLiveQuery(() => db.outbox.toArray(), [], []);
  const xl = (ext) => {
    const ws = XLSX.utils.json_to_sheet(rowsOf(bs, m));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Master');
    XLSX.writeFile(wb, `master_schedule.${ext}`);
  };
  return (
    <>
      <h2>Export and offline sync</h2>
      <div className="bar">
        <button
          className="primary"
          onClick={() => pdfOf(bs, m, 'OMIT Master Schedule')}
        >
          Download PDF
        </button>
        <button onClick={() => xl('xlsx')}>Download Excel</button>
        <button onClick={() => xl('csv')}>Download CSV</button>
      </div>
      <h3>Pending offline edits ({out.length})</h3>
      <Sheet
        rows={out}
        cols={[
          { k: 'table', label: 'Table' },
          { k: 'op', label: 'Action' },
          {
            k: 'at',
            label: 'Saved',
            render: (r) => new Date(r.at).toLocaleString(),
          },
        ]}
      />
    </>
  );
}
