// Time-slot helpers. Slots match the sheet: 8-10, 10-12, 1-3, 3-5, 5-7.
export const SLOT_STARTS = [8, 10, 13, 15, 17]
export const WEEK_START = '2025-10-13' // a Monday
export const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI']

const pad = n => String(n).padStart(2, '0')
const dayStr = d => { const x = new Date(WEEK_START + 'T00:00:00'); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}` }

export const slotToRange = (day, slot) => ({
  start: `${dayStr(day)}T${pad(SLOT_STARTS[slot])}:00:00`,
  end:   `${dayStr(day)}T${pad(SLOT_STARTS[slot] + 2)}:00:00`,
})
// FullCalendar gives Date objects; we store local ISO strings (no timezone surprises).
export const toLocalISO = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`
export const rangeToSlot = s => {
  const d = new Date(s.start)
  return { day: (d.getDay() + 6) % 7, slot: Math.max(0, SLOT_STARTS.indexOf(d.getHours())) }
}
export const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
export const hoursOf = s => (new Date(s.end) - new Date(s.start)) / 36e5
