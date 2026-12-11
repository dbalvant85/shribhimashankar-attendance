import test from 'node:test';
import assert from 'node:assert/strict';
import { ESSL_PAGE, ESSL_SUMMARY_ORDER, paginateCompanyEmployees, groupEmployeesByCompany, summarizeAttendance, getMonthDays } from '../src/js/essl-layout.js';

test('A4 landscape source dimensions are locked', () => {
  assert.equal(ESSL_PAGE.width, 841.68);
  assert.equal(ESSL_PAGE.height, 595.44);
});
test('company pagination obeys first and continuation page capacities', () => {
  for (const [count, expected] of [[12,1],[22,1],[23,2],[25,2],[45,2],[68,3]]) {
    const pages = paginateCompanyEmployees(Array.from({length:count},(_,i)=>i));
    assert.equal(pages.length, expected, count+' employees');
    assert.equal(pages.flat().length, count);
    assert.ok(pages.every((p,i)=>p.length <= (i===0?22:23)));
    assert.ok(pages.at(-1).length > 0);
  }
});
test('companies never mix and each company has independent page sequence', () => {
  const rows = [...Array.from({length:23},(_,i)=>({Company:'A',id:i})), ...Array.from({length:12},(_,i)=>({Company:'B',id:i}))];
  const groups = groupEmployeesByCompany(rows);
  assert.deepEqual(groups.map(g=>[g.company,g.pages.map(p=>p.length)]), [['A',[22,1]],['B',[12]]]);
});
test('blank company is rejected instead of silently grouping', () => {
  assert.throws(()=>groupEmployeesByCompany([{Company:' '}]), /Company आवश्यक/);
});
test('summary order is fixed and CL/EL roll up to L', () => {
  assert.deepEqual(ESSL_SUMMARY_ORDER,['P','A','L','H','HP','WO','WOP']);
  assert.deepEqual(summarizeAttendance(['P','P','A','CL','EL','H','HP','WO','WOP']),{P:2,A:1,L:2,H:1,HP:1,WO:1,WOP:1});
});
test('month date headers calculate actual weekdays and leap years', () => {
  assert.equal(getMonthDays(2028,1).length,29);
  assert.deepEqual(getMonthDays(2026,10)[0],{day:1,weekday:'S'});
});
