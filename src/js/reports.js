const DB_NAME='biometric-attendance-reports';
const DB_VERSION=1;
const STORE='pdfs';
let dbPromise;
function openReportDb(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE)){const store=db.createObjectStore(STORE,{keyPath:'id'});store.createIndex('createdAt','createdAt');store.createIndex('monthYear','monthYear');}};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error('Reports storage उघडता आले नाही.'));
 });
 return dbPromise;
}
async function withStore(mode,work){
 const db=await openReportDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);
  let result;
  try{result=work(store);}catch(e){reject(e);return;}
  tx.oncomplete=()=>resolve(result?.result??result);
  tx.onerror=()=>reject(tx.error||new Error('Reports storage error'));
  tx.onabort=()=>reject(tx.error||new Error('Reports storage transaction रद्द झाली.'));
 });
}
/** Save an already-generated PDF Blob. The ESSL PDF generator should call this only after PDF validation. */
export async function saveReportPdf(blob,metadata={}){
 if(!(blob instanceof Blob)||blob.type!=='application/pdf')throw new Error('वैध PDF फाइल आवश्यक आहे.');
 const id=metadata.id||('report-'+Date.now()+'-'+Math.random().toString(36).slice(2,8));
 const month=String(metadata.month||'').trim(),year=String(metadata.year||'').trim();
 const record={id,name:metadata.name||`ESSL Report ${month} ${year}`.trim(),month,year,monthYear:`${year}-${month}`,company:metadata.company||'All Companies',createdAt:new Date().toISOString(),size:blob.size,mimeType:'application/pdf',blob,driveFileId:null,driveStatus:'pending'};
 await withStore('readwrite',s=>s.put(record));
 window.dispatchEvent(new CustomEvent('reports:changed'));
 return {id,...metadata,driveStatus:'pending'};
}
async function getReports(){return (await withStore('readonly',s=>s.getAll()))||[];}
async function deleteReport(id){await withStore('readwrite',s=>s.delete(id));window.dispatchEvent(new CustomEvent('reports:changed'));}
function dateLabel(value){try{return new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));}catch{return value;}}
function safeName(value){return String(value||'ESSL_Report').replace(/[^a-z0-9._-]+/gi,'_').replace(/^_+|_+$/g,'');}
function downloadRecord(record){const url=URL.createObjectURL(record.blob),a=document.createElement('a');a.href=url;a.download=safeName(record.name)+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function previewRecord(record){const url=URL.createObjectURL(record.blob),w=window.open(url,'_blank');if(!w){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.click();}setTimeout(()=>URL.revokeObjectURL(url),60000);}
async function shareRecord(record){
 const file=new File([record.blob],safeName(record.name)+'.pdf',{type:'application/pdf'});
 if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){await navigator.share({title:record.name,files:[file]});return;}
 downloadRecord(record);
}
export function renderReports(root){
 root.innerHTML=`<div class="module-head"><div><span class="module-eyebrow">REPORT LIBRARY</span><h2 class="module-title">Reports</h2><p class="module-sub">तयार केलेले PDF रिपोर्ट येथे सुरक्षित राहतील.</p></div><span class="module-count" id="reportCount">0 Reports</span></div>
 <div class="reports-toolbar"><label>महिना<select id="reportMonth"><option value="">सर्व महिने</option>${Array.from({length:12},(_,i)=>`<option value="${i+1}">${new Intl.DateTimeFormat('en',{month:'long'}).format(new Date(2020,i,1))}</option>`).join('')}</select></label><label>वर्ष<input id="reportYear" type="number" inputmode="numeric" placeholder="उदा. 2026"></label><label>कंपनी<input id="reportCompany" type="search" placeholder="कंपनी शोधा"></label></div>
 <div class="reports-cloud-note"><b>Google Drive Backup</b><span id="reportCloudStatus">Drive खाते जोडणी व PDF Export जोडणी पुढील टप्प्यात पूर्ण करायची आहे. सध्या या विभागात जतन केलेले PDF या डिव्हाइसवर सुरक्षित राहतील.</span></div>
 <div id="reportsList" class="reports-list"><div class="reports-empty">जतन केलेले रिपोर्ट अजून उपलब्ध नाहीत.</div></div>`;
 const list=root.querySelector('#reportsList'),count=root.querySelector('#reportCount');
 async function refresh(){
  try{
   const all=(await getReports()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
   const month=root.querySelector('#reportMonth').value,year=root.querySelector('#reportYear').value.trim(),company=root.querySelector('#reportCompany').value.trim().toLowerCase();
   const filtered=all.filter(r=>(!month||String(Number(r.month))===String(Number(month)))&&(!year||String(r.year)===year)&&(!company||String(r.company).toLowerCase().includes(company)));
   count.textContent=filtered.length+' Reports';
   if(!filtered.length){list.innerHTML='<div class="reports-empty">या फिल्टरसाठी रिपोर्ट सापडले नाहीत.</div>';return;}
   list.innerHTML=filtered.map(r=>`<article class="report-entry" data-id="${r.id}"><div class="report-file-icon">PDF</div><div class="report-entry-info"><strong>${escapeHtml(r.name)}</strong><small>${escapeHtml(r.company)} • ${escapeHtml(r.month)} ${escapeHtml(r.year)}</small><small>${dateLabel(r.createdAt)} • ${(r.size/1024).toFixed(0)} KB</small><span class="report-sync-state">${r.driveFileId?'Drive Backup पूर्ण':'Drive Backup बाकी'}</span></div><div class="report-entry-actions"><button class="small-action" data-action="open">पहा</button><button class="small-action" data-action="download">Download</button><button class="small-action" data-action="share">Share</button><button class="small-action delete-employee" data-action="delete">Delete</button></div></article>`).join('');
   list.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',async()=>{
    const record=filtered.find(r=>r.id===btn.closest('[data-id]').dataset.id);if(!record)return;
    try{if(btn.dataset.action==='open')previewRecord(record);if(btn.dataset.action==='download')downloadRecord(record);if(btn.dataset.action==='share')await shareRecord(record);if(btn.dataset.action==='delete'){if(confirm('हा PDF रिपोर्ट कायमचा delete करायचा?')){await deleteReport(record.id);await refresh();}}}catch(e){alert('क्रिया पूर्ण झाली नाही: '+e.message);}
   }));
  }catch(e){list.innerHTML='<div class="reports-empty">Reports उघडता आले नाहीत: '+escapeHtml(e.message)+'</div>';}
 }
 function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 ['reportMonth','reportYear','reportCompany'].forEach(id=>root.querySelector('#'+id).addEventListener('input',refresh));
 window.addEventListener('reports:changed',refresh);
 refresh();
}
