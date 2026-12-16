export const HOLIDAY_FILTERS=Object.freeze([{key:'Department',label:'Department'},{key:'Company',label:'Company'},{key:'Designation',label:'Designation'}]);

export function filterHolidayEmployees(employees,selected){
 return employees.filter(employee=>HOLIDAY_FILTERS.every(({key})=>selected[key]===null||selected[key]===undefined||selected[key].has(String(employee[key]??'').trim())));
}

export function getLockedHolidayEmployeeCodes(entries,from,to,editingIndex=null){
 const locked=new Set();
 if(!from||!to||from>to)return locked;
 (Array.isArray(entries)?entries:[]).forEach((entry,index)=>{
  if(index===editingIndex)return;
  if(!entry||!entry.from||!entry.to||entry.to<from||entry.from>to)return;
  (entry.employeeCodes||[]).forEach(code=>locked.add(String(code)));
 });
 return locked;
}

export function mergeHolidayEntry(entries,value,editingIndex=null){
 const next=(Array.isArray(entries)?entries:[]).map(entry=>({...entry,employeeCodes:[...(entry.employeeCodes||[]).map(String)]}));
 if(editingIndex!==null&&editingIndex>=0&&editingIndex<next.length){
  const locked=getLockedHolidayEmployeeCodes(next,value.from,value.to,editingIndex);
  const existing=next[editingIndex];
  const preservedLocked=(existing.employeeCodes||[]).map(String).filter(code=>locked.has(code));
  const employeeCodes=[...new Set([...(value.employeeCodes||[]).map(String),...preservedLocked])];
  next[editingIndex]={...value,employeeCodes};
  return next;
 }
 const incoming=[...(value.employeeCodes||[]).map(String)];
 const exactIndex=next.findIndex(entry=>entry.from===value.from&&entry.to===value.to&&String(entry.reason||'')===String(value.reason||''));
 if(exactIndex>=0){
  next[exactIndex]={...next[exactIndex],employeeCodes:[...new Set([...(next[exactIndex].employeeCodes||[]),...incoming])]};
  return next;
 }
 next.push({...value,employeeCodes:[...new Set(incoming)]});
 return next;
}
