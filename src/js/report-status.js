import { configuredStatuses } from './attendance-rules.js';

/**
 * Resolve the status displayed in the ESSL PDF.
 * An approved EL date range takes precedence over weekly off, so EL remains
 * continuous across weekly-off days. This is report-only: stored attendance
 * and the app's daily attendance workflow are not modified.
 */
export function resolveEsslReportStatus(employee, date, dailyStatus = '', configs = {}) {
  const configured = configuredStatuses(employee, date, configs);
  if (configured.includes('EL')) return 'EL';
  return configured[0] || dailyStatus || '';
}
