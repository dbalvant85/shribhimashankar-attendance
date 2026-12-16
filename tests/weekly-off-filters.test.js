import test from 'node:test';
import assert from 'node:assert/strict';
import {filterWeeklyEmployees,buildWeeklyOffEntries,createWeeklyOffSelectionMap} from '../src/js/weekly-off-filters.js';

const employees=[
 {'Employee Code':'01','Employee Name':'A','Department':'DSWO Nashik','Company':'Madhyamik','Designation':'Teacher'},
 {'Employee Code':'02','Employee Name':'B','Department':'DSWO Nashik','Company':'Prathamik','Designation':'Teacher'},
 {'Employee Code':'03','Employee Name':'C','Department':'Other','Company':'Madhyamik','Designation':'Clerk'}
];

test('Weekly Off filters combine Department, Company and Designation',()=>{
 const result=filterWeeklyEmployees(employees,{Department:new Set(['DSWO Nashik']),Company:new Set(['Madhyamik']),Designation:new Set(['Teacher'])});
 assert.deepEqual(result.map(x=>x['Employee Code']),['01']);
});

test('empty Weekly Off filters show every employee',()=>{
 assert.deepEqual(filterWeeklyEmployees(employees,{Department:null,Company:null,Designation:null}),employees);
});

test('saving filtered view preserves selected weekdays for employees outside current filter',()=>{
 const selected=new Map([['01',new Set([0,6])],['02',new Set([1])],['03',new Set()]]);
 const visible=filterWeeklyEmployees(employees,{Department:new Set(['DSWO Nashik']),Company:new Set(['Madhyamik']),Designation:null});
 assert.deepEqual(visible.map(x=>x['Employee Code']),['01']);
 assert.deepEqual(buildWeeklyOffEntries(employees,selected),[
  {employeeCode:'01',days:[0,6]},
  {employeeCode:'02',days:[1]}
 ]);
});

test('invalid day indexes are ignored when building saved Weekly Off entries',()=>{
 const selected=new Map([['01',new Set([-1,0,7,3])]]);
 assert.deepEqual(buildWeeklyOffEntries(employees,selected),[{employeeCode:'01',days:[0,3]}]);
});

test('saved Weekly Off entries hydrate the form without undeclared state',()=>{
 const selected=createWeeklyOffSelectionMap(employees,[
  {employeeCode:'01',days:[0,6]},
  {employeeCode:'02',days:[2]}
 ]);
 assert.deepEqual([...selected.get('01')],[0,6]);
 assert.deepEqual([...selected.get('02')],[2]);
 assert.deepEqual([...selected.get('03')],[]);
});

test('missing or malformed saved entries do not prevent Weekly Off form initialization',()=>{
 const selected=createWeeklyOffSelectionMap(employees,null);
 assert.deepEqual([...selected.get('01')],[]);
});
