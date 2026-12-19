// All calendar arithmetic uses UTC date-only values. Attendance totals are integer units.
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const parseDate = iso => new Date(iso + 'T00:00:00Z');
export const isoDate = date => date.toISOString().slice(0, 10);
export function shiftDate(iso, days) {
  const date = parseDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDate(date);
}
export const weekday = iso => DAYS[parseDate(iso).getUTCDay()];
export const formatDate = (iso, options) => parseDate(iso).toLocaleDateString('en-GB', {...options, timeZone: 'UTC'});
export const blankPlan = target => ({target, marks: {}, wholeDays: {}, extras: {}});
export function missed(plan, date, id) {
  const status = plan.marks[date]?.[id];
  return status ? status === 'missed' : Boolean(plan.wholeDays[date]);
}
export function setMark(plan, date, id, status) {
  plan.marks[date] ??= {};
  if (status) plan.marks[date][id] = status;
  else delete plan.marks[date][id];
  if (!Object.keys(plan.marks[date]).length) delete plan.marks[date];
}
export function setDay(plan, day, mark) {
  if (mark) plan.wholeDays[day.date] = true;
  else delete plan.wholeDays[day.date];
  for (const row of day.active) setMark(plan, day.date, row.id, null);
}
const isDate = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(parseDate(v)) && isoDate(parseDate(v)) === v;
const textValue = v => typeof v === 'string' && v.trim().length > 0;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const token = v => textValue(v) && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(v) && !Object.hasOwn(Object.prototype, v);
const time = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
function requireValue(ok, message) { if (!ok) throw new Error(message); }
export function validateTerm(t) {
  requireValue([t.calendarStart, t.teachingEnd, t.calendarEnd].every(isDate) && t.calendarStart <= t.teachingEnd && t.teachingEnd <= t.calendarEnd, 'Check the term date range.');
  requireValue(token(t.id) && textValue(t.institution) && Number.isInteger(t.semester) && t.year === 2 && typeof t.provisional === 'boolean', 'Check the second-year term details.');
  requireValue(Number.isInteger(t.defaultTarget) && t.defaultTarget >= 1 && t.defaultTarget <= 100, 'Target must be a whole percentage from 1 to 100.');
  const within = day => isDate(day) && day >= t.calendarStart && day <= t.calendarEnd;
  requireValue(Array.isArray(t.closures) && t.closures.every(c => within(c.start) && within(c.end) && c.start <= c.end && textValue(c.label)), 'Check closures in the term settings.');
  requireValue(object(t.overrides) && Object.entries(t.overrides).every(([d,w]) => within(d) && d <= t.teachingEnd && DAYS.includes(w)), 'Check timetable overrides.');
  return t;
}
export function validateSlot(slot, courses) {
  requireValue(object(slot) && token(slot.id) && Object.hasOwn(courses, slot.course), 'Each slot needs an ID and a recognised course.');
  requireValue(time(slot.start) && time(slot.end) && slot.start < slot.end, 'Enter a valid start time and a later end time.');
  requireValue(textValue(slot.room) && Number.isInteger(slot.units) && slot.units >= 1 && slot.units <= 99, 'Each class needs a room and 1–99 attendance units.');
}
export const overlaps = (a, b) => a.start < b.end && b.start < a.end;
export function validateSection(s) {
  requireValue(token(s.id) && textValue(s.label) && object(s.courses) && Object.keys(s.courses).length && object(s.week), 'Check the section ID, label, courses and week.');
  requireValue(Object.entries(s.courses).every(([k,v]) => textValue(k) && !Object.hasOwn(Object.prototype,k) && textValue(v)), 'Check course codes and names.');
  const ids = new Set();
  for (const [day, slots] of Object.entries(s.week)) {
    requireValue(DAYS.includes(day) && Array.isArray(slots), 'Use weekday keys such as Mon and Tue.');
    for (const [i, slot] of slots.entries()) {
      validateSlot(slot, s.courses);
      requireValue(!ids.has(slot.id) && !slot.id.startsWith('extra-'), 'Weekly slot IDs must be unique. The extra- prefix is reserved.');
      requireValue(!slots.slice(0, i).some(other => overlaps(slot, other)), 'Overlapping classes on ' + day + '.');
      ids.add(slot.id);
    }
  }
  return s;
}
export function buildDays(term, section, plan) {
  const days = new Map();
  for (let date = term.calendarStart; date <= term.calendarEnd; date = shiftDate(date, 1)) {
    const closure = term.closures.find(c => date >= c.start && date <= c.end);
    const after = date > term.teachingEnd;
    const follows = term.overrides[date] || weekday(date);
    const regular = closure || after ? [] : section.week[follows] || [];
    const extra = (plan.extras[date] || []).filter(s => Object.hasOwn(section.courses, s.course));
    const rows = [...regular, ...extra].map(s => ({...s, cancelled: plan.marks[date]?.[s.id] === 'cancelled'})).sort((a,b) => a.start.localeCompare(b.start));
    const active = rows.filter(s => !s.cancelled);
    const absences = active.filter(s => missed(plan, date, s.id));
    days.set(date, {date, rows, active, absences, reason: closure?.label || (after ? 'After the teaching period' : ''), follows});
  }
  return days;
}
export function summarize(section, plan, days) {
  const courses = Object.fromEntries(Object.keys(section.courses).map(k => [k,{total:0, missed:0}]));
  let total = 0, absent = 0;
  for (const day of days.values()) {
    for (const row of day.active) {
      courses[row.course].total += row.units;
      total += row.units;
      if (missed(plan, day.date, row.id)) {
        courses[row.course].missed += row.units;
        absent += row.units;
      }
    }
  }
  for (const c of Object.values(courses)) c.balance = Math.floor(c.total * (100-plan.target)/100) - c.missed;
  return {total, absent, present:total-absent, courses};
}
export function weekdayAllowance(days, summary, plan, fromDate, dayName) {
  const remaining = Object.fromEntries(Object.entries(summary.courses).map(([k,v]) => [k,v.balance]));
  let count = 0;
  for (const day of days.values()) {
    if (day.date < fromDate || weekday(day.date) !== dayName) continue;
    const present = day.active.filter(s => !missed(plan, day.date, s.id));
    if (!present.length) continue;
    for (const s of present) remaining[s.course] -= s.units;
    if (present.some(s => remaining[s.course] < 0)) break;
    count++;
  }
  return count;
}
// Quick entry adds new absences to concrete dates. Whole-day entries skip partial days.
export function quickCandidates(days, plan, mode, key) {
  const result = [];
  for (const day of days.values()) {
    if (mode === 'weekday') {
      if (weekday(day.date) === key && day.active.length && !day.absences.length) result.push([day.date,day.active]);
    } else {
      for (const row of day.active) if (row.course === key && !missed(plan,day.date,row.id)) result.push([day.date,[row]]);
    }
  }
  return result;
}
