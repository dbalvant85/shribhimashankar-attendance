import { createEsslPdf, buildReportModel, paginateCompanyEmployees, ESSL_PAGE, ESSL_SUMMARY_ORDER } from './essl-pdf.js';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { googleDriveLogin, saveReportToDrive, currentGoogleUser } from './cloud-backup.js';
import { saveLocalReport, markReportDriveSaved } from './report-library.js';

GlobalWorkerOptions.workerSrc=pdfWorkerUrl;

const read=(key,fallback)=>JSON.parse(localStorage.getItem('attendance.'+key)||JSON.stringify(fallback));
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const monthLabel=(year,month)=>new Date(year,month,1).toLocaleString('en-US',{month:'long',year:'numeric'});
export { buildReportModel, paginateCompanyEmployees, ESSL_PAGE, ESSL_SUMMARY_ORDER };

export function renderReports(root){
 const now=new Date(),employees=read('employees',[]),companies=[...new Set(employees.map(e=>e.Company).filter(Boolean))];
 root.innerHTML='<div class="module-head"><div><span class="module-eyebrow">ESSL BASIC REPORT</span><h2 class="module-title">Monthly Reports</h2><p class="module-sub">मूळ ESSL A4 Landscape रचनेवर आधारित PDF रिपोर्ट.</p></div></div><div class="form-grid"><label>महिना<input id="reportMonth" type="month" value="'+now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'"></label><label>कंपनी<select id="reportCompany"><option value="all">सर्व कंपन्या</option>'+companies.map(c=>'<option value="'+escapeHtml(c)+'">'+escapeHtml(c)+'</option>').join('')+'</select></label></div><div class="notice">PDF Export मूळ ESSL च्या A4 Landscape मोजमापांवर तयार होतो. कंपनीनुसार पान क्रमांक स्वतंत्र राहील.</div><div class="report-actions"><button class="primary-btn" id="reportCheck">रिपोर्ट डेटा तपासा</button><button class="primary-btn" id="downloadReport">PDF तयार करा / Download</button><button class="ghost-btn" id="previewReport" disabled>PDF Preview</button><button class="ghost-btn" id="saveDriveReport" disabled>Google Drive Reports मध्ये सेव्ह करा</button><button class="ghost-btn" id="shareReport">PDF Share करा</button></div><div id="reportResult" class="inline-feedback" aria-live="polite"></div><div id="reportDownload" class="inline-feedback"></div>';
 const monthInput=root.querySelector('#reportMonth'),companyInput=root.querySelector('#reportCompany'),result=root.querySelector('#reportResult'),download=root.querySelector('#reportDownload');
 let latestBlob=null,latestName='',latestPreviewUrl=null,latestLibraryId=null;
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
   const baseName=monthLabel(year,month)+' Biometric Report.pdf';
   const companyKey=companyInput.value,companyLabel=companyKey==='all'?'सर्व कंपन्या':companyKey;
   const localRecord=await saveLocalReport(latestBlob,{monthKey:monthInput.value,monthLabel:monthLabel(year,month),companyKey,companyLabel,baseName});
   latestLibraryId=localRecord.id;latestName=localRecord.fileName;
   if(latestPreviewUrl)URL.revokeObjectURL(latestPreviewUrl);
   latestPreviewUrl=URL.createObjectURL(latestBlob);
   root.querySelector('#previewReport').disabled=false;
   root.querySelector('#saveDriveReport').disabled=false;
   const url=URL.createObjectURL(latestBlob),a=document.createElement('a');a.href=url;a.download=latestName;a.click();
   let driveMessage='Local Report Library मध्ये सेव्ह झाला.';
   const account=currentGoogleUser();
   if(account){try{const saved=await saveReportToDrive(latestBlob,latestName);await markReportDriveSaved(localRecord.id,saved);driveMessage+=' Google Drive / Reports मध्येही सेव्ह झाला.';}catch(error){driveMessage+=' Drive Sync बाकी: '+error.message;}}
   else{driveMessage+=' Google Drive Sync साठी Report Library मधील Sync वापरा.';}
   download.textContent=driveMessage+' '+latestName+' · '+(latestBlob.size/1024).toFixed(1)+' KB';
   setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(e){latestBlob=null;root.querySelector('#previewReport').disabled=true;root.querySelector('#saveDriveReport').disabled=true;download.textContent='PDF तयार करता आला नाही: '+e.message;}
  finally{button.disabled=false;}
 };
 root.querySelector('#previewReport').onclick=async()=>{
  if(!latestBlob){download.textContent='आधी PDF तयार करा.';return;}
  const button=root.querySelector('#previewReport');button.disabled=true;download.textContent='PDF Preview तयार होत आहे…';
  const dialog=document.createElement('section');
  dialog.className='report-preview-backdrop';
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','ESSL PDF Preview');
  dialog.innerHTML='<div class="report-preview-panel"><header class="report-preview-header"><strong>'+escapeHtml(latestName)+'</strong><div><button type="button" class="ghost-btn" data-print-preview>PDF उघडा / Print</button><button type="button" class="ghost-btn" data-close-preview>बंद करा</button></div></header><div class="report-preview-pages" aria-label="PDF pages"></div></div>';
  const pages=dialog.querySelector('.report-preview-pages');
  dialog.querySelector('[data-close-preview]').onclick=()=>dialog.remove();
  dialog.querySelector('[data-print-preview]').onclick=()=>{const url=URL.createObjectURL(latestBlob);window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),120000);};
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.remove();});
  root.append(dialog);
  try{
   const data=await latestBlob.arrayBuffer();
   const pdf=await getDocument({data:new Uint8Array(data)}).promise;
   for(let pageNo=1;pageNo<=pdf.numPages;pageNo++){
    const page=await pdf.getPage(pageNo);
    const base=page.getViewport({scale:1});
    const width=Math.max(260,pages.clientWidth-20);
    const scale=Math.min(2.2,width/base.width);
    const viewport=page.getViewport({scale});
    const canvas=document.createElement('canvas');
    canvas.className='report-preview-page';
    canvas.width=Math.ceil(viewport.width*devicePixelRatio);
    canvas.height=Math.ceil(viewport.height*devicePixelRatio);
    canvas.style.width=Math.ceil(viewport.width)+'px';
    canvas.style.height=Math.ceil(viewport.height)+'px';
    pages.append(canvas);
    await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport,transform:devicePixelRatio!==1?[devicePixelRatio,0,0,devicePixelRatio,0,0]:null}).promise;
   }
   download.textContent='PDF Preview तयार: '+pdf.numPages+' पाने.';
  }catch(e){dialog.remove();download.textContent='PDF Preview अयशस्वी: '+(e?.message||e);}
  finally{button.disabled=false;}
 };
 root.querySelector('#saveDriveReport').onclick=async()=>{
  if(!latestBlob){download.textContent='आधी PDF तयार करा.';return;}
  const button=root.querySelector('#saveDriveReport');button.disabled=true;download.textContent='Google Drive Login तपासत आहे…';
  try{
   const account=currentGoogleUser()||await googleDriveLogin();
   download.textContent=account.email+' · Reports folder मध्ये PDF सेव्ह होत आहे…';
   const saved=await saveReportToDrive(latestBlob,latestName);
   if(latestLibraryId)await markReportDriveSaved(latestLibraryId,saved);
   download.textContent='Google Drive / Reports मध्ये सेव्ह झाले: '+(saved.name||latestName);
  }catch(e){download.textContent='Google Drive मध्ये सेव्ह करता आले नाही: '+e.message;}
  finally{button.disabled=false;}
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
