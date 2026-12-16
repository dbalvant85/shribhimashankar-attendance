export const AUTO_STATUSES=['WO','CL','EL','H'];
export const ALL_STATUSES=['P','A','L','H','HP','WO','WOP'];
export function configuredStatuses(employee,date,{weeklyOff=[],holidays=[],leaves=[]}={}){
 const code=String(employee['Employee Code']),day=new Date(date+'T12:00:00').getDay(),hits=[];
 if(weeklyOff.some(x=>String(x.employeeCode)===code&&(x.days||[]).map(Number).includes(day)))hits.push('WO');
 if(holidays.some(x=>(x.employeeCodes||[]).map(String).includes(code)&&date>=x.from&&date<=x.to))hits.push('H');
 leaves.filter(x=>(x.employeeCodes||[]).map(String).includes(code)&&date>=x.from&&date<=x.to).forEach(x=>hits.push(x.type));
 const unique=[...new Set(hits)];
 // EL includes weekly-off dates in the approved continuous leave period.
 return unique.includes('EL')?['EL',...unique.filter(x=>x!=='EL'&&x!=='WO')]:unique;
}
export function applySelectAll(day,employees,date,configs){
 const next={...day};
 for(const e of employees){const code=String(e['Employee Code']);if(next[code]==null||next[code]===''){if(configuredStatuses(e,date,configs).length===0)next[code]='P';}}
 return next;
}
export function specialStatusConflict(employee,date,configs){
 return configuredStatuses(employee,date,configs);
}
export function reconcileAutoStatuses(daily,employees,oldConfigs,newConfigs,from,to){
 const result={...daily},affected=[];
 const dates=Object.keys(result).filter(d=>d>=from&&d<=to);
 for(const date of dates){const day={...(result[date]||{})};let changed=false;
  for(const emp of employees){const code=String(emp['Employee Code']),oldS=configuredStatuses(emp,date,oldConfigs),newS=configuredStatuses(emp,date,newConfigs),oldAuto=oldS[0]||'',newAuto=newS[0]||'';
   if(oldAuto!==newAuto){
    const previous=day[code];
    if(newAuto){
     // Automatic setup must never overwrite a manually recorded attendance status.
     // Replace only an earlier auto status (or an empty cell); keep P/A/HP/WOP intact.
     if(previous===oldAuto||previous==null||previous===''){
      if(previous!==newAuto){day[code]=newAuto;changed=true;affected.push({date,employee:emp['Employee Name'],code,from:previous||oldAuto||'रिकामी',to:newAuto});}
     }
    }else if(previous===oldAuto){
     delete day[code];changed=true;affected.push({date,employee:emp['Employee Name'],code,from:oldAuto,to:'रिकामी'});
    }
   }
  }
  if(changed)result[date]=day;
 }
 return {daily:result,affected};
}

export function resolveAttendanceCellStatus(employee,date,saved,configs={}){
 const savedStatuses=new Set(['P','A','L','H','HP','WO','WOP','CL','EL']);
 if(savedStatuses.has(saved))return saved;
 return configuredStatuses(employee,date,configs)[0]||saved||'';
}
