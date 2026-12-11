import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { buildCompanyReportPlan } from './report-pagination.js';
import { configuredStatuses } from './attendance-rules.js';

const TEMPLATE_KEY='attendance.essl.template.v1';
const read=(k,f=[])=>JSON.parse(localStorage.getItem('attendance.'+k)||JSON.stringify(f));
const esc=v=>String(v??'');
const DAY_NAMES=['S','M','T','W','Th','F','St'];
const COMPANIES=[
 'Shribhimashankar Madhyamik Ashramshala Shripurwade',
 'Shribhimashankar Prathamik Ashramshala Shripurwade'
];
const DATE_X=Array.from({length:31},(_,i)=>163.5+i*17.28);
const SUM_X=[699,716,733.5,751,768.5,786,805.5];
const STATUS=['P','A','L','H','HP','WO','WOP'];
const fmtDate=(y,m,d)=>new Date(y,m-1,d).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
const dayStatus=(emp,date,daily,cfg)=>{
 const code=String(emp['Employee Code']),saved=daily[date]?.[code];
 if(saved)return saved;
 const auto=configuredStatuses(emp,date,cfg);
 if(auto.length)return auto[0];
 return '';
};
const totals=(values)=>Object.fromEntries(STATUS.map(s=>[s,values.filter(v=>v===s||(s==='L'&&(v==='CL'||v==='EL'))).length]));
const centered=(page,font,text,x,y,size=6.5,color=rgb(0,0,0))=>{
 const w=font.widthOfTextAtSize(String(text),size);
 page.drawText(String(text),{x:x-w/2,y,size,font,color,maxWidth:40});
};
function drawReportPage(page,{company,department,employees,month,year,pageNo,totalPages,sourcePage},font,bold){
 const w=page.getWidth(),h=page.getHeight(),days=new Date(year,month,0).getDate();
 // Clear only variable text and data cells; retain the source page's page size and footer rule.
 page.drawRectangle({x:3,y:37,width:w-6,height:425,color:rgb(1,1,1)});
 page.drawRectangle({x:60,y:508,width:260,height:48,color:rgb(1,1,1)});
 page.drawRectangle({x:338,y:540,width:190,height:28,color:rgb(1,1,1)});
 page.drawRectangle({x:686,y:510,width:145,height:42,color:rgb(1,1,1)});
 page.drawRectangle({x:3,y:465,width:300,height:26,color:rgb(1,1,1)});
 page.drawRectangle({x:700,y:10,width:70,height:18,color:rgb(1,1,1)});
 // Rebuild only variable report content using the original ESSL grid coordinates.
 page.drawText('Monthly Status Report (Basic Report)',{x:310,y:h-20,size:11,font:bold});
 const start=new Date(year,month-1,1),end=new Date(year,month-1,days);
 const period=`${start.toLocaleString('en',{month:'short'})} 01 ${year} To ${end.toLocaleString('en',{month:'short'})} ${String(days).padStart(2,'0')} ${year}`;
 centered(page,font,period,w/2,h-43,9);
 page.drawText('Company:',{x:6,y:h-71,size:8,font:bold});
 const parts=company.split(' ');
 page.drawText(parts.slice(0,2).join(' '),{x:68,y:h-71,size:8,font});
 page.drawText(parts.slice(2).join(' '),{x:68,y:h-83,size:8,font});
 page.drawText('Printed On : '+new Date().toLocaleDateString('en-GB'),{x:694,y:h-71,size:7,font});
 page.drawLine({start:{x:5,y:h-91},end:{x:w-5,y:h-91},thickness:.6,color:rgb(.15,.15,.15)});
 page.drawText('Department',{x:6,y:h-119,size:7,font:bold});
 page.drawText(department||'DSWO Nashik',{x:96,y:h-119,size:7,font});
 const left=[5,18,83,157],dayLeft=157,dayWidth=17.28,sumLeft=dayLeft+31*dayWidth;
 const tableTop=h-137,headerBottom=h-163,rowTop=h-164,rowH=18;
 const xBounds=[...left.slice(0,3),dayLeft,...Array.from({length:days+1},(_,i)=>dayLeft+i*dayWidth),...Array.from({length:8},(_,i)=>sumLeft+i*dayWidth)];
 // Header and outer/table rules
 page.drawLine({start:{x:5,y:tableTop},end:{x:w-5,y:tableTop},thickness:.7});
 page.drawLine({start:{x:5,y:headerBottom},end:{x:w-5,y:headerBottom},thickness:.55});
 const headers=['Sl','Emp. Code','Name'];
 headers.forEach((t,i)=>page.drawText(t,{x:left[i]+2,y:headerBottom+9,size:6.4,font:bold}));
 for(let d=1;d<=days;d++){
  const x=DATE_X[d-1];centered(page,bold,String(d),x,headerBottom+10,5.7);
  centered(page,font,DAY_NAMES[new Date(year,month-1,d).getDay()],x,headerBottom+3,4.2);
 }
 STATUS.forEach((s,i)=>centered(page,bold,s,SUM_X[i],headerBottom+7,5.7));
 const n=employees.length;
 for(let r=0;r<=n;r++){
  const y=rowTop-r*rowH;
  page.drawLine({start:{x:5,y},end:{x:w-5,y},thickness:r===n?.65:.3,color:rgb(.35,.35,.35)});
 }
 const vertical=[5,18,83,157,...Array.from({length:days+1},(_,i)=>dayLeft+i*dayWidth),sumLeft,...Array.from({length:8},(_,i)=>sumLeft+i*dayWidth)];
 for(const x of vertical){page.drawLine({start:{x,y:tableTop},end:{x,y:rowTop-n*rowH},thickness:.35,color:rgb(.3,.3,.3)});}
 const daily=read('daily',{}),special=read('special',{}),cfg={weeklyOff:read('weeklyOff'),holidays:read('holidays'),leaves:read('leaves')};
 employees.forEach((emp,i)=>{
  const y=rowTop-(i+.67)*rowH,code=String(emp['Employee Code']),name=esc(emp['Employee Name']);
  const values=Array.from({length:days},(_,d)=>{
   const date=`${year}-${String(month).padStart(2,'0')}-${String(d+1).padStart(2,'0')}`;
   return dayStatus(emp,date,daily,cfg)||special[date]?.[code]||'';
  });
  const count=totals(values);
  centered(page,font,String(i+1),11,y,5.6);
  page.drawText(code,{x:21,y,size:5.5,font});
  const max=68,words=name.split(/\s+/);let lines=[''];for(const word of words){const test=(lines[lines.length-1]+' '+word).trim();if(font.widthOfTextAtSize(test,5.8)>max)lines.push(word);else lines[lines.length-1]=test;}
  lines.slice(0,2).forEach((line,j)=>page.drawText(line,{x:86,y:y-j*6,size:5.8,font}));
  values.forEach((v,d)=>centered(page,font,v,DATE_X[d],y,5.5));
  STATUS.forEach((s,j)=>centered(page,font,String(count[s]),SUM_X[j],y,5.5));
 });
 // Page number/footer text stays in the same footer strip as the ESSL source.
 page.drawText('Generated By:essl',{x:6,y:15,size:7,font});
 page.drawText(`Page No. ${pageNo}`,{x:708,y:15,size:7,font});
}
export async function saveEsslTemplate(file){
 if(!file||file.type!=='application/pdf')throw new Error('ESSL PDF Template निवडा.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 const base64=Array.from(bytes,b=>String.fromCharCode(b)).join('');
 localStorage.setItem(TEMPLATE_KEY,btoa(base64));
 return bytes.length;
}
export function hasEsslTemplate(){return Boolean(localStorage.getItem(TEMPLATE_KEY));}
export async function generateEsslMonthlyReport({month,year,company='all'}){
 const encoded=localStorage.getItem(TEMPLATE_KEY);
 if(!encoded)throw new Error('प्रथम मूळ ESSL PDF Template एकदाच Upload करा.');
 const binary=atob(encoded),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
 const source=await PDFDocument.load(bytes),out=await PDFDocument.create();
 if(source.getPageCount()<2)throw new Error('Template मध्ये प्राथमिक व माध्यमिक अशी किमान 2 पाने असणे आवश्यक आहे.');
 const allEmployees=read('employees');
 const selected=company==='all'?allEmployees:allEmployees.filter(e=>String(e.Company)===COMPANIES[Number(company)]);
 if(!selected.length)throw new Error('निवडलेल्या Company साठी कर्मचारी उपलब्ध नाहीत.');
 const plan=buildCompanyReportPlan(selected),font=await out.embedFont(StandardFonts.Helvetica),bold=await out.embedFont(StandardFonts.HelveticaBold);
 const pageCounts=new Map();
 for(const item of plan)pageCounts.set(item.company,(pageCounts.get(item.company)||0)+1);
 const pageNumbers=new Map();
 for(const item of plan){
  const company=item.company,pageNo=(pageNumbers.get(company)||0)+1;pageNumbers.set(company,pageNo);
  const sourceIndex=company.toLowerCase().includes('prathamik')?1:0;
  const [page]=await out.copyPages(source,[sourceIndex]);out.addPage(page);
  drawReportPage(page,{...item,employees:item.pageEmployees,month,year,pageNo,totalPages:pageCounts.get(company),sourcePage:sourceIndex},font,bold);
 }
 return new Blob([await out.save()],{type:'application/pdf'});
}
