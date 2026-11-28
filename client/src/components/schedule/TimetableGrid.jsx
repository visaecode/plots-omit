
import FullCalendar from '@fullcalendar/react'
import timeGridPlugin from '@fullcalendar/react/timegrid'
import interactionPlugin from '@fullcalendar/react/interaction'

import EventBlock from './EventBlock'
import { WEEK_START, toLocalISO } from '../../lib/slots'

export default function TimetableGrid({
  sessions,
  conflicts,
  onMove,
  onPin,
  onSelect
}) {
  const events = sessions.map(s => ({
    id: s.id,
    start: s.start,
    end: s.end,
    editable: !s.pinned,
    color: 'transparent',
    extendedProps: {
      session: s,
      problems: conflicts.get(s.id) || []
    },
  }))

  return (
    <FullCalendar
      plugins={[timeGridPlugin, interactionPlugin]}

      initialView="timeGridWeek"
      initialDate={WEEK_START}

      headerToolbar={false}
      allDaySlot={false}
      weekends={false}

      slotMinTime="08:00:00"
      slotMaxTime="19:00:00"
      slotDuration="01:00:00"
      slotHeaderFormat={{
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }}

      height="auto"

      dayHeaderFormat={{
        weekday: 'short',
        day: 'numeric'
      }}

      editable
      eventOverlap
      slotEventOverlap={false}
      snapDuration="01:00:00"

      events={events}

      eventClick={i =>
        onSelect(i.event.extendedProps.session)
      }

      eventDrop={i =>
        onMove(
          i.event.id,
          toLocalISO(i.event.start),
          toLocalISO(i.event.end)
        )
      }

      eventContent={i => (
        <EventBlock
          session={i.event.extendedProps.session}
          problems={i.event.extendedProps.problems}
          onPin={onPin}
        />
      )}
    />
  )
}
