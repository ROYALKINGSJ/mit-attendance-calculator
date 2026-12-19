import {DAYS, formatDate, parseDate, shiftDate, missed, weekday, weekdayAllowance} from './engine.js';
import {icon} from './icons.js';
export const el = id => document.getElementById(id);
export const esc = value => String(value).replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const opt = (value,label) => '<option value="' + esc(value) + '">' + esc(label) + '</option>';
export const shortDate = date => formatDate(date,{day:'numeric',month:'short'});
export const plural = (n, word) => n + ' ' + word + (n===1 ? '' : 'es');
const colors = ['#7ba58a','#c7944e','#87a6b2','#af929e','#9b9ac0','#8fa373'];
const color = (section,code) => colors[Object.keys(section.courses).indexOf(code) % colors.length];
function gauge(fraction, target) {
  const pos = (f,r) => {
    const theta = (-132+264*f)*Math.PI/180;
    return [(100+r*Math.sin(theta)).toFixed(2), (89-r*Math.cos(theta)).toFixed(2)];
  };
  const ticks = Array.from({length:49},(_,i) => {
    const f=i/48, [x,y]=pos(f,67), [u,v]=pos(f,80);
    return '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+(fraction!==null && f<=fraction?'#d7ed9b':'#517466')+'" stroke-width="3.4"/>';
  }).join('');
  const [tx,ty]=pos(target/100,82), [ux,uy]=pos(target/100,89);
  const [nx,ny]=pos(fraction ?? 0,56);
  return '<svg viewBox="0 0 200 155"><g>'+ticks+'</g><line x1="'+tx+'" y1="'+ty+'" x2="'+ux+'" y2="'+uy+'" stroke="#f3c274" stroke-width="3"/><path d="M57 130 A59 59 0 1 1 143 130" stroke="#829c8566" fill="none"/>'+(fraction!==null?'<line x1="100" y1="89" x2="'+nx+'" y2="'+ny+'" stroke="#f0f4d2" stroke-width="2.5" stroke-linecap="round"/><circle cx="100" cy="89" r="5" fill="#d6e99c"/><circle cx="100" cy="89" r="2" fill="#214c3e"/>':'')+'<text x="100" y="143" text-anchor="middle" fill="#e3eacb" font-family="ui-monospace,monospace" font-size="10" letter-spacing="1.2">TARGET '+target+'%</text></svg>';
}
export function projection(summary, target) {
  const fraction = summary.total ? summary.present / summary.total : null;
  const percent = fraction===null ? null : Math.floor(summary.present*1000/summary.total)/10;
  el('percentage').innerHTML = percent===null?'—':percent+'<small>%</small>';
  el('scheduled').textContent=summary.total;
  el('present').textContent=summary.present;
  el('absent').textContent=summary.absent;
  el('dial').innerHTML=gauge(fraction,target);
  el('target').value=target;
  el('minus').disabled=target<=1;
  el('plus').disabled=target>=100;
}
export function calendar(term, days, selected, month) {
  const first=month+'-01', pad=(parseDate(first).getUTCDay()+6)%7;
  el('month-label').textContent=formatDate(first,{month:'long',year:'numeric'});
  el('prev').disabled=month<=term.calendarStart.slice(0,7);
  el('next').disabled=month>=term.calendarEnd.slice(0,7);
  let cells='<span aria-hidden="true"></span>'.repeat(pad);
  for(let d=first;d.slice(0,7)===month;d=shiftDate(d,1)) {
    const day=days.get(d), active=day?.active.length || 0, marked=day?.absences.length || 0;
    const status=active ? (marked===active?'all':marked?'partial':'') : 'blank-dot';
    const label=formatDate(d,{weekday:'long',month:'long',day:'numeric',year:'numeric'})+', '+(day?.reason || plural(active,'class'))+(marked?', '+marked+' missed':'');
    cells+='<button type="button" data-date="'+d+'" class="date '+(active?'working':'')+'" aria-label="'+esc(label)+'" aria-pressed="'+(d===selected)+'" '+(!day?'disabled':'')+'>'+Number(d.slice(-2))+'<b class="dot '+status+'"></b></button>';
  }
  el('calendar').innerHTML='<div class="weekdays" aria-hidden="true">'+[...DAYS.slice(1),DAYS[0]].map(d=>'<span>'+d+'</span>').join('')+'</div><div class="dates" role="group" aria-label="Select a date">'+cells+'</div>';
}
export function schedule(section, plan, day) {
  const title=formatDate(day.date,{weekday:'long', day:'numeric',month:'long'});
  const count=day.active.length;
  el('selected-heading').innerHTML='<h3 class="date-title">'+esc(title)+'</h3><div class="day-meta">'+plural(count,'class')+(day.absences.length?' · '+day.absences.length+' missed':'')+(day.reason?' · '+esc(day.reason):day.follows!==weekday(day.date)?' · Follows '+day.follows:'')+'</div>';
  el('day-list').innerHTML=day.rows.map(s=>{
    const absent=missed(plan,day.date,s.id);
    const name=section.courses[s.course];
    return '<div class="class-row '+(s.cancelled?'cancelled':'')+'"><b class="course-bar" style="background:'+color(section,s.course)+'"></b><div><div class="class-name">'+esc(name)+'</div><div class="class-meta">'+s.start+'–'+s.end+' <span class="meta-sep">·</span>'+icon('pin')+esc(s.room)+(s.units>1?' · '+s.units+' entries':'')+(s.id.startsWith('extra-')?' · Extra':'')+'</div></div>'+(s.cancelled?'<span class="class-flag">Cancelled</span>':'<button class="class-mark '+(absent?'is-missed':'')+'" data-mark="'+esc(s.id)+'" aria-pressed="'+absent+'" aria-label="'+esc((absent?'Undo absence for ':'Mark missed: ')+name)+'">'+(absent?'Missed':'Miss class')+'</button>')+'<button class="row-more" data-options="'+esc(s.id)+'" aria-label="'+esc('Options for '+name)+'">'+icon('more')+'</button></div>';
  }).join('') || '<p class="empty-day">No classes scheduled.</p>';
  el('miss-day').disabled=!count;
  const all=count && day.absences.length===count;
  el('miss-day').innerHTML=icon(all?'reset':'dayoff')+(all?'Undo missed day':'Mark whole day missed');
}
export function allowance(section, plan, days, summary, selected, mode) {
  el('by-class').setAttribute('aria-pressed',String(mode==='class'));
  el('by-day').setAttribute('aria-pressed',String(mode==='day'));
  if(mode==='day'){
    const scheduled = new Set([...days.values()].filter(d=>d.active.length).map(d=>weekday(d.date)));
    const tiles=[...DAYS.slice(1),DAYS[0]].filter(d=>scheduled.has(d)).map(w=>'<div><span>'+w+'</span><strong>'+weekdayAllowance(days,summary,plan,selected,w)+'</strong></div>').join('');
    el('allow-content').innerHTML='<div class="week-budgets">'+(tiles || 'No scheduled classes.')+'</div><p class="table-note">From '+shortDate(selected)+', how many upcoming occurrences of each weekday you can miss in a row. Each weekday is a separate scenario.</p>';
    return;
  }
  const rows=Object.entries(summary.courses).map(([code,c])=>'<tr><td><span class="course-label"><b class="swatch" style="background:'+color(section,code)+'"></b>'+esc(section.courses[code])+'</span></td><td>'+c.total+'</td><td>'+c.missed+'</td><td><span class="allow-value '+(c.balance<0?'negative':'')+'">'+(c.balance<0?'Over by '+(-c.balance):c.balance)+'</span></td></tr>');
  el('allow-content').innerHTML='<div class="table-wrap"><table><thead><tr><th>Subject</th><th>Scheduled</th><th>Missed</th><th>Can miss</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div><p class="table-note">Attendance entries per subject at a '+plan.target+'% target.</p>';
}
