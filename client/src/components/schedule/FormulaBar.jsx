import { rangeToSlot, fmtTime } from '../../lib/slots'

// Spreadsheet-style cell reference for the selected block, e.g. "B2".
export default function FormulaBar({ session }) {
  const { day, slot } = session ? rangeToSlot(session) : {}
  const ref = session ? 'BCDEF'[day] + (slot + 2) : '—'
  const text = session
    ? `${session.section} · ${session.room} · ${session.faculty} · ${fmtTime(session.start)}–${fmtTime(session.end)}`
    : 'Select a block to inspect it'
  return <div className="formula"><span className="cellref">{ref}</span><i>fx</i><span>{text}</span></div>
}
