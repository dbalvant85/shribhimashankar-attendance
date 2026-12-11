import {configuredStatuses,applySelectAll,specialStatusConflict} from './attendance-rules.js';
const read=(k,f=[])=>JSON.parse(localStorage.getItem('attendance.'+k)||JSON.stringify(f));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const groupOf=e=>{const c=String(e.Company||'').toLowerCase();return c.includes('prathamik')?'Prathamik':c.includes('madhyamik')?'Madhyamik':'Other';};
export const resolveConfiguredStatus=(emp,date,config={})=>configuredStatuses(emp,date,config);
const configs=()=>({weeklyOff:read('weeklyOff'),holidays:read('holidays'),leaves:read('leaves')});
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
function modal(host,{title,body,details='',confirmText='Confirm & Save',onConfirm,onCancel}){
 host.innerHTML='<div class="attendance-modal-backdrop"><section class="attendance-3d-modal" role="dialog" aria-modal="true"><div class="modal-icon">✓</div><h3>'+esc(title)+'</h3><p class="modal-question">'+esc(body)+'</p><div class="modal-employee-list">'+details+'</div><div class="modal-choice-buttons"><button type="button" class="choice-btn present-btn" data-confirm>'+esc(confirmText)+'</button></div><button type="button" class="cancel-choice" data-cancel>Cancel</button></section></div>';
 host.querySelector('[data-confirm]').onclick=onConfirm;host.querySelector('[data-cancel]').onclick=onCancel||(()=>host.replaceChildren());
}
export function renderAttendance(root){
 root.innerHTML='<h2 class="module-title">Daily Attendance</h2><label>दिनांक <input id="attDate" type="date" value="'+localDate()+'"></label><div class="attendance-bulkbar"><label class="select-all-control"><input type="checkbox" id="attSelectAll"> सर्व पात्र कर्मचारी निवडा — P</label><span class="muted-text">WO / CL / EL / H वगळून</span></div><div class="attendance-action-row"><button class="primary-btn" id="saveDay">Save / Validate</button><button class="small-action" id="editDay" type="button">Edit Saved Attendance</button><button class="small-action delete-day-btn" id="deleteDay" type="button">Delete Saved Attendance</button></div><div id="attRows"></div><div id="attMsg" class="inline-feedback" aria-live="polite"></div><div id="attendanceModalHost"></div>';
 let editMode=false;
 const host=()=>root.querySelector('#attendanceModalHost');
 const draw=()=>{
  const d=root.querySelector('#attDate').value,emps=read('employees'),daily=read('daily',{}),day=daily[d]||{},cfg=configs();
  root.querySelector('#attRows').innerHTML=emps.length?'<div class="table-wrap"><table class="employee-table"><thead><tr><th>Code</th><th>Name</th><th>Company</th><th>Attendance</th></tr></thead><tbody>'+emps.map(e=>{
   const code=String(e['Employee Code']),auto=configuredStatuses(e,d,cfg),saved=day[code]||'',blocked=auto.length>0;
   return '<tr><td>'+esc(code)+'</td><td>'+esc(e['Employee Name'])+'</td><td>'+esc(e.Company)+'</td><td>'+(blocked?'<span class="status-pill status-'+auto[0].toLowerCase()+'">'+auto.join(' / ')+'</span>':(saved==='HP'||saved==='WOP'?'<span class="status-pill status-'+saved.toLowerCase()+'">'+saved+' — Special</span>':'<label class="attendance-check"><input type="checkbox" data-code="'+esc(code)+'" data-existing="'+esc(saved)+'" '+(saved==='P'?'checked':'')+' '+(saved&&!editMode?'disabled':'')+'><span>'+(saved==='A'?'<b class="status-pill status-a">A — Absent</b>':saved==='P'?'<b class="status-pill status-p">P — Present</b>':'<span class="muted-text">निवडा = P</span>')+'</span></label>'))+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<p>प्रथम कर्मचारी Import करा.</p>';
  const all=root.querySelector('#attSelectAll');
  const eligible=()=>[...root.querySelectorAll('input[data-code]')].filter(x=>!x.disabled);
  const syncAll=()=>{const list=eligible();all.checked=list.length>0&&list.every(x=>x.checked);all.indeterminate=list.some(x=>x.checked)&&!all.checked;};
  all.onchange=()=>{
   eligible().forEach(x=>{
    if(editMode){x.checked=all.checked;}
    else if(all.checked&&!x.dataset.existing){x.checked=true;}
    else if(!all.checked&&x.dataset.bulk==='1'){x.checked=false;}
    x.dataset.bulk=all.checked?'1':'0';
    const label=x.parentElement.querySelector('span');
    label.innerHTML=x.checked?'<b class="status-pill status-p">P — Present</b>':(x.dataset.existing==='A'?'<b class="status-pill status-a">A — Absent</b>':'<span class="muted-text">निवडा = P</span>');
   });
   all.indeterminate=false;
  };
  root.querySelectorAll('input[data-code]').forEach(ch=>ch.onchange=()=>{
   ch.dataset.bulk='0';
   const label=ch.parentElement.querySelector('span');
   label.innerHTML=ch.checked?'<b class="status-pill status-p">P — Present</b>':(ch.dataset.existing==='A'?'<b class="status-pill status-a">A — Absent</b>':'<span class="muted-text">निवडा = P</span>');
   syncAll();
  });
  syncAll();
 };
 draw();
 const deleteDay=root.querySelector('#deleteDay'),editDay=root.querySelector('#editDay');
 const refreshActions=()=>{const saved=read('daily',{})[root.querySelector('#attDate').value]||{},hasSaved=Object.keys(saved).length>0;deleteDay.hidden=!hasSaved;editDay.hidden=!hasSaved;editDay.textContent=editMode?'Editing — Save Changes':'Edit Saved Attendance';};
 editDay.onclick=()=>{editMode=!editMode;draw();refreshActions();root.querySelector('#attMsg').textContent=editMode?'Edit Mode सुरू आहे. बदल करून Save / Validate दाबा.':'Edit Mode बंद केले.';};
 refreshActions();
 root.querySelector('#attDate').onchange=()=>{editMode=false;host().replaceChildren();draw();refreshActions();};
 deleteDay.onclick=()=>{
  const date=root.querySelector('#attDate').value,db=read('daily',{}),saved=db[date]||{};
  if(!Object.keys(saved).length){root.querySelector('#attMsg').textContent='या दिनांकाची सेव्ह केलेली नोंद उपलब्ध नाही.';return;}
  const names=read('employees').filter(e=>Object.hasOwn(saved,String(e['Employee Code']))).map(e=>esc(e['Employee Name'])+' — '+esc(saved[String(e['Employee Code'])]));
  modal(host(),{title:'Daily Attendance Delete करायची?',body:date+' या दिवसाची संपूर्ण सेव्ह केलेली उपस्थिती कायमची काढली जाईल.',details:names.join('<br>'),confirmText:'होय, Delete करा',onConfirm:()=>{delete db[date];localStorage.setItem('attendance.daily',JSON.stringify(db));host().replaceChildren();root.querySelector('#attMsg').textContent='त्या दिवसाची Attendance Delete झाली.';editMode=false;draw();refreshActions();},onCancel:()=>host().replaceChildren()});
 };
 root.querySelector('#saveDay').onclick=()=>{
  const d=root.querySelector('#attDate').value,emps=read('employees'),daily=read('daily',{}),day={...(daily[d]||{})},missing=[];
  root.querySelectorAll('input[data-code]').forEach(ch=>{const code=ch.dataset.code;if(ch.checked)day[code]='P';else if(ch.dataset.existing==='A'&&!editMode)day[code]='A';else{delete day[code];missing.push(code);}});
  const finalConfirm=()=>{
   const summary=emps.filter(e=>Object.hasOwn(day,String(e['Employee Code']))).map(e=>esc(e['Employee Name'])+' — '+esc(day[String(e['Employee Code'])]));
   modal(host(),{title:'Attendance Confirm & Save?',body:d+' या तारखेची उपस्थिती खालीलप्रमाणे सेव्ह करायची आहे. कृपया तपासून खात्री करा.',details:summary.join('<br>')||'कोणतीही मॅन्युअल नोंद नाही.',confirmText:'होय, Confirm & Save',onConfirm:()=>{
    daily[d]=day;localStorage.setItem('attendance.daily',JSON.stringify(daily));host().replaceChildren();root.querySelector('#attMsg').textContent='Attendance सुरक्षितपणे सेव्ह झाली.';editMode=false;draw();refreshActions();
   },onCancel:()=>host().replaceChildren()});
  };
  if(missing.length){
   const names=emps.filter(e=>missing.includes(String(e['Employee Code']))).map(e=>esc(e['Employee Name'])+' ('+esc(e['Employee Code'])+')');
   host().innerHTML='<div class="attendance-modal-backdrop"><section class="attendance-3d-modal" role="dialog" aria-modal="true"><div class="modal-icon">!</div><h3>Attendance Validation</h3><p class="modal-question">'+missing.length+' कर्मचाऱ्यांची नोंद रिकामी आहे. त्यांना कोणता Status द्यायचा?</p><div class="modal-employee-list">'+names.join('<br>')+'</div><div class="modal-choice-buttons"><button class="choice-btn absent-btn" id="markAbsent"><b>A</b><span>Absent</span></button><button class="choice-btn present-btn" id="markPresent"><b>P</b><span>Present</span></button></div><button class="cancel-choice" id="cancelAttendance">Cancel — परत जा</button></section></div>';
   const choose=status=>{missing.forEach(c=>day[c]=status);finalConfirm();};
   host().querySelector('#markAbsent').onclick=()=>choose('A');host().querySelector('#markPresent').onclick=()=>choose('P');host().querySelector('#cancelAttendance').onclick=()=>host().replaceChildren();
   return;
  }
  finalConfirm();
 };
}
export function renderSpecialAttendance(root){
 const employees=read('employees');
 root.innerHTML='<h2 class="module-title">HP / WOP Entry</h2><p class="module-sub">HP किंवा WOP नोंदवण्यासाठी दिनांक आणि कर्मचारी निवडा.</p><div class="form-grid"><label>दिनांक<input type="date" id="specialDate" value="'+localDate()+'"></label><label>Status<select id="specialType"><option value="HP">HP</option><option value="WOP">WOP</option></select></label></div><div class="setup-toolbar"><label class="select-all-control"><input type="checkbox" id="specialAll"> सर्व पात्र कर्मचारी निवडा</label><span id="specialCount" class="muted-text">0 निवडले</span></div><div class="employee-pick-grid">'+employees.map(e=>'<label class="employee-pick"><input type="checkbox" class="special-pick" value="'+esc(e['Employee Code'])+'"><span><strong>'+esc(e['Employee Name'])+'</strong><small>'+esc(e['Employee Code'])+'</small></span></label>').join('')+'</div><button class="primary-btn" id="saveSpecial">Save HP / WOP</button><span id="specialMsg" class="inline-feedback"></span><div id="specialModal"></div><div class="saved-entries"><h3>नोंदवलेले HP / WOP</h3><div id="specialSaved"></div></div>';
 const picks=[...root.querySelectorAll('.special-pick')],all=root.querySelector('#specialAll'),count=root.querySelector('#specialCount');
 const refresh=()=>{count.textContent=picks.filter(x=>x.checked).length+' निवडले';const d=root.querySelector('#specialDate').value,rows=read('special',{})[d]||{};root.querySelector('#specialSaved').innerHTML=Object.entries(rows).filter(([c])=>employees.some(e=>String(e['Employee Code'])===c)).map(([c,s])=>'<div class="saved-entry"><strong>'+esc(employees.find(e=>String(e['Employee Code'])===c)?.['Employee Name']||c)+'</strong><span>'+esc(s)+'</span><button class="small-action" data-edit-special="'+esc(c)+'">Edit</button><button class="small-action" data-remove="'+esc(c)+'">Delete</button></div>').join('')||'<p class="muted-text">या तारखेसाठी नोंदी नाहीत.</p>';root.querySelectorAll('[data-edit-special]').forEach(b=>b.onclick=()=>{const code=b.dataset.editSpecial,p=picks.find(x=>x.value===code),existing=(read('special',{})[root.querySelector('#specialDate').value]||{})[code];picks.forEach(x=>x.checked=false);if(p&&!p.disabled)p.checked=true;root.querySelector('#specialType').value=existing||'HP';refresh();root.querySelector('#specialMsg').textContent='Edit निवडले आहे. Status बदलून Save HP / WOP दाबा.';});root.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{const date=root.querySelector('#specialDate').value,db=read('special',{}),day={...(db[date]||{})};modal(root.querySelector('#specialModal'),{title:'HP / WOP नोंद Delete करायची?',body:'ही विशेष उपस्थिती नोंद काढली जाईल.',details:esc(b.dataset.remove),onConfirm:()=>{delete day[b.dataset.remove];db[date]=day;localStorage.setItem('attendance.special',JSON.stringify(db));const daily=read('daily',{}),saved={...(daily[date]||{})};if(saved[b.dataset.remove]==='HP'||saved[b.dataset.remove]==='WOP')delete saved[b.dataset.remove];daily[date]=saved;localStorage.setItem('attendance.daily',JSON.stringify(daily));root.querySelector('#specialModal').replaceChildren();refresh();},onCancel:()=>root.querySelector('#specialModal').replaceChildren()});});};
 const applyEligibility=()=>picks.forEach(p=>{const e=employees.find(x=>String(x['Employee Code'])===p.value),conf=specialStatusConflict(e,root.querySelector('#specialDate').value,configs());p.disabled=conf.length>0;if(conf.length)p.checked=false;});
 applyEligibility();all.onchange=()=>{applyEligibility();picks.forEach(p=>{if(!p.disabled)p.checked=all.checked;});refresh();};
 picks.forEach(p=>p.onchange=refresh);root.querySelector('#specialDate').onchange=()=>{picks.forEach(p=>p.checked=false);applyEligibility();refresh();};
 root.querySelector('#saveSpecial').onclick=()=>{const date=root.querySelector('#specialDate').value,type=root.querySelector('#specialType').value,selected=picks.filter(p=>p.checked).map(p=>p.value);if(!date||!selected.length){root.querySelector('#specialMsg').textContent='दिनांक आणि किमान एक पात्र कर्मचारी निवडा.';return;}const conflicts=selected.map(c=>{const e=employees.find(x=>String(x['Employee Code'])===c);return {e,status:specialStatusConflict(e,date,configs())};}).filter(x=>x.status.length);if(conflicts.length){root.querySelector('#specialMsg').textContent='WO / CL / EL / H असलेल्या कर्मचाऱ्यांसाठी HP/WOP नोंद रोखली.';return;}modal(root.querySelector('#specialModal'),{title:'HP / WOP नोंद सेव्ह करायची?',body:date+' रोजी '+selected.length+' कर्मचाऱ्यांसाठी '+type+' लागू होईल.',details:selected.map(c=>esc(employees.find(e=>String(e['Employee Code'])===c)?.['Employee Name']||c)).join('<br>'),onConfirm:()=>{const db=read('special',{}),day={...(db[date]||{})};selected.forEach(c=>{day[c]=type;});db[date]=day;localStorage.setItem('attendance.special',JSON.stringify(db));const daily=read('daily',{});daily[date]={...(daily[date]||{}),...Object.fromEntries(selected.map(c=>[c,type]))};localStorage.setItem('attendance.daily',JSON.stringify(daily));root.querySelector('#specialModal').replaceChildren();root.querySelector('#specialMsg').textContent='नोंद सेव्ह झाली.';picks.forEach(p=>p.checked=false);refresh();},onCancel:()=>root.querySelector('#specialModal').replaceChildren()});};
 refresh();
}
