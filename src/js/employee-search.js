export function matchesEmployeeSearch(employee,query){
 const term=String(query??'').trim().toLocaleLowerCase();
 if(!term)return true;
 const name=String(employee?.['Employee Name']??'').toLocaleLowerCase();
 const employeeCode=String(employee?.['Employee Code']??'').toLocaleLowerCase();
 return name.includes(term)||employeeCode.includes(term);
}
