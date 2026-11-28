import { ChevronLeft, ChevronRight, Grid3x3, Table2 } from 'lucide-react'

export default function ScheduleHeader({ sheet, view, onViewChange }) {
  return (
    <div className="sched-head">
      <div><h3>Weekly Schedule</h3><p className="muted">AY 2025–2026 · Week 8</p></div>
      <div className="week-nav">
        <button disabled aria-label="Previous week"><ChevronLeft size={16} /></button>
        <div><small>Week 8</small><b>{sheet} PROGRAM</b></div>
        <button aria-label="Next week"><ChevronRight size={16} /></button>
      </div>
      <div className="sched-head-right">
        <div className="segmented" role="tablist" aria-label="View">
          <button className={view === 'grid' ? 'on' : ''} onClick={() => onViewChange('grid')}><Grid3x3 size={14} /> Timetable</button>
          <button className={view === 'matrix' ? 'on' : ''} onClick={() => onViewChange('matrix')}><Table2 size={14} /> Matrix</button>
        </div>
        <select className="btn btn-ghost"><option>1st Semester</option><option>2nd Semester</option></select>
        <button className="btn btn-outline">Share</button>
      </div>
    </div>
  )
}
