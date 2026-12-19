import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blankPlan, buildDays, missed, quickCandidates, setDay, setMark, summarize, validateSection, validateTerm, weekdayAllowance} from '../js/engine.js';

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url)));
const term = validateTerm({
  id: 'test-term', institution: 'Test', year: 2, semester: 4, provisional: true,
  calendarStart: '2027-01-04', teachingEnd: '2027-04-23', calendarEnd: '2027-05-31',
  defaultTarget: 75, closures: [], overrides: {}
});
const section = validateSection(read('../data/example.json'));
const first = '2027-01-04';
function fixture() {
  const plan = blankPlan(75);
  const days = () => buildDays(term, section, plan);
  const totals = () => summarize(section, plan, days());
  return {plan, days, totals};
}

test('the example has 16 full teaching weeks, followed by a visible non-teaching period', () => {
  const {days, totals} = fixture();
  assert.equal(days().size, 148);
  assert.equal(totals().total, 16 * 11);
  assert.deepEqual(Object.values(totals().courses).map(c => c.total), [48,32,32,32,32]);
  assert.equal(days().get('2027-04-23').active.length, 2);
  assert.equal(days().get('2027-04-26').active.length, 0);
  assert.equal(days().get('2027-05-31').active.length, 0);
});

test('marking a whole day unions individual absences and remains reversible', () => {
  const {plan, days, totals} = fixture();
  setMark(plan, first, 'mon-ds', 'missed');
  setDay(plan, days().get(first), true);
  setDay(plan, days().get(first), true);
  assert.equal(totals().absent, 3);
  setMark(plan, first, 'mon-ds', 'present');
  assert.equal(totals().absent, 2);
  setDay(plan, days().get(first), false);
  assert.equal(totals().absent, 0);
});

test('a whole-day absence includes a new weighted lab and excludes a cancelled class', () => {
  const {plan, days, totals} = fixture();
  setDay(plan, days().get(first), true);
  setMark(plan, first, 'mon-ds', 'cancelled');
  plan.extras[first] = [{...section.week.Mon[2], id:'extra-lab', start:'16:00', end:'18:00', units:2}];
  assert.equal(totals().total, 177);
  assert.equal(totals().absent, 4);
  setDay(plan, days().get(first), false);
  assert.equal(totals().absent, 0);
  assert.equal(totals().total, 177);
  setMark(plan, first, 'mon-ds', null);
  assert.equal(totals().total, 178);
});

test('quick entry skips already marked days, per-subject entries skip existing absences', () => {
  const {plan, days} = fixture();
  setMark(plan, first, 'mon-ds', 'missed');
  assert.equal(quickCandidates(days(),plan,'weekday','Mon')[0][0],'2027-01-11');
  assert.equal(quickCandidates(days(),plan,'subject','DS')[0][0],'2027-01-06');
  assert.equal(missed(plan,first,'mon-ds'),true);
});

test('closures take precedence over weekday swaps, and an explicit extra can run on a closure', () => {
  const t = {...term, closures:[{start:first,end:'2027-01-05',label:'Test closure'}], overrides:{[first]:'Fri','2027-01-09':'Mon'}};
  validateTerm(t);
  const plan = blankPlan(75);
  plan.extras[first] = [{...section.week.Mon[0], id:'extra-1'}];
  const days=buildDays(t,section,plan);
  assert.equal(days.get(first).active.length,1);
  assert.equal(days.get('2027-01-05').active.length,0);
  assert.equal(days.get('2027-01-09').active.length,3);
});

test('calendar iteration includes leap day and month boundaries', () => {
  const t={...term,calendarStart:'2028-02-28',calendarEnd:'2028-03-01',teachingEnd:'2028-03-01'};
  assert.deepEqual([...buildDays(t,section,blankPlan(75)).keys()],['2028-02-28','2028-02-29','2028-03-01']);
});

test('integer allowance stays on the safe side of every threshold', () => {
  for(let total=1;total<=101;total++){
    for(let target=1;target<=100;target++){
      const plan=blankPlan(target);
      const days=new Map([[first,{date:first,active:[{id:'a',course:'DS',units:total}]}]]);
      const c=summarize(section,plan,days).courses.DS;
      assert.ok(100*(total-c.balance)>=target*total);
      assert.ok(100*(total-c.balance-1)<target*total);
    }
  }
});

test('the limiting subject caps whole weekdays and weighted sessions can exceed allowance', () => {
  const {days, totals, plan}=fixture();
  assert.equal(weekdayAllowance(days(),totals(),plan,first,'Mon'),8);
  assert.equal(weekdayAllowance(days(),totals(),plan,'2027-04-19','Mon'),1);
  plan.target=100;
  assert.equal(weekdayAllowance(days(),totals(),plan,first,'Mon'),0);
  setMark(plan,first,'mon-lab','missed');
  assert.equal(totals().courses.LAB.balance,-1);
});

test('reject unknown subjects, overlaps, bad dates and duplicate slot identifiers', () => {
  for(const update of [{course:'UNKNOWN'}, {end:'01:00'}, {units:0}, {start:'09:00',end:'10:30'}, {id:'mon-ds'}]){
    const s=structuredClone(section);
    Object.assign(s.week.Mon[1],update);
    assert.throws(()=>validateSection(s));
  }
  assert.throws(()=>validateTerm({...term,teachingEnd:'2027-02-30'}));
});
