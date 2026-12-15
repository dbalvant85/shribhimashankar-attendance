const pad=n=>String(n).padStart(2,'0');
const months=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
export const todayISO=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
export function dateFieldMarkup(id,label,value=todayISO()){
 const [y,m,d]=(value||'').split('-');
 const year=Number(y)||new Date().getFullYear();
 const years=Array.from({length:31},(_,i)=>year-15+i);
 return '<label class="date3d-field">'+label+'<span class="date3d-parts"><select data-date-part="day" aria-label="दिनांक"><option value="">DD</option>'+Array.from({length:31},(_,i)=>'<option value="'+pad(i+1)+'" '+(d===pad(i+1)?'selected':'')+'>'+pad(i+1)+'</option>').join('')+'</select><select data-date-part="month" aria-label="महिना"><option value="">MONTH</option>'+months.map((x,i)=>'<option value="'+pad(i+1)+'" '+(m===pad(i+1)?'selected':'')+'>'+x+'</option>').join('')+'</select><select data-date-part="year" aria-label="वर्ष"><option value="">YEAR</option>'+years.map(yr=>'<option value="'+yr+'" '+(String(yr)===y?'selected':'')+'>'+yr+'</option>').join('')+'</select></span><span class="date3d-footer"><button type="button" class="date-today-btn" data-date-today>Today</button></span><input type="hidden" id="'+id+'" value="'+(value||'')+'" data-date-value></label>';
}
export function initDateFields(root){
 root.querySelectorAll('[data-date-value]').forEach(hidden=>{
  const host=hidden.closest('.date3d-field');if(host.dataset.bound)return;host.dataset.bound='1';
  const parts={day:host.querySelector('[data-date-part="day"]'),month:host.querySelector('[data-date-part="month"]'),year:host.querySelector('[data-date-part="year"]')};
  const update=()=>{const {day,month,year}=Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,v.value]));const valid=day&&month&&year&&Number(day)<=new Date(Number(year),Number(month),0).getDate();hidden.value=valid?year+'-'+month+'-'+day:'';hidden.dispatchEvent(new Event('change',{bubbles:true}));};
  Object.values(parts).forEach(p=>p.addEventListener('change',update));
  host._setDate=value=>{const [y,m,d]=(value||'').split('-');parts.year.value=y||'';parts.month.value=m||'';parts.day.value=d||'';hidden.value=value||'';};
  host.querySelector('[data-date-today]')?.addEventListener('click',()=>{host._setDate(todayISO());hidden.dispatchEvent(new Event('change',{bubbles:true}));});
 });
}
export function setDateField(root,id,value){const input=root.querySelector('#'+id);if(!input)return;input.value=value||'';input.closest('.date3d-field')?._setDate?.(value||'');}
