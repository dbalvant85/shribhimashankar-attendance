import { saveEsslTemplate,hasEsslTemplate,generateEsslMonthlyReport } from './essl-pdf.js';
const KEY='attendance.report.settings.v1';
const read=(k,f=[])=>JSON.parse(localStorage.getItem('attendance.'+k)||JSON.stringify(f));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderReports(root){
 const now=new Date(),saved=JSON.parse(localStorage.getItem(KEY)||'{}'),employees=read('employees');
 const companies=[...new Set(employees.map(e=>String(e.Company||'').trim()).filter(Boolean))];
 const month=Number.isInteger(saved.month)?saved.month:now.getMonth()+1,year=Number.isInteger(saved.year)?saved.year:now.getFullYear();
 root.innerHTML=`
 <div class="report-page">
  <div class="module-head"><div><span class="module-eyebrow">MONTHLY REPORTING</span><h2 class="module-title">Monthly ESSL Reports</h2><p class="module-sub">मूळ ESSL Basic Report च्या A4 Landscape रचनेनुसार मासिक उपस्थिती.</p></div><span class="module-count">A4 Landscape</span></div>
  <section class="report-config-card">
   <h3>1. ESSL Master Template</h3>
   <p class="report-help">नोव्हेंबर 2026 चा मूळ दोन-पानी ESSL PDF Template एकदाच निवडा. तो या डिव्हाइसवर सुरक्षित राहील; प्रत्येक रिपोर्टसाठी पुन्हा Upload करावा लागणार नाही.</p>
   <label class="template-upload">मूळ ESSL PDF Template <input id="esslTemplate" type="file" accept="application/pdf,.pdf"></label>
   <p id="templateStatus" class="report-save-status" role="status"></p>
   <h3 class="report-section-title">2. Report Configuration</h3>
   <div class="report-form-grid">
    <label>Company<select id="reportCompany"><option value="all">सर्व Company</option>${companies.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label>
    <label>महिना<select id="reportMonth">${Array.from({length:12},(_,i)=>`<option value="${i+1}">${new Date(2000,i,1).toLocaleString('en',{month:'long'})}</option>`).join('')}</select></label>
    <label>वर्ष<select id="reportYear">${Array.from({length:15},(_,i)=>year-7+i).map(y=>`<option>${y}</option>`).join('')}</select></label>
   </div>
   <div class="report-lock-note"><b>ESSL Report नियम:</b> प्रत्येक Company स्वतंत्र. पहिल्या पानावर जास्तीत जास्त 22 कर्मचारी; पुढील पानांवर 23. शेवटच्या पानावर प्रत्यक्ष कर्मचारीच. रिकामी Employee Rows किंवा अनावश्यक पाने नाहीत. CL/EL सारांशात L म्हणून मोजले जातील.</div>
   <div class="report-actions"><button class="primary-btn" id="generateReport">Generate PDF</button><button class="report-preview-btn" id="previewReport">Preview PDF</button><button class="report-preview-btn" id="printReport">Print PDF</button><button class="report-preview-btn" id="shareReport">Share PDF</button></div>
   <p id="reportSaveStatus" class="report-save-status" role="status" aria-live="polite"></p>
  </section>
 </div>`;
 root.querySelector('#reportCompany').value=saved.company||'all';
 root.querySelector('#reportMonth').value=String(month);root.querySelector('#reportYear').value=String(year);
 let latestBlob=null,latestUrl=null;
 const status=root.querySelector('#reportSaveStatus');
 const templateStatus=root.querySelector('#templateStatus');
 const refreshTemplate=()=>{templateStatus.textContent=hasEsslTemplate()?'✓ मूळ ESSL PDF Template या डिव्हाइसवर सुरक्षित आहे.':'Template Upload करणे आवश्यक आहे.';};
 refreshTemplate();
 root.querySelector('#esslTemplate').onchange=async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try{const size=await saveEsslTemplate(file);refreshTemplate();status.textContent=`Template सुरक्षित केला (${Math.round(size/1024)} KB). आता PDF तयार करू शकता.`;}
  catch(err){status.textContent=err.message||'Template Upload अयशस्वी.';}
 };
 const make=async()=>{
  const m=Number(root.querySelector('#reportMonth').value),y=Number(root.querySelector('#reportYear').value),c=root.querySelector('#reportCompany').value;
  const settings={month:m,year:y,company:c};localStorage.setItem(KEY,JSON.stringify(settings));
  status.textContent='PDF तयार होत आहे…';
  try{latestBlob=await generateEsslMonthlyReport(settings);if(latestUrl)URL.revokeObjectURL(latestUrl);latestUrl=URL.createObjectURL(latestBlob);status.textContent='PDF तयार झाले. Preview / Print / Share वापरा.';return latestBlob;}
  catch(err){status.textContent=err.message||'PDF तयार करता आले नाही.';throw err;}
 };
 root.querySelector('#generateReport').onclick=()=>make().catch(()=>{});
 root.querySelector('#previewReport').onclick=async()=>{try{const b=latestBlob||await make();const u=latestUrl||URL.createObjectURL(b);window.open(u,'_blank','noopener');}catch{}};
 root.querySelector('#printReport').onclick=async()=>{try{const b=latestBlob||await make();const u=latestUrl||URL.createObjectURL(b);const w=window.open(u,'_blank');if(w)w.addEventListener('load',()=>w.print(),{once:true});}catch{}};
 root.querySelector('#shareReport').onclick=async()=>{try{const b=latestBlob||await make(),file=new File([b],`ESSL_${root.querySelector('#reportYear').value}_${root.querySelector('#reportMonth').value}.pdf`,{type:'application/pdf'});if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:'ESSL Monthly Status Report'});else{const a=document.createElement('a');a.href=latestUrl||URL.createObjectURL(b);a.download=file.name;a.click();status.textContent='PDF Download झाले. आता Share करता येईल.';}}catch(err){if(err.name!=='AbortError')status.textContent=err.message||'Share करता आले नाही.';}};
}
