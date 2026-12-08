import { useState } from 'react'
import ScheduleHeader from './ScheduleHeader'
import Toolbar from './Toolbar'
import FormulaBar from './FormulaBar'
import ConflictBanner from './ConflictBanner'
import TimetableGrid from './TimetableGrid'
import MatrixView from './MatrixView'
import SheetTabs from './SheetTabs'
import PublishBar from './PublishBar'

export default function ScheduleCard(p) {
  const [view, setView] = useState('grid')      // 'grid' | 'matrix'
  const [selected, setSelected] = useState(null) // drives the formula bar
  return (
    <section className="panel schedule printable">
      <ScheduleHeader sheet={p.sheet} view={view} onViewChange={setView} />
      <Toolbar sessions={p.sessions} onAutoPlot={p.autoPlot} busy={p.busy} />
      <FormulaBar session={selected} />
      <ConflictBanner count={p.conflicts.size} />
      {view === 'grid'
        ? <TimetableGrid sessions={p.sessions} conflicts={p.conflicts} onMove={p.move} onPin={p.togglePin} onSelect={setSelected} />
        : <MatrixView sessions={p.sessions} faculty={p.faculty} />}
      <PublishBar draftCount={p.draftCount} online={p.online} notice={p.notice} onPublish={p.publish} onDismiss={() => p.setNotice('')} />
      <SheetTabs sheet={p.sheet} onChange={p.onSheetChange} />
    </section>
  )
}
