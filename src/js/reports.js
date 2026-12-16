import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { resolveEsslReportStatus } from './report-status.js';
import { paginateCompanyEmployees } from './report-pagination.js';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { saveReportArchive } from './archive.js';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const PAGE = Object.freeze({ width: 841.68, height: 595.44, firstRows: 22, nextRows: 23 });
const CODES = Object.freeze(['P', 'A', 'L', 'H', 'HP', 'WO', 'WOP']);
const GRID_X = [3.6, 21.6, 84.6, 156.6, ...Array.from({ length: 31 }, (_, i) => 173.88 + i * 17.28), 709.56, 726.84, 744.12, 761.4, 778.68, 795.96, 817.62];
const SUMMARY_X = [697.3, 716.4, 731.9, 751, 768.2, 785.5, 805];
const COLOR = rgb(0, 0, 0);
const pad = n => String(n).padStart(2, '0');
const dateKey = (year, month, day) => `${year}-${pad(month + 1)}-${pad(day)}`;
const monthLabel = (year, month) => new Date(year, month, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function text(page, font, value, x, top, size, align = 'left') {
  const valueText = String(value ?? '');
  const width = font.widthOfTextAtSize(valueText, size);
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  page.drawText(valueText, { x: left, y: PAGE.height - top - size, size, font, color: COLOR });
}
function line(page, x1, y1, x2, y2, thickness = 0.25) {
  page.drawLine({ start: { x: x1, y: PAGE.height - y1 }, end: { x: x2, y: PAGE.height - y2 }, thickness, color: COLOR });
}
function splitCompanyName(value) {
  const name = String(value || '').trim();
  const pivot = name.indexOf(' Ashramshala ');
  if (pivot > 0) return [name.slice(0, pivot), name.slice(pivot + 1)];
  const words = name.split(/\s+/);
  const middle = Math.ceil(words.length / 2);
  return [words.slice(0, middle).join(' '), words.slice(middle).join(' ')];
}
function splitEmployeeName(value, font, maxWidth = 68, size = 6.5) {
  const words = String(value || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const fullName = words.join(' ');
  if (font.widthOfTextAtSize(fullName, size) <= maxWidth) return [fullName];

  // Match the ESSL report's natural left-to-right wrapping: keep as many
  // leading name parts as will fit on line one, then place the remainder
  // on line two. A balanced split changes the original name line breaks.
  let firstLine = words[0];
  let splitAt = 1;
  while (splitAt < words.length) {
    const candidate = firstLine + ' ' + words[splitAt];
    if (font.widthOfTextAtSize(candidate, size) > maxWidth) break;
    firstLine = candidate;
    splitAt++;
  }
  const secondLine = words.slice(splitAt).join(' ');
  if (!secondLine || font.widthOfTextAtSize(firstLine, size) > maxWidth ||
      font.widthOfTextAtSize(secondLine, size) > maxWidth) {
    throw new Error(`कर्मचारी नाव मूळ ESSL Name Column मध्ये 2 ओळींत बसत नाही: ${value}`);
  }
  return [firstLine, secondLine];
}
function groupCompanies(employees) {
  const groups = new Map();
  for (const employee of employees) {
    const company = String(employee.Company || '').trim();
    if (!company) throw new Error(`कर्मचारी ${employee['Employee Name'] || employee['Employee Code']} यांचे Company रिकामे आहे.`);
    if (!groups.has(company)) groups.set(company, []);
    groups.get(company).push(employee);
  }
  return [...groups.entries()].map(([company, people]) => ({
    company,
    department: people.find(e => String(e.Department || '').trim())?.Department || '',
    pages: paginateCompanyEmployees(people)
  }));
}
function getDays(year, month) {
  const count = new Date(year, month + 1, 0).getDate();
  const shortDays = ['S', 'M', 'T', 'W', 'Th', 'F', 'St'];
  return Array.from({ length: count }, (_, i) => ({ day: i + 1, weekday: shortDays[new Date(year, month, i + 1).getDay()] }));
}
function summaryFor(statuses) {
  const result = Object.fromEntries(CODES.map(code => [code, 0]));
  for (const raw of statuses) {
    const status = String(raw || '').toUpperCase();
    if (status === 'CL' || status === 'EL') result.L++;
    else if (Object.hasOwn(result, status)) result[status]++;
  }
  return result;
}
function drawHeader(page, group, { year, month, printedOn, pageNo, companyIndex, days, regular, bold }) {
  const offset = companyIndex === 0 ? 0 : -9;
  text(page, bold, 'Monthly Status Report (Basic Report)', 417.6, 5.6, 12, 'center');
  const from = new Date(year, month, 1);
  const to = new Date(year, month + 1, 0);
  const fmt = d => d.toLocaleString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).replace(',', '');
  text(page, regular, `${fmt(from)}  To  ${fmt(to)}`, 417.6, 32.7, 10, 'center');
  text(page, bold, 'Company:', 5.6, 59.7, 10);
  const [company1, company2] = splitCompanyName(group.company);
  text(page, regular, company1, 68.6, 59.65, 10);
  text(page, regular, company2, 68.6, 71.15, 10);
  line(page, 3.6, 93.6, 838.1, 93.6, 1);
  const printed = `${printedOn.toLocaleString('en-US', { month: 'short' })} ${pad(printedOn.getDate())} ${printedOn.getFullYear()} ${pad(printedOn.getHours())}:${pad(printedOn.getMinutes())}`;
  text(page, regular, `Printed On : ${printed}`, 694.015, 59.725, 9);
  text(page, bold, 'Department', 5.6, 113 + offset, 8);
  text(page, regular, group.department || '', 95.6, 113 + offset, 8);
  text(page, regular, 'Generated By:essl', 5.6, 566.09, 10);
  text(page, regular, `Page No. ${pageNo}`, 707.6, 566.09, 10);
  line(page, 3.6, 555.8, 838.1, 555.8, 1);
  const tableTop = 129.6 + offset;
  const tableBottom = tableTop + 18;
  for (const x of GRID_X) line(page, x, tableTop, x, tableBottom, 1);
  line(page, 3.6, tableTop, 817.62, tableTop, 1);
  line(page, 3.6, tableBottom, 817.62, tableBottom, 1);
  text(page, regular, 'Sl', 4.6, tableTop + 1, 7);
  text(page, regular, 'Emp. Code', 23.6, tableTop + 1, 7);
  text(page, regular, 'Name', 86.6, tableTop + 1, 7);
  days.forEach(({ day, weekday }, index) => {
    const x = 157.6 + index * 17.28;
    const value = `${day} ${weekday}`;
    if (regular.widthOfTextAtSize(value, 7) <= 17.28) text(page, regular, value, x, tableTop + 1, 7);
    else {
      text(page, regular, String(day), x, tableTop + 1, 7);
      text(page, regular, weekday, x, tableTop + 9, 7);
    }
  });
  CODES.forEach((code, index) => text(page, regular, code, [698.6, 715.9, 733.5, 750.2, 765.2, 781.3, 798.5][index], tableTop + 1, 7));
  return tableBottom;
}
function drawRows(page, rows, top, regular) {
  rows.forEach((row, index) => {
    const y = top + index * 18;
    const bottom = y + 18;
    line(page, 3.6, y, 817.62, y, 1);
    for (const x of GRID_X) line(page, x, y, x, bottom, 1);
    line(page, 3.6, bottom, 817.62, bottom, 1);
    text(page, regular, row.serial, 12.6, y + 1, 6.5, 'center');
    text(page, regular, row.code, 23.6, y + 1, 6.5);
    const nameLines = splitEmployeeName(row.name, regular);
    text(page, regular, nameLines[0], 86.6, y + 1, 6.5);
    if (nameLines[1]) text(page, regular, nameLines[1], 86.6, y + 8.5, 6.5);
    row.statuses.forEach((status, i) => {
      if (status) text(page, regular, status, 165.24 + i * 17.28, y + 1, 6.5, 'center');
    });
    CODES.forEach((code, i) => text(page, regular, String(row.summary[code] || 0), SUMMARY_X[i], y + 1, 6.5, 'center'));
  });
}

export async function createEsslMonthlyPdf({ employees, daily = {}, year, month, printedOn = new Date(), configs = {} }) {
  if (!Array.isArray(employees) || !employees.length) throw new Error('रिपोर्टसाठी कर्मचारी निवडा.');
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 0 || month > 11) throw new Error('महिना योग्य निवडा.');
  const groups = groupCompanies(employees);
  const days = getDays(year, month);
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let pageNo = 0;
  for (let companyIndex = 0; companyIndex < groups.length; companyIndex++) {
    const group = groups[companyIndex];
    for (const people of group.pages) {
      const page = pdf.addPage([PAGE.width, PAGE.height]);
      const top = drawHeader(page, group, { year, month, printedOn, pageNo: ++pageNo, companyIndex, days, regular, bold });
      const rows = people.map(employee => {
        const code = String(employee['Employee Code']);
        const statuses = days.map(({ day }) => {
          const date = dateKey(year, month, day);
          return resolveEsslReportStatus(employee, date, daily[date]?.[code] || '', configs);
        });
        return { serial: employee.Sl ?? '', code, name: employee['Employee Name'] || '', statuses, summary: summaryFor(statuses) };
      });
      drawRows(page, rows, top, regular);
    }
  }
  pdf.setTitle(`Monthly Status Report - ${monthLabel(year, month)}`);
  pdf.setAuthor('Shribhimashankar Attendance');
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}

const FILTERS = [
  { key: 'Department', label: 'Department', tone: 'department' },
  { key: 'Company', label: 'Company', tone: 'company' },
  { key: 'Designation', label: 'Designation', tone: 'designation' }
];
function renderFilters(host, employees, onChange) {
  const state = { Department: null, Company: null, Designation: null };
  const values = key => [...new Set(employees.map(e => String(e[key] ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  host.className = 'employee-filter-panel';
  host.innerHTML = '<div class="employee-filter-heading"><strong>Filters</strong><span class="filter-all-state">✓ All Selected</span></div><div class="employee-filter-row">' +
    FILTERS.map(f => '<details class="employee-filter ' + f.tone + '" data-filter="' + f.key + '"><summary><span>' + f.label + '</span></summary><div class="employee-filter-menu"><label class="filter-option filter-select-all"><input type="checkbox" data-all checked><strong>Select All</strong></label>' +
      values(f.key).map(v => '<label class="filter-option"><input type="checkbox" data-value="' + escapeHtml(v) + '"><span>' + escapeHtml(v) + '</span></label>').join('') + '</div></details>').join('') + '</div>';
  const update = () => {
    for (const filter of FILTERS) {
      const section = host.querySelector('[data-filter="' + filter.key + '"]');
      const all = section.querySelector('[data-all]');
      const checks = [...section.querySelectorAll('[data-value]')];
      const selected = checks.filter(c => c.checked).map(c => c.dataset.value);
      all.checked = selected.length === 0 || selected.length === checks.length;
      state[filter.key] = all.checked ? null : new Set(selected);
    }
    const filtered = FILTERS.some(f => state[f.key] !== null);
    host.querySelector('.filter-all-state').textContent = filtered ? 'Filtered View' : '✓ All Selected';
    onChange(employees.filter(e => FILTERS.every(f => state[f.key] === null || state[f.key].has(String(e[f.key] ?? '').trim()))));
  };
  for (const filter of FILTERS) {
    const section = host.querySelector('[data-filter="' + filter.key + '"]');
    const all = section.querySelector('[data-all]');
    const checks = [...section.querySelectorAll('[data-value]')];
    all.addEventListener('change', () => { checks.forEach(c => { c.checked = false; }); update(); });
    checks.forEach(c => c.addEventListener('change', () => { if (checks.some(x => x.checked)) all.checked = false; else all.checked = true; update(); }));
    section.addEventListener('toggle', () => { if (section.open) host.querySelectorAll('.employee-filter[open]').forEach(other => { if (other !== section) other.open = false; }); });
    section.querySelector('.employee-filter-menu').addEventListener('click', e => { if (e.target.matches('input')) setTimeout(() => { section.open = false; }, 0); });
  }
  update();
}
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem('attendance.' + key) || JSON.stringify(fallback)); }
  catch { return fallback; }
}
async function saveBlob(blob, filename) {
  if (Capacitor.isNativePlatform()) {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(reader.error || new Error('PDF वाचता आला नाही.'));
      reader.readAsDataURL(blob);
    });
    const safeName = filename.replace(/[\\/:*?"<>|]/g, '_');
    // Android 10+ scoped storage blocks direct writes to shared Documents/Download
    // paths for ordinary apps. Save to app cache, then let Android's Sharesheet
    // hand the PDF to Downloads, Drive, Files, or another user-selected target.
    const saved = await Filesystem.writeFile({
      path: safeName,
      data: base64,
      directory: Directory.Cache,
      recursive: true
    });
    await Share.share({
      title: safeName.replace(/\\.pdf$/i, ''),
      text: 'PDF Report: ' + safeName,
      files: [saved.uri],
      dialogTitle: 'PDF सेव्ह करा / Share करा'
    });
    return 'shared';
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; anchor.style.display = 'none';
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'downloaded';
}
async function sharePdf(blob, filename) {
  if (Capacitor.isNativePlatform()) {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(reader.error || new Error('PDF वाचता आला नाही.'));
      reader.readAsDataURL(blob);
    });
    const saved = await Filesystem.writeFile({ path: filename, data: base64, directory: Directory.Cache });
    await Share.share({ title: filename.replace(/\.pdf$/i, ''), text: 'PDF Report: ' + filename, files: [saved.uri], dialogTitle: 'PDF सेव्ह / Share करा' });
    return 'shared';
  }
  const file = new File([blob], filename, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    await navigator.share({ files: [file], title: filename.replace(/\.pdf$/i, '') });
    return 'shared';
  }
  saveBlob(blob, filename);
  return 'downloaded';
}
async function showPdfPreview(blob, filename) {
  const modal = document.createElement('section');
  modal.className = 'report-preview-backdrop';
  modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
  modal.innerHTML = '<div class="report-preview-panel"><header class="report-preview-header"><strong></strong><div><button type="button" class="ghost-btn" data-print>PDF उघडा / Print</button><button type="button" class="ghost-btn" data-close>बंद करा</button></div></header><div class="report-preview-pages"><p class="inline-feedback">PDF Preview तयार होत आहे…</p></div></div>';
  modal.querySelector('strong').textContent = filename;
  modal.querySelector('[data-close]').onclick = () => modal.remove();
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.body.append(modal);
  const pages = modal.querySelector('.report-preview-pages');
  modal.querySelector('[data-print]').onclick = () => {
    const url = URL.createObjectURL(blob);
    if (Capacitor.isNativePlatform()) { sharePdf(blob, filename).catch(error => { pages.textContent = 'PDF उघडता आले नाही: ' + error.message; }); } else { const link = document.createElement('a'); link.href = url; link.target = '_blank'; link.rel = 'noopener'; link.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  };
  try {
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
    pages.innerHTML = '';
    for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
      const pdfPage = await pdf.getPage(pageNo);
      const base = pdfPage.getViewport({ scale: 1 });
      const scale = Math.min(2, Math.max(260, pages.clientWidth - 24) / base.width);
      const viewport = pdfPage.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.className = 'report-preview-page';
      canvas.width = Math.ceil(viewport.width * devicePixelRatio);
      canvas.height = Math.ceil(viewport.height * devicePixelRatio);
      canvas.style.width = Math.ceil(viewport.width) + 'px';
      canvas.style.height = Math.ceil(viewport.height) + 'px';
      pages.append(canvas);
      await pdfPage.render({ canvas, canvasContext: canvas.getContext('2d'), viewport, transform: devicePixelRatio !== 1 ? [devicePixelRatio, 0, 0, devicePixelRatio, 0, 0] : null }).promise;
    }
  } catch (error) {
    pages.textContent = 'PDF Preview अयशस्वी: ' + (error?.message || error);
  }
}
export function renderReports(root) {
  const employees = read('employees', []).filter(e => ['Employee Code','Employee Name','Department','Company'].every(k => String(e[k] ?? '').trim()));
  let selected = [...employees];
  let currentPdf = null;
  let filename = '';
  const now = new Date();
  root.innerHTML = '<div class="module-head"><div><span class="module-eyebrow">ESSL BASIC REPORT</span><h2 class="module-title">Monthly Reports</h2></div></div>' +
    '<div class="report-month-field"><label class="att-month-picker-label">महिना निवडा<button type="button" id="reportMonthOpen" class="att-month-open"></button><input id="reportMonth" type="month" value="' + now.getFullYear() + '-' + pad(now.getMonth() + 1) + '" hidden></label></div>' +
    '<div id="reportFilters"></div>' +
    '<div class="report-actions"><button class="primary-btn" id="reportCheck">रिपोर्ट डेटा तपासा</button><button class="primary-btn" id="downloadReport">PDF तयार करा / Download</button><button class="ghost-btn" id="previewReport" disabled>PDF Preview</button><button class="ghost-btn" id="shareReport" disabled>PDF Share करा</button></div>' +
    '<div id="reportResult" class="inline-feedback" aria-live="polite"></div><div id="reportDownload" class="inline-feedback"></div>';
  const monthInput = root.querySelector('#reportMonth');
  const monthButton = root.querySelector('#reportMonthOpen');
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const syncReportMonth = () => { const [y,m] = monthInput.value.split('-').map(Number); monthButton.textContent = monthNames[m-1] + ' ' + y + '  ▾'; }; syncReportMonth();
  monthButton.onclick = () => { if(document.querySelector('.att-month-modal-backdrop')) return; const [initialYear,initialMonth]=monthInput.value.split('-').map(Number); const overlay=document.createElement('div'); overlay.className='att-month-modal-backdrop'; const years=Array.from({length:21},(_,i)=>initialYear-10+i);
    overlay.innerHTML='<section class="att-month-modal" role="dialog" aria-modal="true"><div class="att-month-modal-kicker">BIOMETRIC ATTENDANCE</div><h3>महिना निवडा</h3><div class="att-month-selects"><label>महिना<select id="reportPickMonth">'+monthNames.map((m,i)=>'<option value="'+(i+1)+'" '+(i+1===initialMonth?'selected':'')+'>'+m+'</option>').join('')+'</select></label><label>वर्ष<select id="reportPickYear">'+years.map(y=>'<option '+(y===initialYear?'selected':'')+'>'+y+'</option>').join('')+'</select></label></div><div class="att-month-modal-actions"><button type="button" data-cancel>रद्द करा</button><button type="button" data-apply>महिना लागू करा</button></div></section>'; document.body.append(overlay);
    overlay.querySelector('[data-cancel]').onclick=()=>overlay.remove(); overlay.querySelector('[data-apply]').onclick=()=>{monthInput.value=overlay.querySelector('#reportPickYear').value+'-'+pad(Number(overlay.querySelector('#reportPickMonth').value)); overlay.remove(); syncReportMonth(); currentPdf=null; root.querySelector('#previewReport').disabled=true; root.querySelector('#shareReport').disabled=true;}; overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();}); };
  const result = root.querySelector('#reportResult');
  const downloadMessage = root.querySelector('#reportDownload');
  renderFilters(root.querySelector('#reportFilters'), employees, filtered => { selected = filtered; result.textContent = filtered.length + ' कर्मचारी निवडले.'; currentPdf = null; root.querySelector('#previewReport').disabled = true; root.querySelector('#shareReport').disabled = true; });
  const getReportData = () => {
    if (!monthInput.value) throw new Error('कृपया महिना निवडा.');
    const [year, month] = monthInput.value.split('-').map(Number);
    const configs = { weeklyOff: read('weeklyOff', []), holidays: read('holidays', []), leaves: read('leaves', []) };
    const groups = groupCompanies(selected);
    return { year, month: month - 1, configs, groups };
  };
  root.querySelector('#reportCheck').onclick = () => {
    try {
      const { year, month, groups } = getReportData();
      const pages = groups.reduce((sum, group) => sum + group.pages.length, 0);
      result.textContent = monthLabel(year, month) + ' · ' + groups.length + ' कंपन्या · ' + selected.length + ' कर्मचारी · ' + pages + ' PDF पाने.';
    } catch (error) { result.textContent = error.message; }
  };
  root.querySelector('#downloadReport').onclick = async () => {
    const button = root.querySelector('#downloadReport');
    button.disabled = true; downloadMessage.textContent = 'PDF तयार होत आहे…';
    try {
      const { year, month, configs } = getReportData();
      currentPdf = await createEsslMonthlyPdf({ employees: selected, daily: read('daily', {}), year, month, printedOn: new Date(), configs });
      filename = monthLabel(year, month) + ' Biometric Report.pdf';
      try { await saveReportArchive(currentPdf, filename); } catch (archiveError) { console.warn('Local Report Library save failed:', archiveError); }
      const savedTo = await saveBlob(currentPdf, filename);
      root.querySelector('#previewReport').disabled = false;
      root.querySelector('#shareReport').disabled = false;
      downloadMessage.textContent = 'PDF तयार झाला: ' + filename + ' · ' + (currentPdf.size / 1024).toFixed(1) + ' KB · ' + (savedTo === 'shared' ? 'Android Share / Save पर्यायातून Downloads मध्ये सेव्ह करा.' : 'डाउनलोड सुरू झाले.');
    } catch (error) {
      currentPdf = null;
      root.querySelector('#previewReport').disabled = true;
      root.querySelector('#shareReport').disabled = true;
      downloadMessage.textContent = 'PDF तयार करता आला नाही: ' + error.message;
    } finally { button.disabled = false; }
  };
  root.querySelector('#previewReport').onclick = async () => {
    if (currentPdf) await showPdfPreview(currentPdf, filename);
  };
  root.querySelector('#shareReport').onclick = async () => {
    if (!currentPdf) return;
    try { const result = await sharePdf(currentPdf, filename); downloadMessage.textContent = result === 'shared' ? 'PDF Share शीट उघडली.' : 'या Browser मध्ये File Share उपलब्ध नाही; PDF Download केला.'; }
    catch (error) { downloadMessage.textContent = 'Share करता आले नाही: ' + error.message; }
  };
}

export function getEsslReportPageCounts(employeeCount) {
  if (!Number.isInteger(employeeCount) || employeeCount < 0) throw new TypeError('employeeCount must be a non-negative integer');
  const counts = [];
  let remaining = employeeCount;
  while (remaining > 0) { const count = counts.length === 0 ? PAGE.firstRows : PAGE.nextRows; const rows = Math.min(count, remaining); counts.push(rows); remaining -= rows; }
  return counts;
}
export function getEsslStatusSummary(statuses) { return summaryFor(statuses); }
