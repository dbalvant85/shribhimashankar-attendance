import {dateFieldMarkup,initDateFields} from './date-fields.js';
import {attachEmployeeDrawer} from './employee-drawer.js';
import {matchesEmployeeSearch} from './employee-search.js';
import {configuredStatuses,applySelectAll,specialStatusConflict,resolveAttendanceCellStatus} from './attendance-rules.js';
let dailyLoadWarning='',dailyLoadBlocked=false;
const read=(k,f=[])=>{
 try{return JSON.parse(localStorage.getItem('attendance.'+k)||JSON.stringify(f));}
 catch(error){
  if(k==='daily'){
   try{
    const recovery=JSON.parse(localStorage.getItem('attendance.daily.recovery')||'null');
    if(recovery?.records&&typeof recovery.records==='object'){
     dailyLoadWarning='मुख्य Attendance डेटा वाचताना अडचण आली. शेवटची Recovery Copy दाखवत आहोत; कृपया Save करण्याआधी Backup तपासा.';
     return recovery.records;
    }
   }catch{}
   dailyLoadBlocked=true;
   dailyLoadWarning='Attendance डेटा वाचता आला नाही आणि Recovery Copy उपलब्ध नाही. डेटा overwrite होऊ नये म्हणून Save बंद केले आहे.';
  }
  console.error('Attendance storage read failed:',k,error);
  return f;
 }
};
export const cleanEmployeeDisplayValue=value=>String(value??'').replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,'').replace(/\s+/g,' ').trim();
export const isAttendanceEmployee=e=>Boolean(cleanEmployeeDisplayValue(e?.['Employee Code'])&&cleanEmployeeDisplayValue(e?.['Employee Name']));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const groupOf=e=>{const c=String(e.Company||'').toLowerCase();return c.includes('prathamik')?'Prathamik':c.includes('madhyamik')?'Madhyamik':'Other';};
export const resolveConfiguredStatus=(emp,date,config={})=>configuredStatuses(emp,date,config);
const configs=()=>({weeklyOff:read('weeklyOff'),holidays:read('holidays'),leaves:read('leaves')});
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
function modal(host,{title,body,details='',confirmText='Confirm & Save',onConfirm,onCancel}){
 host.innerHTML='<div class="attendance-modal-backdrop"><section class="attendance-3d-modal" role="dialog" aria-modal="true"><div class="modal-icon">✓</div><h3>'+esc(title)+'</h3><p class="modal-question">'+esc(body)+'</p><div class="modal-employee-list">'+details+'</div><div class="modal-choice-buttons"><button type="button" class="choice-btn present-btn" data-confirm>'+esc(confirmText)+'</button><button type="button" class="cancel-choice" data-cancel>Cancel</button></div></section></div>';
 host.querySelector('[data-confirm]').onclick=onConfirm;host.querySelector('[data-cancel]').onclick=onCancel||(()=>host.replaceChildren());
}

const ATT_FILTERS=[{key:'Department',label:'Department'},{key:'Company',label:'Company'},{key:'Designation',label:'Designation'}];
function mountAttendanceFilters(host,employees,onChange){
 const selected={Department:null,Company:null,Designation:null};
 const values=key=>[...new Set(employees.map(e=>String(e[key]??'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 host.className='employee-filter-panel attendance-filter-panel';
 host.innerHTML='<div class="employee-filter-heading"><strong>कर्मचारी Filters</strong><span class="filter-all-state">✓ सर्व निवडले</span></div><div class="employee-filter-row">'+ATT_FILTERS.map(f=>'<details class="employee-filter" data-filter="'+f.key+'"><summary><span>'+f.label+'</span></summary><div class="employee-filter-menu"><label class="filter-option filter-select-all"><input type="checkbox" data-all checked><strong>Select All</strong></label>'+values(f.key).map(v=>'<label class="filter-option"><input type="checkbox" data-value="'+esc(v)+'"><span>'+esc(v)+'</span></label>').join('')+'</div></details>').join('')+'</div>';
 const update=()=>{for(const f of ATT_FILTERS){const section=host.querySelector('[data-filter="'+f.key+'"]'),all=section.querySelector('[data-all]'),checks=[...section.querySelectorAll('[data-value]')],chosen=checks.filter(x=>x.checked).map(x=>x.dataset.value);all.checked=chosen.length===0||chosen.length===checks.length;selected[f.key]=all.checked?null:new Set(chosen);}const filtered=ATT_FILTERS.some(f=>selected[f.key]!==null);host.querySelector('.filter-all-state').textContent=filtered?'निवडक कर्मचारी':'✓ सर्व निवडले';onChange(employees.filter(e=>ATT_FILTERS.every(f=>selected[f.key]===null||selected[f.key].has(String(e[f.key]??'').trim()))));};
 for(const f of ATT_FILTERS){const section=host.querySelector('[data-filter="'+f.key+'"]'),all=section.querySelector('[data-all]'),checks=[...section.querySelectorAll('[data-value]')];all.addEventListener('change',()=>{checks.forEach(x=>x.checked=false);update();});checks.forEach(x=>x.addEventListener('change',update));section.addEventListener('toggle',()=>{if(section.open)host.querySelectorAll('.employee-filter[open]').forEach(other=>{if(other!==section)other.open=false;});});section.querySelector('.employee-filter-menu').addEventListener('click',e=>{if(e.target.matches('input')){setTimeout(()=>{section.open=false;},0);}});}
 update();
}

export function renderAttendance(root){
 const employees=read('employees').filter(isAttendanceEmployee);
 const employeeByCode=new Map(employees.map(e=>[String(e['Employee Code']),e]));
 const now=new Date();
 const pad=n=>String(n).padStart(2,'0');
 const monthKey=localDate().slice(0,7);
 let editMode=false,filteredEmployees=employees,bulkApplied=new Set();
 const incompleteEmployeeCount=employees.filter(e=>!['Department','Company'].every(k=>String(e[k]??'').trim())).length;
 root.innerHTML='<h2 class="module-title">Daily Attendance</h2>'+(incompleteEmployeeCount?'<p class="inline-feedback">'+incompleteEmployeeCount+' कर्मचाऱ्यांची Department / Company माहिती अपूर्ण आहे; तरीही त्यांना Attendance यादीत दाखवले आहे.</p>':'')+'<section class="monthly-attendance-head"><label class="att-month-picker-label">महिना निवडा<button type="button" id="attMonthOpen" class="att-month-open"></button><input id="attMonth" type="month" value="'+monthKey+'" hidden></label><div id="attendanceFilters"></div><label class="attendance-supreme"><input type="checkbox" id="attSupreme"><span><strong>SUPREME SELECT ALL</strong><small>संपूर्ण महिन्यातील सर्व पात्र कर्मचारी — P</small></span></label></section><div class="monthly-attendance-toolbar"><div class="attendance-month-actions"><button class="primary-btn" id="saveMonth">Save Monthly Attendance</button><button class="small-action" id="editMonth" type="button">Edit Saved Attendance</button></div><span id="monthCount" class="muted-text"></span></div><div id="attRows" class="monthly-attendance-grid-host"></div><div id="attMsg" class="inline-feedback" aria-live="polite"></div><div id="attendanceModalHost"></div>';
 const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const monthInput=root.querySelector('#attMonth'),monthButton=root.querySelector('#attMonthOpen');
 const syncMonthButton=()=>{const [y,m]=monthInput.value.split('-').map(Number);monthButton.textContent=monthNames[m-1]+' '+y+'  ▾';};syncMonthButton();
 monthButton.onclick=()=>{if(root.querySelector('.att-month-modal-backdrop'))return;const [initialYear,initialMonth]=monthInput.value.split('-').map(Number);const overlay=document.createElement('div');overlay.className='att-month-modal-backdrop';const years=Array.from({length:21},(_,i)=>initialYear-10+i);
 overlay.innerHTML='<section class="att-month-modal" role="dialog" aria-modal="true"><div class="att-month-modal-kicker">BIOMETRIC ATTENDANCE</div><h3>महिना निवडा</h3><div class="att-month-selects"><label>महिना<select id="pickMonth">'+monthNames.map((m,i)=>'<option value="'+(i+1)+'" '+(i+1===initialMonth?'selected':'')+'>'+m+'</option>').join('')+'</select></label><label>वर्ष<select id="pickYear">'+years.map(y=>'<option '+(y===initialYear?'selected':'')+'>'+y+'</option>').join('')+'</select></label></div><div class="att-month-modal-actions"><button type="button" data-cancel>रद्द करा</button><button type="button" data-apply>महिना लागू करा</button></div></section>';document.body.append(overlay);
 overlay.querySelector('[data-cancel]').onclick=()=>overlay.remove();overlay.querySelector('[data-apply]').onclick=()=>{monthInput.value=overlay.querySelector('#pickYear').value+'-'+pad(Number(overlay.querySelector('#pickMonth').value));overlay.remove();syncMonthButton();bulkApplied.clear();editMode=false;draw();};overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();});};
 const dateList=()=>{const value=root.querySelector('#attMonth').value;if(!value)return[];const [y,m]=value.split('-').map(Number),n=new Date(y,m,0).getDate(),week=['रवि','सोम','मंगळ','बुध','गुरु','शुक्र','शनि'];return Array.from({length:n},(_,i)=>{const d=new Date(y,m-1,i+1);return {date:y+'-'+pad(m)+'-'+pad(i+1),day:i+1,weekday:week[d.getDay()]};});};
 const eligibleFor=(employee,date,cfg)=>configuredStatuses(employee,date,cfg).length===0;
 const draw=()=>{
  const dates=dateList(),daily=read('daily',{}),cfg=configs();
  if(dailyLoadWarning)root.querySelector('#attMsg').textContent=dailyLoadWarning;
  const summaryCodes=['P','A','L','H','HP','WO','WOP'];
  const cells=filteredEmployees.map(e=>{const code=String(e['Employee Code']);const totals=Object.fromEntries(summaryCodes.map(x=>[x,0]));const rowCells=dates.map(({date})=>{const auto=configuredStatuses(e,date,cfg),saved=(daily[date]||{})[code]||'',status=resolveAttendanceCellStatus(e,date,saved,cfg);if(status==='CL'||status==='EL')totals.L++;else if(Object.hasOwn(totals,status))totals[status]++;if(auto.length)return '<td><span class="status-pill status-'+auto[0].toLowerCase()+'">'+esc(auto.join('/'))+'</span></td>';if(saved==='HP'||saved==='WOP')return '<td><span class="status-pill status-'+saved.toLowerCase()+'">'+saved+'</span></td>';const checked=status==='P',disabled=(saved&&!editMode)||saved==='A';return '<td><label class="monthly-att-cell"><input type="checkbox" data-code="'+esc(code)+'" data-date="'+date+'" data-saved="'+esc(saved)+'" '+(checked?'checked':'')+' '+(disabled?'disabled':'')+'><span>'+ (saved==='A'?'A':checked?'P':'—')+'</span></label></td>';}).join('');return '<tr data-employee-code="'+esc(code)+'"><td class="monthly-employee-code">'+esc(cleanEmployeeDisplayValue(code))+'</td><td class="monthly-employee-name">'+esc(cleanEmployeeDisplayValue(e['Employee Name']))+'</td>'+rowCells+summaryCodes.map(k=>'<td class="attendance-summary-cell" data-summary-code="'+k+'">'+totals[k]+'</td>').join('')+'</tr>';}).join('');
  const headers=dates.map(({date,day,weekday})=>'<th class="monthly-date-head"><div class="monthly-date-label"><strong>'+day+'</strong><small>'+weekday+'</small></div><label title="या तारखेचे सर्व पात्र कर्मचारी P"><input type="checkbox" data-date-all="'+date+'" aria-label="'+day+' '+weekday+' Select All"><span>All</span></label></th>').join('')+summaryCodes.map(k=>'<th class="attendance-summary-head">'+k+'</th>').join('');
  root.querySelector('#attRows').innerHTML=dates.length?'<div class="monthly-attendance-scroll"><table class="monthly-attendance-table"><thead><tr><th class="monthly-employee-code">Code</th><th class="monthly-employee-name">कर्मचारी / नाव</th>'+headers+'</tr></thead><tbody>'+cells+'</tbody></table></div>':'<p>महिना निवडा.</p>';
  const refreshEmployeeSummary=(code)=>{const employee=employeeByCode.get(String(code));if(!employee)return;const totals=Object.fromEntries(summaryCodes.map(x=>[x,0]));for(const {date} of dates){const auto=configuredStatuses(employee,date,cfg),saved=(daily[date]||{})[code]||'',checkbox=root.querySelector('input[data-code="'+code+'"][data-date="'+date+'"]'),status=resolveAttendanceCellStatus(employee,date,checkbox?(checkbox.checked?'P':saved):saved,cfg);if(status==='CL'||status==='EL')totals.L++;else if(Object.hasOwn(totals,status))totals[status]++;}const row=root.querySelector('tr[data-employee-code="'+code+'"]');if(row)summaryCodes.forEach(k=>{const cell=row.querySelector('[data-summary-code="'+k+'"]');if(cell)cell.textContent=totals[k];});};
  const updateHeaderChecks=()=>{for(const h of dates){const boxes=[...root.querySelectorAll('input[data-code][data-date="'+h.date+'"]:not(:disabled)')],all=root.querySelector('[data-date-all="'+h.date+'"]');if(all){all.checked=boxes.length>0&&boxes.every(x=>x.checked);all.indeterminate=boxes.some(x=>x.checked)&&!all.checked;}}const all=root.querySelector('#attSupreme'),boxes=[...root.querySelectorAll('input[data-code]:not(:disabled)')];all.checked=boxes.length>0&&boxes.every(x=>x.checked);all.indeterminate=boxes.some(x=>x.checked)&&!all.checked;root.querySelector('#monthCount').textContent=dates.length+' दिवस · '+filteredEmployees.length+' कर्मचारी';};
  root.querySelectorAll('input[data-code]').forEach(ch=>ch.onchange=()=>{const key=ch.dataset.date+'|'+ch.dataset.code;if(ch.checked)bulkApplied.delete(key);const span=ch.parentElement.querySelector('span');span.textContent=ch.checked?'P':'—';refreshEmployeeSummary(ch.dataset.code);updateHeaderChecks();});
  root.querySelectorAll('[data-date-all]').forEach(all=>all.onchange=()=>{const date=all.dataset.dateAll,boxes=[...root.querySelectorAll('input[data-code][data-date="'+date+'"]:not(:disabled)')],day=(daily[date]||{}),targets=boxes.filter(ch=>{const e=employeeByCode.get(ch.dataset.code);return eligibleFor(e,date,cfg)&&(!day[ch.dataset.code]||day[ch.dataset.code]==='P'||editMode);});targets.forEach(ch=>{ch.checked=all.checked;const key=date+'|'+ch.dataset.code;if(all.checked)bulkApplied.add(key);else bulkApplied.delete(key);ch.parentElement.querySelector('span').textContent=ch.checked?'P':'—';});boxes.forEach(ch=>refreshEmployeeSummary(ch.dataset.code));updateHeaderChecks();});
  root.querySelector('#attSupreme').onchange=()=>{const checked=root.querySelector('#attSupreme').checked;for(const {date} of dates){const boxes=[...root.querySelectorAll('input[data-code][data-date="'+date+'"]:not(:disabled)')],day=(daily[date]||{});boxes.forEach(ch=>{const employee=filteredEmployees.find(x=>String(x['Employee Code'])===ch.dataset.code);if(!eligibleFor(employee,date,cfg))return;const key=date+'|'+ch.dataset.code;if(checked){if(!day[ch.dataset.code]||day[ch.dataset.code]==='P'||editMode){ch.checked=true;bulkApplied.add(key);}}else if(bulkApplied.has(key)){ch.checked=false;bulkApplied.delete(key);}ch.parentElement.querySelector('span').textContent=ch.checked?'P':'—';});}filteredEmployees.forEach(e=>refreshEmployeeSummary(String(e['Employee Code'])));updateHeaderChecks();};
  updateHeaderChecks();
 };
 mountAttendanceFilters(root.querySelector('#attendanceFilters'),employees,list=>{filteredEmployees=list;bulkApplied.clear();draw();});
 draw();
 root.querySelector('#attMonth').onchange=()=>{bulkApplied.clear();editMode=false;draw();};
 root.querySelector('#editMonth').onclick=()=>{editMode=!editMode;bulkApplied.clear();draw();root.querySelector('#editMonth').textContent=editMode?'Edit Mode सुरू':'Edit Saved Attendance';root.querySelector('#attMsg').textContent=editMode?'या महिन्यातील सेव्ह केलेल्या नोंदी Edit करता येतील.':'Edit Mode बंद.';};
 root.querySelector('#saveMonth').onclick=()=>{
  if(dailyLoadBlocked){root.querySelector('#attMsg').textContent=dailyLoadWarning;return;}
  const daily=read('daily',{}),dates=dateList(),visibleCodes=new Set(filteredEmployees.map(e=>String(e['Employee Code']))),deleted=[];
  for(const {date} of dates){
   const day={...(daily[date]||{})};
   for(const ch of root.querySelectorAll('input[data-code][data-date="'+date+'"]')){
    const code=ch.dataset.code;
    if(ch.checked)day[code]='P';
    else if(editMode&&day[code]==='P'&&visibleCodes.has(code)){deleted.push({date,code});delete day[code];}
   }
   daily[date]=day;
  }
  const commit=()=>{
   const storageKey='attendance.daily',snapshotKey='attendance.daily.recovery';
   const previous=localStorage.getItem(storageKey)||'{}',next=JSON.stringify(daily);
   try{
    // Keep a last-known-good copy before any monthly write. If storage is full,
    // abort instead of risking the only copy of the attendance register.
    localStorage.setItem(snapshotKey,JSON.stringify({savedAt:new Date().toISOString(),month:monthInput.value,records:JSON.parse(previous)}));
    localStorage.setItem(storageKey,next);
    const verified=localStorage.getItem(storageKey);
    if(verified!==next)throw new Error('सेव्ह केलेला डेटा पडताळता आला नाही.');
   }catch(error){
    try{localStorage.setItem(storageKey,previous);}catch(restoreError){}
    root.querySelector('#attMsg').textContent='Attendance सेव्ह झाले नाही. आधीचा डेटा जतन करण्याचा प्रयत्न केला आहे. Storage जागा तपासा. '+(error?.message||'');
    return;
   }
   bulkApplied.clear();editMode=false;root.querySelector('#editMonth').textContent='Edit Saved Attendance';root.querySelector('#attMsg').textContent='महिन्याची उपस्थिती सेव्ह व पडताळली गेली. Recovery Copy देखील तयार आहे.';draw();
  };
  if(deleted.length){
   const names=deleted.slice(0,25).map(x=>esc(employeeByCode.get(x.code)?.['Employee Name']||x.code)+' · '+esc(x.date)).join('<br>')+(deleted.length>25?'<br>… आणि '+(deleted.length-25)+' इतर':'');
   modal(root.querySelector('#attendanceModalHost'),{title:'Saved Attendance Delete करायची?',body:'Edit Mode मध्ये '+deleted.length+' P नोंदी काढल्या जाणार आहेत. खात्री असल्यासच Confirm करा.',details:names,confirmText:'Confirm Delete & Save',onConfirm:()=>{root.querySelector('#attendanceModalHost').replaceChildren();commit();},onCancel:()=>root.querySelector('#attendanceModalHost').replaceChildren()});
   return;
  }
  commit();
 };
}
// HP/WOP employee drawer includes live name and Employee Code search.
export function renderSpecialAttendance(root){
 const employees=read('employees').filter(isAttendanceEmployee);
 const employeeByCode=new Map(employees.map(e=>[String(e['Employee Code']),e]));
 root.innerHTML='<h2 class="module-title">HP / WOP Entry</h2><p class="module-sub">HP किंवा WOP नोंदवण्यासाठी दिनांक आणि कर्मचारी निवडा.</p><div class="form-grid">'+dateFieldMarkup('specialDate','दिनांक',localDate())+'<label>Status<select id="specialType"><option value="HP">HP</option><option value="WOP">WOP</option></select></label></div><div class="setup-toolbar"><label class="select-all-control"><input type="checkbox" id="specialAll"> सर्व पात्र कर्मचारी निवडा</label><span id="specialCount" class="muted-text">0 निवडले</span></div><div id="specialEmployeeList" class="employee-pick-grid"><label class="special-search-wrap"><span>🔎 कर्मचारी शोधा</span><input type="search" id="specialEmployeeSearch" autocomplete="off" placeholder="नाव किंवा Employee Code टाइप करा"></label>'+employees.map(e=>'<label class="employee-pick"><input type="checkbox" class="special-pick" value="'+esc(e['Employee Code'])+'"><span><strong>'+esc(e['Employee Name'])+'</strong><small>'+esc(e['Employee Code'])+'</small></span></label>').join('')+'</div><button class="primary-btn" id="saveSpecial">Save HP / WOP</button><span id="specialMsg" class="inline-feedback"></span><div id="specialModal"></div><div class="saved-entries"><h3>नोंदवलेले HP / WOP</h3><div id="specialSaved"></div></div>';
  initDateFields(root);
 const picks=[...root.querySelectorAll('.special-pick')],all=root.querySelector('#specialAll'),count=root.querySelector('#specialCount');
 const updateDrawerCount=attachEmployeeDrawer(root,root.querySelector('#specialEmployeeList'),{title:'HP / WOP कर्मचारी निवडा',count:()=>picks.filter(x=>x.checked).length+' निवडले'});
 const search=root.querySelector('#specialEmployeeSearch');
 const filterEmployees=()=>{const term=search.value;root.querySelectorAll('#specialEmployeeList .employee-pick').forEach(card=>{const employee=employeeByCode.get(card.querySelector('.special-pick')?.value);card.hidden=!matchesEmployeeSearch(employee,term);});};
 search.addEventListener('input',filterEmployees);
 const refresh=()=>{count.textContent=picks.filter(x=>x.checked).length+' निवडले';updateDrawerCount();const d=root.querySelector('#specialDate').value,rows=read('special',{})[d]||{};root.querySelector('#specialSaved').innerHTML=Object.entries(rows).filter(([c])=>employeeByCode.has(c)).map(([c,s])=>'<div class="saved-entry"><strong>'+esc(employeeByCode.get(c)?.['Employee Name']||c)+'</strong><span>'+esc(s)+'</span><button class="small-action" data-edit-special="'+esc(c)+'">Edit</button><button class="small-action" data-remove="'+esc(c)+'">Delete</button></div>').join('')||'<p class="muted-text">या तारखेसाठी नोंदी नाहीत.</p>';root.querySelectorAll('[data-edit-special]').forEach(b=>b.onclick=()=>{const code=b.dataset.editSpecial,p=picks.find(x=>x.value===code),existing=(read('special',{})[root.querySelector('#specialDate').value]||{})[code];picks.forEach(x=>x.checked=false);if(p&&!p.disabled)p.checked=true;root.querySelector('#specialType').value=existing||'HP';refresh();root.querySelector('#specialMsg').textContent='Edit निवडले आहे. Status बदलून Save HP / WOP दाबा.';});root.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{const date=root.querySelector('#specialDate').value,db=read('special',{}),day={...(db[date]||{})};modal(root.querySelector('#specialModal'),{title:'HP / WOP नोंद Delete करायची?',body:'ही विशेष उपस्थिती नोंद काढली जाईल.',details:esc(b.dataset.remove),onConfirm:()=>{delete day[b.dataset.remove];db[date]=day;localStorage.setItem('attendance.special',JSON.stringify(db));const daily=read('daily',{}),saved={...(daily[date]||{})};if(saved[b.dataset.remove]==='HP'||saved[b.dataset.remove]==='WOP')delete saved[b.dataset.remove];daily[date]=saved;localStorage.setItem('attendance.daily',JSON.stringify(daily));root.querySelector('#specialModal').replaceChildren();refresh();},onCancel:()=>root.querySelector('#specialModal').replaceChildren()});});};
 const applyEligibility=()=>picks.forEach(p=>{const e=employeeByCode.get(p.value),conf=specialStatusConflict(e,root.querySelector('#specialDate').value,configs());p.disabled=conf.length>0;if(conf.length)p.checked=false;});
 applyEligibility();all.onchange=()=>{applyEligibility();picks.forEach(p=>{if(!p.disabled)p.checked=all.checked;});refresh();};
 picks.forEach(p=>p.onchange=refresh);root.querySelector('#specialDate').onchange=()=>{picks.forEach(p=>p.checked=false);applyEligibility();refresh();};
 root.querySelector('#saveSpecial').onclick=()=>{const date=root.querySelector('#specialDate').value,type=root.querySelector('#specialType').value,selected=picks.filter(p=>p.checked).map(p=>p.value);if(!date||!selected.length){root.querySelector('#specialMsg').textContent='दिनांक आणि किमान एक पात्र कर्मचारी निवडा.';return;}const conflicts=selected.map(c=>{const e=employeeByCode.get(c);return {e,status:specialStatusConflict(e,date,configs())};}).filter(x=>x.status.length);if(conflicts.length){root.querySelector('#specialMsg').textContent='WO / CL / EL / H असलेल्या कर्मचाऱ्यांसाठी HP/WOP नोंद रोखली.';return;}modal(root.querySelector('#specialModal'),{title:'HP / WOP नोंद सेव्ह करायची?',body:date+' रोजी '+selected.length+' कर्मचाऱ्यांसाठी '+type+' लागू होईल.',details:selected.map(c=>esc(employeeByCode.get(c)?.['Employee Name']||c)).join('<br>'),onConfirm:()=>{const db=read('special',{}),day={...(db[date]||{})};selected.forEach(c=>{day[c]=type;});db[date]=day;localStorage.setItem('attendance.special',JSON.stringify(db));const daily=read('daily',{});daily[date]={...(daily[date]||{}),...Object.fromEntries(selected.map(c=>[c,type]))};localStorage.setItem('attendance.daily',JSON.stringify(daily));root.querySelector('#specialModal').replaceChildren();root.querySelector('#specialMsg').textContent='नोंद सेव्ह झाली.';picks.forEach(p=>p.checked=false);refresh();},onCancel:()=>root.querySelector('#specialModal').replaceChildren()});};
 refresh();
}
