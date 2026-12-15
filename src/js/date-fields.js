const pad=n=>String(n).padStart(2,'0');
const months=['जानेवारी','फेब्रुवारी','मार्च','एप्रिल','मे','जून','जुलै','ऑगस्ट','सप्टेंबर','ऑक्टोबर','नोव्हेंबर','डिसेंबर'];
export function dateFieldMarkup(id,label,value=''){
 const [y,m,d]=(value||'').split('-');
 return '<label class="date3d-field">'+label+'<span class="date3d-parts"><select data-date-part="day" aria-label="दिनांक"><option value="">DD</option>'+Array.from({length:31},(_,i)=>'<option value="'+pad(i+1)+'" '+(d===pad(i+1)?'selected':'')+'>'+pad(i+1)+'</option>').join('')+'</select><select data-date-part="month" aria-label="महिना"><option value="">MM</option>'+months.map((x,i)=>'<option value="'+pad(i+1)+'" '+(m===pad(i+1)?'selected':'')+'>'+pad(i+1)+'</option>').join('')+'</select><select data-date-part="year" aria-label="वर्ष"><option value="">YYYY</option>'+Array.from({length:31},(_,i)=>{const yr=String(new Date().getFullYear()-10+i);return '<option value="'+yr+'" '+(y===yr?'selected':'')+'>'+yr+'</option>';}).join('')+'</select></span><input type="hidden" id="'+id+'" value="'+(value||'')+'" data-date-value></label>';
}
export function initDateFields(root){
 root.querySelectorAll('[data-date-value]').forEach(hidden=>{
  const host=hidden.closest('.date3d-field');if(host.dataset.bound)return;host.dataset.bound='1';
  const parts={day:host.querySelector('[data-date-part="day"]'),month:host.querySelector('[data-date-part="month"]'),year:host.querySelector('[data-date-part="year"]')};
  const update=()=>{const {day,month,year}=Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,v.value]));const valid=day&&month&&year&&Number(day)<=new Date(Number(year),Number(month),0).getDate();hidden.value=valid?year+'-'+month+'-'+day:'';hidden.dispatchEvent(new Event('change',{bubbles:true}));};
  Object.values(parts).forEach(p=>p.addEventListener('change',update));
  host._setDate=value=>{const [y,m,d]=(value||'').split('-');parts.year.value=y||'';parts.month.value=m||'';parts.day.value=d||'';hidden.value=value||'';};
 });
}
export function setDateField(root,id,value){const input=root.querySelector('#'+id);if(!input)return;input.value=value||'';input.closest('.date3d-field')?._setDate?.(value||'');}
