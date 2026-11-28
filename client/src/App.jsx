
import { useState } from 'react';

import Navbar from './components/layouts/Navbar';
import { useSchedule } from './hooks/useSchedule';
import Header from './components/layouts/Header';
import RequestsPanel from './components/request/RequestPanel';
import ScheduleCard from './components/schedule/ScheduleCard';

function App() {
  const [sheet, setSheet] = useState('IT');

  const schedule = useSchedule(sheet);

  const handleManualSync = () => {
    alert('Syncing queued offline changes to the backend...');
  };

  return (
    <div
      className="page"
      style={{
        fontFamily: 'sans-serif',
        minHeight: '100vh',
        background: '#f8fafc'
      }}
    >
      <Navbar onSyncClick={handleManualSync} />

      <main
        style={{
          padding: '2rem',
          maxWidth: '1200px',
          margin: '0 auto'
        }}
      >
        <h3>Department Head Workspace</h3>

        <p>
          Your offline database is active. Ready to add
          faculty, rooms, and schedules.
        </p>

        <Header online={schedule.online} />

        <RequestsPanel
          requests={schedule.requests}
          onResolve={schedule.resolveRequest}
        />

        <ScheduleCard
          sheet={sheet}
          onSheetChange={setSheet}
          {...schedule}
        />
      </main>
    </div>
  );
}

export default App;
