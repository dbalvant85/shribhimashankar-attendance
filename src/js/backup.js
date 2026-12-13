import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const PREFIX='attendance.';
const allowed=['employees','daily','weeklyOff','holidays','leaves','special'];
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(PREFIX+key)??JSON.stringify(fallback));}catch{return fallback;}};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function collectBackup(){
 const records={};allowed.forEach(key=>{const raw=localStorage.getItem(PREFIX+key);if(raw!==null)records[key]=JSON.parse(raw);});
 return {app:'Biometric Attendance',schema:1,createdAt:new Date().toISOString(),records};
}
function validateBackup(data){
 if(!data||data.app!=='Biometric Attendance'||data.schema!==1||!data.records||typeof data.records!=='object'||Array.isArray(data.records))throw new Error('ही वैध Biometric Attendance Backup फाइल नाही.');
 for(const key of allowed){if(Object.prototype.hasOwnProperty.call(data.records,key)){const value=data.records[key];if(!Array.isArray(value)&&(!value||typeof value!=='object'))throw new Error(key+' डेटा स्वरूप चुकीचे आहे.');}}
 if(!Array.isArray(data.records.employees||[]))throw new Error('Employee Master डेटा चुकीचा आहे.');
 return data;
}
function timestamp(){return new Date().toISOString().replace(/[:.]/g,'-').slice(0,19);}
export function renderBackup(root){
 root.innerHTML='<div class="backup-page"><div class="module-head"><div><span class="module-eyebrow">GOOGLE DRIVE · BACKUP & RESTORE</span><h2 class="module-title">Backup & Restore</h2><p class="module-sub">कर्मचारी, उपस्थिती, Weekly Off, सुट्ट्या आणि रजा यांचा सुरक्षित बॅकअप.</p></div><span class="module-count">LOCAL DATA</span></div>'+
 '<section class="backup-connection"><div class="backup-cloud-icon">☁</div><div><strong>Google Drive Connection</strong><p id="cloudStatus">Google Login / Drive Sync या आवृत्तीत सक्रिय नाही. खालील सुरक्षित Local Backup वापरा.</p></div><span class="backup-state-pending">Pending</span></section>'+
 '<div class="backup-metrics"><div><small>कर्मचारी</small><strong id="backupEmployees">0</strong></div><div><small>Attendance दिवस</small><strong id="backupDays">0</strong></div><div><small>Setup Records</small><strong id="backupSetup">0</strong></div></div>'+
 '<section class="backup-card backup-card-download"><div class="backup-card-title"><span>1</span><div><h3>Backup Now</h3><p>सध्याचा संपूर्ण डेटा JSON फाइलमध्ये जतन करा.</p></div></div><button class="backup-action backup-primary" id="exportData">☁  Backup Now</button><div id="exportMsg" class="inline-feedback" role="status"></div></section>'+
 '<section class="backup-card backup-card-restore"><div class="backup-card-title"><span>2</span><div><h3>Restore Data</h3><p>पूर्वी जतन केलेल्या Backup मधून डेटा परत आणा.</p></div></div><label class="backup-file-label">Backup JSON फाइल निवडा<input id="backupFile" type="file" accept=".json,application/json"></label><div class="backup-restore-warning">Restore केल्यावर निवडलेल्या Backup मधील उपलब्ध डेटा सध्याच्या नोंदींवर लागू होईल.</div><label class="restore-confirm"><input type="checkbox" id="confirmRestore"> सध्याचा डेटा बदलण्यास माझी संमती आहे.</label><button class="backup-action backup-restore-btn" id="restoreData">↻  Restore Data</button><div id="restoreMsg" class="inline-feedback" role="status"></div></section>'+
 '<p class="backup-footnote">टीप: Google Drive Automatic Backup आणि Google Login प्रत्यक्ष जोडणी व चाचणी पूर्ण झाल्यावरच Active दाखवले जातील.</p></div>';
 const employees=read('employees',[]),daily=read('daily',{}),weekly=read('weeklyOff',[]),holidays=read('holidays',[]),leaves=read('leaves',[]);
 root.querySelector('#backupEmployees').textContent=employees.length;
 root.querySelector('#backupDays').textContent=Object.keys(daily||{}).length;
 root.querySelector('#backupSetup').textContent=weekly.length+holidays.length+leaves.length;
 root.querySelector('#exportData').onclick=async()=>{
  const msg=root.querySelector('#exportMsg');msg.textContent='Backup तयार होत आहे…';
  try{
   const data=collectBackup(),json=JSON.stringify(data,null,2),filename='Biometric_Attendance_Backup_'+timestamp()+'.json';
   if(Capacitor.isNativePlatform()){
    const base64=btoa(unescape(encodeURIComponent(json)));
    const saved=await Filesystem.writeFile({path:'Download/'+filename,data:base64,directory:Directory.ExternalStorage,recursive:true});
    msg.textContent='Backup Download फोल्डरमध्ये सेव्ह झाला.';
    try{await Share.share({title:'Biometric Attendance Backup',text:filename,url:saved.uri,dialogTitle:'Backup Share / Save'});}catch{}
   }else{
    const blob=new Blob([json],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);msg.textContent='Backup फाइल Downloads मध्ये सेव्ह झाली.';
   }
  }catch(error){msg.textContent='Backup अयशस्वी: '+(error?.message||error);}
 };
 root.querySelector('#restoreData').onclick=async()=>{
  const file=root.querySelector('#backupFile').files[0],msg=root.querySelector('#restoreMsg');
  if(!file){msg.textContent='Backup JSON फाइल निवडा.';return;}
  if(!root.querySelector('#confirmRestore').checked){msg.textContent='Restore करण्यासाठी संमती द्या.';return;}
  try{
   const data=validateBackup(JSON.parse(await file.text()));
   const previous={};allowed.forEach(key=>{previous[key]=localStorage.getItem(PREFIX+key);});
   try{for(const key of allowed){if(Object.prototype.hasOwnProperty.call(data.records,key))localStorage.setItem(PREFIX+key,JSON.stringify(data.records[key]));}}
   catch(error){allowed.forEach(key=>{if(previous[key]===null)localStorage.removeItem(PREFIX+key);else localStorage.setItem(PREFIX+key,previous[key]);});throw error;}
   msg.textContent='Restore पूर्ण झाले. डेटा पडताळण्यासाठी ॲप पुन्हा उघडा.';
   root.querySelector('#backupEmployees').textContent=(data.records.employees||employees).length;
  }catch(error){msg.textContent='Restore अयशस्वी: '+(error?.message||error);}
 };
}
