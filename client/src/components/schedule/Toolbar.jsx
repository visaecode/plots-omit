import { Sparkles } from 'lucide-react'
import { exportCSV, exportICS, exportPDF } from '../../lib/exporters'

export default function Toolbar({ sessions, onAutoPlot, busy }) {
  return (
    <div className="toolbar">
      <button className="btn btn-primary btn-sm" onClick={onAutoPlot} disabled={busy}>
        <Sparkles size={14} /> {busy ? 'Plotting…' : 'Auto-generate remaining'}
      </button>
      <span className="sep" />
      <button className="link" onClick={() => exportCSV(sessions)}>Excel / CSV</button>
      <button className="link" onClick={exportPDF}>PDF</button>
      <button className="link" onClick={() => exportICS(sessions)}>Calendar (.ics)</button>
    </div>
  )
}
