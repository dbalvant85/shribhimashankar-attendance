import { paginateCompanyEmployees, groupEmployeesByCompany, summarizeAttendance, getMonthDays, ESSL_PAGE, ESSL_SUMMARY_ORDER } from './essl-layout.js';

const read=(key,fallback)=>JSON.parse(localStorage.getItem('attendance.'+key)||JSON.stringify(fallback));
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const monthName=(year,month)=>new Date(year,month,1).toLocaleString('en-US',{month:'short'});
export function buildReportModel({employees,daily,year,month,printedOn=new Date()}){
 const grouped=groupEmployeesByCompany(employees);
 const days=getMonthDays(year,month);
 return grouped.map(group=>({
  company:group.company,
  pages:group.pages.map((rows,pageIndex)=>({
   pageNo:pageIndex+1,
   rows:rows.map(employee=>{
    const code=String(employee['Employee Code']);
    const statuses=days.map(({day})=>daily[year+'-'+String(month+1).padStart(2,'0')+'-'+String(day).padStart(2,'0')]?.[code]||'');
    const summary=summarizeAttendance(statuses);
    return {serial:employee.Sl||'',code,name:employee['Employee Name'],statuses,summary};
   })
  }))
 }));
}
export function renderReports(root){
 const now=new Date();
 root.innerHTML='<div class="module-head"><div><span class="module-eyebrow">ESSL BASIC REPORT</span><h2 class="module-title">Monthly Reports</h2><p class="module-sub">मूळ ESSL A4 Landscape रचनेवर आधारित PDF रिपोर्ट.</p></div></div><div class="form-grid"><label>महिना<input id="reportMonth" type="month" value="'+now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'"></label><label>कंपनी<select id="reportCompany"><option value="all">सर्व कंपन्या</option>'+[...new Set(read('employees',[]).map(e=>e.Company).filter(Boolean))].map(c=>'<option value="'+escapeHtml(c)+'">'+escapeHtml(c)+'</option>').join('')+'</select></label></div><div class="notice">PDF Renderer चे मोजमाप आणि Pagination मॉड्यूल जोडले आहे. पूर्ण PDF Export सध्या दृश्य तुलना आणि CI चाचणी पूर्ण होईपर्यंत बंद आहे.</div><button class="primary-btn" id="reportCheck">रिपोर्ट डेटा तपासा</button><div id="reportResult" class="inline-feedback" aria-live="polite"></div>';
 root.querySelector('#reportCheck').onclick=()=>{
  const value=root.querySelector('#reportMonth').value,[year,month]=value.split('-').map(Number);
  const employees=read('employees',[]).filter(e=>root.querySelector('#reportCompany').value==='all'||e.Company===root.querySelector('#reportCompany').value);
  const groups=buildReportModel({employees,daily:read('daily',{}),year,month:month-1});
  const totalPages=groups.reduce((n,g)=>n+g.pages.length,0);
  root.querySelector('#reportResult').textContent=groups.length+' कंपन्या · '+employees.length+' कर्मचारी · '+totalPages+' PDF पाने. PDF Export अजून सुरू केलेला नाही.';
 };
}
export { paginateCompanyEmployees, ESSL_PAGE, ESSL_SUMMARY_ORDER };
