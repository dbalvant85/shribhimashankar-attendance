const read=(k,f=[])=>JSON.parse(localStorage.getItem('attendance.'+k)||JSON.stringify(f));
export const groupOf=e=>{const c=String(e.Company||'').toLowerCase();return c.includes('prathamik')?'Prathamik':c.includes('madhyamik')?'Madhyamik':'Other';};
export function resolveConfiguredStatus(emp,date,{weeklyOff=[],holidays=[],leaves=[]}={}){const code=String(emp['Employee Code']),day=new Date(date+'T12:00:00').getDay(),hits=[];if(weeklyOff.some(x=>String(x.employeeCode)===code&&x.days?.includes(day)))hits.push('WO');holidays.filter(x=>x.employeeCodes?.map(String).includes(code)&&date>=x.from&&date<=x.to).forEach(()=>hits.push('H'));leaves.filter(x=>x.employeeCodes?.map(String).includes(code)&&date>=x.from&&date<=x.to).forEach(x=>hits.push(x.type));return [...new Set(hits)];}
export function renderAttendance(root){
 const date=new Date().toISOString().slice(0,10);
 root.innerHTML='<h2 class="module-title">Daily Attendance</h2><label>दिनांक <input id="attDate" type="date" value="'+date+'"></label><button class="primary-btn" id="saveDay">Save / Validate</button><div id="attRows"></div><div id="attMsg" aria-live="polite"></div><div id="attendanceModalHost"></div>';
 const draw=()=>{const d=root.querySelector('#attDate').value,emps=read('employees'),daily=read('daily',{}),day=daily[d]||{};root.querySelector('#attRows').innerHTML=emps.length?'<div class="table-wrap"><table class="employee-table"><thead><tr><th>Code</th><th>Name</th><th>Company</th><th>Status</th></tr></thead><tbody>'+emps.map(e=>{const c=String(e['Employee Code']),auto=resolveConfiguredStatus(e,d,{weeklyOff:read('weeklyOff'),holidays:read('holidays'),leaves:read('leaves')}),v=day[c]||auto[0]||'';return '<tr><td>'+c+'</td><td>'+e['Employee Name']+'</td><td>'+e.Company+'</td><td>'+(auto.length?'<strong>'+auto.join('/')+'</strong>':'<select data-code="'+c+'"><option value="">— निवडा —</option><option value="P" '+(v==='P'?'selected':'')+'>P — Present</option><option value="A" '+(v==='A'?'selected':'')+'>A — Absent</option><option value="HP" '+(v==='HP'?'selected':'')+'>HP</option><option value="WOP" '+(v==='WOP'?'selected':'')+'>WOP</option></select>')+'</td></tr>';}).join('')+'</tbody></table></div>':'<p>प्रथम कर्मचारी Import करा.</p>';};
 const saveWithMissingChoice=(choice,missing,d,day)=>{missing.forEach(code=>day[code]=choice);const daily=read('daily',{});daily[d]=day;localStorage.setItem('attendance.daily',JSON.stringify(daily));root.querySelector('#attendanceModalHost').innerHTML='';root.querySelector('#attMsg').textContent=missing.length+' रिकाम्या नोंदी '+choice+' ('+(choice==='A'?'Absent':'Present')+') म्हणून Save झाल्या.';draw();};
 draw();
 root.querySelector('#attDate').onchange=draw;
 root.querySelector('#saveDay').onclick=()=>{
  const d=root.querySelector('#attDate').value,emps=read('employees'),daily=read('daily',{}),day={...(daily[d]||{})},missing=[];
  root.querySelectorAll('select[data-code]').forEach(s=>{if(s.value)day[s.dataset.code]=s.value;else missing.push(s.dataset.code);});
  if(missing.length){
   const names=emps.filter(e=>missing.includes(String(e['Employee Code']))).map(e=>e['Employee Name']+' ('+e['Employee Code']+')');
   root.querySelector('#attendanceModalHost').innerHTML='<div class="attendance-modal-backdrop" role="presentation"><section class="attendance-3d-modal" role="dialog" aria-modal="true" aria-labelledby="attendanceConfirmTitle"><div class="modal-icon">!</div><h3 id="attendanceConfirmTitle">Attendance Confirmation</h3><p class="modal-question">खालील '+missing.length+' कर्मचाऱ्यांची उपस्थिती नोंद रिकामी आहे.</p><p class="modal-question"><strong>या रिकाम्या नोंदी A (Absent) करायच्या की P (Present)?</strong></p><div class="modal-employee-list">'+names.join('<br>')+'</div><div class="modal-choice-buttons"><button type="button" class="choice-btn absent-btn" id="markAbsent"><b>A</b><span>Absent</span></button><button type="button" class="choice-btn present-btn" id="markPresent"><b>P</b><span>Present</span></button></div><button type="button" class="cancel-choice" id="cancelAttendance">Cancel — परत जा</button></section></div>';
   root.querySelector('#markAbsent').onclick=()=>saveWithMissingChoice('A',missing,d,day);
   root.querySelector('#markPresent').onclick=()=>saveWithMissingChoice('P',missing,d,day);
   root.querySelector('#cancelAttendance').onclick=()=>root.querySelector('#attendanceModalHost').innerHTML='';
   return;
  }
  daily[d]=day;localStorage.setItem('attendance.daily',JSON.stringify(daily));root.querySelector('#attMsg').textContent='नोंद Local Device वर Save झाली.';
 };
}