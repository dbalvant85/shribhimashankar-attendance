const APP_NAME='Biometric Attendance';
const BACKUP_FOLDER_NAME='Biometric Attendance Backups';
const ALLOWED_EMAIL='dbalvant85@gmail.com';
const FIREBASE_API_KEY='AIzaSyDwJXyhlP0crdGh_LPeC9TVYYwWmh2hmdM';
const DATA_KEYS=['employees','daily','weeklyOff','holidays','leaves','special'];
const PROP=PropertiesService.getScriptProperties();

function setupBackend(){
 PROP.setProperties({ADMIN_EMAIL:ALLOWED_EMAIL.toLowerCase(),FIREBASE_API_KEY:FIREBASE_API_KEY},true);
 const folder=getOrCreateFolder_();PROP.setProperty('BACKUP_FOLDER_ID',folder.getId());
 if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='dailyBackup'))ScriptApp.newTrigger('dailyBackup').timeBased().everyDays(1).atHour(2).create();
 return 'Setup complete. Backup folder: '+folder.getName();
}
function doPost(e){
 let nonce='';
 try{
  const p=JSON.parse((e&&e.parameter&&e.parameter.payload)||'{}');nonce=String(p.nonce||'');
  const user=verifyFirebaseUser_(p.idToken);
  if(user.email.toLowerCase()!==PROP.getProperty('ADMIN_EMAIL'))throw new Error('या Google Account ला Backup ची परवानगी नाही.');
  let result;
  if(p.action==='backup')result=saveBackup_(p.data,'app-sync');
  else if(p.action==='restore')result=loadLatestBackup_();
  else if(p.action==='status')result={ok:true,email:user.email,latest:PROP.getProperty('LATEST_BACKUP_TIME')||null};
  else throw new Error('अवैध Backend Action.');
  return htmlResponse_({ok:true,nonce:nonce,result:result});
 }catch(err){return htmlResponse_({ok:false,nonce:nonce,error:String(err&&err.message||err)});}
}
function verifyFirebaseUser_(idToken){
 if(!idToken)throw new Error('Firebase Login Token उपलब्ध नाही. पुन्हा Google Login करा.');
 const key=PROP.getProperty('FIREBASE_API_KEY');
 const r=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(key),{method:'post',contentType:'application/json',payload:JSON.stringify({idToken:idToken}),muteHttpExceptions:true});
 const body=JSON.parse(r.getContentText()||'{}');
 if(r.getResponseCode()!==200||!body.users||!body.users.length)throw new Error('Firebase Login तपासता आले नाही. पुन्हा Login करा.');
 const u=body.users[0];if(!u.email||u.emailVerified!==true)throw new Error('Verified Google Account आवश्यक आहे.');
 return {uid:u.localId,email:u.email};
}
function saveBackup_(data,reason){
 validateBackup_(data);const folder=getOrCreateFolder_(),now=new Date();
 const stamp=Utilities.formatDate(now,Session.getScriptTimeZone(),'yyyyMMdd_HHmmss');
 const content=JSON.stringify({app:APP_NAME,schema:1,createdAt:now.toISOString(),reason:reason,account:PROP.getProperty('ADMIN_EMAIL'),records:data.records});
 let file=null;
 if(reason==='app-sync'){
  const latestId=PROP.getProperty('LATEST_BACKUP_FILE_ID');
  if(latestId){try{file=DriveApp.getFileById(latestId);file.setContent(content);}catch(e){file=null;}}
 }
 if(!file)file=folder.createFile('Biometric_Attendance_Backup_'+stamp+'.json',content,'application/json');
 if(reason==='app-sync'||!PROP.getProperty('LATEST_BACKUP_FILE_ID')){
  PROP.setProperty('LATEST_BACKUP_FILE_ID',file.getId());
  PROP.setProperty('LATEST_BACKUP_TIME',now.toISOString());
 }
 return {fileName:file.getName(),createdAt:now.toISOString(),fileId:file.getId()};
}
function validateBackup_(d){
 if(!d||d.app!==APP_NAME||d.schema!==1||!d.records||typeof d.records!=='object')throw new Error('Backup डेटा वैध नाही.');
 DATA_KEYS.forEach(k=>{if(Object.prototype.hasOwnProperty.call(d.records,k)&&d.records[k]===undefined)throw new Error('Backup मधील '+k+' डेटा अवैध आहे.');});
}
function loadLatestBackup_(){const id=PROP.getProperty('LATEST_BACKUP_FILE_ID');if(!id)throw new Error('अद्याप कोणताही Backup उपलब्ध नाही.');return JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString());}
function dailyBackup(){const id=PROP.getProperty('LATEST_BACKUP_FILE_ID');if(!id)return;const d=JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString());saveBackup_({app:APP_NAME,schema:1,records:d.records},'daily-scheduled');}
function getOrCreateFolder_(){
 const id=PROP.getProperty('BACKUP_FOLDER_ID');if(id){try{return DriveApp.getFolderById(id);}catch(e){}}
 const it=DriveApp.getFoldersByName(BACKUP_FOLDER_NAME),f=it.hasNext()?it.next():DriveApp.createFolder(BACKUP_FOLDER_NAME);PROP.setProperty('BACKUP_FOLDER_ID',f.getId());return f;
}
function htmlResponse_(message){
 const json=JSON.stringify(message).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
 return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><script>window.top.postMessage('+json+', "*");</script><p>Biometric Attendance Backend response sent.</p>').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
