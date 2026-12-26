// The computer version works without a connection. private/ comes only from the file loaded on this computer.
const C='play-page-v1',HERE=new URL('./',self.location).href;
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','manifest.json','icon-192.png','capybaras.webp'])));self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=e.request.url.split('?')[0];
  if(e.request.method!=='GET'||!u.startsWith(HERE)||u.startsWith(HERE+'voice/'))return; // the page keeps the voice file itself
  if(u.startsWith(HERE+'private/'))return e.respondWith(caches.open('kids-private').then(c=>c.match(u)).then(async r=>{
    if(!r)return new Response('',{status:404});
    // audio players ask for parts of a file
    const m=/^bytes=(\d+)-(\d*)$/.exec(e.request.headers.get('range')||'');if(!m)return r;
    const b=await r.arrayBuffer(),a=+m[1],z=m[2]?Math.min(+m[2],b.byteLength-1):b.byteLength-1;
    return new Response(b.slice(a,z+1),{status:206,headers:{'content-type':r.headers.get('content-type'),'content-range':`bytes ${a}-${z}/${b.byteLength}`,'accept-ranges':'bytes'}});}));
  const saved=()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./'):undefined));
  const net=(e.request.mode==='navigate'?fetch(e.request.url,{cache:'no-cache'}):fetch(e.request)).then(r=>{if(r.ok){const cp=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{}));}return r;});
  // A connection that is up but does not answer must not keep the page from opening: after 3 seconds the saved copy opens
  const slow=new Promise(ok=>setTimeout(ok,3000)).then(saved).then(r=>r||net);
  e.waitUntil(net.catch(()=>{}));
  e.respondWith(Promise.race([net,slow]).catch(()=>saved().then(r=>r||Response.error())));});
