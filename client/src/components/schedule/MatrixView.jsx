import { DAYS, rangeToSlot, hoursOf } from '../../lib/slots'

// Spreadsheet-style audit: one row per faculty, hours per day, total vs max load.
export default function MatrixView({ sessions, faculty }) {
  return (
    <div className="matrix-wrap">
      <table className="matrix">
        <thead><tr><th>Faculty</th>{DAYS.map(d => <th key={d}>{d}</th>)}<th>Total</th><th>Max</th></tr></thead>
        <tbody>
          {faculty.map(f => {
            const mine = sessions.filter(s => s.faculty === f.name)
            const perDay = DAYS.map((_, d) => mine.filter(s => rangeToSlot(s).day === d).reduce((n, s) => n + hoursOf(s), 0))
            const total = perDay.reduce((a, b) => a + b, 0)
            return (
              <tr key={f.id} className={total > f.maxHours ? 'over' : ''}>
                <td>{f.name}</td>{perDay.map((h, i) => <td key={i}>{h || '–'}</td>)}<td><b>{total}h</b></td><td>{f.maxHours}h</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
