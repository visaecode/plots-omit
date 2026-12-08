import { Plus } from 'lucide-react'

export default function SheetTabs({ sheet, onChange }) {
  return (
    <div className="tabs">
      <button className="tab-add" aria-label="Add sheet"><Plus size={16} /></button>
      {[['IT', 'IT Schedule'], ['OMT', 'OMT Schedule']].map(([k, label]) => (
        <button key={k} className={`tab ${sheet === k ? 'on' : ''}`} onClick={() => onChange(k)}>{label}</button>
      ))}
      <span className="saved">● All changes saved on this device</span>
    </div>
  )
}
