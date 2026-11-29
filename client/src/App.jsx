import { useState } from 'react';
import Navbar from './components/layouts/Navbar';
import Sidebar from './components/layouts/Sidebar';
import { useSchedule } from './hooks/useSchedule';
import RequestsPanel from './components/request/RequestPanel';
import ScheduleCard from './components/schedule/ScheduleCard';
import SettingsPage from './components/pages/Settings';
import Faculty from './components/pages/Faculty';

import './App.css';

function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [sheet, setSheet] = useState('IT');

  const schedule = useSchedule(sheet);

  const handleManualSync = () => {
    alert('Syncing queued offline changes to the backend...');
  };

  return (
    <div className="page">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
      />

      <div className="content-wrapper">
        <Navbar onSyncClick={handleManualSync} />

        <main className="main-content">
          {activePage === 'dashboard' && (
            <>
              <RequestsPanel
                requests={schedule.requests}
                onResolve={schedule.resolveRequest}
              />

              <ScheduleCard
                sheet={sheet}
                onSheetChange={setSheet}
                {...schedule}
              />
            </>
          )}

          {activePage === 'faculty' && <Faculty />}
          {activePage === 'settings' && <SettingsPage />}
        </main>
      </div>
    </div>
  );
}

export default App;