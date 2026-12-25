// Lets the parent page open without a connection. Only this folder's own files are kept.
const C='family-page-v1',HERE=new URL('./',self.location).href;
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','manifest.json','icon-192.png','capybaras.webp'])));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=e.request.url;
  if(e.request.method!=='GET'||!u.startsWith(HERE)||/update\.json/.test(u))return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{}));}return r;})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./'):Response.error()))));});
