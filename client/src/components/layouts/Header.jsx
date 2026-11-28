import { Bell, Plus, Search, WifiOff } from 'lucide-react'

export default function Header({ online }) {
  return (
    <>
      <header className="topbar">
        <div><small className="eyebrow">Institute of Technology</small><h1>Dashboard</h1></div>
        <div className="topbar-actions">
          {!online && <span className="chip chip-warn"><WifiOff size={14} /> Offline</span>}
          <label className="search"><Search size={16} /><input placeholder="Search anything..." /></label>
          <button className="icon-btn" aria-label="Notifications"><Bell size={18} /></button>
          <button className="btn btn-primary"><Plus size={16} /> Add Faculty</button>
        </div>
      </header>
      <section className="greeting">
        <div><h2>Good morning, Dr. Diaz.</h2><p className="muted">Current schedule for DIT</p></div>
        <div className="week-pill"><small>Academic week 8</small><b>October 13–17, 2025</b></div>
      </section>
    </>
  )
}
