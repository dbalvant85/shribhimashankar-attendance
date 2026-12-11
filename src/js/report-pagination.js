export function paginateCompanyEmployees(employees){
 const pages=[];let offset=0,capacity=22;
 while(offset<employees.length){const page=employees.slice(offset,offset+capacity);pages.push(page);offset+=page.length;capacity=23;}
 return pages;
}
export function buildCompanyReportPlan(employees){
 const groups=new Map();
 for(const employee of employees){const company=String(employee.Company||'').trim();if(!company)throw new Error('Company रिकामी आहे.');if(!groups.has(company))groups.set(company,[]);groups.get(company).push(employee);}
 const plan=[];
 for(const [company,people] of groups){const departments=new Set(people.map(e=>String(e.Department||'').trim()));if(departments.size>1)throw new Error('एका Company मध्ये Department वेगवेगळे आहेत.');for(const pageEmployees of paginateCompanyEmployees(people))plan.push({company,department:[...departments][0]||'',pageEmployees});}
 return plan;
}