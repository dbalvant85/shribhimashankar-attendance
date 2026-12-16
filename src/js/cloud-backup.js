import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, signInWithCredential, setPersistence, browserLocalPersistence, onAuthStateChanged } from 'firebase/auth';
import { isAppsScriptBackupConfigured, appsScriptBackup, appsScriptRestore, appsScriptStatus } from './apps-script-backup.js';
import { SocialLogin } from '@capgo/capacitor-social-login';
import { mergeBackupRecords } from './backup-merge.js';

const KEYS=['employees','daily','weeklyOff','holidays','leaves','special'];
const FILE_NAME='Biometric_Attendance_AutoBackup.json';
let accessToken=null,expiresAt=0,backupTimer=null,authUser=null,backupReady=false;
let appInstance=null,auth=null,autoListenerEnabled=false,socialLoginReady=false,initialSyncPromise=null,retryTimer=null;\nconst PENDING_BACKUP_KEY='attendance.backup.pending';\nconst RETRY_BASE_MS=15000,RETRY_MAX_MS=6*60*60*1000;\nfunction readPendingBackup(){try{return JSON.parse(localStorage.getItem(PENDING_BACKUP_KEY)||'null');}catch{return null;}}\nfunction markBackupPending(error=''){const old=readPendingBackup()||{};const pending={queuedAt:old.queuedAt||new Date().toISOString(),attempts:Number(old.attempts)||0,lastError:String(error||old.lastError||''),nextAttemptAt:old.nextAttemptAt||0};localStorage.setItem(PENDING_BACKUP_KEY,JSON.stringify(pending));window.dispatchEvent(new CustomEvent('attendance:backup-pending',{detail:pending}));return pending;}\nfunction clearPendingBackup(){localStorage.removeItem(PENDING_BACKUP_KEY);clearTimeout(retryTimer);retryTimer=null;window.dispatchEvent(new CustomEvent('attendance:backup-queue-cleared'));}\nfunction schedulePendingRetry(pending){clearTimeout(retryTimer);if(!pending||!backupReady||!navigator.onLine)return;const wait=Math.max(1000,(Number(pending.nextAttemptAt)||0)-Date.now());retryTimer=setTimeout(()=>flushPendingBackup(),wait);}\nasync function flushPendingBackup(){const pending=readPendingBackup();if(!pending||!backupReady||!navigator.onLine)return false;const a=getAuthInstance(),user=a.currentUser;if(!user)return false;if(Number(pending.nextAttemptAt)>Date.now()){schedulePendingRetry(pending);return false;}try{await uploadDriveBackup();clearPendingBackup();return true;}catch(error){const attempts=(Number(pending.attempts)||0)+1,delay=Math.min(RETRY_MAX_MS,RETRY_BASE_MS*Math.pow(2,Math.min(attempts-1,10)));const updated={...pending,attempts,lastError:String(error?.message||error),nextAttemptAt:Date.now()+delay};localStorage.setItem(PENDING_BACKUP_KEY,JSON.stringify(updated));window.dispatchEvent(new CustomEvent('attendance:backup-error',{detail:updated.lastError}));window.dispatchEvent(new CustomEvent('attendance:backup-pending',{detail:updated}));schedulePendingRetry(updated);return false;}}
const GOOGLE_WEB_CLIENT_ID='657485413568-2i648c1vht6a2dkvkjnrtsallvumr162.apps.googleusercontent.com';
// Drive access is performed by the owner-authorized Apps Script backend; the app only needs Firebase Google sign-in.
const DEFAULT_FIREBASE_CONFIG={"apiKey":"AIzaSyDwJXyhlP0crdGh_LPeC9TVYYwWmh2hmdM","authDomain":"biometric-attendance-4e8b2.firebaseapp.com","projectId":"biometric-attendance-4e8b2","storageBucket":"biometric-attendance-4e8b2.firebasestorage.app","messagingSenderId":"657485413568","appId":"1:657485413568:web:481465f87caa678b400125","measurementId":"G-CVR7JLW5DD"};
const config=()=>DEFAULT_FIREBASE_CONFIG;
function getAuthInstance(){const c=config();appInstance=getApps().length?getApps()[0]:initializeApp(c);auth=getAuth(appInstance);return auth;}
async function persistFirebaseSession(instance){try{await setPersistence(instance,browserLocalPersistence);}catch(error){console.warn('Firebase local persistence could not be enabled:',error);}}
export async function googleDriveLogin(){
 if(window.Capacitor?.isNativePlatform?.()){
  const a=getAuthInstance();
  await persistFirebaseSession(a);
  if(!socialLoginReady){
   await SocialLogin.initialize({google:{webClientId:GOOGLE_WEB_CLIENT_ID,mode:'online'}});
   socialLoginReady=true;
  }
  const login=await SocialLogin.login({provider:'google',options:{}});
  const result=login?.result||{};
  if(!result.idToken)throw new Error('Google Sign-In ID Token मिळाला नाही. Android OAuth Client मधील Package Name आणि SHA-1 तपासा.');
  const credential=GoogleAuthProvider.credential(result.idToken);
  const firebaseResult=await signInWithCredential(a,credential);
  accessToken=null;expiresAt=0;authUser=firebaseResult.user;
  return {name:authUser.displayName||authUser.email,email:authUser.email};
 }
 if(location.protocol!=='https:'&&location.hostname!=='localhost')throw new Error('Google Login साठी HTTPS आवश्यक आहे.');
 const a=getAuthInstance();await persistFirebaseSession(a);const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
 const result=await signInWithPopup(a,provider),credential=GoogleAuthProvider.credentialFromResult(result);
 accessToken=null;expiresAt=0;authUser=result.user;
 return {name:result.user.displayName||result.user.email,email:result.user.email};
}
function token(){if(!accessToken||Date.now()>expiresAt)throw new Error('Google Session कालबाह्य झाली. कृपया पुन्हा Google Login करा.');return accessToken;}
function makeBackup(){const records={};for(const key of KEYS){const raw=localStorage.getItem('attendance.'+key);if(raw!==null)records[key]=JSON.parse(raw);}return {app:'Biometric Attendance',schema:1,createdAt:new Date().toISOString(),records};}
async function driveFile(){
 const t=token(),q=encodeURIComponent("name='"+FILE_NAME+"' and trashed=false");
 const response=await fetch('https://www.googleapis.com/drive/v3/files?q='+q+'&fields=files(id,name,modifiedTime)&spaces=drive',{headers:{Authorization:'Bearer '+t}});
 if(!response.ok){let detail='';try{const e=await response.json();detail=e.error?.message||e.error?.errors?.[0]?.reason||'';}catch{}throw new Error('Drive file शोधता आली नाही ('+response.status+'): '+(detail||'OAuth Drive Permission तपासा.'));}
 const data=await response.json();return data.files?.[0]||null;
}
function recordSuccessfulBackup(result){
 localStorage.setItem('attendance.backup.lastSuccessAt',new Date().toISOString());
 window.dispatchEvent(new CustomEvent('attendance:backup-complete',{detail:{at:localStorage.getItem('attendance.backup.lastSuccessAt')}}));
 return result;
}
export function googleBackupStatus(){
 const user=auth?.currentUser||authUser;
 return {connected:!!user,email:user?.email||'',lastSuccessAt:localStorage.getItem('attendance.backup.lastSuccessAt')||''};
}
export async function uploadDriveBackup(){
 if(isAppsScriptBackupConfigured()){const a=getAuthInstance(),user=a.currentUser;if(!user)throw new Error('Firebase Login सक्रिय नाही. Google Login करा.');return recordSuccessfulBackup(await appsScriptBackup(await user.getIdToken()));}
 const t=token(),file=await driveFile(),metadata={name:FILE_NAME,mimeType:'application/json',appProperties:{app:'biometric-attendance',kind:'automatic-backup'}};
 const boundary='biometric_attendance_boundary';
 const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(makeBackup())+'\r\n--'+boundary+'--';
 const url=file?'https://www.googleapis.com/upload/drive/v3/files/'+file.id+'?uploadType=multipart':'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
 const response=await fetch(url,{method:file?'PATCH':'POST',headers:{Authorization:'Bearer '+t,'Content-Type':'multipart/related; boundary='+boundary},body});
 if(!response.ok)throw new Error('Google Drive Backup अयशस्वी ('+response.status+').');
 return recordSuccessfulBackup(await response.json());
}
function applyRestoredRecords(data,mode){
 if(data.app!=='Biometric Attendance'||data.schema!==1||!data.records||typeof data.records!=='object'||Array.isArray(data.records))throw new Error('Backup फाईल वैध नाही.');
 const current={};for(const key of KEYS){const raw=localStorage.getItem('attendance.'+key);if(raw!==null){try{current[key]=JSON.parse(raw);}catch{throw new Error('सध्याचा '+key+' डेटा वाचता येत नाही. Restore थांबवला.');}}}
 const incoming={};for(const key of KEYS)if(Object.hasOwn(data.records,key))incoming[key]=data.records[key];
 const result=mode==='merge'?mergeBackupRecords(current,incoming):{records:incoming,stats:{added:0,duplicates:0,conflicts:0}};
 const previous={};for(const key of KEYS)previous[key]=localStorage.getItem('attendance.'+key);
 try{for(const key of KEYS){if(Object.hasOwn(result.records,key))localStorage.setItem('attendance.'+key,JSON.stringify(result.records[key]));else if(mode!=='merge')localStorage.removeItem('attendance.'+key);}}
 catch(error){for(const key of KEYS){if(previous[key]===null)localStorage.removeItem('attendance.'+key);else localStorage.setItem('attendance.'+key,previous[key]);}throw error;}
 return {createdAt:data.createdAt||null,stats:result.stats,mode};
}
export async function restoreDriveBackup(mode='merge'){
 let data;
 if(isAppsScriptBackupConfigured()){const a=getAuthInstance(),user=a.currentUser;if(!user)throw new Error('Firebase Login सक्रिय नाही. Google Login करा.');data=await appsScriptRestore(await user.getIdToken());}
 else{const file=await driveFile();if(!file)throw new Error('Google Drive वर Biometric Attendance Backup उपलब्ध नाही.');const response=await fetch('https://www.googleapis.com/drive/v3/files/'+file.id+'?alt=media',{headers:{Authorization:'Bearer '+token()}});if(!response.ok)throw new Error('Drive Backup डाउनलोड अयशस्वी ('+response.status+').');data=await response.json();}
 return applyRestoredRecords(data,mode);
}
export function completeGoogleLoginAndSync(){
 if(initialSyncPromise)return initialSyncPromise;
 initialSyncPromise=(async()=>{
  const a=getAuthInstance(),user=a.currentUser;
  if(!user)throw new Error('Firebase Login सक्रिय नाही. Google Login करा.');
  if(!isAppsScriptBackupConfigured())throw new Error('Cloud Backup Backend कॉन्फिगर नाही.');
  const status=await appsScriptStatus(await user.getIdToken());
  let restored=false,restoreResult=null;
  if(status.latest){restoreResult=await restoreDriveBackup('merge');restored=true;}
  // Enable change-triggered backups only after the cloud check and any first restore succeed.
  backupReady=true;
  window.dispatchEvent(new CustomEvent('attendance:backup-ready',{detail:{email:user.email||''}}));
  let uploadResult=null;
  try{uploadResult=await uploadDriveBackup();}
  catch(error){window.dispatchEvent(new CustomEvent('attendance:backup-error',{detail:error.message}));}
  return {restored,restoreResult,uploadResult,latest:status.latest||null};
 })().finally(()=>{initialSyncPromise=null;});
 return initialSyncPromise;
}
export function scheduleDriveBackup(){
 if(!backupReady)return;
 markBackupPending();
 clearTimeout(backupTimer);
 backupTimer=setTimeout(()=>flushPendingBackup(),1800);
}
export function enableAutomaticBackupListener(){
 if(autoListenerEnabled)return;
 autoListenerEnabled=true;
 window.addEventListener('attendance:data-changed',scheduleDriveBackup);
 window.addEventListener('online',scheduleDriveBackup);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')scheduleDriveBackup();});
 const a=getAuthInstance();onAuthStateChanged(a,user=>{
  authUser=user||null;
  if(!user)backupReady=false;
  window.dispatchEvent(new CustomEvent('attendance:google-auth-changed'));
  // Firebase restores the saved Google session on app launch. Resume the first
  // cloud check/restore/upload automatically; do not require another Login tap.
  if(user&&isAppsScriptBackupConfigured())completeGoogleLoginAndSync().catch(error=>{markBackupPending(error.message);window.dispatchEvent(new CustomEvent('attendance:backup-error',{detail:error.message}));});
 });
}
export async function googleDriveLogout(){accessToken=null;expiresAt=0;authUser=null;if(auth)await signOut(auth);}
export function currentGoogleUser(){return authUser?{name:authUser.displayName,email:authUser.email}:null;}

const REPORTS_FOLDER='Reports';
async function findDriveItem(query){
 let response;
 try{
  response=await fetch('https://www.googleapis.com/drive/v3/files?q='+encodeURIComponent(query)+'&fields=files(id,name,mimeType,modifiedTime)&spaces=drive',{headers:{Authorization:'Bearer '+token()}});
 }catch(error){throw new Error('Google Drive API शी संपर्क झाला नाही: '+(error?.message||'Network/CORS error')+'. इंटरनेट आणि Google Drive API तपासा.');}
 if(!response.ok){let detail='';try{const e=await response.json();detail=e.error?.message||'';}catch{}throw new Error('Google Drive शोध अयशस्वी ('+response.status+'): '+(detail||response.statusText));}
 const data=await response.json();return data.files?.[0]||null;
}
export async function ensureReportsFolder(){
 let folder=await findDriveItem("name='"+REPORTS_FOLDER+"' and mimeType='application/vnd.google-apps.folder' and trashed=false");
 if(folder)return folder;
 let response;
 try{
  response=await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType',{method:'POST',headers:{Authorization:'Bearer '+token(),'Content-Type':'application/json'},body:JSON.stringify({name:REPORTS_FOLDER,mimeType:'application/vnd.google-apps.folder',appProperties:{app:'biometric-attendance',kind:'monthly-reports'}})});
 }catch(error){throw new Error('Reports folder तयार करताना Network/CORS त्रुटी: '+(error?.message||'Failed to fetch'));}
 if(!response.ok){let detail='';try{const e=await response.json();detail=e.error?.message||'';}catch{}throw new Error('Reports folder तयार करता आली नाही ('+response.status+'): '+(detail||response.statusText));}
 return await response.json();
}
export async function listDriveReports(){
 const folder=await ensureReportsFolder();
 const query=encodeURIComponent("'"+folder.id+"' in parents and mimeType='application/pdf' and trashed=false");
 const response=await fetch('https://www.googleapis.com/drive/v3/files?q='+query+'&fields=files(id,name,mimeType,size,modifiedTime)&pageSize=100&orderBy=name',{headers:{Authorization:'Bearer '+token()}});
 if(!response.ok){let detail='';try{const e=await response.json();detail=e.error?.message||'';}catch{}throw new Error('Drive Reports यादी मिळाली नाही ('+response.status+'): '+(detail||response.statusText));}
 const data=await response.json();return data.files||[];
}
export async function downloadDriveReport(fileId){
 const response=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(fileId)+'?alt=media',{headers:{Authorization:'Bearer '+token()}});
 if(!response.ok)throw new Error('Drive PDF डाउनलोड अयशस्वी ('+response.status+').');
 return await response.blob();
}
export async function saveReportToDrive(blob,fileName){
 if(!(blob instanceof Blob)||blob.type!=='application/pdf')throw new Error('वैध PDF रिपोर्ट उपलब्ध नाही.');
 const folder=await ensureReportsFolder();
 const escapedName=String(fileName).replace(/\\\\/g,'\\\\\\\\').replace(/'/g,"\\\\'");
 const existing=await findDriveItem("name='"+escapedName+"' and '"+folder.id+"' in parents and trashed=false");
 const metadata={name:fileName,mimeType:'application/pdf',...(existing?{}:{parents:[folder.id]}),appProperties:{app:'biometric-attendance',kind:'monthly-report'}};
 const boundary='biometric_report_boundary';
 const crlf='\r\n';
 const body=new Blob([
  '--'+boundary+crlf,
  'Content-Type: application/json; charset=UTF-8'+crlf+crlf,
  JSON.stringify(metadata)+crlf,
  '--'+boundary+crlf,
  'Content-Type: application/pdf'+crlf+crlf,
  blob,
  crlf+'--'+boundary+'--'+crlf
 ],{type:'multipart/related; boundary='+boundary});
 const url=existing?'https://www.googleapis.com/upload/drive/v3/files/'+existing.id+'?uploadType=multipart':'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
 let response;
 try{
  response=await fetch(url,{method:existing?'PATCH':'POST',headers:{Authorization:'Bearer '+token(),'Content-Type':'multipart/related; boundary='+boundary},body});
 }catch(error){throw new Error('PDF Upload करताना Google Drive शी संपर्क झाला नाही: '+(error?.message||'Network/CORS error')+'. पुन्हा प्रयत्न करा.');}
 if(!response.ok){let detail='';try{const e=await response.json();detail=e.error?.message||'';}catch{}throw new Error('PDF Reports folder मध्ये सेव्ह करता आला नाही ('+response.status+'): '+(detail||response.statusText));}
 return await response.json();
}
