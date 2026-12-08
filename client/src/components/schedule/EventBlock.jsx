import { Pin, PinOff } from 'lucide-react'
import { colorFor } from '../../lib/palette'
import { fmtTime } from '../../lib/slots'

export default function EventBlock({ session: s, problems, onPin }) {
  const [bg, bar] = colorFor(s.faculty)
  const bad = problems.length > 0
  return (
    <div className={`block ${bad ? 'block-bad' : ''}`} style={{ background: bad ? '#fde3e3' : bg, borderLeftColor: bar }} title={problems.join(', ')}>
      <div className="block-top">
        <b>{s.section}</b>
        {bad && <span className="tag">Overlap</span>}
        <button className={`pin ${s.pinned ? 'pinned' : ''}`} aria-label={s.pinned ? 'Unpin block' : 'Pin block'}
          onClick={e => { e.stopPropagation(); onPin(s) }}>
          {s.pinned ? <Pin size={12} fill="currentColor" /> : <PinOff size={12} />}
        </button>
      </div>
      <small>{fmtTime(s.start)} – {fmtTime(s.end)} · {s.faculty}</small>
    </div>
  )
}
