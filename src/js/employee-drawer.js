export function attachEmployeeDrawer(root,list,{title='कर्मचारी निवडा',count=()=>0}={}) {
 if(!root||!list||list.dataset.drawerAttached==='true') return ()=>{};
 list.dataset.drawerAttached='true';
 const host=document.createElement('div');
 host.className='employee-drawer-host';
 const trigger=document.createElement('button');
 trigger.type='button';trigger.className='employee-drawer-trigger';
 trigger.innerHTML='<span class="employee-drawer-trigger-label">'+title+'</span><span class="employee-drawer-trigger-count" data-drawer-count></span><span aria-hidden="true">☷</span>';
 const backdrop=document.createElement('div');
 backdrop.className='employee-drawer-backdrop';backdrop.hidden=true;
 const panel=document.createElement('section');
 panel.className='employee-drawer-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',title);
 const header=document.createElement('header');header.className='employee-drawer-header';
 const heading=document.createElement('strong');heading.textContent=title;
 const close=document.createElement('button');close.type='button';close.className='employee-drawer-close';close.textContent='बंद करा';close.setAttribute('aria-label','कर्मचारी यादी बंद करा');
 header.append(heading,close);panel.append(header,list);backdrop.append(panel);
 const parent=list.parentNode;parent.insertBefore(host,list);host.append(trigger,backdrop);
 const update=()=>{const value=count();trigger.querySelector('[data-drawer-count]').textContent=String(value);};
 const open=()=>{backdrop.hidden=false;document.body.classList.add('employee-drawer-open');close.focus();};
 const shut=()=>{backdrop.hidden=true;document.body.classList.remove('employee-drawer-open');trigger.focus();};
 trigger.addEventListener('click',open);close.addEventListener('click',shut);
 backdrop.addEventListener('click',e=>{if(e.target===backdrop)shut();});
 list.addEventListener('change',update);
 update();
 return update;
}
