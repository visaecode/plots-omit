import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export const DAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 07:00 - 20:00
export const WEEK_START = '2025-10-13'; // Reference Monday

const pad = (n) => String(n).padStart(2, '0');
export const hr = (t) => Number(String(t || '0').slice(0, 2));

export function hasConflict(block, allBlocks) {
  return allBlocks.some(
    (other) =>
      other.id !== block.id &&
      Number(other.day) === Number(block.day) &&
      other.start < block.end &&
      block.start < other.end
  );
}

export function getConflictReasons(block, allBlocks) {
  const reasons = new Set();
  for (const other of allBlocks) {
    if (other.id === block.id || other.day !== block.day) continue;
    if (!(other.start < block.end && block.start < other.end)) continue;
    if (other.room === block.room) reasons.add(`Room ${block.room} double-booked`);
    if (other.facultyId === block.facultyId) reasons.add('Instructor double-booked');
    if (other.section === block.section) reasons.add(`Section ${block.section} double-booked`);
  }
  return [...reasons];
}

export const rowsOf = (blocks, facultyMap) =>
  blocks.map((b) => ({
    Subject: b.subject,
    Section: b.section,
    Room: b.room,
    Day: DAYS[b.day] || '',
    Time: `${b.start}–${b.end}`,
    Units: b.units || 3,
    Instructor: facultyMap[b.facultyId]?.name || '',
    Status: b.status === 'published' ? 'Published' : 'Draft',
  }));

export function exportSchedulePDF(blocks, facultyMap, title = 'OMIT Master Schedule') {
  const doc = new jsPDF();
  doc.setFontSize(15);
  doc.setTextColor(103, 1, 3);
  doc.text('PUP-ITECH — Office Management & Information Technology', 14, 14);
  doc.setFontSize(12);
  doc.setTextColor(40, 40, 40);
  doc.text(title, 14, 21);

  const rows = rowsOf(blocks, facultyMap);
  autoTable(doc, {
    startY: 27,
    head: [Object.keys(rows[0] || { Subject: '', Section: '', Room: '', Day: '', Time: '', Instructor: '' })],
    body: rows.map(Object.values),
    headStyles: { fillColor: [103, 1, 3], textColor: [255, 255, 255] },
    styles: { fontSize: 9 },
  });

  doc.save(`${title.replace(/\W+/g, '_')}.pdf`);
}

export function exportScheduleSpreadsheet(blocks, facultyMap, ext = 'xlsx', filename = 'OMIT_Master_Schedule') {
  const ws = XLSX.utils.json_to_sheet(rowsOf(blocks, facultyMap));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Schedule');
  XLSX.writeFile(wb, `${filename}.${ext}`);
}

export function exportScheduleICS(blocks, facultyMap) {
  const dayStr = (offsetDays) => {
    const x = new Date(`${WEEK_START}T00:00:00`);
    x.setDate(x.getDate() + offsetDays);
    return `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}`;
  };
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const events = blocks.map((b) => {
    const dStr = dayStr((b.day || 1) - 1);
    const st = b.start.replace(':', '') + '00';
    const en = b.end.replace(':', '') + '00';
    const instructor = facultyMap[b.facultyId]?.name || 'TBA';
    return [
      'BEGIN:VEVENT',
      `UID:plots-${b.id}@omit.pup.edu.ph`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dStr}T${st}`,
      `DTEND:${dStr}T${en}`,
      `SUMMARY:${b.subject} (${b.section}) — ${instructor}`,
      `LOCATION:${b.room}`,
      'END:VEVENT',
    ].join('\r\n');
  });

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PLOTS OMIT//EN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  Object.assign(document.createElement('a'), { href: url, download: 'OMIT_Schedule.ics' }).click();
  URL.revokeObjectURL(url);
}
