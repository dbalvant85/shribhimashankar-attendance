import { App as CapacitorApp } from '@capacitor/app';
import { renderEmployees } from './employees.js';
import { renderAttendance } from './attendance.js';
import { renderSetup } from './setup.js';
import { renderReports } from './reports.js';
import { renderBackup } from './backup.js';

const workspace=document.querySelector('#workspace');
const employees=JSON.parse(localStorage.getItem('attendance.employees')||'[]');
document.querySelector('#totalEmployees').textContent=employees.length;
const pages={
 employees:()=>renderEmployees(workspace),
 attendance:()=>renderAttendance(workspace),
 weekly:()=>renderSetup(workspace,'weekly'),
 holidays:()=>renderSetup(workspace,'holidays'),
 leaves:()=>renderSetup(workspace,'leaves'),
 reports:()=>renderReports(workspace),
 backup:()=>renderBackup(workspace),
 settings:()=>workspace.innerHTML='<h2 class="module-title">Settings</h2><p class="module-sub">Firebase आणि Google OAuth integration पुढील टप्प्यात.</p><div class="notice">Original ESSL PDF template is immutable.</div>'
};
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
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>pages[b.dataset.page]?.()));
document.querySelector('#exitAppBtn')?.addEventListener('click',showExitConfirmation);
CapacitorApp.addListener('backButton',()=>showExitConfirmation()).catch(()=>{});
let promptEvent;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;const b=document.querySelector('#installBtn');b.hidden=false;b.onclick=async()=>{await promptEvent.prompt();promptEvent=null;b.hidden=true;}});
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('/service-worker.js').catch(console.error));