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
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>pages[b.dataset.page]?.()));
let promptEvent;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;const b=document.querySelector('#installBtn');b.hidden=false;b.onclick=async()=>{await promptEvent.prompt();promptEvent=null;b.hidden=true;}});
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('/service-worker.js').catch(console.error));