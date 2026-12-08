import { DAYS, HOURS, hr } from '../lib/scheduleUtils';

export default function Timetable({ blocks, fac }) {
  return (
    <div className="sheet-wrap">
      <table className="sheet tt">
        <thead>
          <tr>
            <th className="rn">Time</th>
            {DAYS.slice(1).map((d) => (
              <th key={d}>{d}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HOURS.map((h) => (
            <tr key={h}>
              <td className="rn">{String(h).padStart(2, '0')}:00</td>
              {DAYS.slice(1).map((_, i) => (
                <td key={i}>
                  {blocks
                    .filter((b) => b.day === i + 1 && hr(b.start) === h)
                    .map((b) => (
                      <div className="tt-chip" key={b.id}>
                        <b>{b.subject}</b> · {b.section}
                        <span>
                          {b.room} · {fac[b.facultyId]?.name || 'TBA'} ({b.start}–{b.end})
                        </span>
                      </div>
                    ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
