import test from 'node:test';
import assert from 'node:assert/strict';
import {paginateCompanyEmployees,buildCompanyReportPlan} from '../src/js/report-pagination.js';
const make=n=>Array.from({length:n},(_,i)=>({'Employee Code':String(i+1),Company:'A',Department:'DSWO Nashik'}));
test('first page 22 and continuation 23',()=>{for(const [n,want] of [[12,[12]],[22,[22]],[23,[22,1]],[25,[22,3]],[45,[22,23]],[68,[22,23,23]]])assert.deepEqual(paginateCompanyEmployees(make(n)).map(x=>x.length),want);});
test('separate companies never mix',()=>{const p=buildCompanyReportPlan([...make(2),...make(1).map(e=>({...e,Company:'B'}))]);assert.deepEqual(p.map(x=>x.company),['A','B']);});
