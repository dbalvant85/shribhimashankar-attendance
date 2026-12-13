const FIELDS=[{key:'Department',label:'Department',tone:'department'},{key:'Company',label:'Company',tone:'company'},{key:'Designation',label:'Designation',tone:'designation'}];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function mountEmployeeFilters(host,employees,onChange=()=>{}){
 const selected={Department:null,Company:null,Designation:null};
 const values=key=>[...new Set(employees.map(e=>String(e[key]??'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 host.className='employee-filter-panel';
 host.innerHTML='<div class="employee-filter-heading"><strong>Filters</strong><span class="filter-all-state">✓ All Selected</span></div><div class="employee-filter-row">'+FIELDS.map(f=>'<details class="employee-filter '+f.tone+'" data-filter="'+f.key+'"><summary><span>'+f.label+'</span><b>Select All</b></summary><div class="employee-filter-menu"><label class="filter-option filter-select-all"><input type="checkbox" data-all checked><strong>Select All</strong></label>'+values(f.key).map(v=>'<label class="filter-option"><input type="checkbox" data-value="'+esc(v)+'"><span>'+esc(v)+'</span></label>').join('')+'</div></details>').join('')+'</div>';
 const refresh=()=>{
  FIELDS.forEach(f=>{
   const box=host.querySelector('[data-filter="'+f.key+'"]'),all=box.querySelector('[data-all]'),opts=[...box.querySelectorAll('[data-value]')],chosen=opts.filter(x=>x.checked).map(x=>x.dataset.value);
   all.checked=chosen.length===0||chosen.length===opts.length;
   selected[f.key]=all.checked?null:new Set(chosen);
   box.querySelector('summary b').textContent=all.checked?'Select All':chosen.length+' Selected';
  });
  const narrowed=FIELDS.some(f=>selected[f.key]!==null);
  host.querySelector('.filter-all-state').textContent=narrowed?'Filtered View':'✓ All Selected';
  onChange(employees.filter(e=>FIELDS.every(f=>selected[f.key]===null||selected[f.key].has(String(e[f.key]??'').trim()))));
 };
 FIELDS.forEach(f=>{
  const box=host.querySelector('[data-filter="'+f.key+'"]'),all=box.querySelector('[data-all]'),opts=[...box.querySelectorAll('[data-value]')];
  all.addEventListener('change',()=>{opts.forEach(x=>x.checked=false);refresh();});
  opts.forEach(x=>x.addEventListener('change',()=>{if(opts.some(y=>y.checked))all.checked=false;else all.checked=true;refresh();}));
 });
 refresh();
 return {getFiltered:()=>employees.filter(e=>FIELDS.every(f=>selected[f.key]===null||selected[f.key].has(String(e[f.key]??'').trim()))),reset:()=>{FIELDS.forEach(f=>{const box=host.querySelector('[data-filter="'+f.key+'"]');box.querySelector('[data-all]').checked=true;box.querySelectorAll('[data-value]').forEach(x=>x.checked=false);});refresh();}};
}
