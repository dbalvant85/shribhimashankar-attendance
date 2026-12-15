import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
const DB='biometric-attendance-archive', STORE='reports';
function openDb(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'id'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function allReports(){const db=await openDb();return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>resolve((r.result||[]).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))));r.onerror=()=>reject(r.error);});}
export async function saveReportArchive(blob,name){if(!(blob instanceof Blob)||blob.type!=='application/pdf')throw new Error('वैध PDF फाइल उपलब्ध नाही.');const db=await openDb();const item={id:crypto.randomUUID(),name,createdAt:new Date().toISOString(),blob,size:blob.size};return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(item);tx.oncomplete=()=>resolve(item);tx.onerror=()=>reject(tx.error||new Error('PDF जतन करता आला नाही.'));tx.onabort=()=>reject(tx.error||new Error('PDF जतन प्रक्रिया रद्द झाली.'));});}
function formatDate(v){return new Date(v).toLocaleDateString('en-IN',{day:'2-digit',month:'2-digit',year:'numeric'});}
function blobToBase64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(reader.error||new Error('PDF वाचता आला नाही.'));reader.readAsDataURL(blob);});}
async function downloadPdf(blob,name){if(Capacitor.isNativePlatform()){const base64=await blobToBase64(blob);const safeName=name.replace(/[\\/:*?"<>|]/g,'_');try{await Filesystem.writeFile({path:'Download/'+safeName,data:base64,directory:Directory.ExternalStorage,recursive:true});return 'downloads';}catch(externalError){try{await Filesystem.writeFile({path:'Biometric Attendance/'+safeName,data:base64,directory:Directory.Documents,recursive:true});return 'documents';}catch(documentsError){throw new Error('Download फोल्डरमध्ये PDF सेव्ह करता आला नाही: '+(documentsError?.message||externalError?.message||'Storage access उपलब्ध नाही.'));}}}const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.style.display='none';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return 'downloaded';}
async function showPdf(blob,name){const overlay=document.createElement('section');overlay.className='report-preview-backdrop archive-preview-backdrop';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.innerHTML='<div class="report-preview-panel"><header class="report-preview-header"><strong></strong><div><button type="button" class="archive-download-main" data-download>Download</button><button type="button" class="ghost-btn" data-close>बंद करा</button></div></header><div class="report-preview-pages"><p class="inline-feedback">PDF Preview तयार होत आहे…</p></div></div>';overlay.querySelector('strong').textContent=name;const pages=overlay.querySelector('.report-preview-pages');overlay.querySelector('[data-close]').onclick=()=>overlay.remove();overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();});overlay.querySelector('[data-download]').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await downloadPdf(blob,name);b.textContent='Download सेव्ह झाले';}catch(err){b.textContent='पुन्हा प्रयत्न करा';pages.insertAdjacentHTML('afterbegin','<p class="archive-error"></p>');pages.querySelector('.archive-error').textContent='PDF डाउनलोड करता आला नाही: '+(err?.message||err);}finally{b.disabled=false;}};document.body.append(overlay);try{const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await blob.arrayBuffer())}).promise;pages.innerHTML='';for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n);const base=page.getViewport({scale:1});const scale=Math.min(2,Math.max(260,(pages.clientWidth||window.innerWidth)-30)/base.width);const viewport=page.getViewport({scale});const canvas=document.createElement('canvas');canvas.className='report-preview-page';canvas.width=Math.ceil(viewport.width*devicePixelRatio);canvas.height=Math.ceil(viewport.height*devicePixelRatio);canvas.style.width=Math.ceil(viewport.width)+'px';canvas.style.height=Math.ceil(viewport.height)+'px';pages.append(canvas);await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport,transform:devicePixelRatio!==1?[devicePixelRatio,0,0,devicePixelRatio,0,0]:null}).promise;}}catch(err){pages.textContent='PDF Preview अयशस्वी: '+(err?.message||err);}}
function reportPeriod(item){
 const name=String(item.name||'');
 const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const match=name.match(/\\b(January|February|March|April|May|June|July|August|September|October|November|December)\\s+(20\\d{2})\\b/i);
 if(match)return {month:String(months.findIndex(m=>m.toLowerCase()===match[1].toLowerCase())+1),year:match[2]};
 const d=new Date(item.createdAt);
 return {month:String(d.getMonth()+1),year:String(d.getFullYear())};
}
async function renderArchive(root,historyOnly=false){
 const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
 root.innerHTML='<div class="module-head"><div><span class="module-eyebrow">PDF DOCUMENT ARCHIVE</span><h2 class="module-title">'+'Reports Archive'+'</h2><p class="module-sub">या डिव्हाइसवर तयार केलेले ESSL Monthly PDF Reports.</p></div></div><div class="archive-toolbar"><select id="archiveMonth" aria-label="महिना निवडा"><option value="">सर्व महिने</option>'+months.map((m,i)=>'<option value="'+(i+1)+'">'+m+'</option>').join('')+'</select><select id="archiveYear" aria-label="वर्ष निवडा"><option value="">सर्व वर्ष</option></select></div><div id="archiveList" class="archive-list" aria-live="polite">रिपोर्ट लोड होत आहेत…</div>';
 const list=root.querySelector('#archiveList'),month=root.querySelector('#archiveMonth'),year=root.querySelector('#archiveYear');
 let items=[];
 try{items=await allReports();}catch(e){list.textContent='Report Library उघडता आली नाही: '+e.message;return;}
 const periods=new Map(items.map(item=>[item.id,reportPeriod(item)]));
 [...new Set([...periods.values()].map(p=>p.year))].sort((a,b)=>Number(b)-Number(a)).forEach(y=>year.add(new Option(y,y)));
 const draw=()=>{
  const m=month.value,y=year.value;
  const filtered=items.filter(item=>{const p=periods.get(item.id);return (!m||p.month===m)&&(!y||p.year===y);});
  list.innerHTML='';
  if(!filtered.length){list.innerHTML='<div class="archive-empty">या महिन्यासाठी जतन केलेले PDF Reports उपलब्ध नाहीत.</div>';return;}
  filtered.forEach(item=>{
   const row=document.createElement('article');row.className='archive-item';
   const info=document.createElement('div');info.className='archive-info';
   const title=document.createElement('strong');title.textContent=item.name;
   const meta=document.createElement('small');meta.textContent=formatDate(item.createdAt)+' · '+((item.size||item.blob?.size||0)/1024).toFixed(1)+' KB';
   info.append(title,meta);
   const actions=document.createElement('div');actions.className='archive-actions';
   const view=document.createElement('button');view.className='archive-view';view.textContent='PDF पहा';view.onclick=()=>showPdf(item.blob,item.name);
   const download=document.createElement('button');download.className='archive-share';download.textContent='Download';
   download.onclick=async()=>{download.disabled=true;try{await downloadPdf(item.blob,item.name);download.textContent=Capacitor.isNativePlatform()?'Download फोल्डरमध्ये सेव्ह':'Downloaded';}catch(err){download.textContent='पुन्हा प्रयत्न';const message=document.createElement('small');message.className='archive-error';message.textContent='Download अयशस्वी: '+(err?.message||err);row.append(message);}finally{download.disabled=false;}};
   actions.append(view,download);row.append(info,actions);list.append(row);
  });
 };
 month.addEventListener('change',draw);year.addEventListener('change',draw);draw();
}
export const renderReportLibrary=root=>renderArchive(root,false);
// Backward-compatible route alias: both legacy entry points now open the same archive.
export const renderReportsHistory=root=>renderArchive(root,false);
