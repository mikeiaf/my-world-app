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
/* Until 2026-12 the boy's app lived one address up and kept its progress without the prefix. Bring it over once.
   When both copies have progress, each number takes the higher one, so nothing the child earned is lost. */
try{const F='pc:moved-v1',K='kids-world-v1',old=JSON.parse(real.getItem(K)||'null');
  if(old&&!real.getItem(F)){const now=JSON.parse(real.getItem('pc:'+K)||'null'),obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
    const top=(a,b)=>{if(a===undefined||a===null)return b;if(b===undefined||b===null)return a;if(typeof a==='number'&&typeof b==='number')return Math.max(a,b);
      if(Array.isArray(a)&&Array.isArray(b)){const seen=new Set(b.map(x=>JSON.stringify(x)));return b.concat(a.filter(x=>!seen.has(JSON.stringify(x))));}
      if(obj(a)&&obj(b)){const o={};for(const k of new Set([...Object.keys(a),...Object.keys(b)]))o[k]=top(a[k],b[k]);return o;}return b;};
    const both=now?{...top(old,now),settings:{...old.settings,...now.settings},errors:(now.errors||[]).concat((old.errors||[]).filter(x=>!(now.errors||[]).some(y=>y.key===x.key)))}:old;
    real.setItem('pc:'+K,JSON.stringify({...both,updatedAt:Date.now()}));
    for(let i=0,ks=Object.keys(real);i<ks.length;i++)if(ks[i].startsWith('fam-')&&!real.getItem('pc:'+ks[i]))real.setItem('pc:'+ks[i],real.getItem(ks[i]));
    real.setItem(F,'1');}}catch(e){}
const over={getItem:k=>real.getItem(own(k)),setItem:(k,v)=>real.setItem(own(k),v),removeItem:k=>real.removeItem(own(k))};
const box=new Proxy(real,{get:(t,k)=>{if(Object.prototype.hasOwnProperty.call(over,k))return over[k];const v=t[own(k)];return typeof v==='function'?v.bind(t):v;},set:(t,k,v)=>{t[own(k)]=v;return true;},deleteProperty:(t,k)=>delete t[own(k)]});
Object.defineProperty(window,'localStorage',{value:box});})();
/* The old page one address up was removed. Its saved copy would still open from an old bookmark, so clear that copy, never the progress. */
addEventListener('load',async()=>{try{const top=new URL('../',location.href).href;
  for(const r of await navigator.serviceWorker.getRegistrations())if(r.scope===top)await r.unregister();
  for(const k of await caches.keys())if(k.startsWith('kids-world-'))await caches.delete(k);}catch(e){}});
/* A tablet keeps this page open for days. Ask for a newer version now and then, and switch to it only between activities. */
(()=>{let at=0;const look=async()=>{if(document.hidden||Date.now()-at<60000)return;at=Date.now();try{const b=(await(await fetch('../family/build.txt?t='+at,{cache:'no-store'})).text()).trim();
    if(/^\d{12}$/.test(b)&&b>(window.KIDS_BUILD||'')&&sessionStorage.getItem('kids-tried')!==b){
      // the new page is saved first, so the reload shows it also on a slow connection
      const r=await fetch('./',{cache:'reload'});if(!r.ok||!(await r.clone().text()).includes(b))return;await (await caches.open('play-page-v1')).put(new URL('./',location.href).href,r);
      sessionStorage.setItem('kids-tried',b);window.__updateReady&&window.__updateReady();window.__newer=true;}}catch(e){}};
  addEventListener('load',()=>setTimeout(look,2500));setInterval(look,120000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(window.__newer&&window.__restNow)window.__restNow();look();}});})();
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
