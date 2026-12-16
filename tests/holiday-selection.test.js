import test from 'node:test';
import assert from 'node:assert/strict';
import {getLockedHolidayEmployeeCodes,mergeHolidayEntry} from '../src/js/holiday-selection.js';

const christmas={from:'2026-12-25',to:'2026-12-25',reason:'नाताळ',employeeCodes:['01','02']};

test('existing Christmas employees are locked for the same date',()=>{
 const locked=getLockedHolidayEmployeeCodes([christmas],'2026-12-25','2026-12-25');
 assert.deepEqual([...locked].sort(),['01','02']);
});

test('employees already covered by an overlapping holiday range are locked',()=>{
 const locked=getLockedHolidayEmployeeCodes([christmas],'2026-12-24','2026-12-26');
 assert.deepEqual([...locked].sort(),['01','02']);
});

test('editing a holiday does not lock its own employee selections',()=>{
 const locked=getLockedHolidayEmployeeCodes([christmas],'2026-12-25','2026-12-25',0);
 assert.deepEqual([...locked],[]);
});

test('adding employees to same date and reason merges instead of creating a duplicate',()=>{
 const next=mergeHolidayEntry([christmas],{from:'2026-12-25',to:'2026-12-25',reason:'नाताळ',employeeCodes:['03']});
 assert.equal(next.length,1);
 assert.deepEqual(next[0].employeeCodes,['01','02','03']);
});

test('adding a different holiday reason does not overwrite the existing Christmas record',()=>{
 const next=mergeHolidayEntry([christmas],{from:'2026-12-25',to:'2026-12-25',reason:'शाळेची विशेष सुट्टी',employeeCodes:['03']});
 assert.equal(next.length,2);
 assert.deepEqual(next[0].employeeCodes,['01','02']);
 assert.deepEqual(next[1].employeeCodes,['03']);
});

test('editing preserves employees locked by another overlapping holiday',()=>{
 const other={from:'2026-12-25',to:'2026-12-25',reason:'नाताळ',employeeCodes:['02']};
 const edited={from:'2026-12-25',to:'2026-12-25',reason:'नाताळ सुधारित',employeeCodes:['03']};
 const next=mergeHolidayEntry([christmas,other],edited,0);
 assert.deepEqual(next[0].employeeCodes,['03','02']);
 assert.deepEqual(next[1].employeeCodes,['02']);
});
