import { App as CapacitorApp } from '@capacitor/app';
import { renderEmployees } from './employees.js';
import { renderAttendance, renderSpecialAttendance } from './attendance.js';
import { renderSetup } from './setup.js';
import { renderReports } from './reports.js';
import { renderReportLibrary } from './report-library.js';
import { renderBackup } from './backup.js';
import { enableAutomaticBackupListener } from './cloud-backup.js';

const workspace=document.querySelector('#workspace');
enableAutomaticBackupListener();
// Seed the November 2026 ESSL employee directory only on first launch.
// Existing imported/edited employee data is never overwritten.
const NOVEMBER_2026_EMPLOYEES=[
{Sl:1,'Employee Code':'162196001','Employee Name':'Kokane Rajesh Chandrakant',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:2,'Employee Code':'162196002','Employee Name':'Gaikwad Satish Sonu',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:3,'Employee Code':'162196003','Employee Name':'More Sharad Laxman',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:4,'Employee Code':'162196004','Employee Name':'Dabhade Balvant Tryambak',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:5,'Employee Code':'162196005','Employee Name':'Chaure Kunal Vasant',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:6,'Employee Code':'162196006','Employee Name':'Gangurde Vilas Vasantrao',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:7,'Employee Code':'162196007','Employee Name':'Bhadane Prashant Arun',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:8,'Employee Code':'162196008','Employee Name':'Pawar Walmik Dharma',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:9,'Employee Code':'162196009','Employee Name':'Kakulate Gokul Barku',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:10,'Employee Code':'162196010','Employee Name':'Gangurde Anil Haribhau',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:11,'Employee Code':'162196011','Employee Name':'Smt.Deore Kalpana Vanaji',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:12,'Employee Code':'162196012','Employee Name':'Pimpalse Mahendra Dashrath',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade'},
{Sl:1,'Employee Code':'163727001','Employee Name':'Bhadane Sahebrao Daga',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'},
{Sl:2,'Employee Code':'163727002','Employee Name':'Pagar Bhushan Wamanrao',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'},
{Sl:3,'Employee Code':'163727003','Employee Name':'Sangle Dinesh Shankar',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'},
{Sl:4,'Employee Code':'163727004','Employee Name':'Smt.Deore Vaishali Nanaji',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'},
{Sl:5,'Employee Code':'163727005','Employee Name':'Smt.Hebare Vijaya Dagduji',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'},
{Sl:6,'Employee Code':'163727006','Employee Name':'Patil Tushar Tryambak',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'},
{Sl:7,'Employee Code':'163727007','Employee Name':'Patil Vijay Shriram',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'},
{Sl:8,'Employee Code':'163727008','Employee Name':'Gangurde Kailas Bhika',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'},
{Sl:9,'Employee Code':'163727009','Employee Name':'Gaikwad Himmat Daga',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'},
{Sl:10,'Employee Code':'163727010','Employee Name':'Smt.Gaikwad Mina Dharma',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'},
{Sl:11,'Employee Code':'163727011','Employee Name':'Thakare Sachin Prabhakar',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade'}
];
if(localStorage.getItem('attendance.employees')===null){localStorage.setItem('attendance.employees',JSON.stringify(NOVEMBER_2026_EMPLOYEES));}
const employees=JSON.parse(localStorage.getItem('attendance.employees')||'[]');
const totalEmployeesEl=document.querySelector('#totalEmployees');
if(totalEmployeesEl)totalEmployeesEl.textContent=employees.length;
const pages={
 employees:['Employee Master',renderEmployees],
 attendance:['Daily Attendance',renderAttendance],
 special:['HP / WOP Entry',renderSpecialAttendance],
 weekly:['Weekly Off',root=>renderSetup(root,'weekly')],
 holidays:['Public Holiday',root=>renderSetup(root,'holidays')],
 leaves:['Leave Entry',root=>renderSetup(root,'leaves')],
 reports:['Monthly Reports',renderReports],
 reportLibrary:['Report Library',renderReportLibrary],
 backup:['Google Backup',renderBackup],
 settings:['Settings',renderSettings]
};
let activeScreen=null;
let screenHost=null;
function closeScreen(){
 if(!activeScreen)return;
 screenHost?.remove();screenHost=null;activeScreen=null;
 document.querySelector('.app-shell')?.classList.remove('app-shell--screen-open');
}
function openScreen(key){
 const entry=pages[key];if(!entry)return;
 closeScreen();
 activeScreen=key;
 const shell=document.querySelector('.app-shell');
 shell?.classList.add('app-shell--screen-open');
 screenHost=document.createElement('section');
 screenHost.className='feature-screen';
 screenHost.setAttribute('role','region');
 screenHost.setAttribute('aria-label',entry[0]);
 screenHost.innerHTML='<header class="feature-screen-header"><button type="button" class="screen-back" aria-label="मागे जा">←</button><div><small>BIOMETRIC ATTENDANCE</small><h1>'+entry[0]+'</h1></div></header><main class="feature-screen-content" id="featureScreenContent"></main>';
 document.body.append(screenHost);
 screenHost.querySelector('.screen-back').addEventListener('click',closeScreen);
 entry[1](screenHost.querySelector('#featureScreenContent'));
 window.history.pushState({featureScreen:key},'','#'+key);
}
function renderSettings(root){
 const defaultConfig={"apiKey":"AIzaSyDwJXyhlP0crdGh_LPeC9TVYYwWmh2hmdM","authDomain":"biometric-attendance-4e8b2.firebaseapp.com","projectId":"biometric-attendance-4e8b2","storageBucket":"biometric-attendance-4e8b2.firebasestorage.app","messagingSenderId":"657485413568","appId":"1:657485413568:web:481465f87caa678b400125","measurementId":"G-CVR7JLW5DD"};
 const saved=localStorage.getItem('attendance.firebaseConfig')||JSON.stringify(defaultConfig,null,2);
 root.innerHTML='<div class="module-head"><div><span class="module-eyebrow">APP CONFIGURATION</span><h2 class="module-title">Settings</h2><p class="module-sub">Google Login आणि Drive Backup साठी Firebase Web Configuration सेट करा.</p></div></div><section class="backup-card"><h3>Firebase Web Configuration</h3><p>Firebase Console → Project settings → Your apps → Web app मधील config JSON येथे paste करा. हा config secret नसतो; Firebase Security Rules योग्य असणे आवश्यक आहे.</p><textarea id="firebaseConfig" rows="8" spellcheck="false" placeholder="{ apiKey, authDomain, projectId, appId }"></textarea><button class="primary-btn" id="saveFirebaseConfig">Configuration Save करा</button><span id="firebaseConfigMsg" class="inline-feedback" role="status"></span></section><div class="notice">Google Sign-in साठी Firebase Authentication मध्ये Google provider Enable करा आणि PWA/Android app domains अधिकृत करा. Drive API देखील Google Cloud Console मध्ये Enable असणे आवश्यक आहे.</div><div class="notice">ESSL Print Layout Lock कायम आहे. या Settings मुळे PDF Renderer बदलत नाही.</div>';
 root.querySelector('#firebaseConfig').value=saved;
 root.querySelector('#saveFirebaseConfig').onclick=()=>{const msg=root.querySelector('#firebaseConfigMsg');try{const config=JSON.parse(root.querySelector('#firebaseConfig').value);if(!config.apiKey||!config.authDomain||!config.projectId||!config.appId)throw new Error('apiKey, authDomain, projectId आणि appId आवश्यक आहेत.');localStorage.setItem('attendance.firebaseConfig',JSON.stringify(config));msg.textContent='Firebase Configuration सेव्ह झाली. आता Google Backup स्क्रीनवर Login करा.';}catch(e){msg.textContent='Configuration तपासा: '+e.message;}};
}
function showExitConfirmation(){
 if(document.querySelector('.app-modal-backdrop'))return;
 const host=document.createElement('div');
 host.className='app-modal-backdrop';
 host.innerHTML='<section class="app-3d-modal" role="dialog" aria-modal="true" aria-labelledby="exitTitle"><div class="app-modal-symbol">↗</div><p class="app-modal-kicker">BIOMETRIC ATTENDANCE</p><h2 id="exitTitle">ॲप बंद करायचे आहे?</h2><p class="app-modal-copy">तुम्हाला ॲपमधून बाहेर पडायचे आहे का?</p><div class="app-modal-actions"><button class="app-action-btn app-action-danger app-action-confirm" data-exit-confirm>होय, बाहेर पडा</button><button class="app-action-btn app-action-secondary app-action-cancel" data-exit-cancel>नाही, थांबा</button></div></section>';
 document.body.append(host);
 host.querySelector('[data-exit-cancel]').addEventListener('click',()=>host.remove());
 host.querySelector('[data-exit-confirm]').addEventListener('click',async()=>{
  host.querySelector('[data-exit-confirm]').disabled=true;
  try{await CapacitorApp.exitApp();}catch{host.remove();window.history.back();}
 });
 host.addEventListener('click',e=>{if(e.target===host)host.remove();});
 host.querySelector('[data-exit-cancel]').focus();
}
// Delegated navigation keeps dashboard feature buttons active after dashboard markup updates.
document.addEventListener('click',event=>{
 const button=event.target.closest('button[data-page]');
 if(!button)return;
 event.preventDefault();
 const key=button.dataset.page;
 try{openScreen(key);}catch(error){console.error('Feature navigation failed:',error);const host=document.querySelector('#app');if(host){const msg=document.createElement('p');msg.className='notice';msg.textContent='हे मॉड्यूल उघडताना त्रुटी आली: '+(error?.message||'Unknown error');host.prepend(msg);}}
});
window.addEventListener('popstate',()=>{if(activeScreen)closeScreen();});
document.querySelector('#exitAppBtn')?.addEventListener('click',showExitConfirmation);
function resetAppZoom(){
 const meta=document.querySelector('meta[name="viewport"]');
 if(!meta)return;
 const original='width=device-width,initial-scale=1,minimum-scale=0.5,maximum-scale=5,user-scalable=yes';
 meta.setAttribute('content','width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no');
 requestAnimationFrame(()=>meta.setAttribute('content',original));
}
CapacitorApp.addListener('backButton',()=>{
 if(activeScreen){closeScreen();return;}
 if(window.visualViewport&&window.visualViewport.scale>1.05){resetAppZoom();return;}
 showExitConfirmation();
}).catch(()=>{});
let promptEvent;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;const b=document.querySelector('#installBtn');b.hidden=false;b.onclick=async()=>{await promptEvent.prompt();promptEvent=null;b.hidden=true;}});
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('/service-worker.js').catch(console.error));