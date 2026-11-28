export default function PublishBar({ draftCount, online, notice, onPublish, onDismiss }) {
  return (
    <div className="publishbar">
      <span>{draftCount ? `${draftCount} unpublished change${draftCount > 1 ? 's' : ''} (local draft)` : 'No draft changes'}</span>
      {notice && <button className="notice" onClick={onDismiss}>{notice}</button>}
      <button className="btn btn-primary btn-sm" disabled={!draftCount} onClick={onPublish}>
        {online ? 'Publish schedule' : 'Publish (needs Wi-Fi)'}
      </button>
    </div>
  )
}
