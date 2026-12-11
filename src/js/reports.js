import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { saveEsslTemplate,hasEsslTemplate,generateEsslMonthlyReport } from './essl-pdf.js';
const KEY='attendance.report.settings.v1';
const read=(k,f=[])=>JSON.parse(localStorage.getItem('attendance.'+k)||JSON.stringify(f));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const monthName=m=>new Date(2000,m-1,1).toLocaleString('en',{month:'long'});
const makeName=(y,m)=>'ESSL_'+y+'_'+String(m).padStart(2,'0')+'.pdf';
const toBase64=async blob=>{const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';const step=0x8000;for(let i=0;i<bytes.length;i+=step)binary+=String.fromCharCode(...bytes.subarray(i,i+step));return btoa(binary);};
const native=()=>Capacitor.isNativePlatform();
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
    <label>महिना<select id="reportMonth">${Array.from({length:12},(_,i)=>`<option value="${i+1}">${monthName(i+1)}</option>`).join('')}</select></label>
    <label>वर्ष<select id="reportYear">${Array.from({length:15},(_,i)=>year-7+i).map(y=>`<option>${y}</option>`).join('')}</select></label>
   </div>
   <div class="report-lock-note"><b>ESSL Report नियम:</b> प्रत्येक Company स्वतंत्र. पहिल्या पानावर जास्तीत जास्त 22 कर्मचारी; पुढील पानांवर 23. शेवटच्या पानावर प्रत्यक्ष कर्मचारीच. रिकामी Employee Rows किंवा अनावश्यक पाने नाहीत. CL/EL सारांशात L म्हणून मोजले जातील.</div>
   <div class="report-actions">
    <button class="primary-btn" id="generateReport">Generate PDF</button>
    <button class="report-preview-btn" id="downloadReport" disabled>Download PDF</button>
    <button class="report-preview-btn" id="previewReport" disabled>Preview / Open PDF</button>
    <button class="report-preview-btn" id="printReport" disabled>Print PDF</button>
    <button class="report-preview-btn" id="shareReport" disabled>Share PDF</button>
   </div>
   <p id="reportSaveStatus" class="report-save-status" role="status" aria-live="polite">प्रथम Generate PDF करा.</p>
  </section>
 </div>`;
 root.querySelector('#reportCompany').value=saved.company||'all';
 root.querySelector('#reportMonth').value=String(month);root.querySelector('#reportYear').value=String(year);
 let latestBlob=null,latestUrl=null,latestName='';
 const status=root.querySelector('#reportSaveStatus'),templateStatus=root.querySelector('#templateStatus');
 const actionIds=['downloadReport','previewReport','printReport','shareReport'];
 const enableActions=enabled=>actionIds.forEach(id=>root.querySelector('#'+id).disabled=!enabled);
 const setStatus=(message,isError=false)=>{status.textContent=message;status.dataset.state=isError?'error':'success';};
 const refreshTemplate=()=>{templateStatus.textContent=hasEsslTemplate()?'✓ मूळ ESSL PDF Template या डिव्हाइसवर सुरक्षित आहे.':'Template Upload करणे आवश्यक आहे.';};
 const releaseUrl=()=>{if(latestUrl){URL.revokeObjectURL(latestUrl);latestUrl=null;}};
 refreshTemplate();enableActions(false);
 root.querySelector('#esslTemplate').onchange=async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try{const size=await saveEsslTemplate(file);refreshTemplate();setStatus(`Template सुरक्षित केला (${Math.round(size/1024)} KB). आता PDF तयार करू शकता.`);}
  catch(err){setStatus(err.message||'Template Upload अयशस्वी.',true);}
 };
 const make=async()=>{
  const m=Number(root.querySelector('#reportMonth').value),y=Number(root.querySelector('#reportYear').value),c=root.querySelector('#reportCompany').value;
  const settings={month:m,year:y,company:c};localStorage.setItem(KEY,JSON.stringify(settings));
  setStatus('PDF तयार होत आहे…');enableActions(false);
  try{
   const blob=await generateEsslMonthlyReport(settings);
   if(!(blob instanceof Blob)||blob.type!=='application/pdf'||blob.size<500)throw new Error('तयार झालेली PDF रिकामी किंवा अवैध आहे.');
   releaseUrl();latestBlob=blob;latestUrl=URL.createObjectURL(blob);latestName=makeName(y,m);
   enableActions(true);setStatus(`PDF तयार झाली (${(blob.size/1024).toFixed(0)} KB). आता Download, Preview, Print किंवा Share निवडा.`);
   return blob;
  }catch(err){latestBlob=null;releaseUrl();enableActions(false);setStatus(err.message||'PDF तयार करता आली नाही.',true);throw err;}
 };
 const ensure=async()=>latestBlob||await make();
 const saveNative=async()=>{
  const blob=await ensure(),data=await toBase64(blob);
  const savedFile=await Filesystem.writeFile({path:latestName,data,directory:Directory.Documents,recursive:true});
  if(!savedFile?.uri)throw new Error('PDF सेव्ह झाल्याची पुष्टी मिळाली नाही.');
  return savedFile;
 };
 root.querySelector('#generateReport').onclick=()=>make().catch(()=>{});
 root.querySelector('#downloadReport').onclick=async()=>{
  try{
   const blob=await ensure();
   if(native()){
    const file=await saveNative();setStatus('PDF सेव्ह झाली: Documents/'+latestName);
   }else{
    const a=document.createElement('a');a.href=latestUrl;a.download=latestName;a.style.display='none';document.body.append(a);a.click();a.remove();
    setStatus('Download विनंती पाठवली. Browser च्या Downloads मध्ये फाईल तपासा.');
   }
  }catch(err){setStatus(err.message||'PDF Download / Save अयशस्वी.',true);}
 };
 root.querySelector('#previewReport').onclick=async()=>{
  let popup=null;if(!native())popup=window.open('about:blank','_blank');
  try{
   const blob=await ensure();
   if(native()){
    const file=await saveNative();
    await Share.share({title:'ESSL PDF उघडा',text:'PDF Viewer निवडून रिपोर्ट उघडा.',url:file.uri,dialogTitle:'PDF उघडा'});
    setStatus('PDF सेव्ह केली. Share sheet मधून PDF Viewer निवडा.');
   }else if(popup&&!popup.closed){popup.location.href=latestUrl;setStatus('PDF Preview उघडली.');}
   else{setStatus('Popup block झाला. Browser मध्ये Pop-ups allow करा किंवा Download PDF वापरा.',true);}
  }catch(err){if(popup&&!popup.closed)popup.close();if(err.name!=='AbortError')setStatus(err.message||'PDF Preview उघडता आली नाही.',true);}
 };
 root.querySelector('#printReport').onclick=async()=>{
  let popup=null;if(!native())popup=window.open('about:blank','_blank');
  try{
   const blob=await ensure();
   if(native()){
    const file=await saveNative();await Share.share({title:'ESSL PDF Print',text:'PDF Viewer मध्ये उघडून Print निवडा.',url:file.uri,dialogTitle:'PDF Print / Open'});
    setStatus('PDF सेव्ह केली. PDF Viewer मधून Print निवडा.');
   }else if(popup&&!popup.closed){popup.location.href=latestUrl;popup.onload=()=>{try{popup.print();}catch{}};setStatus('Print Preview उघडली.');}
   else{setStatus('Print Preview साठी Browser Pop-ups allow करा.',true);}
  }catch(err){if(popup&&!popup.closed)popup.close();if(err.name!=='AbortError')setStatus(err.message||'Print करता आले नाही.',true);}
 };
 root.querySelector('#shareReport').onclick=async()=>{
  try{
   const blob=await ensure();
   if(native()){
    const file=await saveNative();await Share.share({title:'ESSL Monthly Status Report',text:latestName,url:file.uri,dialogTitle:'PDF Share करा'});
    setStatus('PDF सेव्ह केली आणि Share पर्याय उघडला.');
   }else{
    const file=new File([blob],latestName,{type:'application/pdf'});
    if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:'ESSL Monthly Status Report'});
    else{const a=document.createElement('a');a.href=latestUrl;a.download=latestName;a.click();setStatus('या Browser मध्ये direct file-share उपलब्ध नाही. PDF Download विनंती पाठवली.',true);}
   }
  }catch(err){if(err.name!=='AbortError')setStatus(err.message||'PDF Share करता आले नाही.',true);}
 };
}
