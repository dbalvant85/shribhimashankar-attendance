import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { googleDriveLogin, saveReportToDrive, currentGoogleUser, listDriveReports, downloadDriveReport } from './cloud-backup.js';

const DB_NAME='BiometricAttendanceReportLibrary',STORE='reports',DB_VERSION=1;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const openDb=()=>new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE)){const store=db.createObjectStore(STORE,{keyPath:'id'});store.createIndex('generatedAt','generatedAt');store.createIndex('monthKey','monthKey');}};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
const request=(mode,action)=>openDb().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);let req;try{req=action(store);}catch(e){reject(e);return;}req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onerror=()=>{db.close();reject(tx.error);};}));
export const listLocalReports=()=>request('readonly',s=>s.getAll()).then(rows=>rows.sort((a,b)=>b.generatedAt.localeCompare(a.generatedAt)));
export const getLocalReport=id=>request('readonly',s=>s.get(id));
export const deleteLocalReport=id=>request('readwrite',s=>s.delete(id));
export async function saveLocalReport(blob,meta){
 if(!(blob instanceof Blob)||blob.type!=='application/pdf')throw new Error('वैध PDF उपलब्ध नाही.');
 const rows=await listLocalReports(),same=rows.filter(r=>r.monthKey===meta.monthKey&&r.companyKey===meta.companyKey);
 const version=same.reduce((n,r)=>Math.max(n,Number(r.version)||1),0)+1;
 const base=meta.baseName.replace(/\.pdf$/i,'');
 const fileName=base+' v'+version+'.pdf';
 const id=(globalThis.crypto?.randomUUID?.()||('r'+Date.now()+'-'+Math.random().toString(36).slice(2)));
 const record={id,fileName,baseName:meta.baseName,monthKey:meta.monthKey,monthLabel:meta.monthLabel,companyKey:meta.companyKey,companyLabel:meta.companyLabel,version,generatedAt:new Date().toISOString(),size:blob.size,mimeType:'application/pdf',blob,driveStatus:'pending',driveFileId:''};
 await request('readwrite',s=>s.add(record));return record;
}
export async function markReportDriveSaved(id,drive){
 const row=await getLocalReport(id);if(!row)return;
 row.driveStatus='saved';row.driveFileId=drive?.id||'';row.driveSavedAt=new Date().toISOString();
 await request('readwrite',s=>s.put(row));
}
async function importDriveArchive(){
 const remote=await listDriveReports(),local=await listLocalReports(),known=new Set(local.map(r=>r.driveFileId).filter(Boolean));let imported=0;
 const monthNames=['january','february','march','april','may','june','july','august','september','october','november','december'];
 for(const file of remote){
  if(known.has(file.id))continue;
  const match=file.name.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\\s+(20\\d{2})/i);
  const monthIndex=match?monthNames.indexOf(match[1].toLowerCase()): -1,year=match?match[2]:'0000';
  const monthKey=monthIndex>=0?year+'-'+String(monthIndex+1).padStart(2,'0'):'0000-00';
  const versionMatch=file.name.match(/\\bv(\\d+)\\.pdf$/i);
  const blob=await downloadDriveReport(file.id);
  if(blob.type!=='application/pdf')continue;
  const id='drive-'+file.id;
  await request('readwrite',store=>store.add({id,fileName:file.name,baseName:file.name,monthKey,monthLabel:match?match[1]+' '+year:'Google Drive Archive',companyKey:'drive-archive',companyLabel:'Google Drive Archive',version:versionMatch?Number(versionMatch[1]):1,generatedAt:file.modifiedTime||new Date().toISOString(),size:Number(file.size)||blob.size,mimeType:'application/pdf',blob,driveStatus:'saved',driveFileId:file.id,driveSavedAt:file.modifiedTime||''}));
  known.add(file.id);imported++;
 }
 return imported;
}
export async function syncPendingReports(onProgress=()=>{}){
 const pendingBefore=(await listLocalReports()).filter(r=>r.driveStatus!=='saved');
 let account=currentGoogleUser();if(!account&&(pendingBefore.length||true))account=await googleDriveLogin();
 const imported=await importDriveArchive();
 const rows=(await listLocalReports()).filter(r=>r.driveStatus!=='saved');
 let done=0;
 for(const row of rows){onProgress(row,done,rows.length);const saved=await saveReportToDrive(row.blob,row.fileName);await markReportDriveSaved(row.id,saved);done++;}
 return {email:account.email,count:done,imported};
}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
export function renderReportLibrary(root){
 root.innerHTML='<div class="module-head"><div><span class="module-eyebrow">DOCUMENT ARCHIVE</span><h2 class="module-title">Report Library</h2><p class="module-sub">तयार झालेले सर्व Monthly PDF Reports एकाच ठिकाणी.</p></div><span class="module-count" id="libraryCount">0 Reports</span></div><div class="report-library-toolbar"><input id="librarySearch" type="search" placeholder="महिना / कंपनी / Report शोधा"><select id="libraryYear"><option value="all">सर्व वर्षे</option></select><button class="primary-btn" id="syncLibrary">Google Drive Sync करा</button></div><div class="notice">Local Copy या App मध्ये सुरक्षित राहते. Drive Sync बाकी असलेले Reports इंटरनेट आणि Google Login उपलब्ध झाल्यावर Sync करा.</div><div id="libraryStatus" class="inline-feedback" aria-live="polite"></div><div id="libraryList" class="report-library-list"></div>';
 const list=root.querySelector('#libraryList'),status=root.querySelector('#libraryStatus'),search=root.querySelector('#librarySearch'),year=root.querySelector('#libraryYear');
 let rows=[];
 const render=()=>{
  const q=search.value.trim().toLowerCase(),y=year.value;
  const filtered=rows.filter(r=>(y==='all'||r.monthKey.startsWith(y))&&(!q||[r.fileName,r.monthLabel,r.companyLabel].join(' ').toLowerCase().includes(q)));
  root.querySelector('#libraryCount').textContent=rows.length+' Reports';
  list.innerHTML=filtered.length?filtered.map(r=>'<article class="report-library-card" data-report-id="'+esc(r.id)+'"><div class="report-library-icon">PDF</div><div class="report-library-info"><strong>'+esc(r.monthLabel)+' · '+esc(r.companyLabel)+'</strong><span>'+esc(r.fileName)+'</span><small>Version '+r.version+' · '+(r.size/1024).toFixed(1)+' KB · '+new Date(r.generatedAt).toLocaleString('en-IN')+'</small><em class="'+(r.driveStatus==='saved'?'is-synced':'is-pending')+'">'+(r.driveStatus==='saved'?'Google Drive मध्ये सेव्ह':'Drive Sync बाकी')+'</em></div><div class="report-library-actions"><button data-open="'+esc(r.id)+'">Preview</button><button data-download="'+esc(r.id)+'">Download</button><button data-share="'+esc(r.id)+'">Share</button><button class="danger" data-delete="'+esc(r.id)+'">Delete</button></div></article>').join(''):'<div class="empty-state"><b>Report उपलब्ध नाही.</b><p>Monthly Reports मधून PDF तयार केल्यावर तो येथे आपोआप सेव्ह होईल.</p></div>';
 };
 const refresh=async()=>{try{rows=await listLocalReports();const years=[...new Set(rows.map(r=>r.monthKey.slice(0,4)))].sort().reverse();year.innerHTML='<option value="all">सर्व वर्षे</option>'+years.map(y=>'<option value="'+y+'">'+y+'</option>').join('');render();}catch(e){status.textContent='Local Report Library उघडता आली नाही: '+e.message;}};
 search.oninput=render;year.onchange=render;
 list.onclick=async event=>{
  const btn=event.target.closest('button');if(!btn)return;const id=btn.dataset.open||btn.dataset.download||btn.dataset.share||btn.dataset.delete;if(!id)return;
  const row=rows.find(r=>r.id===id);if(!row)return;
  try{
   if(btn.dataset.open){const url=URL.createObjectURL(row.blob);const win=window.open(url,'_blank');if(!win)status.textContent='Popup Block झाला. Download वापरा.';setTimeout(()=>URL.revokeObjectURL(url),120000);}
   if(btn.dataset.download)downloadBlob(row.blob,row.fileName);
   if(btn.dataset.share){
    if(Capacitor.isNativePlatform()){const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(row.blob);});const saved=await Filesystem.writeFile({path:row.fileName,data:base64,directory:Directory.Cache});await Share.share({title:row.fileName,text:row.fileName,files:[saved.uri],dialogTitle:'PDF Share करा'});}
    else{const file=new File([row.blob],row.fileName,{type:'application/pdf'});if(navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({files:[file],title:row.fileName});else downloadBlob(row.blob,row.fileName);}
   }
   if(btn.dataset.delete){if(!confirm('हा Report App Library मधून Delete करायचा आहे? Google Drive मधील प्रत तशीच राहील.'))return;await deleteLocalReport(id);await refresh();status.textContent='Local Report Delete केला. Google Drive वरील प्रत सुरक्षित आहे.';}
  }catch(e){status.textContent='क्रिया पूर्ण झाली नाही: '+(e?.message||e);}
 };
 root.querySelector('#syncLibrary').onclick=async()=>{
  const b=root.querySelector('#syncLibrary');b.disabled=true;status.textContent='Google Login / Drive Sync सुरू आहे…';
  try{const result=await syncPendingReports((r,done,total)=>{status.textContent='Sync: '+r.fileName+' ('+(done+1)+'/'+total+')';});status.textContent=result.imported+' जुने Reports Import झाले; '+result.count+' नवीन Reports Drive मध्ये Sync झाले. Account: '+result.email;await refresh();}
  catch(e){status.textContent='Drive Sync अयशस्वी: '+e.message;}
  finally{b.disabled=false;}
 };
 refresh();
}
