// Draws the app icon: a smiling little world with a letter (reading) and a times sign (math) circling it
const {chromium}=require('playwright'),fs=require('fs');
const bg=`<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5fa2"/><stop offset=".5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#1c9bf0"/></linearGradient></defs><rect width="512" height="512" fill="url(#b)"/>`;
const stars=`<g fill="#fff" opacity=".85"><circle cx="112" cy="190" r="6"/><circle cx="402" cy="316" r="6"/><circle cx="256" cy="96" r="5"/><circle cx="196" cy="418" r="5"/></g>`;
const art=`<defs><radialGradient id="g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#7fe0ff"/><stop offset="1" stop-color="#1590e6"/></radialGradient><clipPath id="c"><circle cx="256" cy="256" r="116"/></clipPath></defs>
<path d="M118 330A178 66 -32 0 1 394 182" fill="none" stroke="#ffc531" stroke-width="16" stroke-linecap="round" opacity=".55"/>
<circle cx="256" cy="256" r="116" fill="url(#g)"/>
<g clip-path="url(#c)" fill="#5fd35a"><path d="M130 190Q170 120 236 136T262 190 200 214 130 236Z"/><path d="M308 134Q392 160 384 226 340 214 322 186Z"/><path d="M166 386Q176 318 246 334T344 330 392 300 380 400Z"/></g>
<circle cx="220" cy="244" r="17" fill="#fff"/><circle cx="292" cy="244" r="17" fill="#fff"/><circle cx="223" cy="247" r="10" fill="#17233f"/><circle cx="289" cy="247" r="10" fill="#17233f"/><circle cx="227" cy="243" r="3.5" fill="#fff"/><circle cx="293" cy="243" r="3.5" fill="#fff"/>
<ellipse cx="194" cy="276" rx="14" ry="9" fill="#ff8fab"/><ellipse cx="318" cy="276" rx="14" ry="9" fill="#ff8fab"/>
<path d="M226 280Q256 318 286 280Z" fill="#fff" stroke="#17233f" stroke-width="7" stroke-linejoin="round"/>
<path d="M118 330A178 66 -32 0 0 394 182" fill="none" stroke="#ffc531" stroke-width="16" stroke-linecap="round" opacity="0"/>
<g transform="rotate(-10 146 344)"><rect x="100" y="298" width="92" height="92" rx="26" fill="#ff5a4f" stroke="#fff" stroke-width="8"/><g fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"><path d="M128 322L164 366"/><path d="M163 322Q165 340 150 347"/><path d="M130 366Q127 350 139 339"/></g></g>
<g transform="rotate(10 366 168)"><rect x="320" y="122" width="92" height="92" rx="26" fill="#ffc531" stroke="#fff" stroke-width="8"/><path d="M349 151L383 185M383 151L349 185" stroke="#5b2bc4" stroke-width="15" stroke-linecap="round"/></g>`;
const svg=(b,t='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${b}${t}</svg>`;
const out=__dirname+'/';fs.writeFileSync(out+'icon.svg',svg(bg+stars,`<g transform="translate(256 256) scale(1.22) translate(-256 -256)">${art}</g>`));
(async()=>{const b=await chromium.launch(),p=await b.newPage();const shot=async(s,size,f,r)=>{await p.setViewportSize({width:size,height:size});await p.setContent(`<body style="margin:0;background:none"><div style="width:${size}px;height:${size}px;overflow:hidden;border-radius:${r||0}%">${s}</div>`);await p.screenshot({path:out+f,omitBackground:true});};
const full=fs.readFileSync(out+'icon.svg','utf8');
await shot(full,512,'icon-512.png');await shot(full,192,'icon-192.png');await shot(full,192,'ic_launcher.png',22);await shot(full,1024,'preview.png',22);
// Android adaptive icon: artwork inside the safe circle, background separate
await shot(svg(bg+stars),432,'ic_bg.png');await shot(svg(`<g transform="translate(256 256) scale(.84) translate(-256 -256)">${art}</g>`),432,'ic_fg.png');
await shot(full,48,'small.png',22);await b.close();})();
