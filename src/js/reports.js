import { createEsslPdf, buildReportModel, paginateCompanyEmployees, ESSL_PAGE, ESSL_SUMMARY_ORDER } from './essl-pdf.js';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const read=(key,fallback)=>JSON.parse(localStorage.getItem('attendance.'+key)||JSON.stringify(fallback));
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const monthLabel=(year,month)=>new Date(year,month,1).toLocaleString('en-US',{month:'long',year:'numeric'});
export { buildReportModel, paginateCompanyEmployees, ESSL_PAGE, ESSL_SUMMARY_ORDER };

export function renderReports(root){
 const now=new Date(),employees=read('employees',[]),companies=[...new Set(employees.map(e=>e.Company).filter(Boolean))];
 root.innerHTML='<div class="module-head"><div><span class="module-eyebrow">ESSL BASIC REPORT</span><h2 class="module-title">Monthly Reports</h2><p class="module-sub">मूळ ESSL A4 Landscape रचनेवर आधारित PDF रिपोर्ट.</p></div></div><div class="form-grid"><label>महिना<input id="reportMonth" type="month" value="'+now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'"></label><label>कंपनी<select id="reportCompany"><option value="all">सर्व कंपन्या</option>'+companies.map(c=>'<option value="'+escapeHtml(c)+'">'+escapeHtml(c)+'</option>').join('')+'</select></label></div><div class="notice">PDF Export मूळ ESSL च्या A4 Landscape मोजमापांवर तयार होतो. कंपनीनुसार पान क्रमांक स्वतंत्र राहील.</div><div class="report-actions"><button class="primary-btn" id="reportCheck">रिपोर्ट डेटा तपासा</button><button class="primary-btn" id="downloadReport">PDF तयार करा / Download</button><button class="ghost-btn" id="previewReport" disabled>PDF Preview</button><button class="ghost-btn" id="shareReport">PDF Share करा</button></div><div id="reportResult" class="inline-feedback" aria-live="polite"></div><div id="reportDownload" class="inline-feedback"></div>';
 const monthInput=root.querySelector('#reportMonth'),companyInput=root.querySelector('#reportCompany'),result=root.querySelector('#reportResult'),download=root.querySelector('#reportDownload');
 let latestBlob=null,latestName='',latestPreviewUrl=null;
 const getOptions=()=>{
  if(!monthInput.value)throw new Error('कृपया महिना निवडा.');
  const [year,month]=monthInput.value.split('-').map(Number);
  const selected=employees.filter(e=>companyInput.value==='all'||e.Company===companyInput.value);
  const groups=buildReportModel({employees:selected,daily:read('daily',{}),year,month:month-1,configs:{weeklyOff:read('weeklyOff',[]),holidays:read('holidays',[]),leaves:read('leaves',[])}});
  return {year,month:month-1,selected,groups};
 };
 root.querySelector('#reportCheck').onclick=()=>{
  try{const {year,month,selected,groups}=getOptions(),pages=groups.reduce((n,g)=>n+g.pages.length,0);
   result.textContent=monthLabel(year,month)+' · '+groups.length+' कंपन्या · '+selected.length+' कर्मचारी · '+pages+' PDF पाने.';
  }catch(e){result.textContent=e.message;}
 };
 root.querySelector('#downloadReport').onclick=async()=>{
  const button=root.querySelector('#downloadReport');button.disabled=true;download.textContent='PDF तयार होत आहे…';
  try{
   const {year,month,selected}=getOptions();
   latestBlob=await createEsslPdf({employees:selected,daily:read('daily',{}),year,month,printedOn:new Date(),configs:{weeklyOff:read('weeklyOff',[]),holidays:read('holidays',[]),leaves:read('leaves',[])},company:'all'});
   latestName=monthLabel(year,month)+' Biometric Report.pdf';
   if(latestPreviewUrl)URL.revokeObjectURL(latestPreviewUrl);
   latestPreviewUrl=URL.createObjectURL(latestBlob);
   root.querySelector('#previewReport').disabled=false;
   const url=URL.createObjectURL(latestBlob),a=document.createElement('a');a.href=url;a.download=latestName;a.click();
   download.textContent='PDF तयार झाला: '+latestName+' · '+(latestBlob.size/1024).toFixed(1)+' KB';
   setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(e){latestBlob=null;root.querySelector('#previewReport').disabled=true;download.textContent='PDF तयार करता आला नाही: '+e.message;}
  finally{button.disabled=false;}
 };
 root.querySelector('#previewReport').onclick=()=>{
  if(!latestBlob||!latestPreviewUrl){download.textContent='आधी PDF तयार करा.';return;}
  const dialog=document.createElement('section');
  dialog.className='report-preview-backdrop';
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','ESSL PDF Preview');
  dialog.innerHTML='<div class="report-preview-panel"><header class="report-preview-header"><strong>'+escapeHtml(latestName)+'</strong><div><button type="button" class="ghost-btn" data-print-preview>Print</button><button type="button" class="ghost-btn" data-close-preview>बंद करा</button></div></header><iframe title="ESSL Monthly Report PDF Preview"></iframe></div>';
  dialog.querySelector('iframe').src=latestPreviewUrl;
  dialog.querySelector('[data-close-preview]').onclick=()=>dialog.remove();
  dialog.querySelector('[data-print-preview]').onclick=()=>{const frame=dialog.querySelector('iframe');try{frame.contentWindow.focus();frame.contentWindow.print();}catch(e){download.textContent='Preview मधून Print सुरू करता आला नाही: '+e.message;}};
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.remove();});
  root.append(dialog);
 };
 root.querySelector('#shareReport').onclick=async()=>{
  if(!latestBlob){download.textContent='आधी PDF तयार करा.';return;}
  const button=root.querySelector('#shareReport');button.disabled=true;download.textContent='Share तयार होत आहे…';
  try{
   if(Capacitor.isNativePlatform()){
    const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(latestBlob);});
    const saved=await Filesystem.writeFile({path:latestName,data:base64,directory:Directory.Cache});
    await Share.share({title:latestName.replace(/\.pdf$/i,''),text:latestName.replace(/\.pdf$/i,''),files:[saved.uri],dialogTitle:'PDF Share करा'});
    download.textContent='PDF Share शीट उघडली.';
   }else{
    const file=new File([latestBlob],latestName,{type:'application/pdf'});
    if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file],title:latestName.replace(/\.pdf$/i,'')});download.textContent='PDF Share शीट उघडली.';}
    else{const url=URL.createObjectURL(latestBlob),a=document.createElement('a');a.href=url;a.download=latestName;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);download.textContent='या Browser मध्ये File Share उपलब्ध नाही; PDF Download केला.';}
   }
  }catch(e){if(e.name!=='AbortError')download.textContent='Share करता आले नाही: '+e.message;}
  finally{button.disabled=false;}
 };
}
