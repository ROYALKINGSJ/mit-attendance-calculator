import {blankPlan, validateTerm, validateSection, validateSlot} from './engine.js';
async function json(path) {
  const r = await fetch('./' + path, {cache:'no-cache'});
  if (!r.ok) throw new Error('Could not load ' + path);
  return r.json();
}
export async function loadData() {
  const [term, files] = await Promise.all([json('config/term.json'), json('section-index.json')]);
  validateTerm(term);
  if (!Array.isArray(files)) throw new Error('Invalid section index.');
  const names = files.length ? files : ['example.json'];
  const sections = [], errors = [];
  const loaded = await Promise.allSettled(names.map(async name => {
    if (typeof name !== 'string' || !name.toLowerCase().endsWith('.json') || /[\\/]/.test(name)) {
      throw new Error('Use a JSON file directly inside data/.');
    }
    const section = validateSection(await json('data/' + encodeURIComponent(name)));
    if (files.length && section.id === 'example') throw new Error('Set a unique section id.');
    return section;
  }));
  loaded.forEach((result, index) => {
    if (result.status === 'rejected') errors.push(names[index] + ' — ' + result.reason.message);
    else if (sections.some(s => s.id === result.value.id)) errors.push(names[index] + ' — Duplicate section id.');
    else sections.push(result.value);
  });
  if (!sections.length) throw new Error(errors.join(' '));
  sections.sort((a,b) => a.label.localeCompare(b.label, undefined, {numeric:true}));
  return {term, sections, demo: !files.length, errors};
}
export function remember(key, value) {
  try { localStorage.setItem('rollcall:' + key, JSON.stringify(value)); return true; } catch { return false; }
}
export function recall(key) {
  try { return JSON.parse(localStorage.getItem('rollcall:' + key)); } catch { return null; }
}
export const planKey = (term, section) => 'v1:' + term.id + ':' + section.id;
export function loadPlan(term, section) {
  const saved = recall(planKey(term, section));
  const plan = blankPlan(term.defaultTarget);
  if (!saved || typeof saved !== 'object') return plan;
  if (Number.isInteger(saved.target) && saved.target >= 1 && saved.target <= 100) plan.target = saved.target;
  const validDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && d >= term.calendarStart && d <= term.calendarEnd;
  for (const [date, flag] of Object.entries(saved.wholeDays || {})) {
    if (validDay(date) && flag === true) plan.wholeDays[date] = true;
  }
  for (const [date, rows] of Object.entries(saved.extras || {})) {
    if (!validDay(date) || !Array.isArray(rows)) continue;
    plan.extras[date] = rows.filter(s => {
      try { validateSlot(s,section.courses); return s.id.startsWith('extra-'); } catch { return false; }
    });
  }
  for (const [date, marks] of Object.entries(saved.marks || {})) {
    if (!validDay(date) || !marks || typeof marks !== 'object') continue;
    plan.marks[date] = Object.fromEntries(Object.entries(marks).filter(([id,v]) => Object.hasOwn(Object.prototype,id) === false && ['missed','present','cancelled'].includes(v)));
  }
  return plan;
}
