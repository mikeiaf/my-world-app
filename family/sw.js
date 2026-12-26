// Lets the parent page open without a connection. Only this folder's own files are kept.
const C='family-page-v1',HERE=new URL('./',self.location).href;
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','manifest.json','icon-192.png','capybaras.webp'])));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=e.request.url;
  if(e.request.method!=='GET'||!u.startsWith(HERE)||/update\.json/.test(u))return;
  const saved=()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./'):undefined));
  const net=fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{}));}return r;});
  // A connection that is up but does not answer must not keep the page from opening: after 3 seconds the saved copy opens
  const slow=new Promise(ok=>setTimeout(ok,3000)).then(saved).then(r=>r||net);
  e.waitUntil(net.catch(()=>{}));
  e.respondWith(Promise.race([net,slow]).catch(()=>saved().then(r=>r||Response.error())));});
