const clone=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const employeeCode=row=>String(row?.['Employee Code']??row?.employeeCode??row?.employee_code??row?.code??'').trim();
function arrayIdentity(item,collection){
 if(collection==='employees'){const code=employeeCode(item);return code?'employee:'+code:null;}
 if(collection==='weeklyOff'){const code=String(item?.employeeCode??'').trim();return code?'weekly:'+code:null;}
 if(collection==='holidays'||collection==='leaves'){
  if(!item||typeof item!=='object')return null;
  const value={from:item.from??'',to:item.to??'',reason:item.reason??'',type:item.type??'',employeeCodes:[...(item.employeeCodes||[])].map(String).sort()};
  return 'range:'+JSON.stringify(value);
 }
 if(item&&typeof item==='object'){
  const key=item.id??item.key??item.code??item.employeeCode??item['Employee Code'];
  if(key!==undefined&&key!==null&&String(key).trim())return 'id:'+String(key);
 }
 return null;
}
function mergeValue(local,incoming,path,stats){
 if(local===undefined){stats.added++;return clone(incoming);}
 if(incoming===undefined)return clone(local);
 if(Array.isArray(local)&&Array.isArray(incoming)){
  const collection=path.split('.').at(-1),out=clone(local),index=new Map();
  out.forEach((item,i)=>{const id=arrayIdentity(item,collection);if(id)index.set(id,i);});
  for(const item of incoming){
   const id=arrayIdentity(item,collection),match=id?index.get(id):out.findIndex(x=>same(x,item));
   if(match!==undefined&&match!==-1){const i=typeof match==='number'?match:match;out[i]=mergeValue(out[i],item,path+'.item',stats);}
   else{out.push(clone(item));if(id)index.set(id,out.length-1);stats.added++;}
  }
  return out;
 }
 if(local&&incoming&&typeof local==='object'&&typeof incoming==='object'&&!Array.isArray(local)&&!Array.isArray(incoming)){
  const out=clone(local);
  for(const [key,value] of Object.entries(incoming)){
   if(!Object.hasOwn(out,key)){out[key]=clone(value);stats.added++;}
   else out[key]=mergeValue(out[key],value,path+'.'+key,stats);
  }
  return out;
 }
 if(same(local,incoming)){stats.duplicates++;return clone(local);}
 stats.conflicts++;
 return clone(local);
}
export function mergeBackupRecords(current={},backup={}){
 const stats={added:0,duplicates:0,conflicts:0};
 const merged=mergeValue(current,backup,'records',stats);
 return {records:merged,stats};
}
