import {configuredStatuses,applySelectAll,specialStatusConflict} from './attendance-rules.js';
import {mountEmployeeFilters} from './employee-filters.js';
const read=(k,f=[])=>JSON.parse(localStorage.getItem('attendance.'+k)||JSON.stringify(f));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const groupOf=e=>{const c=String(e.Company||'').toLowerCase();return c.includes('prathamik')?'Prathamik':c.includes('madhyamik')?'Madhyamik':'Other';};
export const resolveConfiguredStatus=(emp,date,config={})=>configuredStatuses(emp,date,config);
const configs=()=>({weeklyOff:read('weeklyOff'),holidays:read('holidays'),leaves:read('leaves')});
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
function modal(host,{title,body,details='',confirmText='Confirm & Save',onConfirm,onCancel}){
 host.innerHTML='<div class="attendance-modal-backdrop"><section class="attendance-3d-modal" role="dialog" aria-modal="true"><div class="modal-icon">✓</div><h3>'+esc(title)+'</h3><p class="modal-question">'+esc(body)+'</p><div class="modal-employee-list">'+details+'</div><div class="modal-choice-buttons"><button type="button" class="choice-btn present-btn" data-confirm>'+esc(confirmText)+'</button><button type="button" class="cancel-choice" data-cancel>Cancel</button></div></section></div>';
 host.querySelector('[data-confirm]').onclick=onConfirm;host.querySelector('[data-cancel]').onclick=onCancel||(()=>host.replaceChildren());
}
export function renderAttendance(root){
 const today=new Date(),monthKey=()=>root.querySelector('#attMonth').value;
 const currentMonth=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
 root.innerHTML='<div class="module-head"><div><span class="module-eyebrow">MONTHLY ATTENDANCE</span><h2 class="module-title">Daily Attendance</h2></div><span class="module-count">'+read('employees').length+' कर्मचारी</span></div><div id="attendanceFilters"></div><div class="monthly-attendance-toolbar"><label>महिना निवडा<input id="attMonth" type="month" value="'+currentMonth+'"></label><label class="supreme-check"><input type="checkbox" id="attSupreme"> <span><strong>SUPREME SELECT ALL</strong><small>संपूर्ण महिन्याचे रिकामे कामाचे दिवस — P</small></span></label></div><div class="monthly-attendance-actions"><button class="primary-btn" id="saveMonth">Save Monthly Attendance</button><button class="small-action" id="toggleMonthEdit">Edit Saved Attendance</button><button class="small-action delete-day-btn" id="clearMonth">Delete Selected / Clear</button></div><div class="monthly-grid-scroll" id="monthlyGrid"></div><div id="monthMsg" class="inline-feedback" aria-live="polite"></div>';
 let editMode=false,pending={};
 const daysInMonth=m=>{const [y,mo]=m.split('-').map(Number);return new Date(y,mo,0).getDate();};
 const dateKey=(m,n)=>m+'-'+String(n).padStart(2,'0');
 const dayName=d=>['रवि','सोम','मंगळ','बुध','गुरु','शुक्र','शनि'][new Date(d+'T12:00:00').getDay()];
 const isManual=s=>s==='P'||s==='A';
 const statusHTML=(s,auto)=>{if(auto.length)return '<span class="grid-status status-'+auto[0].toLowerCase()+'">'+esc(auto.join('/'))+'</span>';if(s==='P')return '<span class="grid-status status-p">P</span>';if(s==='A')return '<span class="grid-status status-a">A</span>';if(s==='HP'||s==='WOP')return '<span class="grid-status status-'+s.toLowerCase()+'">'+esc(s)+'</span>';return '<span class="grid-empty">—</span>';};
 const cloneMonth=m=>{const db=read('daily',{}),out={};for(let n=1;n<=daysInMonth(m);n++){const d=dateKey(m,n);out[d]={...(db[d]||{})};}return out;};
 const employees=read('employees');let filteredEmployees=[...employees];
 const refresh=()=>{
  const m=monthKey(),days=daysInMonth(m),cfg=configs(),grid=root.querySelector('#monthlyGrid');
  if(!m||!grid)return;
  const cols=Array.from({length:days},(_,i)=>{const d=dateKey(m,i+1);return {date:d,n:i+1,weekday:dayName(d)};});
  const header=cols.map(x=>'<th class="date-head"><span>'+x.n+'</span><small>'+x.weekday+'</small><label class="date-select-all" title="'+x.date+' सर्व पात्र कर्मचारी — P"><input type="checkbox" data-date-all="'+x.date+'"><small>All</small></label></th>').join('');
  const rows=filteredEmployees.map(e=>{
   const code=String(e['Employee Code']);
   const cells=cols.map(x=>{
    const auto=configuredStatuses(e,x.date,cfg),s=(pending[x.date]||{})[code]||'',blocked=auto.length>0||s==='HP'||s==='WOP';
    const checked=s==='P',saved=Boolean((read('daily',{})[x.date]||{})[code]);
    const canEdit=editMode&&!blocked,hasManual=editMode&&isManual(s)&&!blocked;
    return '<td class="date-cell '+(blocked?'is-locked':'')+'">'+statusHTML(s,auto)+'<label class="grid-check-wrap"><input type="checkbox" data-grid-date="'+x.date+'" data-grid-code="'+esc(code)+'" '+(checked?'checked':'')+' '+((blocked||(saved&&!editMode))?'disabled':'')+' aria-label="'+esc(e['Employee Name'])+' '+x.date+'"></label>'+(canEdit?'<button type="button" class="grid-absent" data-mark-absent="'+x.date+'" data-absent-code="'+esc(code)+'">A</button>':'')+(hasManual?'<button type="button" class="grid-clear" data-clear-date="'+x.date+'" data-clear-code="'+esc(code)+'" aria-label="नोंद काढा">×</button>':'')+'</td>';
   }).join('');
   const present=cols.filter(x=>(pending[x.date]||{})[code]==='P').length,absent=cols.filter(x=>(pending[x.date]||{})[code]==='A').length;
   return '<tr><th class="employee-sticky"><strong>'+esc(e['Employee Name'])+'</strong><small>'+esc(code)+'</small></th>'+cells+'<td class="summary-cell"><b>'+present+'</b><small>P</small> / <b>'+absent+'</b><small>A</small></td></tr>';
  }).join('');
  grid.innerHTML='<table class="monthly-attendance-table"><thead><tr><th class="employee-sticky employee-heading">कर्मचारी / कोड</th>'+header+'<th class="summary-heading">P / A</th></tr></thead><tbody>'+rows+'</tbody></table>';
  grid.querySelectorAll('[data-date-all]').forEach(ch=>ch.onchange=()=>{
   if(!ch.checked)return;
   const d=ch.dataset.dateAll;pending[d]=pending[d]||{};
   for(const e of filteredEmployees){const code=String(e['Employee Code']),s=pending[d][code]||'',auto=configuredStatuses(e,d,cfg);if(!s&&!auto.length)pending[d][code]='P';}
   refresh();root.querySelector('#monthMsg').textContent=d+' : रिकाम्या पात्र नोंदी P म्हणून निवडल्या. Save करा.';
  });
  grid.querySelectorAll('[data-grid-date]').forEach(ch=>ch.onchange=()=>{
   const d=ch.dataset.gridDate,c=ch.dataset.gridCode;pending[d]=pending[d]||{};
   if(ch.checked)pending[d][c]='P';else if(editMode)delete pending[d][c];
   refresh();
  });
  grid.querySelectorAll('[data-clear-date]').forEach(btn=>btn.onclick=()=>{
   const d=btn.dataset.clearDate,c=btn.dataset.clearCode;pending[d]=pending[d]||{};delete pending[d][c];refresh();
  });
  grid.querySelectorAll('[data-mark-absent]').forEach(btn=>btn.onclick=()=>{
   const d=btn.dataset.markAbsent,c=btn.dataset.absentCode;pending[d]=pending[d]||{};pending[d][c]='A';refresh();
  });
  const all=root.querySelector('#attSupreme');if(all)all.checked=false;
  const count=root.querySelector('.module-count');if(count)count.textContent=filteredEmployees.length+' कर्मचारी';
  root.querySelector('#toggleMonthEdit').textContent=editMode?'Editing — Done':'Edit Saved Attendance';
  root.querySelector('#clearMonth').hidden=!editMode;
 };
 pending=cloneMonth(currentMonth);
 mountEmployeeFilters(root.querySelector('#attendanceFilters'),employees,next=>{filteredEmployees=next;refresh();});
 root.querySelector('#attMonth').onchange=()=>{pending=cloneMonth(monthKey());editMode=false;refresh();root.querySelector('#monthMsg').textContent='नवीन महिना निवडला. Unsaved बदल Save केलेले नाहीत.';};
 root.querySelector('#attSupreme').onchange=()=>{
  const m=monthKey(),cfg=configs(),days=daysInMonth(m);
  for(let n=1;n<=days;n++){const d=dateKey(m,n);pending[d]=pending[d]||{};for(const e of filteredEmployees){const c=String(e['Employee Code']),s=pending[d][c]||'',auto=configuredStatuses(e,d,cfg);if(!s&&!auto.length)pending[d][c]='P';}}
  refresh();root.querySelector('#monthMsg').textContent='संपूर्ण महिन्यातील रिकाम्या कामाच्या दिवसांसाठी P निवडले. आधीच्या नोंदी सुरक्षित आहेत. Save करा.';
 };
 root.querySelector('#toggleMonthEdit').onclick=()=>{editMode=!editMode;refresh();root.querySelector('#monthMsg').textContent=editMode?'Edit Mode सुरू. P/A बदलण्यासाठी checkbox वापरा; × ने नोंद काढा.':'Edit Mode बंद.';};
 root.querySelector('#clearMonth').onclick=()=>{
  const chosen=[...root.querySelectorAll('[data-grid-date]:checked')];
  if(!chosen.length){root.querySelector('#monthMsg').textContent='Delete करण्यासाठी Edit Mode मध्ये नोंदी निवडा.';return;}
  chosen.forEach(ch=>{const d=ch.dataset.gridDate,c=ch.dataset.gridCode;pending[d]=pending[d]||{};delete pending[d][c];});
  refresh();root.querySelector('#monthMsg').textContent=chosen.length+' नोंदी काढण्यासाठी निवडल्या. Save करून बदल लागू करा.';
 };
 root.querySelector('#saveMonth').onclick=()=>{
  const m=monthKey(),db=read('daily',{}),cfg=configs();let changed=0;
  for(let n=1;n<=daysInMonth(m);n++){const d=dateKey(m,n),day={...(db[d]||{})},draft=pending[d]||{};for(const e of filteredEmployees){const c=String(e['Employee Code']),auto=configuredStatuses(e,d,cfg),old=day[c],next=draft[c];if(auto.length||old==='HP'||old==='WOP')continue;if(next==='P'||next==='A'){if(old!==next){day[c]=next;changed++;}}else if(editMode&&isManual(old)){delete day[c];changed++;}}
   if(Object.keys(day).length)db[d]=day;else delete db[d];
  }
  localStorage.setItem('attendance.daily',JSON.stringify(db));window.dispatchEvent(new Event('attendance:data-changed'));pending=cloneMonth(m);editMode=false;refresh();root.querySelector('#monthMsg').textContent='महिन्याची Attendance सेव्ह झाली. '+changed+' बदल लागू झाले.';
 };
 refresh();
}
export function renderSpecialAttendance(root){
 const employees=read('employees');
 root.innerHTML='<h2 class="module-title">HP / WOP Entry</h2><p class="module-sub">HP किंवा WOP नोंदवण्यासाठी दिनांक आणि कर्मचारी निवडा.</p><div class="form-grid"><label>दिनांक<input type="date" id="specialDate" value="'+localDate()+'"></label><label>Status<select id="specialType"><option value="HP">HP</option><option value="WOP">WOP</option></select></label></div><div class="setup-toolbar"><label class="select-all-control"><input type="checkbox" id="specialAll"> सर्व पात्र कर्मचारी निवडा</label><span id="specialCount" class="muted-text">0 निवडले</span></div><div class="employee-pick-grid">'+employees.map(e=>'<label class="employee-pick"><input type="checkbox" class="special-pick" value="'+esc(e['Employee Code'])+'"><span><strong>'+esc(e['Employee Name'])+'</strong><small>'+esc(e['Employee Code'])+'</small></span></label>').join('')+'</div><button class="primary-btn" id="saveSpecial">Save HP / WOP</button><span id="specialMsg" class="inline-feedback"></span><div id="specialModal"></div><div class="saved-entries"><h3>नोंदवलेले HP / WOP</h3><div id="specialSaved"></div></div>';
 const picks=[...root.querySelectorAll('.special-pick')],all=root.querySelector('#specialAll'),count=root.querySelector('#specialCount');
 const refresh=()=>{count.textContent=picks.filter(x=>x.checked).length+' निवडले';const d=root.querySelector('#specialDate').value,rows=read('special',{})[d]||{};root.querySelector('#specialSaved').innerHTML=Object.entries(rows).filter(([c])=>employees.some(e=>String(e['Employee Code'])===c)).map(([c,s])=>'<div class="saved-entry"><strong>'+esc(employees.find(e=>String(e['Employee Code'])===c)?.['Employee Name']||c)+'</strong><span>'+esc(s)+'</span><button class="small-action" data-edit-special="'+esc(c)+'">Edit</button><button class="small-action" data-remove="'+esc(c)+'">Delete</button></div>').join('')||'<p class="muted-text">या तारखेसाठी नोंदी नाहीत.</p>';root.querySelectorAll('[data-edit-special]').forEach(b=>b.onclick=()=>{const code=b.dataset.editSpecial,p=picks.find(x=>x.value===code),existing=(read('special',{})[root.querySelector('#specialDate').value]||{})[code];picks.forEach(x=>x.checked=false);if(p&&!p.disabled)p.checked=true;root.querySelector('#specialType').value=existing||'HP';refresh();root.querySelector('#specialMsg').textContent='Edit निवडले आहे. Status बदलून Save HP / WOP दाबा.';});root.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{const date=root.querySelector('#specialDate').value,db=read('special',{}),day={...(db[date]||{})};modal(root.querySelector('#specialModal'),{title:'HP / WOP नोंद Delete करायची?',body:'ही विशेष उपस्थिती नोंद काढली जाईल.',details:esc(b.dataset.remove),onConfirm:()=>{delete day[b.dataset.remove];db[date]=day;localStorage.setItem('attendance.special',JSON.stringify(db));window.dispatchEvent(new Event('attendance:data-changed'));const daily=read('daily',{}),saved={...(daily[date]||{})};if(saved[b.dataset.remove]==='HP'||saved[b.dataset.remove]==='WOP')delete saved[b.dataset.remove];daily[date]=saved;localStorage.setItem('attendance.daily',JSON.stringify(daily));window.dispatchEvent(new Event('attendance:data-changed'));root.querySelector('#specialModal').replaceChildren();refresh();},onCancel:()=>root.querySelector('#specialModal').replaceChildren()});});};
 const applyEligibility=()=>picks.forEach(p=>{const e=employees.find(x=>String(x['Employee Code'])===p.value),conf=specialStatusConflict(e,root.querySelector('#specialDate').value,configs());p.disabled=conf.length>0;if(conf.length)p.checked=false;});
 applyEligibility();all.onchange=()=>{applyEligibility();picks.forEach(p=>{if(!p.disabled)p.checked=all.checked;});refresh();};
 picks.forEach(p=>p.onchange=refresh);root.querySelector('#specialDate').onchange=()=>{picks.forEach(p=>p.checked=false);applyEligibility();refresh();};
 root.querySelector('#saveSpecial').onclick=()=>{const date=root.querySelector('#specialDate').value,type=root.querySelector('#specialType').value,selected=picks.filter(p=>p.checked).map(p=>p.value);if(!date||!selected.length){root.querySelector('#specialMsg').textContent='दिनांक आणि किमान एक पात्र कर्मचारी निवडा.';return;}const conflicts=selected.map(c=>{const e=employees.find(x=>String(x['Employee Code'])===c);return {e,status:specialStatusConflict(e,date,configs())};}).filter(x=>x.status.length);if(conflicts.length){root.querySelector('#specialMsg').textContent='WO / CL / EL / H असलेल्या कर्मचाऱ्यांसाठी HP/WOP नोंद रोखली.';return;}modal(root.querySelector('#specialModal'),{title:'HP / WOP नोंद सेव्ह करायची?',body:date+' रोजी '+selected.length+' कर्मचाऱ्यांसाठी '+type+' लागू होईल.',details:selected.map(c=>esc(employees.find(e=>String(e['Employee Code'])===c)?.['Employee Name']||c)).join('<br>'),onConfirm:()=>{const db=read('special',{}),day={...(db[date]||{})};selected.forEach(c=>{day[c]=type;});db[date]=day;localStorage.setItem('attendance.special',JSON.stringify(db));window.dispatchEvent(new Event('attendance:data-changed'));const daily=read('daily',{});daily[date]={...(daily[date]||{}),...Object.fromEntries(selected.map(c=>[c,type]))};localStorage.setItem('attendance.daily',JSON.stringify(daily));window.dispatchEvent(new Event('attendance:data-changed'));root.querySelector('#specialModal').replaceChildren();root.querySelector('#specialMsg').textContent='नोंद सेव्ह झाली.';picks.forEach(p=>p.checked=false);refresh();},onCancel:()=>root.querySelector('#specialModal').replaceChildren()});};
 refresh();
}
