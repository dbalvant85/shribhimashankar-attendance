import {App as CapacitorApp} from '@capacitor/app';
import {Capacitor} from '@capacitor/core';
import {BiometricAuth} from '@aparajita/capacitor-biometric-auth';

const KEY='attendance.appLock',BG='attendance.appLock.backgroundAt',LOCK_MS=30000,enc=new TextEncoder();
const settings=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch{return {}}};
const save=x=>localStorage.setItem(KEY,JSON.stringify({...settings(),...x}));
const backgroundAt=()=>Number(localStorage.getItem(BG)||0);
const setBackgroundAt=t=>{if(t)localStorage.setItem(BG,String(t));else localStorage.removeItem(BG)};
async function digest(pin,salt){const key=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits']);const raw=await crypto.subtle.deriveBits({name:'PBKDF2',salt:Uint8Array.from(atob(salt),c=>c.charCodeAt(0)),iterations:150000,hash:'SHA-256'},key,256);return btoa(String.fromCharCode(...new Uint8Array(raw)));}
export async function configureAppPin(pin){if(!/^\d{4}$/.test(pin))throw Error('PIN नेमका 4 अंकी असावा.');const salt=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));save({salt,hash:await digest(pin,salt),enabled:true,biometric:false,lockAfterSeconds:30});}
export async function verifyAppPin(pin){const s=settings();return !!s.hash&&(await digest(pin,s.salt))===s.hash;}
export const appLockSettings=settings,updateAppLock=save;
export async function enableBiometric(){const info=await BiometricAuth.checkBiometry();if(!info.isAvailable)throw Error('या फोनमध्ये Fingerprint उपलब्ध किंवा नोंदणीकृत नाही.');await BiometricAuth.authenticate({reason:'Biometric Attendance अनलॉक करा',androidTitle:'Enable Fingerprint',androidSubtitle:'Fingerprint पडताळणी करा',allowDeviceCredential:false});save({biometric:true});}
let timer=null,overlay=null,verifying=false,initialized=false;
function clearTimer(){if(timer!==null){clearTimeout(timer);timer=null}}
function closeLock(){overlay?.remove();overlay=null;verifying=false;setBackgroundAt(0);document.documentElement.classList.remove('is-app-locked');}
function showLock(){
 const s=settings();if(overlay||!s.enabled||!s.hash)return;
 clearTimer();document.documentElement.classList.add('is-app-locked');
 const node=document.createElement('div');node.className='app-lock-overlay';node.setAttribute('role','presentation');
 node.innerHTML='<section class="app-lock-panel" role="dialog" aria-modal="true" aria-labelledby="appLockTitle"><div class="app-lock-mark">🔐</div><h2 id="appLockTitle">Biometric Attendance</h2><p>ॲप अनलॉक करण्यासाठी 4 अंकी PIN टाका</p><form id="appUnlockForm"><input id="appUnlockPin" type="password" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" placeholder="••••" aria-label="4 digit PIN"><p id="appUnlockError" role="alert" aria-live="polite"></p><button id="appUnlockGo" class="primary-btn" type="submit">Unlock / अनलॉक</button></form><button id="appUnlockBio" class="app-lock-bio" type="button">☝ Fingerprint</button></section>';
 document.body.append(node);overlay=node;
 const input=node.querySelector('#appUnlockPin'),error=node.querySelector('#appUnlockError'),form=node.querySelector('#appUnlockForm'),bio=node.querySelector('#appUnlockBio');
 bio.hidden=!s.biometric;
 const verify=async()=>{if(verifying)return;verifying=true;const btn=node.querySelector('#appUnlockGo');btn.disabled=true;try{if(await verifyAppPin(input.value)){closeLock();}else{error.textContent='चुकीचा PIN. पुन्हा प्रयत्न करा.';input.value='';input.focus();}}catch(e){error.textContent=e.message||'PIN पडताळणी अयशस्वी.';}finally{verifying=false;if(overlay===node)btn.disabled=false;}};
 form.addEventListener('submit',e=>{e.preventDefault();if(input.value.length===4)verify();});
 input.addEventListener('input',()=>{input.value=input.value.replace(/\D/g,'').slice(0,4);});
 bio.addEventListener('click',async()=>{if(verifying)return;verifying=true;bio.disabled=true;try{await BiometricAuth.authenticate({reason:'Biometric Attendance अनलॉक करा',androidTitle:'App Unlock',androidSubtitle:'Fingerprint पडताळणी करा',allowDeviceCredential:false});closeLock();}catch(e){error.textContent=e.message||'Fingerprint पडताळणी अयशस्वी. PIN वापरा.';}finally{verifying=false;if(overlay===node)bio.disabled=false;}});
 node.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='Backspace'&&e.target===node){e.preventDefault();e.stopPropagation();}});
 requestAnimationFrame(()=>node.classList.add('visible'));
 setTimeout(()=>input.focus(),80);
}
function checkLockState(){
 const s=settings(),at=backgroundAt();if(!s.enabled||!s.hash){clearTimer();setBackgroundAt(0);return;}
 if(!at)return;
 const remaining=LOCK_MS-(Date.now()-at);
 if(remaining<=0){showLock();return;}
 clearTimer();timer=setTimeout(()=>{if(backgroundAt()&&Date.now()-backgroundAt()>=LOCK_MS)showLock();},remaining);
}
function markBackground(){
 const s=settings();if(!s.enabled||!s.hash)return;
 if(!backgroundAt())setBackgroundAt(Date.now());
 checkLockState();
}
function markForeground(){checkLockState();}
export function initializeAppLock(){
 if(initialized)return;initialized=true;
 if(Capacitor.isNativePlatform()){
  CapacitorApp.addListener('appStateChange',state=>{if(state.isActive)markForeground();else markBackground();}).catch(()=>{});
 }else{
  document.addEventListener('visibilitychange',()=>{if(document.hidden)markBackground();else markForeground();});
  window.addEventListener('pagehide',markBackground);window.addEventListener('pageshow',markForeground);
 }
 checkLockState();
}
