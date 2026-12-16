import { configuredStatuses } from './attendance-rules.js';

/**
 * Resolve the status displayed in the ESSL PDF using the same configured
 * attendance rules as Daily Attendance. EL takes precedence over weekly off
 * throughout its approved inclusive date range.
 */
export function resolveEsslReportStatus(employee, date, dailyStatus = '', configs = {}) {
  const configured = configuredStatuses(employee, date, configs);
  if (configured.includes('EL')) return 'EL';
  return configured[0] || dailyStatus || '';
}
