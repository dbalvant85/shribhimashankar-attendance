import { App as CapacitorApp } from '@capacitor/app';
import { renderEmployees } from './employees.js';
import { renderAttendance, renderSpecialAttendance } from './attendance.js';
import { renderSetup } from './setup.js';
import { renderReports } from './reports.js';
import { renderBackup } from './backup.js';
import { renderReportLibrary } from './archive.js';
import { renderSettings } from './settings.js';
import { enableAutomaticBackupListener } from './cloud-backup.js';
import { initializeAppLock } from './app-lock.js';

const workspace=document.querySelector('#workspace');
const appTopbar=document.querySelector('.topbar');
const syncTopbarHeight=()=>{if(appTopbar)document.documentElement.style.setProperty('--app-topbar-height',Math.ceil(appTopbar.getBoundingClientRect().height)+'px');};
syncTopbarHeight();
if(typeof ResizeObserver!=='undefined'&&appTopbar){new ResizeObserver(syncTopbarHeight).observe(appTopbar);}
else window.addEventListener('resize',syncTopbarHeight);
const syncCompactHeader=()=>{document.documentElement.classList.toggle('app-scrolled',window.scrollY>55);syncTopbarHeight();};
window.addEventListener('scroll',syncCompactHeader,{passive:true});
syncCompactHeader();
enableAutomaticBackupListener();
initializeAppLock();
const originalStorageSetItem=Storage.prototype.setItem;
Storage.prototype.setItem=function(key,value){
 originalStorageSetItem.call(this,key,value);
 if(this===localStorage&&typeof key==='string'&&key.startsWith('attendance.')&&!key.startsWith('attendance.backup')){
  window.dispatchEvent(new CustomEvent('attendance:data-changed',{detail:{key}}));
 }
};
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
/* Safely complete missing fields only when one exact employee-name or code match
   exists in the built-in November 2026 directory. Never overwrite non-empty data. */
const storedEmployees=JSON.parse(localStorage.getItem('attendance.employees')||'[]');
const normEmployeeName=v=>String(v??'').trim().toLocaleLowerCase().replace(/[.\\s]+/g,' ');
let employeeDataRepaired=false;
for(const row of storedEmployees){
 const code=String(row['Employee Code']??'').trim(),name=String(row['Employee Name']??'').trim();
 const matches=NOVEMBER_2026_EMPLOYEES.filter(seed=>(code&&String(seed['Employee Code'])===code)||(name&&normEmployeeName(seed['Employee Name'])===normEmployeeName(name)));
 if(matches.length!==1)continue;
 const source=matches[0];
 for(const field of ['Employee Code','Employee Name','Department','Company']){
  if(!String(row[field]??'').trim()&&String(source[field]??'').trim()){row[field]=source[field];employeeDataRepaired=true;}
 }
}
if(employeeDataRepaired)localStorage.setItem('attendance.employees',JSON.stringify(storedEmployees));
const employees=storedEmployees;
const totalEmployees=document.querySelector('#totalEmployees');if(totalEmployees)totalEmployees.textContent=employees.length;
const pages={
 employees:()=>renderEmployees(workspace),
 attendance:()=>renderAttendance(workspace),
 special:()=>renderSpecialAttendance(workspace),
 weekly:()=>renderSetup(workspace,'weekly'),
 holidays:()=>renderSetup(workspace,'holidays'),
 leaves:()=>renderSetup(workspace,'leaves'),
 reports:()=>renderReports(workspace),
 library:()=>renderReportLibrary(workspace),
 backup:()=>renderBackup(workspace),
 settings:()=>renderSettings(workspace),
 history:()=>renderReportLibrary(workspace)
};
const appRoot=document.querySelector('#app');
const dashboardElements=[...document.querySelectorAll('.section-heading,.feature-grid')];
let activePage=null;

function returnToDashboard(){
 activePage=null;
 appRoot.classList.remove('module-enter');
 appRoot.classList.add('dashboard-enter');
 setTimeout(()=>appRoot.classList.remove('dashboard-enter'),420);
 appRoot.classList.remove('module-open');
 dashboardElements.forEach(el=>el.hidden=false);
 document.querySelector('#homeBtn').hidden=true;
 workspace.innerHTML='<div class="empty-state"><b>Biometric Attendance</b><p>सुविधा निवडून संबंधित मॉड्यूल उघडा.</p></div>';
 window.scrollTo({top:0,behavior:'smooth'});
}
function openModule(page){
 const render=pages[page];
 if(!render)return;
 activePage=page;
 appRoot.classList.remove('dashboard-enter');
 appRoot.classList.add('module-enter');
 appRoot.classList.add('module-open');
 dashboardElements.forEach(el=>el.hidden=true);
 document.querySelector('#homeBtn').hidden=false;
 render();
 workspace.classList.remove('workspace-enter');
 void workspace.offsetWidth;
 workspace.classList.add('workspace-enter');
 window.scrollTo({top:0,behavior:'smooth'});
}
window.addEventListener('attendance:navigate',e=>openModule(e.detail));
function showExitConfirmation(){
 if(document.querySelector('.app-modal-backdrop'))return;
 const host=document.createElement('div');
 host.className='app-modal-backdrop';
 host.innerHTML='<section class="app-3d-modal" role="dialog" aria-modal="true" aria-labelledby="exitTitle"><div class="app-modal-symbol">↗</div><p class="app-modal-kicker">BIOMETRIC ATTENDANCE</p><h2 id="exitTitle">ॲप बंद करायचे आहे?</h2><p class="app-modal-copy">तुम्हाला ॲपमधून बाहेर पडायचे आहे का?</p><div class="app-modal-actions"><button class="app-action-btn app-action-secondary" data-exit-cancel>नाही, थांबा</button><button class="app-action-btn app-action-danger" data-exit-confirm>होय, बाहेर पडा</button></div></section>';
 document.body.append(host);
 host.querySelector('[data-exit-cancel]').addEventListener('click',()=>host.remove());
 host.querySelector('[data-exit-confirm]').addEventListener('click',async()=>{
  host.querySelector('[data-exit-confirm]').disabled=true;
  try{await CapacitorApp.exitApp();}catch{host.remove();window.history.back();}
 });
 host.addEventListener('click',e=>{if(e.target===host)host.remove();});
 host.querySelector('[data-exit-cancel]').focus();
}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>openModule(b.dataset.page)));
document.querySelector('#exitAppBtn')?.addEventListener('click',showExitConfirmation);
document.querySelector('#homeBtn')?.addEventListener('click',returnToDashboard);
function resetAppZoom(){
 const meta=document.querySelector('meta[name="viewport"]');
 if(!meta)return;
 const original='width=device-width,initial-scale=1,minimum-scale=0.5,maximum-scale=5,user-scalable=yes';
 meta.setAttribute('content','width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no');
 requestAnimationFrame(()=>meta.setAttribute('content',original));
}
CapacitorApp.addListener('backButton',()=>{
 if(window.visualViewport&&window.visualViewport.scale>1.05){resetAppZoom();return;}
 if(activePage){returnToDashboard();return;}
 showExitConfirmation();
}).catch(()=>{});
let promptEvent;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;const b=document.querySelector('#installBtn');b.hidden=false;b.onclick=async()=>{await promptEvent.prompt();promptEvent=null;b.hidden=true;}});
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('/service-worker.js').catch(console.error));