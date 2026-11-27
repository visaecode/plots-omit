import Navbar from './components/Navbar';

function App() {
  const handleManualSync = () => {
    alert('Syncing queued offline changes to the backend...');
  };

  return (
    <div style={{ fontFamily: 'sans-serif', minHeight: '100vh', background: '#f8fafc' }}>
      <Navbar onSyncClick={handleManualSync} />

      <main style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
        <h3>Department Head Workspace</h3>
        <p>Your offline database is active. Ready to add faculty, rooms, and schedules.</p>
      </main>
    </div>
  );
}

export default App;