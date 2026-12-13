const BACKEND_URL = 'https://script.google.com/macros/s/AKfycbyXqn73sCVKgblp9RZ9ia_uLBsI2DwQ0Ijl7dGU_1iV6xwTUE73V9o8YgWxmLGuA6sX/exec'; // Deployed Apps Script Web App URL.
const KEYS = ['employees','daily','weeklyOff','holidays','leaves','special'];
let sequence = 0;
export const isAppsScriptBackupConfigured = () => BACKEND_URL.startsWith('https://script.google.com/macros/s/') && BACKEND_URL.endsWith('/exec');
function request(action,idToken,data=null){
 if(!isAppsScriptBackupConfigured())throw new Error('Google Apps Script Backend अजून Deploy केलेले नाही. Deployment URL जोडणे आवश्यक आहे.');
 if(!idToken)throw new Error('Firebase Login Token उपलब्ध नाही. Google Login करा.');
 const nonce='ba-'+Date.now()+'-'+(++sequence);
 return new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe'),form=document.createElement('form'),target='apps-script-backup-'+sequence;
  frame.name=target;frame.hidden=true;form.method='POST';form.action=BACKEND_URL;form.target=target;form.enctype='application/x-www-form-urlencoded';form.style.display='none';
  const field=document.createElement('input');field.type='hidden';field.name='payload';field.value=JSON.stringify({action,idToken,nonce,data});form.append(field);
  let finished=false;const cleanup=()=>{window.removeEventListener('message',onMessage);form.remove();frame.remove();clearTimeout(timer);};
  const done=(fn,value)=>{if(finished)return;finished=true;cleanup();fn(value);};
  const onMessage=event=>{if(event.source!==frame.contentWindow||!event.data||event.data.nonce!==nonce)return;if(event.data.ok)done(resolve,event.data.result);else done(reject,new Error(event.data.error||'Apps Script Backup अयशस्वी.'));};
  window.addEventListener('message',onMessage);const timer=setTimeout(()=>done(reject,new Error('Backup Backend कडून प्रतिसाद मिळाला नाही. इंटरनेट किंवा Web App Deployment तपासा.')),45000);
  document.body.append(frame,form);try{form.submit();}catch(error){done(reject,error);}
 });
}
export function buildCloudBackup(){const records={};for(const key of KEYS){const raw=localStorage.getItem('attendance.'+key);if(raw!==null)records[key]=JSON.parse(raw);}return {app:'Biometric Attendance',schema:1,records};}
export const appsScriptBackup=idToken=>request('backup',idToken,buildCloudBackup());
export const appsScriptRestore=idToken=>request('restore',idToken);
export const appsScriptStatus=idToken=>request('status',idToken);
