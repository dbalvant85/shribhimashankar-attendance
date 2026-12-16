import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesEmployeeSearch} from '../src/js/employee-search.js';

const employee={'Employee Name':'Kokाने Rajesh Chandrakant','Employee Code':'162196001'};

test('Leave Entry search matches employee name without case sensitivity',()=>{
 assert.equal(matchesEmployeeSearch(employee,'rajesh'),true);
 assert.equal(matchesEmployeeSearch(employee,'KOKाने'),true);
});

test('Leave Entry search matches employee code',()=>{
 assert.equal(matchesEmployeeSearch(employee,'162196001'),true);
 assert.equal(matchesEmployeeSearch(employee,'6001'),true);
});

test('Leave Entry search ignores surrounding spaces and returns all for blank query',()=>{
 assert.equal(matchesEmployeeSearch(employee,'  Rajesh  '),true);
 assert.equal(matchesEmployeeSearch(employee,'   '),true);
});

test('Leave Entry search does not match unrelated employee',()=>{
 assert.equal(matchesEmployeeSearch(employee,'Nonexistent'),false);
});

test('Leave Entry search handles missing employee fields safely',()=>{
 assert.equal(matchesEmployeeSearch({},'anything'),false);
 assert.equal(matchesEmployeeSearch(null,''),true);
});

test('HP/WOP employee search matches names and employee codes',()=>{
 assert.equal(matchesEmployeeSearch(employee,'Rajesh Chandrakant'),true);
 assert.equal(matchesEmployeeSearch(employee,'162196'),true);
 assert.equal(matchesEmployeeSearch(employee,'missing'),false);
});
