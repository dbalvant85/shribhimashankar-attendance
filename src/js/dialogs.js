const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function confirmDialog({title,message,confirmText='होय, पुढे जा',cancelText='रद्द करा',tone='danger',icon='!',compact=true}){
 return new Promise(resolve=>{
  const host=document.createElement('div');host.className='compact-dialog-backdrop';
  host.innerHTML='<section class="compact-3d-dialog" role="dialog" aria-modal="true" aria-labelledby="compactDialogTitle"><div class="compact-dialog-accent"></div><div class="compact-dialog-icon '+(tone==='danger'?'is-danger':'is-primary')+'">'+esc(icon)+'</div><p class="compact-dialog-kicker">BIOMETRIC ATTENDANCE</p><h2 id="compactDialogTitle">'+esc(title)+'</h2><p class="compact-dialog-message">'+esc(message)+'</p><div class="compact-dialog-actions"><button type="button" class="compact-dialog-cancel">'+esc(cancelText)+'</button><button type="button" class="compact-dialog-confirm '+(tone==='danger'?'is-danger':'is-primary')+'">'+esc(confirmText)+'</button></div></section>';
  document.body.append(host);
  let done=false;const finish=value=>{if(done)return;done=true;host.remove();resolve(value);};
  host.querySelector('.compact-dialog-cancel').onclick=()=>finish(false);
  host.querySelector('.compact-dialog-confirm').onclick=()=>finish(true);
  host.addEventListener('click',e=>{if(e.target===host)finish(false);});
  const key=e=>{if(e.key==='Escape'){finish(false);document.removeEventListener('keydown',key);}if(e.key==='Enter'&&host.isConnected){finish(true);document.removeEventListener('keydown',key);}};
  document.addEventListener('keydown',key);host.querySelector('.compact-dialog-cancel').focus();
 });
}
