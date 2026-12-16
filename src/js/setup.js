import {reconcileAutoStatuses} from './attendance-rules.js';
import {dateFieldMarkup,initDateFields,setDateField,todayISO} from './date-fields.js';
import {attachEmployeeDrawer} from './employee-drawer.js';
import {matchesEmployeeSearch} from './employee-search.js';
import {WEEKLY_FILTERS,filterWeeklyEmployees,buildWeeklyOffEntries,createWeeklyOffSelectionMap} from './weekly-off-filters.js';
import {HOLIDAY_FILTERS,filterHolidayEmployees,getLockedHolidayEmployeeCodes,mergeHolidayEntry} from './holiday-selection.js';
const read=k=>{try{return JSON.parse(localStorage.getItem('attendance.'+k)||'[]');}catch(error){console.error('Setup storage read failed:',k,error);return[];}};
const isAttendanceEmployee=e=>String(e?.['Employee Code']??'').trim()&&String(e?.['Employee Name']??'').trim();
const write=(k,v)=>localStorage.setItem('attendance.'+k,JSON.stringify(v));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const formatSavedDate=value=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return String(value||'');const [y,m,d]=value.split('-').map(Number);const month=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][m-1];return d.toString().padStart(2,'0')+'-'+month+'-'+y;};
const editIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16.5V20h3.5L19 8.5 15.5 5 4 16.5Zm17-10.9a1 1 0 0 0 0-1.4l-1.2-1.2a1 1 0 0 0-1.4 0l-1.7 1.7 2.6 2.6L21 5.6Z"/></svg>';
const deleteIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l-1 14H7L6 7Zm3-3h6l1 2H8l1-2ZM4 5h16v2H4V5Z"/></svg>';
const cfg=()=>({weeklyOff:read('weeklyOff'),holidays:read('holidays'),leaves:read('leaves')});
function confirmCard(root,title,body,details,yes,no){
 const host=root.querySelector('#setupModal');
 host.innerHTML='<div class="attendance-modal-backdrop"><section class="attendance-3d-modal" role="dialog" aria-modal="true"><div class="modal-icon">✓</div><h3>'+esc(title)+'</h3><p class="modal-question">'+esc(body)+'</p><div class="modal-employee-list">'+details+'</div><div class="modal-choice-buttons"><button type="button" class="choice-btn present-btn" id="setupConfirm">Confirm & Save</button><button type="button" class="cancel-choice" id="setupCancel">Cancel</button></div></section></div>';
 host.querySelector('#setupConfirm').onclick=()=>{yes();host.replaceChildren();};
 host.querySelector('#setupCancel').onclick=()=>{no?.();host.replaceChildren();};
}
function impactSummary(result){return result.affected.slice(0,30).map(x=>esc(x.date)+' · '+esc(x.employee)+' · '+esc(x.from)+' → '+esc(x.to)).join('<br>')+(result.affected.length>30?'<br>… आणि '+(result.affected.length-30)+' इतर बदल':'')||'जतन केलेल्या Daily Attendance मध्ये कोणताही Auto Status बदलणार नाही.';}
function saveWithReconciliation(root,key,oldList,newList,title,body){
 const oldConfig=cfg(),newConfig={...oldConfig,[key]:newList},daily=JSON.parse(localStorage.getItem('attendance.daily')||'{}'),dates=Object.keys(daily).sort(),from=dates[0]||'0000-01-01',to=dates.at(-1)||'9999-12-31',emps=read('employees'),result=reconcileAutoStatuses(daily,emps,oldConfig,newConfig,from,to);
 confirmCard(root,title,body,impactSummary(result),()=>{write(key,newList);localStorage.setItem('attendance.daily',JSON.stringify(result.daily));root.querySelector('#setupMsg').textContent='बदल सेव्ह झाले.';renderSetup(root,key==='weeklyOff'?'weekly':key==='holidays'?'holidays':'leaves');},()=>{});
}
export function renderSetup(root,type){
 root.classList.toggle('setup-holidays',type==='holidays');
 root.classList.toggle('setup-leaves',type==='leaves');
 const employees=read('employees').filter(isAttendanceEmployee),employeeByCode=new Map(employees.map(e=>[String(e['Employee Code']),e])),key={weekly:'weeklyOff',holidays:'holidays',leaves:'leaves'}[type],entries=read(key);
 root.innerHTML='<div id="setupModal"></div><div class="module-head page-title-only"><h2 class="module-title">'+({weekly:'Weekly Off Setup',holidays:'Public Holiday Setup',leaves:'Leave Entry'}[type])+'</h2></div><div id="setupForm"></div><div id="setupMsg" class="inline-feedback" role="status"></div><div class="saved-entries"><h3>Saved Entries — Edit / Delete</h3><div id="setupSaved"></div></div>';
 const form=root.querySelector('#setupForm');
 if(type==='weekly'){
  // Keep every employee's day selections in memory while filters change.
  // The map is initialized from saved Weekly Off entries and is never rebuilt
  // from only the currently visible subset.
  // Restore checked weekdays from the persisted Weekly Off entries.
  // Never reference an undeclared temporary map: it previously stopped the
  // entire setup form from rendering on device.
  const selectedByCode=createWeeklyOffSelectionMap(employees,entries);
  let filteredEmployees=[...employees];
  form.innerHTML='<div id="weeklyFilters"></div><div id="weeklyEmployeeList" class="weekly-table-wrap"></div><div class="setup-actions"><button class="primary-btn" id="saveWeekly">Save Weekly Off</button><button class="ghost-btn" id="clearWeekly">Clear All</button></div>';
  const filterHost=form.querySelector('#weeklyFilters');
  const filterDefs=WEEKLY_FILTERS;
  const filterSelected={Department:null,Company:null,Designation:null};
  const filterValues=key=>[...new Set(employees.map(e=>String(e[key]??'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  filterHost.className='employee-filter-panel attendance-filter-panel';
  filterHost.innerHTML='<div class="employee-filter-heading"><strong>कर्मचारी Filters</strong><span class="filter-all-state">✓ सर्व निवडले</span></div><div class="employee-filter-row">'+filterDefs.map(f=>'<details class="employee-filter" data-filter="'+f.key+'"><summary><span>'+f.label+'</span><b>▾</b></summary><div class="employee-filter-menu"><label class="filter-option filter-select-all"><input type="checkbox" data-all checked><strong>Select All</strong></label>'+filterValues(f.key).map(v=>'<label class="filter-option"><input type="checkbox" data-value="'+esc(v)+'"><span>'+esc(v)+'</span></label>').join('')+'</div></details>').join('')+'</div>';
  const updateFilters=()=>{
   for(const f of filterDefs){
    const section=filterHost.querySelector('[data-filter="'+f.key+'"]'),all=section.querySelector('[data-all]'),checks=[...section.querySelectorAll('[data-value]')],chosen=checks.filter(x=>x.checked).map(x=>x.dataset.value);
    all.checked=chosen.length===0||chosen.length===checks.length;
    filterSelected[f.key]=all.checked?null:new Set(chosen);
   }
   const active=filterDefs.some(f=>filterSelected[f.key]!==null);
   filterHost.querySelector('.filter-all-state').textContent=active?'निवडक कर्मचारी':'✓ सर्व निवडले';
   filteredEmployees=filterWeeklyEmployees(employees,filterSelected);
   drawWeeklyTable();
  };
  for(const f of filterDefs){
   const section=filterHost.querySelector('[data-filter="'+f.key+'"]'),all=section.querySelector('[data-all]'),checks=[...section.querySelectorAll('[data-value]')];
   all.addEventListener('change',()=>{checks.forEach(x=>x.checked=false);updateFilters();});
   checks.forEach(x=>x.addEventListener('change',()=>{if(f.key==='Company'&&x.checked)checks.filter(other=>other!==x).forEach(other=>other.checked=false);updateFilters();}));
   section.addEventListener('toggle',()=>{if(section.open)filterHost.querySelectorAll('.employee-filter[open]').forEach(other=>{if(other!==section)other.open=false;});});
   section.querySelector('.employee-filter-menu').addEventListener('click',e=>{if(e.target.matches('input'))setTimeout(()=>{section.open=false;},0);});
  }
  const drawWeeklyTable=()=>{
   const host=form.querySelector('#weeklyEmployeeList');
   const rows=filteredEmployees.map(e=>{
    const code=String(e['Employee Code']),selected=selectedByCode.get(code)||new Set();
    return '<tr data-employee-code="'+esc(code)+'"><th scope="row"><strong>'+esc(e['Employee Name'])+'</strong><small>'+esc(code)+'</small></th>'+days.map((d,n)=>'<td><input class="weekly-day" type="checkbox" data-code="'+esc(code)+'" data-day="'+n+'" '+(selected.has(n)?'checked':'')+'></td>').join('')+'</tr>';
   }).join('');
   host.innerHTML='<table class="employee-table weekly-table"><thead><tr><th scope="col">कर्मचारी</th>'+days.map((d,i)=>'<th scope="col">'+d.slice(0,3)+'<label class="weekly-col-all"><input type="checkbox" data-day-all="'+i+'" aria-label="'+d+' सर्व निवडा"><small>All</small></label></th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table>';
   const checks=[...host.querySelectorAll('.weekly-day')];
   const sync=day=>{
    const col=checks.filter(c=>Number(c.dataset.day)===day),master=host.querySelector('[data-day-all="'+day+'"]');
    if(master){master.checked=col.length>0&&col.every(c=>c.checked);master.indeterminate=col.some(c=>c.checked)&&!master.checked;}
   };
   days.forEach((_,i)=>{
    const master=host.querySelector('[data-day-all="'+i+'"]');sync(i);
    master.onchange=()=>{checks.filter(c=>Number(c.dataset.day)===i).forEach(c=>{c.checked=master.checked;const set=selectedByCode.get(c.dataset.code)||new Set();if(c.checked)set.add(i);else set.delete(i);selectedByCode.set(c.dataset.code,set);});sync(i);};
   });
   checks.forEach(c=>c.onchange=()=>{
    const day=Number(c.dataset.day),set=selectedByCode.get(c.dataset.code)||new Set();
    if(c.checked)set.add(day);else set.delete(day);
    selectedByCode.set(c.dataset.code,set);sync(day);
   });
  };
  form.querySelector('#clearWeekly').onclick=()=>{
   selectedByCode.forEach((set,code)=>selectedByCode.set(code,new Set()));
   drawWeeklyTable();
  };
  form.querySelector('#saveWeekly').onclick=()=>{
   const next=buildWeeklyOffEntries(employees,selectedByCode);
   saveWithReconciliation(root,key,entries,next,'Weekly Off बदल सेव्ह करायचा?','साप्ताहिक सुट्टीतील बदल लागू होतील. प्रभावित Attendance खाली दाखवले आहे.');
  };
  drawWeeklyTable();
  root.querySelector('#setupSaved').innerHTML=entries.map(x=>{const e=employeeByCode.get(String(x.employeeCode));return '<div class="saved-entry"><strong>'+esc(e?.['Employee Name']||x.employeeCode)+'</strong><span>'+x.days.map(d=>days[d].slice(0,3)).join(', ')+'</span><button type="button" class="small-action weekly-icon-action edit-weekly" data-edit-code="'+esc(x.employeeCode)+'" aria-label="Edit Weekly Off" title="Edit">'+editIcon+'</button><button type="button" class="small-action weekly-icon-action delete-setup" data-code="'+esc(x.employeeCode)+'" aria-label="Delete Weekly Off" title="Delete">'+deleteIcon+'</button></div>';}).join('')||'<p class="muted-text">Weekly Off सेट केलेले नाहीत.</p>';
  root.querySelectorAll('.edit-weekly').forEach(b=>b.onclick=()=>{
   const code=b.dataset.editCode;
   if(!form.querySelector('tr[data-employee-code="'+CSS.escape(code)+'"]')){
    filterHost.querySelectorAll('.employee-filter [data-value]').forEach(x=>x.checked=false);
    filterHost.querySelectorAll('.employee-filter [data-all]').forEach(x=>x.checked=true);
    updateFilters();
   }
   const row=form.querySelector('tr[data-employee-code="'+CSS.escape(code)+'"]');
   if(row){row.classList.add('weekly-editing-row');row.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'});}
  });
  root.querySelectorAll('.delete-setup').forEach(b=>b.onclick=()=>{
   const next=entries.filter(x=>String(x.employeeCode)!==b.dataset.code);
   saveWithReconciliation(root,key,entries,next,'Weekly Off Delete करायचा?','या कर्मचाऱ्याचा Weekly Off सेटअप काढला जाईल.');
  });
  return;
 }
 const editing={index:null};
 const holiday=type==='holidays';
 const filterId=holiday?'publicHolidayFilters':'leaveEntryFilters';
 const filterMarkup='<div class="employee-filter-panel attendance-filter-panel" id="'+filterId+'"><div class="employee-filter-heading"><strong>कर्मचारी Filters</strong><span class="filter-all-state">✓ सर्व निवडले</span></div><div class="employee-filter-row">'+HOLIDAY_FILTERS.map(f=>'<details class="employee-filter" data-filter="'+f.key+'"><summary><span>'+f.label+'</span><b>▾</b></summary><div class="employee-filter-menu"><label class="filter-option filter-select-all"><input type="checkbox" data-all checked><strong>Select All</strong></label>'+[...new Set(employees.map(e=>String(e[f.key]??'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b)).map(v=>'<label class="filter-option"><input type="checkbox" data-value="'+esc(v)+'"><span>'+esc(v)+'</span></label>').join('')+'</div></details>').join('')+'</div></div>';
 const dateFields='<div class="form-grid">'+dateFieldMarkup('from','From Date')+dateFieldMarkup('to','To Date')+'</div>';
 const reasonField='<div class="form-grid"><label class="form-span holiday-reason-field">Reason<input id="reason" type="text" placeholder="सुट्टीचे कारण"></label></div>';
 const leaveField='<label>Leave Type<select id="leave"><option value="CL">CL — Casual Leave</option><option value="EL">EL — Earned Leave</option></select></label>';
 const employeeCards=employees.map(e=>'<label class="employee-pick" data-department="'+esc(String(e.Department||'').trim())+'" data-company="'+esc(String(e.Company||'').trim())+'" data-designation="'+esc(String(e.Designation||'').trim())+'"><input type="checkbox" class="pick" value="'+esc(e['Employee Code'])+'"><span><strong>'+esc(e['Employee Name'])+'</strong><small>'+esc(e['Employee Code'])+'</small><small>'+esc(e.Designation||'Designation नोंदवलेले नाही')+'</small></span></label>').join('');
 const selectionToolbar=holiday?'<div class="setup-toolbar"><label class="select-all-control"><input type="checkbox" id="all"> दिसणारे सर्व कर्मचारी निवडा</label><span class="muted-text" id="selectedCount">0 निवडले</span></div>':'<div class="setup-toolbar leave-selection-count"><span class="muted-text" id="selectedCount">0 निवडले</span></div>';
 const employeeSearch=holiday?'':'<label class="leave-search-wrap"><span>🔎 कर्मचारी शोधा</span><input type="search" id="leaveEmployeeSearch" autocomplete="off" placeholder="नाव किंवा Employee Code टाइप करा"></label>';
 form.innerHTML=dateFields+filterMarkup+(holiday?reasonField:leaveField)+selectionToolbar+'<div class="employee-pick-grid" id="picks">'+employeeSearch+employeeCards+'</div><div class="setup-actions"><button class="primary-btn" id="saveSetup">Save Setup</button><button class="ghost-btn" id="cancelEdit" hidden>Cancel Edit</button></div>';
 initDateFields(form);
 const picks=[...form.querySelectorAll('.pick')],all=holiday?form.querySelector('#all'):null,count=form.querySelector('#selectedCount');
 const updateDrawerCount=attachEmployeeDrawer(root,form.querySelector('#picks'),{title:holiday?'Public Holiday कर्मचारी निवडा':'Leave Entry कर्मचारी निवडा',count:()=>picks.filter(x=>x.checked&&(!holiday||!x.closest('.employee-pick').hidden)).length+' निवडले'});
 const visiblePicks=()=>picks.filter(p=>!p.closest('.employee-pick').hidden);
 let filterSelected={Department:null,Company:null,Designation:null};
 const filterHost=form.querySelector('#'+filterId);
 const updateFilters=()=>{
  if(!filterHost)return;
  for(const f of HOLIDAY_FILTERS){
   const section=filterHost.querySelector('[data-filter="'+f.key+'"]'),allBox=section.querySelector('[data-all]'),checks=[...section.querySelectorAll('[data-value]')],chosen=checks.filter(x=>x.checked).map(x=>x.dataset.value);
   allBox.checked=chosen.length===0||chosen.length===checks.length;
   filterSelected[f.key]=allBox.checked?null:new Set(chosen);
  }
  const active=HOLIDAY_FILTERS.some(f=>filterSelected[f.key]!==null);
  filterHost.querySelector('.filter-all-state').textContent=active?'निवडक कर्मचारी':'✓ सर्व निवडले';
  const filtered=filterHolidayEmployees(employees,filterSelected),visible=new Set(filtered.map(e=>String(e['Employee Code'])));
  const searchTerm=holiday?'':(form.querySelector('#leaveEmployeeSearch')?.value||'').trim();
  picks.forEach(p=>{
   const card=p.closest('.employee-pick'),employee=employees.find(e=>String(e['Employee Code'])===String(p.value));
   const matches=visible.has(String(p.value))&&(!searchTerm||matchesEmployeeSearch(employee,searchTerm));
   card.hidden=!matches;
   if(matches){card.style.removeProperty('display');}
   else{
    card.style.setProperty('display','none','important');
    // Filtered-out employees cannot remain selected for this setup.
    // Public Holiday selection is scoped to the active filter. Leave Entry
    // keeps individual selections when the user switches between filter groups.
    if(holiday&&!p.disabled)p.checked=false;
   }
  });
  update();
 };
 if(filterHost){
  for(const f of HOLIDAY_FILTERS){
   const section=filterHost.querySelector('[data-filter="'+f.key+'"]'),allBox=section.querySelector('[data-all]'),checks=[...section.querySelectorAll('[data-value]')];
   allBox.addEventListener('change',()=>{checks.forEach(x=>x.checked=false);updateFilters();});
   checks.forEach(x=>x.addEventListener('change',updateFilters));
   section.addEventListener('toggle',()=>{if(section.open)filterHost.querySelectorAll('.employee-filter[open]').forEach(other=>{if(other!==section)other.open=false;});});
   section.querySelector('.employee-filter-menu').addEventListener('click',e=>{if(e.target.matches('input'))setTimeout(()=>{section.open=false;},0);});
  }
 }
 const applyHolidayLocks=()=>{
  if(!holiday)return;
  const from=form.querySelector('#from').value,to=form.querySelector('#to').value;
  const locked=getLockedHolidayEmployeeCodes(entries,from,to,editing.index);
  picks.forEach(p=>{
   const card=p.closest('.employee-pick'),isLocked=locked.has(String(p.value)),wasLocked=card.dataset.holidayLocked==='true';
   if(isLocked&&!wasLocked)card.dataset.holidayPreLockChecked=p.checked?'true':'false';
   p.disabled=isLocked;
   if(isLocked)p.checked=true;
   else if(wasLocked)p.checked=card.dataset.holidayPreLockChecked==='true';
   card.dataset.holidayLocked=isLocked?'true':'false';
   card.classList.toggle('holiday-already-locked',isLocked);
   let note=card.querySelector('.holiday-lock-note');
   if(isLocked&&!note){note=document.createElement('small');note.className='holiday-lock-note';note.textContent='✓ आधीच H लागू — Locked';card.querySelector('span').append(note);}
   if(!isLocked&&note)note.remove();
   card.title=isLocked?'या कालावधीत या कर्मचाऱ्याला सुट्टी आधीच लागू आहे.':'';
  });
 };
 const update=()=>{
  const countable=holiday?visiblePicks():picks;
  const selected=countable.filter(x=>x.checked).length,locked=countable.filter(x=>x.checked&&x.disabled).length;
  count.textContent=selected+' निवडले'+(locked?' · '+locked+' आधीच H (Locked)':'');
  updateDrawerCount();
  const visible=visiblePicks().filter(p=>!p.disabled);
  if(all){all.checked=visible.length>0&&visible.every(x=>x.checked);all.indeterminate=visible.some(x=>x.checked)&&!all.checked;}
 };
 if(holiday){
  ['from','to'].forEach(id=>{const field=form.querySelector('#'+id);field.addEventListener('change',()=>{applyHolidayLocks();update();});field.addEventListener('input',()=>{applyHolidayLocks();update();});});
 }
 if(all)all.onchange=()=>{visiblePicks().filter(c=>!c.disabled).forEach(c=>c.checked=all.checked);update();};
 picks.forEach(c=>c.onchange=update);
 if(filterHost){updateFilters();if(holiday)applyHolidayLocks();update();}
 const searchInput=holiday?null:form.querySelector('#leaveEmployeeSearch');
 if(searchInput)searchInput.addEventListener('input',updateFilters);
 const readForm=()=>({from:form.querySelector('#from').value,to:form.querySelector('#to').value,...(holiday?{reason:form.querySelector('#reason').value.trim()}:{type:form.querySelector('#leave').value}),employeeCodes:picks.filter(x=>x.checked&&!x.disabled&&(!holiday||!x.closest('.employee-pick').hidden)).map(x=>x.value)});
 const fill=(x,index)=>{
  editing.index=index;
  if(type==='leaves'&&searchInput)searchInput.value='';
  if(type==='leaves'&&filterHost){filterHost.querySelectorAll('[data-value]').forEach(input=>input.checked=false);filterHost.querySelectorAll('[data-all]').forEach(input=>input.checked=true);updateFilters();}setDateField(form,'from',x.from);setDateField(form,'to',x.to);
  if(holiday)form.querySelector('#reason').value=x.reason||'';else form.querySelector('#leave').value=x.type;
  picks.forEach(p=>{p.closest('.employee-pick').dataset.holidayLocked='false';p.closest('.employee-pick').dataset.holidayPreLockChecked='false';p.checked=(x.employeeCodes||[]).map(String).includes(String(p.value));});
  if(holiday)applyHolidayLocks();update();
  form.querySelector('#saveSetup').textContent='Update Setup';form.querySelector('#cancelEdit').hidden=false;
 };
 const reset=()=>{
  editing.index=null;if(searchInput)searchInput.value='';setDateField(form,'from',todayISO());setDateField(form,'to',todayISO());
  if(holiday)form.querySelector('#reason').value='';else form.querySelector('#leave').value='CL';
  picks.forEach(p=>{p.checked=false;p.disabled=false;p.closest('.employee-pick').dataset.holidayPreLockChecked='false';});
  if(holiday)applyHolidayLocks();update();
  form.querySelector('#saveSetup').textContent='Save Setup';form.querySelector('#cancelEdit').hidden=true;
 };
 form.querySelector('#cancelEdit').onclick=reset;
 form.querySelector('#saveSetup').onclick=()=>{
  const value=readForm();
  if(!value.from||!value.to||value.from>value.to||!value.employeeCodes.length){root.querySelector('#setupMsg').textContent=holiday?'योग्य तारीख आणि किमान एक नवीन पात्र कर्मचारी निवडा. आधीच H लागू असलेले कर्मचारी Locked आहेत.':'योग्य तारीख आणि किमान एक कर्मचारी निवडा.';return;}
  if(holiday&&!value.reason){root.querySelector('#setupMsg').textContent='सुट्टीचे कारण लिहा.';return;}
  const next=holiday?mergeHolidayEntry(entries,value,editing.index):[...entries];
  if(!holiday){if(editing.index===null)next.push(value);else next[editing.index]=value;}
  saveWithReconciliation(root,key,entries,next,editing.index===null?'नवीन नोंद सेव्ह करायची?':'नोंद बदल सेव्ह करायचा?','बदलामुळे प्रभावित Attendance तपासा.');
 };
 const drawSaved=()=>{root.querySelector('#setupSaved').innerHTML=entries.map((x,i)=>{const names=(x.employeeCodes||[]).map(code=>employeeByCode.get(String(code))?.['Employee Name']||String(code));const detail=type==='leaves'?names.join(', '):(esc(x.reason||x.type)+' · '+(x.employeeCodes||[]).length+' कर्मचारी');return '<article class="saved-entry leave-saved-entry"><div class="leave-saved-dates"><span><small>From</small><strong>'+formatSavedDate(x.from)+'</strong></span><i aria-hidden="true"></i><span><small>To</small><strong>'+formatSavedDate(x.to)+'</strong></span></div><div class="leave-saved-person"><div class="leave-saved-identity"><strong>'+esc(detail)+'</strong><small>'+esc(x.type||'')+(type==='leaves'?' · '+(x.employeeCodes||[]).length+' कर्मचारी':'')+'</small></div><div class="leave-saved-actions"><button type="button" class="small-action leave-icon-action edit-icon-action" data-edit="'+i+'" aria-label="नोंद Edit करा" title="Edit">'+editIcon+'</button><button type="button" class="small-action leave-icon-action delete-icon-action" data-delete="'+i+'" aria-label="नोंद Delete करा" title="Delete">'+deleteIcon+'</button></div></div></article>';}).join('')||'<p class="muted-text">नोंदी उपलब्ध नाहीत.</p>';root.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>fill(entries[Number(b.dataset.edit)],Number(b.dataset.edit)));root.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{const next=entries.filter((_,i)=>i!==Number(b.dataset.delete));saveWithReconciliation(root,key,entries,next,'नोंद Delete करायची?','Delete केल्याने प्रभावित Attendance तपासा.');});};
 drawSaved();
}
