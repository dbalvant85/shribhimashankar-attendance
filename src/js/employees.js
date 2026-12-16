import * as XLSX from 'xlsx';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const COLS=['Sl','Employee Code','Employee Name','Department','Company','Designation'];
const LEGACY_COLS=COLS.slice(0,5);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=()=>JSON.parse(localStorage.getItem('attendance.employees')||'[]');
const save=rows=>{localStorage.setItem('attendance.employees',JSON.stringify(rows));const total=document.querySelector('#totalEmployees');if(total)total.textContent=rows.length;};
const blank={ 'Employee Code':'','Employee Name':'',Department:'',Company:'',Designation:'' };

function confirmEmployeeDelete(name){
 return new Promise(resolve=>{
  const host=document.createElement('div');host.className='app-modal-backdrop';
  host.innerHTML='<section class="app-3d-modal" role="dialog" aria-modal="true" aria-labelledby="deleteEmployeeTitle"><div class="app-modal-symbol">!</div><p class="app-modal-kicker">EMPLOYEE MASTER</p><h2 id="deleteEmployeeTitle">कर्मचारी हटवायचा आहे?</h2><p class="app-modal-copy"></p><div class="app-modal-actions"><button type="button" class="app-action-btn app-action-secondary" data-cancel>रद्द करा</button><button type="button" class="app-action-btn app-action-danger" data-confirm>होय, हटवा</button></div></section>';
  host.querySelector('.app-modal-copy').textContent='कर्मचारी '+name+' यांची नोंद हटवायची आहे का? ही कृती पूर्ववत करता येणार नाही.';
  const finish=value=>{host.remove();resolve(value);};
  host.querySelector('[data-cancel]').onclick=()=>finish(false);
  host.querySelector('[data-confirm]').onclick=()=>finish(true);
  host.addEventListener('click',e=>{if(e.target===host)finish(false);});
  document.body.append(host);host.querySelector('[data-cancel]').focus();
 });
}

async function downloadWorkbook(rows,name){
 const wb=XLSX.utils.book_new(),ws=XLSX.utils.json_to_sheet(rows,{header:COLS});
 ws['!cols']=[{wch:8},{wch:18},{wch:30},{wch:22},{wch:42},{wch:20}];
 XLSX.utils.book_append_sheet(wb,ws,'Employees');
 if(Capacitor.isNativePlatform()){
  const base64=XLSX.write(wb,{bookType:'xlsx',type:'base64'});
  try{
   const saved=await Filesystem.writeFile({path:name,data:base64,directory:Directory.Cache,recursive:true});
   await Share.share({title:name,text:'Biometric Attendance — Excel Template',files:[saved.uri],dialogTitle:'Excel फाइल Save / Share करा'});
   return {saved:true,uri:saved.uri,location:'Android Share / Save'};
  }catch(error){throw new Error('Excel फाइल तयार / Share करता आली नाही: '+(error?.message||error));}
 }
 XLSX.writeFile(wb,name);return {saved:true,location:'Downloads'};
}
function normalizeHeader(value){
 const s=String(value??'').trim().toLowerCase().replace(/[ _-]+/g,'');
 const aliases={
  'sl':'Sl','srno':'Sl','serialno':'Sl','क्रमांक':'Sl',
  'employeecode':'Employee Code','empcode':'Employee Code','employeeid':'Employee Code','code':'Employee Code',
  'employeename':'Employee Name','empname':'Employee Name','name':'Employee Name',
  'department':'Department','dept':'Department',
  'company':'Company','school':'Company','organization':'Company',
  'designation':'Designation','role':'Designation','position':'Designation'
 };
 return aliases[s]||null;
}
export function renderEmployees(root){
 let searchTerm='';
 const draw=()=>{
  const rows=get(),shown=rows.map((r,i)=>({...r,__index:i,__needsReview:!['Employee Code','Employee Name','Department','Company'].every(k=>String(r[k]??'').trim())})).filter(r=>[r['Employee Code'],r['Employee Name'],r.Department,r.Company,r.Designation].some(v=>String(v??'').toLowerCase().includes(searchTerm)));
  root.innerHTML=`
   <div class="module-head employee-head"><div><span class="module-eyebrow">STAFF DIRECTORY</span><h2 class="module-title">Employee Master</h2></div><span class="module-count">${rows.length} कर्मचारी</span></div>
   <section class="em-hero-actions">
    <button class="em-btn em-add" id="showEmployeeForm"><span>＋</span><b>नवीन कर्मचारी नोंदणी</b><small>Manual Entry</small></button>
    <button class="em-btn em-upload" id="showImport"><span>▦</span><b>Excel Bulk Upload</b><small>कर्मचारी आयात</small></button>
   </section>
   <div class="em-tools">
    <button class="em-tool em-download" id="downloadSample">↓ Sample Excel Download</button>
    <button class="em-tool em-template" id="downloadTemplate">▤ Import Template</button>
   </div><div id="employeeDownloadMsg" class="inline-feedback" role="status"></div>
   <section class="em-form-card" id="employeeFormCard" hidden>
    <div class="em-section-title"><span>✚</span><h3 id="employeeFormTitle">नवीन कर्मचारी नोंदणी</h3></div>
    <form id="employeeForm" class="em-form-grid">
     <label>Employee Code *<input name="code" required maxlength="40" placeholder="उदा. 162196024"></label>
     <label>Employee Name *<input name="name" required maxlength="120" placeholder="कर्मचाऱ्याचे पूर्ण नाव"></label>
     <label>Department *<input name="department" required maxlength="100" placeholder="उदा. DSWO Nashik"></label>
     <label>Company *<input name="company" required maxlength="160" placeholder="संस्थेचे / शाळेचे नाव"></label>
     <label class="em-full">Designation<input name="designation" maxlength="100" placeholder="उदा. Staff / Students / Teacher"></label>
     <div class="em-form-actions"><button class="em-save" type="submit">Save Employee</button><button class="em-cancel" type="button" id="cancelEmployeeForm">Cancel</button><span id="employeeFormMsg" role="status"></span></div>
    </form>
   </section>
   <section class="em-import-card" id="importCard" hidden>
    <h3>Excel Bulk Upload</h3><p>नवीन Template मध्ये सहा कॉलम आहेत. जुनी पाच-कॉलम फाइलसुद्धा स्वीकारली जाईल; Designation रिकामे राहील.</p>
    <input id="empFile" type="file" accept=".xlsx,.xls">
    <div class="em-form-actions"><button class="em-save" id="empImport" type="button">Import Excel</button><button class="em-cancel" id="cancelImport" type="button">Cancel</button></div>
    <span id="empMsg" class="inline-feedback" role="status"></span><div id="importPreview"></div>
   </section>
   <section class="em-list-card">
    <div class="em-list-title"><h3>कर्मचारी यादी (${rows.length})</h3><input id="employeeSearch" type="search" placeholder="कर्मचारी नाव / कोड / Designation शोधा..." value="${esc(searchTerm)}"></div>
    <div class="employee-list">${shown.map(r=>`<article class="employee-record em-record">
      <div class="em-avatar">♟</div><div class="employee-record-main"><div>${r.__needsReview?'<span class="em-review-flag">Needs Review — आवश्यक कर्मचारी माहिती अपूर्ण</span>':''}<strong>${esc(r['Employee Name'])}</strong><small>${esc(r['Employee Code'])} · ${esc(r.Department||'')}</small><small>${esc(r.Company||'')}</small><small class="em-designation">${esc(r.Designation||'Designation नोंदवलेले नाही')}</small></div></div>
      <div class="employee-record-actions"><button class="small-action edit-employee" data-index="${r.__index}" aria-label="Edit employee" title="Edit employee">✏</button><button class="small-action delete-employee" data-index="${r.__index}" aria-label="Delete employee" title="Delete employee">▤</button></div>
     </article>`).join('')||'<p class="muted-text">कर्मचारी आढळले नाहीत.</p>'}</div>
   </section>`;
  root.querySelector('#employeeSearch').oninput=e=>{searchTerm=e.target.value.toLowerCase().trim();draw();const field=root.querySelector('#employeeSearch');field.focus();field.setSelectionRange(field.value.length,field.value.length);};
  const formCard=root.querySelector('#employeeFormCard'),form=root.querySelector('#employeeForm');
  root.querySelector('#showEmployeeForm').onclick=()=>{formCard.hidden=!formCard.hidden;root.querySelector('#importCard').hidden=true;};
  root.querySelector('#cancelEmployeeForm').onclick=()=>{form.reset();formCard.hidden=true;};
  root.querySelector('#showImport').onclick=()=>{root.querySelector('#importCard').hidden=!root.querySelector('#importCard').hidden;formCard.hidden=true;};
  root.querySelector('#cancelImport').onclick=()=>{root.querySelector('#importCard').hidden=true;};
  root.querySelector('#downloadSample').onclick=async()=>{try{await downloadWorkbook([
   {Sl:1,'Employee Code':'162196024','Employee Name':'Sample Staff Name',Department:'DSWO Nashik',Company:'Shribhimashankar Madhyamik Ashramshala Shripurwade',Designation:'Staff'},
   {Sl:2,'Employee Code':'163727025','Employee Name':'Sample Student Name',Department:'DSWO Nashik',Company:'Shribhimashankar Prathamik Ashramshala Shripurwade',Designation:'Students'}
  ],'Biometric_Attendance_Employee_Sample.xlsx');root.querySelector('#employeeDownloadMsg').textContent=Capacitor.isNativePlatform()?'Excel फाइल तयार आहे. Android Share / Save मधून Downloads निवडा.':'Sample Excel फाइल Downloads मध्ये सेव्ह झाली.';}catch(err){root.querySelector('#employeeDownloadMsg').textContent=err.message;}};
  root.querySelector('#downloadTemplate').onclick=()=>{const card=root.querySelector('#importCard');card.hidden=false;formCard.hidden=true;root.querySelector('#employeeDownloadMsg').textContent='तुमची Excel फाइल निवडा. Preview तपासून Import Excel दाबा.';root.querySelector('#empFile').click();};
  form.onsubmit=e=>{
   e.preventDefault();const data=new FormData(form),item={...blank,'Employee Code':String(data.get('code')).trim(),'Employee Name':String(data.get('name')).trim(),Department:String(data.get('department')).trim(),Company:String(data.get('company')).trim(),Designation:String(data.get('designation')).trim()};
   const current=get();if(current.some(x=>String(x['Employee Code'])===item['Employee Code'])){root.querySelector('#employeeFormMsg').textContent='हा Employee Code आधीपासून आहे.';return;}
   current.push(item);save(current);searchTerm='';draw();
  };
  root.querySelector('#empImport').onclick=async()=>{
   const file=root.querySelector('#empFile').files[0],msg=root.querySelector('#empMsg');if(!file){msg.textContent='Excel फाइल निवडा.';return;}
   try{
    const wb=XLSX.read(await file.arrayBuffer()),sheet=wb.Sheets[wb.SheetNames[0]],raw=XLSX.utils.sheet_to_json(sheet,{defval:''});
    if(!raw.length)throw Error('Excel मध्ये डेटा उपलब्ध नाही.');
    const headers=Object.keys(raw[0]),mapping={};
    headers.forEach(h=>{const field=normalizeHeader(h);if(field)mapping[field]=h;});
    if(!mapping['Employee Code']||!mapping['Employee Name']||!mapping.Department||!mapping.Company)throw Error('Employee Code, Employee Name, Department आणि Company हे कॉलम आवश्यक आहेत.');
    const incoming=raw.map((r,i)=>({...blank,Sl:r[mapping.Sl]||i+1,'Employee Code':String(r[mapping['Employee Code']]??'').trim(),'Employee Name':String(r[mapping['Employee Name']]??'').trim(),Department:String(r[mapping.Department]??'').trim(),Company:String(r[mapping.Company]??'').trim(),Designation:mapping.Designation?String(r[mapping.Designation]??'').trim():''}));
    const seen=new Set(),existing=new Set(get().map(r=>String(r['Employee Code'])));
    for(const r of incoming){const c=r['Employee Code'];if(!c||!r['Employee Name']||!r.Department||!r.Company)throw Error('प्रत्येक रांगेत Code, Name, Department आणि Company भरणे आवश्यक आहे.');if(seen.has(c)||existing.has(c))throw Error('Duplicate Employee Code: '+c);seen.add(c);}
    root.querySelector('#importPreview').innerHTML='<p class="notice">'+incoming.length+' नोंदी तपासल्या. Designation नसलेल्या जुन्या फाइलसाठी ते रिकामे राहील.</p><button class="em-save" id="confirmImport">Confirm Import</button>';
    root.querySelector('#confirmImport').onclick=()=>{save([...get(),...incoming]);root.querySelector('#empMsg').textContent=incoming.length+' कर्मचारी Import झाले.';draw();};
    msg.textContent='Preview तयार आहे. Confirm Import दाबल्यावरच डेटा सेव्ह होईल.';
   }catch(err){msg.textContent='Import थांबवला: '+err.message;}
  };
  root.querySelectorAll('.edit-employee').forEach(btn=>btn.onclick=()=>{
   const index=Number(btn.dataset.index),r=get()[index],card=btn.closest('.em-record');
   root.querySelectorAll('.inline-employee-editor').forEach(x=>x.remove());
   const editor=document.createElement('section');editor.className='em-form-card inline-employee-editor';
   editor.innerHTML='<h3>कर्मचारी माहिती संपादित करा</h3><form class="em-form-grid"><label>Employee Code *<input name="code" required value="'+esc(r['Employee Code'])+'"></label><label>Employee Name *<input name="name" required value="'+esc(r['Employee Name'])+'"></label><label>Department *<input name="department" required value="'+esc(r.Department)+'"></label><label>Company *<input name="company" required value="'+esc(r.Company)+'"></label><label class="em-full">Designation<input name="designation" value="'+esc(r.Designation||'')+'"></label><div class="em-form-actions"><button class="em-save">Save Changes</button><button class="em-cancel" type="button">Cancel</button><span class="edit-msg"></span></div></form>';
   card.insertAdjacentElement('afterend',editor);editor.querySelector('[type="button"]').onclick=()=>editor.remove();
   editor.querySelector('form').onsubmit=ev=>{ev.preventDefault();const d=new FormData(ev.currentTarget),code=String(d.get('code')).trim(),all=get();if(all.some((x,i)=>i!==index&&String(x['Employee Code'])===code)){editor.querySelector('.edit-msg').textContent='हा Employee Code आधीपासून आहे.';return;}all[index]={...r,'Employee Code':code,'Employee Name':String(d.get('name')).trim(),Department:String(d.get('department')).trim(),Company:String(d.get('company')).trim(),Designation:String(d.get('designation')).trim()};save(all);draw();};
   editor.scrollIntoView({behavior:'smooth',block:'center'});
  });
  root.querySelectorAll('.delete-employee').forEach(btn=>btn.onclick=async()=>{const all=get(),index=Number(btn.dataset.index),r=all[index];if(!r)return;const approved=await confirmEmployeeDelete(r['Employee Name']);if(!approved)return;all.splice(index,1);save(all);draw();});
 };
 draw();
}
