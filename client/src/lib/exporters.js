// All exports run in the browser, so they work offline.
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  URL.revokeObjectURL(url)
}

export const exportCSV = sessions => {
  const head = 'Section,Faculty,Room,Start,End,Pinned'
  const rows = sessions.map(s => [s.section, s.faculty, s.room, s.start, s.end, s.pinned].join(','))
  download('schedule.csv', [head, ...rows].join('\n'), 'text/csv')
}

const icsDate = iso => iso.replace(/[-:]/g, '')
export const exportICS = sessions => {
  const stamp = icsDate(new Date().toISOString().slice(0, 19)) + 'Z'
  const ev = sessions.map(s => [
    'BEGIN:VEVENT', `UID:${s.id}@scheduler`, `DTSTAMP:${stamp}`,
    `DTSTART:${icsDate(s.start)}`, `DTEND:${icsDate(s.end)}`,
    `SUMMARY:${s.section} (${s.faculty})`, `LOCATION:${s.room}`, 'END:VEVENT',
  ].join('\r\n'))
  download('schedule.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Scheduler//EN', ...ev, 'END:VCALENDAR'].join('\r\n'), 'text/calendar')
}

// PDF: browser "Save as PDF" using the @media print rules in styles/app.css
export const exportPDF = () => window.print()
