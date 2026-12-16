import test from 'node:test';
import assert from 'node:assert/strict';
import {configuredStatuses,applySelectAll,reconcileAutoStatuses,specialStatusConflict,resolveAttendanceCellStatus} from '../src/js/attendance-rules.js';
const emp={'Employee Code':'01','Employee Name':'Test Employee'};
const employees=[emp,{'Employee Code':'02','Employee Name':'Weekly Off'}, {'Employee Code':'03','Employee Name':'On Leave'}];
test('select all marks only empty eligible employees present and preserves existing P/A',()=>{
 const result=applySelectAll({'01':'A'},employees,'2026-12-14',{weeklyOff:[{employeeCode:'02',days:[1]}],leaves:[{employeeCodes:['03'],from:'2026-12-14',to:'2026-12-14',type:'CL'}]});
 assert.deepEqual(result,{'01':'A'});
});
test('select all sets P for eligible blank records without overwriting existing values',()=>{
 const result=applySelectAll({'01':'A','02':'WO'},employees,'2026-12-15',{});
 assert.equal(result['01'],'A');assert.equal(result['02'],'WO');assert.equal(result['03'],'P');
});
test('special HP WOP blocked when configured auto status exists',()=>{
 assert.deepEqual(specialStatusConflict(employees[1],'2026-12-14',{weeklyOff:[{employeeCode:'02',days:[1]}]}),['WO']);
});
test('setup removal clears only matching old automatic status',()=>{
 const oldCfg={weeklyOff:[{employeeCode:'02',days:[1]}]},newCfg={weeklyOff:[]};
 const result=reconcileAutoStatuses({'2026-12-14':{'02':'WO','01':'P'}},employees,oldCfg,newCfg,'2026-12-14','2026-12-14');
 assert.equal(result.daily['2026-12-14']['02'],undefined);assert.equal(result.daily['2026-12-14']['01'],'P');assert.equal(result.affected.length,1);
});
test('setup addition applies new auto status to blank attendance cells',()=>{
 const oldCfg={weeklyOff:[]},newCfg={weeklyOff:[{employeeCode:'02',days:[1]}]};
 const result=reconcileAutoStatuses({'2026-12-14':{}},employees,oldCfg,newCfg,'2026-12-14','2026-12-14');
 assert.equal(result.daily['2026-12-14']['02'],'WO');assert.equal(result.affected[0].from,'रिकामी');assert.equal(result.affected[0].to,'WO');
});
test('setup addition preserves manually entered attendance status',()=>{
 const oldCfg={weeklyOff:[]},newCfg={weeklyOff:[{employeeCode:'02',days:[1]}]};
 const result=reconcileAutoStatuses({'2026-12-14':{'02':'P'}},employees,oldCfg,newCfg,'2026-12-14','2026-12-14');
 assert.equal(result.daily['2026-12-14']['02'],'P');assert.equal(result.affected.length,0);
});

test('manual P remains visible when an automatic status is configured',()=>{
 const cfg={weeklyOff:[{employeeCode:'01',days:[1]}]};
 assert.equal(resolveAttendanceCellStatus(emp,'2026-12-14','P',cfg),'P');
});
test('automatic status fills a blank cell and does not replace saved automatic value',()=>{
 const cfg={weeklyOff:[{employeeCode:'01',days:[1]}]};
 assert.equal(resolveAttendanceCellStatus(emp,'2026-12-14','',cfg),'WO');
 assert.equal(resolveAttendanceCellStatus(emp,'2026-12-14','CL',cfg),'CL');
});
