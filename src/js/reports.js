const COMPANIES=[
 'Shribhimashankar Madhyamik Ashramshala Shripurwade',
 'Shribhimashankar Prathamik Ashramshala Shripurwade'
];
const KEY='attendance.report.settings.v1';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderReports(root){
 const now=new Date(), saved=JSON.parse(localStorage.getItem(KEY)||'{}');
 const month=Number.isInteger(saved.month)?saved.month:now.getMonth()+1;
 const year=Number.isInteger(saved.year)?saved.year:now.getFullYear();
 const company=saved.company||'all';
 const checked=(key,def=true)=>(saved[key]??def)?'checked':'';
 root.innerHTML=`
 <div class="report-page">
  <div class="module-head"><div><span class="module-eyebrow">MONTHLY REPORTING</span><h2 class="module-title">Monthly ESSL Reports</h2><p class="module-sub">मूळ ESSL Monthly Status Report च्या रचनेनुसार अहवालासाठी सेटिंग.</p></div><span class="module-count">A4 Landscape</span></div>
  <section class="report-config-card">
   <h3>Report Configuration</h3>
   <div class="report-form-grid">
    <label>Company / विभाग<select id="reportCompany"><option value="all">सर्व Company</option>${COMPANIES.map((c,i)=>`<option value="${i}">${esc(c)}</option>`).join('')}</select></label>
    <label>महिना<select id="reportMonth">${Array.from({length:12},(_,i)=>`<option value="${i+1}">${new Date(2000,i,1).toLocaleString('en',{month:'long'})}</option>`).join('')}</select></label>
    <label>वर्ष<select id="reportYear">${Array.from({length:15},(_,i)=>year-7+i).map(y=>`<option>${y}</option>`).join('')}</select></label>
   </div>
   <h3 class="report-section-title">Report Options</h3>
   <label class="report-option"><input id="showAllStatuses" type="checkbox" ${checked('showAllStatuses')}> <span><b>ESSL Monthly Status Report</b><small>P, A, L, H, HP, WO, WOP समाविष्ट</small></span></label>
   <label class="report-option"><input id="companyWise" type="checkbox" ${checked('companyWise')}> <span><b>Company Wise स्वतंत्र रिपोर्ट</b><small>प्रत्येक Company साठी स्वतंत्र पृष्ठक्रम</small></span></label>
   <label class="report-option"><input id="landscape" type="checkbox" checked disabled> <span><b>A4 Landscape</b><small>मूळ ESSL आकार लॉक — बदलता येणार नाही</small></span></label>
   <label class="report-option"><input id="hideUnusedRows" type="checkbox" ${checked('hideUnusedRows',true)}> <span><b>शेवटच्या कर्मचाऱ्यानंतर रिकाम्या Rows दाखवू नयेत</b><small>शेवटच्या पानावर फक्त प्रत्यक्ष कर्मचारी</small></span></label>
   <label class="report-option"><input id="pageNumbers" type="checkbox" ${checked('pageNumbers')}> <span><b>पृष्ठ क्रमांक (Page Number) दाखवा</b></span></label>
   <div class="report-lock-note"><b>महत्त्वाचे:</b> मूळ ESSL PDF template चे Layout, Column Width, Fonts, Alignment, Header/Footer आणि Page Geometry बदलली जाणार नाही. PDF तयार करण्यापूर्वी मूळ template जोडून त्याची visual verification आवश्यक आहे.</div>
   <div class="report-actions"><button class="primary-btn" id="saveReportSettings">सेटिंग जतन करा</button><button class="report-preview-btn" id="reportPreview" disabled title="मूळ ESSL PDF template जोडल्यावर उपलब्ध होईल">PDF Preview (Template आवश्यक)</button></div>
   <p id="reportSaveStatus" class="report-save-status" role="status"></p>
  </section>
 </div>`;
 root.querySelector('#reportCompany').value=company;
 root.querySelector('#reportMonth').value=String(month);
 root.querySelector('#reportYear').value=String(year);
 root.querySelector('#saveReportSettings').addEventListener('click',()=>{
  const data={company:root.querySelector('#reportCompany').value,month:Number(root.querySelector('#reportMonth').value),year:Number(root.querySelector('#reportYear').value)};
  ['showAllStatuses','companyWise','hideUnusedRows','pageNumbers'].forEach(k=>data[k]=root.querySelector('#'+k).checked);
  localStorage.setItem(KEY,JSON.stringify(data));
  root.querySelector('#reportSaveStatus').textContent='Report settings यशस्वीरित्या जतन झाली.';
 });
}
