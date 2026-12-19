import {DAYS, blankPlan, buildDays, formatDate, isoDate, missed, overlaps, parseDate, quickCandidates, setDay, setMark, summarize, validateSlot} from './engine.js';
import {loadData, loadPlan, planKey, recall, remember} from './data.js';
import {icon, initIcons} from './icons.js';
import {allowance, calendar, el, esc, opt, projection, schedule, shortDate} from './view.js';

let term, sections, section, plan, days, summary, selected, month, demo;
let allowanceMode='class';
initIcons();
function setTheme(theme) {
  const dark=theme==='dark';
  document.documentElement.dataset.theme=dark?'dark':'light';
  const label=dark?'Switch to light mode':'Switch to dark mode';
  el('theme').innerHTML=icon(dark?'sun':'moon');
  el('theme').setAttribute('aria-label',label);
  el('theme').title=label;
}
setTheme(document.documentElement.dataset.theme);
el('theme').onclick=()=>{
  const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
  setTheme(theme);
  remember('theme',theme);
};
function announce(message){el('announcement').textContent=message;}
function save() {
  const ok=remember(planKey(term,section),plan);
  el('save-label').innerHTML=icon('device')+(ok?'Saved on this device':'This session only');
}
function render() {
  days=buildDays(term,section,plan);
  summary=summarize(section,plan,days);
  projection(summary,plan.target);
  calendar(term,days,selected,month);
  schedule(section,plan,days.get(selected));
  allowance(section,plan,days,summary,selected,allowanceMode);
}
function commit(message){save();render();announce(message);}
function chooseSection(id) {
  section=sections.find(s=>s.id===id) || sections[0];
  el('section').value=section.id;
  remember('section:'+term.id,section.id);
  plan=loadPlan(term,section);
  save();
  render();
}
function chooseDate(date,focus=false) {
  if(!days.has(date)) return;
  selected=date;
  month=date.slice(0,7);
  calendar(term,days,selected,month);
  schedule(section,plan,days.get(selected));
  allowance(section,plan,days,summary,selected,allowanceMode);
  if(focus) el('calendar').querySelector('[data-date="'+selected+'"]').focus();
  announce(el('selected-heading').textContent);
}
function moveMonth(delta) {
  const date=parseDate(month+'-01');
  date.setUTCMonth(date.getUTCMonth()+delta);
  const last=new Date(date);
  last.setUTCMonth(last.getUTCMonth()+1,0);
  const day=Math.min(Number(selected.slice(-2)),last.getUTCDate());
  date.setUTCDate(day);
  const next=isoDate(date);
  chooseDate(next<term.calendarStart?term.calendarStart:next>term.calendarEnd?term.calendarEnd:next);
}
el('calendar').onclick=e=>{
  const button=e.target.closest('[data-date]');
  if(button) chooseDate(button.dataset.date,true);
};
el('calendar').onkeydown=e=>{
  const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
  if(!e.target.dataset.date || !Object.hasOwn(offsets,e.key)) return;
  e.preventDefault();
  const date=parseDate(e.target.dataset.date);
  date.setUTCDate(date.getUTCDate()+offsets[e.key]);
  chooseDate(isoDate(date),true);
};
el('prev').onclick=()=>moveMonth(-1);
el('next').onclick=()=>moveMonth(1);
el('section').onchange=e=>chooseSection(e.target.value);
window.addEventListener('storage', event => {
  if (event.key === 'rollcall:theme') setTheme(recall('theme'));
  if (plan && event.key === 'rollcall:' + planKey(term, section)) {
    plan = loadPlan(term, section);
    if (dialog.open) close();
    render();
    announce('Plan updated in another tab.');
  }
});
function changeTarget(n){
  if(!Number.isInteger(n) || n<1 || n>100){el('target').reportValidity();el('target').value=plan.target;return;}
  plan.target=n;commit('Attendance target '+n+' percent.');
}
el('target').onchange=e=>changeTarget(e.target.valueAsNumber);
el('target').onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
el('minus').onclick=()=>changeTarget(plan.target-1);
el('plus').onclick=()=>changeTarget(plan.target+1);
el('miss-day').onclick=()=>{
  const day=days.get(selected), mark=day.absences.length<day.active.length;
  setDay(plan,day,mark);
  commit(mark?'All scheduled classes marked missed.':'Day absences cleared.');
};
el('day-list').onclick=e=>{
  const mark=e.target.closest('[data-mark]'), options=e.target.closest('[data-options]');
  if(mark) {
    const id=mark.dataset.mark;
    setMark(plan,selected,id,missed(plan,selected,id)?'present':'missed');
    commit('Class attendance updated.');
    el('day-list').querySelector('[data-mark="'+CSS.escape(id)+'"]')?.focus();
  } else if(options) classOptions(options.dataset.options);
};
function displayAllowance(mode){
  allowanceMode=mode;
  allowance(section,plan,days,summary,selected,mode);
}
el('by-class').onclick=()=>displayAllowance('class');
el('by-day').onclick=()=>displayAllowance('day');

const dialog=el('dialog');
function openDialog(title,html){
  el('dialog-title').textContent=title;
  el('dialog-content').innerHTML=html;
  dialog.showModal();
}
function close(){dialog.close();}
el('close-dialog').onclick=close;
dialog.addEventListener('click',e=>{
  const b=dialog.getBoundingClientRect();
  if(e.target===dialog && (e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom))close();
});
el('dialog-content').addEventListener('click',e=>{if(e.target.closest('[data-close]')) close();});
const cancel='<button type="button" class="quiet" data-close>Cancel</button>';

el('reset').onclick=()=>{
  if(!plan)return;
  openDialog('Reset this plan?','<p>Clear missed classes, cancellations and extra classes for <strong>'+esc(section.label)+'</strong> and restore the '+term.defaultTarget+'% target.</p><div class="modal-actions">'+cancel+'<button class="primary" id="confirm-reset">Reset plan</button></div>');
  el('confirm-reset').onclick=()=>{
    plan=blankPlan(term.defaultTarget);
    selected=term.calendarStart;month=selected.slice(0,7);allowanceMode='class';
    close();commit('Section plan reset.');
  };
};
function classOptions(id) {
  const s=days.get(selected).rows.find(row=>row.id===id);
  const isExtra=id.startsWith('extra-');
  const action=s.cancelled?'Restore class':'Cancel class';
  openDialog(section.courses[s.course],'<p>'+shortDate(selected)+' · '+s.start+'–'+s.end+' · '+esc(s.room)+'</p><p class="form-hint">'+(s.cancelled?'Restoring adds this class back to the scheduled total.':'Cancelling removes this class from the scheduled total.')+'</p><div class="modal-actions">'+(isExtra?'<button class="quiet" id="remove-extra">Remove extra</button>':'')+'<button class="primary" id="toggle-cancel"></button></div>');
  el('toggle-cancel').textContent=action;
  el('toggle-cancel').onclick=()=>{
    if(s.cancelled && days.get(selected).active.some(other=>overlaps(other,s))){el('dialog-content').querySelector('.form-hint').textContent='Another class occupies this time. Move or cancel it first.';return;}
    setMark(plan,selected,id,s.cancelled?null:'cancelled');close();commit(action+' applied.');
  };
  if(isExtra)el('remove-extra').onclick=()=>{
    plan.extras[selected]=plan.extras[selected].filter(row=>row.id!==id);
    if(!plan.extras[selected].length)delete plan.extras[selected];
    setMark(plan,selected,id,null);close();commit('Extra class removed.');
  };
}
el('add-extra').onclick=()=>{
  const options=Object.entries(section.courses).map(([k,v])=>opt(k,v)).join('');
  openDialog('Add an extra class','<p>'+formatDate(selected,{weekday:'long',day:'numeric',month:'long'})+'</p><form id="extra-form"><label class="form-field">Subject<select name="course">'+options+'</select></label><div class="form-grid"><label>Start<input type="time" name="start" required></label><label>End<input type="time" name="end" required></label></div><div class="form-grid"><label>Room<input name="room" maxlength="80" required></label><label>Attendance units<input type="number" min="1" max="99" step="1" name="units" value="1" required></label></div><p class="error" id="extra-error" role="alert"></p><div class="modal-actions">'+cancel+'<button class="primary">Add class</button></div></form>');
  el('extra-form').onsubmit=e=>{
    e.preventDefault();
    const values=Object.fromEntries(new FormData(e.target));
    const id='extra-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
    const row={...values,id,room:values.room.trim(),units:Number(values.units)};
    try{
      validateSlot(row,section.courses);
      if(days.get(selected).active.some(s=>overlaps(row,s)))throw new Error('This time overlaps another class on this date.');
      (plan.extras[selected]??=[]).push(row);
      close();commit('Extra class added.');
    } catch(err){el('extra-error').textContent=err.message;}
  };
};
el('quick').onclick=()=>{
  openDialog('Quick entry','<p>Add absences to the earliest matching dates in the term.</p><form id="quick-form"><label class="form-field">Mark missed by<select id="quick-mode"><option value="weekday">Whole weekday</option><option value="subject">Individual subject</option></select></label><div class="form-grid"><label><span id="quick-label">Weekday</span><select id="quick-key"></select></label><label><span id="count-label">Days to add</span><input type="number" id="quick-count" min="1" step="1" value="1" required></label></div><p class="form-hint" id="quick-hint" aria-live="polite"></p><div class="modal-actions">'+cancel+'<button id="apply-quick" class="primary">Add absences</button></div></form>');
  const candidates=()=>quickCandidates(days,plan,el('quick-mode').value,el('quick-key').value);
  function preview(){
    const c=candidates(), n=el('quick-count').valueAsNumber;
    el('quick-count').max=c.length;
    const valid=Number.isInteger(n) && n>=1 && n<=c.length;
    el('apply-quick').disabled=!valid;
    const chosen=valid?c.slice(0,n):[];
    const dates=[...new Set(chosen.map(entry=>entry[0]))];
    const sample=dates.slice(0,4).map(shortDate).join(', ')+(dates.length>4?' and '+(dates.length-4)+' more':'');
    el('quick-hint').textContent=c.length===0?'No matching unmarked classes.':valid?'Will mark '+sample+'.':('Enter a number between 1 and '+c.length+'.');
  }
  function keys(){
    const byDay=el('quick-mode').value==='weekday';
    const keys=byDay?[...DAYS.slice(1),DAYS[0]].filter(w=>[...days.values()].some(d=>d.active.length && formatDate(d.date,{weekday:'short'})===w)).map(w=>[w,w]):Object.entries(section.courses);
    el('quick-key').innerHTML=keys.map(([k,v])=>opt(k,v)).join('');
    el('quick-label').textContent=byDay?'Weekday':'Subject';
    el('count-label').textContent=byDay?'Days to add':'Meetings to add';
    el('quick-count').value=1;preview();
  }
  keys();
  el('quick-mode').onchange=keys;el('quick-key').onchange=preview;el('quick-count').oninput=preview;
  el('quick-form').onsubmit=e=>{
    e.preventDefault();const c=candidates(), n=el('quick-count').valueAsNumber;
    if(!Number.isInteger(n) || n<1 || n>c.length)return;
    for (const [date, rows] of c.slice(0,n)) {
      if (el('quick-mode').value === 'weekday') setDay(plan, days.get(date), true);
      else for (const row of rows) setMark(plan, date, row.id, 'missed');
    }
    selected=c[0][0];month=selected.slice(0,7);
    close();commit('Absences added.');
  };
};
async function start(){
  try {
    const result=await loadData();
    ({term,sections,demo}=result);
    if(result.errors.length){el('notice').hidden=false;el('notice').textContent=result.errors.join(' ');}
    el('institution').textContent=term.institution;
    el('footer-school').textContent=term.institution;
    el('cohort').textContent='Second year / Semester '+String(term.semester).padStart(2,'0');
    el('term-note').innerHTML=icon('calendar')+(term.provisional?'Provisional teaching dates':'Teaching dates')+' · '+shortDate(term.calendarStart)+' – '+formatDate(term.teachingEnd,{day:'numeric',month:'short',year:'numeric'});
    el('sample').hidden=!demo;
    el('section').innerHTML=sections.map(s=>opt(s.id,s.label)).join('');
    selected=term.calendarStart;month=selected.slice(0,7);
    chooseSection(recall('section:'+term.id));
    el('workspace').hidden=false;el('loading').hidden=true;
  } catch(e){
    el('loading').textContent='Could not open the planner. '+(location.protocol==='file:'?'Run python3 tools/site.py from the project folder and open http://localhost:8000.':e.message+' Check the section files and use the included server or a GitHub Pages build.');
    el('reset').disabled=true;
  }
}
start();
