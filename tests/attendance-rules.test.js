import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveConfiguredStatus,groupOf,cleanEmployeeDisplayValue,isAttendanceEmployee} from '../src/js/attendance.js';
const e={'Employee Code':'01',Company:'Shribhimashankar Prathamik Ashramshala'};
test('company determines school group',()=>assert.equal(groupOf(e),'Prathamik'));
test('weekly off uses weekday and employee code',()=>assert.deepEqual(resolveConfiguredStatus(e,'2026-12-13',{weeklyOff:[{employeeCode:'01',days:[0]}]}),['WO']));
test('holiday and leave ranges include both ends',()=>assert.deepEqual(resolveConfiguredStatus(e,'2026-12-12',{holidays:[{from:'2026-12-10',to:'2026-12-12',employeeCodes:['01']}]}),['H']));

test('attendance employee identity ignores invisible formatting characters instead of rendering blank cells',()=>{
 const employee={'Employee Code':'16219600\u200B11','Employee Name':'Gangurde\u200E Vilas Vasantrao'};
 assert.equal(cleanEmployeeDisplayValue(employee['Employee Code']),'1621960011');
 assert.equal(cleanEmployeeDisplayValue(employee['Employee Name']),'Gangurde Vilas Vasantrao');
 assert.equal(isAttendanceEmployee(employee),true);
});
