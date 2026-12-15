import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveEsslReportStatus } from '../src/js/report-status.js';

const employee = { 'Employee Code': '163727007', 'Employee Name': 'Patil Vijay Shriram' };
const configs = {
  weeklyOff: [{ employeeCode: '163727007', days: [0] }],
  leaves: [{ type: 'EL', from: '2026-03-01', to: '2026-03-07', employeeCodes: ['163727007'] }]
};

test('EL takes precedence over weekly off inside approved EL range', () => {
  assert.equal(resolveEsslReportStatus(employee, '2026-03-01', 'WO', configs), 'EL');
});
test('EL remains EL on normal weekdays inside its range', () => {
  assert.equal(resolveEsslReportStatus(employee, '2026-03-02', 'EL', configs), 'EL');
});
test('weekly off outside EL range remains WO', () => {
  assert.equal(resolveEsslReportStatus(employee, '2026-03-08', 'WO', configs), 'WO');
});
test('CL is not converted to EL by this rule', () => {
  const clConfigs = { weeklyOff: configs.weeklyOff, leaves: [{ type: 'CL', from: '2026-03-01', to: '2026-03-07', employeeCodes: ['163727007'] }] };
  assert.equal(resolveEsslReportStatus(employee, '2026-03-01', 'WO', clConfigs), 'WO');
});
test('daily attendance remains fallback when no configured status applies', () => {
  assert.equal(resolveEsslReportStatus(employee, '2026-03-03', 'P', {}), 'P');
});
