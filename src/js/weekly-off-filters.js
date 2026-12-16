export const WEEKLY_FILTERS=Object.freeze([{key:'Department',label:'Department'},{key:'Company',label:'Company'},{key:'Designation',label:'Designation'}]);

export function filterWeeklyEmployees(employees,selected){
 return employees.filter(employee=>WEEKLY_FILTERS.every(({key})=>selected[key]===null||selected[key]===undefined||selected[key].has(String(employee[key]??'').trim())));
}

export function buildWeeklyOffEntries(employees,selectedByCode){
 return employees.map(employee=>{
  const employeeCode=String(employee['Employee Code']);
  const days=[...(selectedByCode.get(employeeCode)||[])].map(Number).filter(day=>Number.isInteger(day)&&day>=0&&day<=6).sort((a,b)=>a-b);
  return days.length?{employeeCode,days}:null;
 }).filter(Boolean);
}

export function createWeeklyOffSelectionMap(employees,entries){
 const saved=new Map((Array.isArray(entries)?entries:[]).map(entry=>[
  String(entry.employeeCode??''),
  Array.isArray(entry.days)?entry.days.map(Number).filter(day=>Number.isInteger(day)&&day>=0&&day<=6):[]
 ]));
 return new Map(employees.map(employee=>[
  String(employee['Employee Code']),
  new Set(saved.get(String(employee['Employee Code']))||[])
 ]));
}
