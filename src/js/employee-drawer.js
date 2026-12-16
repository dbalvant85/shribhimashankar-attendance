export function attachEmployeeDrawer(root,list,{title='कर्मचारी निवडा',count=()=>0}={}) {
 if(!root||!list||list.dataset.drawerAttached==='true') return ()=>{};
 list.dataset.drawerAttached='true';
 const host=document.createElement('div');
 host.className='employee-drawer-host';
 const trigger=document.createElement('button');
 trigger.type='button';trigger.className='employee-drawer-trigger';
 trigger.setAttribute('aria-haspopup','dialog');
 trigger.setAttribute('aria-expanded','false');
 const triggerLabel=document.createElement('span');
 triggerLabel.className='employee-drawer-trigger-label';
 triggerLabel.textContent=title;
 const triggerCount=document.createElement('span');
 triggerCount.className='employee-drawer-trigger-count';
 triggerCount.dataset.drawerCount='';
 const triggerIcon=document.createElement('span');
 triggerIcon.setAttribute('aria-hidden','true');
 triggerIcon.textContent='☷';
 trigger.append(triggerLabel,triggerCount,triggerIcon);
 const backdrop=document.createElement('div');
 backdrop.className='employee-drawer-backdrop';backdrop.hidden=true;
 const panel=document.createElement('section');
 panel.className='employee-drawer-panel';panel.id='employee-selection-dialog';
 panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
 const header=document.createElement('header');header.className='employee-drawer-header';
 const heading=document.createElement('strong');heading.id='employee-selection-dialog-title';heading.textContent=title;
 panel.setAttribute('aria-labelledby',heading.id);
 const close=document.createElement('button');
 close.type='button';close.className='employee-drawer-close';close.textContent='बंद करा';
 close.setAttribute('aria-label','कर्मचारी यादी बंद करा');
 header.append(heading,close);panel.append(header,list);backdrop.append(panel);
 trigger.setAttribute('aria-controls',panel.id);
 const parent=list.parentNode;parent.insertBefore(host,list);host.append(trigger);document.body.append(backdrop);
 // Keep the fixed drawer outside workspace stacking/overflow contexts. Remove it when its module is replaced.
 const cleanupObserver=new MutationObserver(()=>{if(!root.contains(host)){backdrop.remove();cleanupObserver.disconnect();}});
 cleanupObserver.observe(root,{childList:true,subtree:true});
 let returnFocus=null;
 const update=()=>{triggerCount.textContent=String(count());};
 const focusable=()=>[...panel.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>el.getClientRects().length>0);
 const open=()=>{
  if(!backdrop.hidden)return;
  returnFocus=document.activeElement;
  backdrop.hidden=false;trigger.setAttribute('aria-expanded','true');
  document.body.classList.add('employee-drawer-open');
  close.focus();
 };
 const shut=()=>{
  if(backdrop.hidden)return;
  backdrop.hidden=true;trigger.setAttribute('aria-expanded','false');
  document.body.classList.remove('employee-drawer-open');
  const target=returnFocus?.isConnected?returnFocus:trigger;
  target.focus();returnFocus=null;
 };
 trigger.addEventListener('click',open);
 close.addEventListener('click',shut);
 backdrop.addEventListener('click',e=>{if(e.target===backdrop)shut();});
 backdrop.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();shut();return;}
  if(e.key!=='Tab')return;
  const items=focusable();
  if(!items.length){e.preventDefault();panel.focus();return;}
  const first=items[0],last=items[items.length-1];
  if(e.shiftKey&&(document.activeElement===first||!panel.contains(document.activeElement))){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&(document.activeElement===last||!panel.contains(document.activeElement))){e.preventDefault();first.focus();}
 });
 list.addEventListener('change',update);
 update();
 return update;
}
