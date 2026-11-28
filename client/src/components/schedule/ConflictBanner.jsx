import { AlertCircle } from 'lucide-react'

export default function ConflictBanner({ count }) {
  if (!count) return null
  return (
    <div className="banner" role="alert">
      <AlertCircle size={22} />
      <div><b>{count} block{count > 1 ? 's have' : ' has'} a scheduling conflict</b><p>Flagged blocks have a faculty, room, section, or load conflict.</p></div>
    </div>
  )
}
