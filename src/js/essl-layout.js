export const ESSL_PAGE = Object.freeze({ width: 841.68, height: 595.44, firstPageRows: 22, continuationRows: 23 });
export const ESSL_COLUMNS = Object.freeze({
  serial: { x: 4.6, width: 17 },
  employeeCode: { x: 23.6, width: 63 },
  employeeName: { x: 86.6, width: 70 },
  dates: Array.from({ length: 31 }, (_, i) => 157.6 + i * 17.28),
  summary: [698.6, 715.9, 733.5, 750.2, 765.2, 781.3, 798.5]
});
export const ESSL_SUMMARY_ORDER = Object.freeze(['P','A','L','H','HP','WO','WOP']);

export function paginateCompanyEmployees(employees) {
  if (!Array.isArray(employees)) throw new TypeError('employees must be an array');
  if (!employees.length) return [];
  const pages = [];
  let offset = 0;
  while (offset < employees.length) {
    const capacity = pages.length === 0 ? ESSL_PAGE.firstPageRows : ESSL_PAGE.continuationRows;
    const rows = employees.slice(offset, offset + capacity);
    pages.push(rows);
    offset += rows.length;
  }
  return pages;
}

export function groupEmployeesByCompany(employees) {
  const groups = new Map();
  for (const employee of employees || []) {
    const company = String(employee.Company || '').trim();
    if (!company) throw new Error('प्रत्येक कर्मचाऱ्यासाठी Company आवश्यक आहे.');
    if (!groups.has(company)) groups.set(company, []);
    groups.get(company).push(employee);
  }
  return [...groups.entries()].map(([company, rows]) => ({
    company,
    pages: paginateCompanyEmployees(rows)
  }));
}

export function summarizeAttendance(statuses = []) {
  const counts = Object.fromEntries(ESSL_SUMMARY_ORDER.map(code => [code, 0]));
  for (const raw of statuses) {
    const status = String(raw || '').toUpperCase();
    if (status === 'CL' || status === 'EL') counts.L++;
    else if (Object.hasOwn(counts, status)) counts[status]++;
  }
  return counts;
}

export function getMonthDays(year, monthIndex) {
  const count = new Date(year, monthIndex + 1, 0).getDate();
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(year, monthIndex, i + 1);
    return { day: i + 1, weekday: ['S','M','T','W','Th','F','St'][date.getDay()] };
  });
}
