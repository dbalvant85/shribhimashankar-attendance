import {confirmDialog} from './dialogs.js';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {googleDriveLogin,uploadDriveBackup,restoreDriveBackup,enableAutomaticBackupListener,scheduleDriveBackup} from './cloud-backup.js';
const PREFIX='attendance.';
const allowed=['employees','daily','weeklyOff','holidays','leaves','special'];
const exportLocal=async()=>{
 const records={};
 allowed.forEach(k=>{const v=localStorage.getItem(PREFIX+k);if(v!==null)records[k]=JSON.parse(v);});
 const data={app:'Biometric Attendance',schema:1,createdAt:new Date().toISOString(),records};
 const json=JSON.stringify(data,null,2);
 const fileName='Biometric_Attendance_Backup_'+new Date().toISOString().slice(0,10)+'.json';
 if(window.Capacitor?.isNativePlatform?.()){
  const bytes=new TextEncoder().encode(json);
  let binary='';
  bytes.forEach(byte=>{binary+=String.fromCharCode(byte);});
  const base64=btoa(binary);
  const saved=await Filesystem.writeFile({
   path:'BiometricAttendance/'+fileName,
   data:base64,
   directory:Directory.Documents,
   recursive:true
  });
  try{
   const uri=saved.uri|| (await Filesystem.getUri({path:'BiometricAttendance/'+fileName,directory:Directory.Documents})).uri;
   await Share.share({
    title:'Biometric Attendance Local Backup',
    text:'Local Backup फाइल सेव्ह झाली आहे. हवी असल्यास Files अॅपमधून Downloads मध्ये कॉपी करा.',
    files:[uri],
    dialogTitle:'Backup फाइल सेव्ह / Share करा'
   });
  }catch(shareError){
   console.warn('Backup file saved; share sheet could not open:',shareError);
  }
  return {fileName,location:'Documents/BiometricAttendance',uri:saved.uri||''};
 }
 const blob=new Blob([json],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=fileName;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
 return {fileName,location:'Downloads'};
};
export function renderBackup(root){
 root.innerHTML='<div class="module-head"><div><span class="module-eyebrow">GOOGLE DRIVE</span><h2 class="module-title">Backup & Restore</h2><p class="module-sub">Google Login करून Attendance डेटा Drive मध्ये सुरक्षित ठेवा.</p></div></div><div class="backup-status" id="cloudStatus">Google Account जोडलेले नाही. Google Login करून Drive Backup सुरू करा.</div><section class="backup-card"><h3>1. Google Account</h3><p>Google Login केल्यानंतर या App साठी Drive मध्ये Backup फाईल तयार करण्याची परवानगी मागितली जाईल.</p><button class="primary-btn" id="googleLogin">Google Login / Connect Drive</button><span id="googleUser" class="inline-feedback"></span></section><section class="backup-card"><h3>2. Automatic Cloud Backup</h3><p>Login सक्रिय असताना कर्मचारी, उपस्थिती, Weekly Off, Holiday आणि Leave मधील बदल Drive वर आपोआप Backup होतील. Google Account ची Firebase Sign-In माहिती App मध्ये कायम ठेवली जाते. Drive Access Token कालबाह्य झाल्यास Google कडून पुन्हा Authorization लागू शकते.</p><button class="primary-btn" id="backupNow">आत्ताच Backup करा</button><span id="autoMsg" class="inline-feedback" role="status"></span></section><section class="backup-card"><h3>3. Restore from Google Drive</h3><p>Drive मधील शेवटचा Backup या मोबाईलवर Restore होईल. Restore करण्यापूर्वी सध्याचा डेटा स्थानिक Backup म्हणून Download करून ठेवा.</p><button class="primary-btn" id="restoreDrive">Google Drive Restore</button><label class="restore-confirm"><input type="checkbox" id="confirmDriveRestore"> सध्याचा डेटा बदलण्यास माझी संमती आहे.</label><span id="restoreDriveMsg" class="inline-feedback" role="status"></span></section><section class="backup-card"><h3>4. Local Backup</h3><p>Google Drive शिवाय स्वतंत्र JSON Backup फाईल Download किंवा Restore करा.</p><button class="ghost-btn" id="exportData">Download Local Backup</button><input id="backupFile" type="file" accept=".json,application/json"><label class="restore-confirm"><input type="checkbox" id="confirmRestore"> सध्याचा डेटा बदलण्यास माझी संमती आहे.</label><button class="primary-btn" id="restoreData">Restore Local Backup</button><span id="localMsg" class="inline-feedback" role="status"></span></section>';
 enableAutomaticBackupListener();
 const status=root.querySelector('#cloudStatus'),user=root.querySelector('#googleUser'),autoMsg=root.querySelector('#autoMsg');
 root.querySelector('#googleLogin').onclick=async()=>{const b=root.querySelector('#googleLogin');b.disabled=true;status.textContent='Google Login सुरू आहे…';try{const account=await googleDriveLogin();user.textContent='Connected: '+account.email;status.textContent='Google Drive Connected. Automatic Backup सक्रिय.';const result=await uploadDriveBackup();autoMsg.textContent='पहिला Cloud Backup पूर्ण: '+(result.name||'Biometric Attendance Backup');}catch(e){status.textContent='Google Drive जोडता आले नाही: '+e.message;}finally{b.disabled=false;}};
 root.querySelector('#backupNow').onclick=async()=>{const b=root.querySelector('#backupNow');b.disabled=true;autoMsg.textContent='Drive Backup होत आहे…';try{const f=await uploadDriveBackup();autoMsg.textContent='Backup यशस्वी: '+(f.name||'Biometric Attendance Backup');}catch(e){autoMsg.textContent=e.message;}finally{b.disabled=false;}};
 root.querySelector('#restoreDrive').onclick=async()=>{const b=root.querySelector('#restoreDrive'),msg=root.querySelector('#restoreDriveMsg');if(!root.querySelector('#confirmDriveRestore').checked){msg.textContent='Restore करण्यासाठी संमती द्या.';return;}const approved=await confirmDialog({title:'Google Drive Restore करायचे?',message:'Drive मधील Backup सध्याचा Attendance डेटा बदलून टाकेल. पुढे जायचे आहे का?',confirmText:'Restore करा',cancelText:'रद्द करा',tone:'danger',icon:'↻'});if(!approved)return;b.disabled=true;try{const date=await restoreDriveBackup();msg.textContent='Google Drive Restore पूर्ण. Backup तारीख: '+date+' · कृपया ॲप पुन्हा उघडा.';const e=JSON.parse(localStorage.getItem(PREFIX+'employees')||'[]');const total=document.querySelector('#totalEmployees');if(total)total.textContent=e.length;}catch(e){msg.textContent='Restore अयशस्वी: '+e.message;}finally{b.disabled=false;}};
 root.querySelector('#exportData').onclick=async()=>{const b=root.querySelector('#exportData'),msg=root.querySelector('#localMsg');b.disabled=true;msg.textContent='Local Backup फाइल तयार होत आहे…';try{const result=await exportLocal();msg.textContent='Local Backup सेव्ह झाला: '+result.fileName+' · '+result.location;}catch(e){msg.textContent='Local Backup सेव्ह अयशस्वी: '+(e?.message||e);}finally{b.disabled=false;}};
 root.querySelector('#restoreData').onclick=async()=>{const f=root.querySelector('#backupFile').files[0],msg=root.querySelector('#localMsg');if(!f){msg.textContent='Backup JSON फाइल निवडा.';return;}if(!root.querySelector('#confirmRestore').checked){msg.textContent='Restore करण्यासाठी संमती द्या.';return;}try{const data=JSON.parse(await f.text());if(data.app!=='Biometric Attendance'||data.schema!==1||!data.records||typeof data.records!=='object')throw Error('ही वैध Biometric Attendance Backup फाइल नाही.');allowed.forEach(k=>{if(Object.hasOwn(data.records,k))localStorage.setItem(PREFIX+k,JSON.stringify(data.records[k]));});msg.textContent='Local Restore पूर्ण. ॲप पुन्हा उघडा.';const e=JSON.parse(localStorage.getItem(PREFIX+'employees')||'[]');const total=document.querySelector('#totalEmployees');if(total)total.textContent=e.length;}catch(e){msg.textContent='Restore अयशस्वी: '+e.message;}};
 window.addEventListener('attendance:backup-complete',()=>{autoMsg.textContent='Automatic Drive Backup पूर्ण.';});
 window.addEventListener('attendance:backup-error',e=>{autoMsg.textContent='Automatic Backup थांबला: '+e.detail;});
}
