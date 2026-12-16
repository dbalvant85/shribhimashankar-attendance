export function attachEmployeeDrawer(root,list,{title='कर्मचारी निवडा',count=()=>0}={}) {
 if(!root||!list||list.dataset.drawerAttached==='true') return ()=>{};
 list.dataset.drawerAttached='true';
 const host=document.createElement('section');
 host.className='employee-drawer-host';
 const trigger=document.createElement('button');
 trigger.type='button';trigger.className='employee-drawer-trigger';
 trigger.setAttribute('aria-haspopup','true');
 trigger.setAttribute('aria-expanded','false');
 const label=document.createElement('span');
 label.className='employee-drawer-trigger-label';
 label.textContent=title;
 const total=document.createElement('span');
 total.className='employee-drawer-trigger-count';
 const icon=document.createElement('span');
 icon.className='employee-drawer-trigger-icon';
 icon.setAttribute('aria-hidden','true');
 icon.textContent='▾';
 trigger.append(label,total,icon);
 const parent=list.parentNode;
 parent.insertBefore(host,list);
 host.append(trigger,list);
 list.classList.add('employee-drawer-list');
 list.hidden=true;
 const update=()=>{total.textContent=String(count());};
 const setOpen=open=>{
  list.hidden=!open;
  host.classList.toggle('is-open',open);
  trigger.setAttribute('aria-expanded',String(open));
  icon.textContent=open?'▴':'▾';
 };
 trigger.addEventListener('click',()=>setOpen(list.hidden));
 list.addEventListener('change',update);
 update();
 return update;
}
