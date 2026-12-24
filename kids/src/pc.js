/* The "play" page: the children's app in a browser, on a computer or on a tablet where the app is not installed.
   It behaves like the installed app. The parent page may be open in the same browser,
   so this page keeps its own copy of the data under a prefix. Photos and recordings are loaded once from a file the
   parent has; they stay in this browser and sw-play.js answers for private/ from there. */
window.KIDS_PC=true;
window.KIDS_TAB=/Android/i.test(navigator.userAgent);
if(KIDS_TAB)document.addEventListener('DOMContentLoaded',()=>{
  document.querySelector('link[rel=manifest]').href='manifest-tablet.json';
  // a browser gives full screen only after a touch; parents' screens stay as they are
  document.addEventListener('click',e=>{const on=id=>document.getElementById(id).classList.contains('on');
    if(document.fullscreenElement||matchMedia('(display-mode: fullscreen)').matches||on('kPar')||on('gate')||!e.isTrusted||e.target.closest('.mic,[data-k=mic],#raMic')||e.target.closest('.k-par,[data-a=gate]'))return;
    const r=document.documentElement.requestFullscreen({navigationUI:'hide'});r&&r.catch&&r.catch(()=>{});});});
(()=>{const real=window.localStorage,own=k=>typeof k==='string'&&/^(kids-|em_state$|et_state$|fam-)/.test(k)?'pc:'+k:k;
const over={getItem:k=>real.getItem(own(k)),setItem:(k,v)=>real.setItem(own(k),v),removeItem:k=>real.removeItem(own(k))};
const box=new Proxy(real,{get:(t,k)=>{if(Object.prototype.hasOwnProperty.call(over,k))return over[k];const v=t[own(k)];return typeof v==='function'?v.bind(t):v;},set:(t,k,v)=>{t[own(k)]=v;return true;},deleteProperty:(t,k)=>delete t[own(k)]});
Object.defineProperty(window,'localStorage',{value:box});})();
/* The microphone question must come up with nothing drawn over the page: Android refuses it while any bubble is showing,
   and going to full screen shows one. So the parent answers it once from the parents' screen. */
window.__micState=async()=>{try{return (await navigator.permissions.query({name:'microphone'})).state;}catch(e){return 'prompt';}};
window.__askMic=async()=>{if(document.fullscreenElement){try{await document.exitFullscreen();}catch(e){}await new Promise(r=>setTimeout(r,4500));}
  const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop());};
window.__loadPack=async file=>{const j=JSON.parse(await file.text());if(j.kind!=='kids-family-pack'||!j.files)throw new Error('pack');
  const type=n=>({js:'text/javascript;charset=utf-8',json:'application/json',png:'image/png',mp3:'audio/mpeg'})[n.split('.').pop()]||'application/octet-stream';
  await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;const c=await caches.open('kids-private');for(const k of await c.keys())await c.delete(k);
  for(const [n,b] of Object.entries(j.files)){if(!/^[\w./-]+$/.test(n)||n.includes('..'))continue;
    await c.put(new URL('private/'+n,location.href).href,new Response(Uint8Array.from(atob(b),x=>x.charCodeAt(0)),{headers:{'content-type':type(n)}}));}
  try{await navigator.storage.persist();}catch(e){}};
