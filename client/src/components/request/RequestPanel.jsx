export default function RequestsPanel({ requests, onResolve }) {
  return (
    <section className="panel requests">
      <div className="requests-title">
        <h3>Professor schedule requests</h3>
        <p className="muted">Review availability changes before generating the next schedule.</p>
      </div>
      {requests.length === 0 && <p className="muted">No pending requests.</p>}
      {requests.map(r => (
        <div className="request" key={r.id}>
          <div><b>{r.name}</b><p className="muted">{r.note}</p></div>
          <div className="request-actions">
            <button className="btn btn-ghost" onClick={() => onResolve(r.id, 'declined')}>Decline</button>
            <button className="btn btn-primary" onClick={() => onResolve(r.id, 'approved')}>Approve</button>
          </div>
        </div>
      ))}
    </section>
  )
}
