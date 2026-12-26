/* Shell around the learning engine: child picker, Girl's placeholder world and the parent panel.
   Two kinds of data, kept apart on purpose so they can later live in two online documents:
   - family config: written only by the parent panel, read by the worlds
   - progress: written only by the child's world, read by the parent panel */
(()=>{
const A=window.__app,$=id=>document.getElementById(id),K=window.KIDS;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bare=s=>String(s).replace(/[\u0591-\u05C7]/g,'').trim();
const FKEY='kids-family-v1',PKEY='kids-world-v1',DKEY='kids-device-v1',SEEN='kids-msg-seen-v1';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d;}catch(e){return d;}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}};

/* ---------- store (local for now; the online version replaces only these functions) ---------- */
const TILES=[['goDay','⭐','משימת היום'],['goRA','🎤','קוראים בקול'],['goRead','📚','אי הקריאה'],['goMath','🔢','אי החשבון'],['goDino','🦖','הדינו: חיבור וחיסור'],['goAlbum','🦁','האלבום שלי']];
function defaults(){const p=read(PKEY,{}),s=p.settings||{};
  return {v:1,boy:{tiles:TILES.map(t=>({id:t[0],on:true})),words:[],sents:[],hidden:[],open:[],vids:p.vids||A.DEF_VIDS.slice(),
    vidOn:s.vidOn!==false,vidEvery:s.vidEvery||5,vidLen:s.vidLen||3,round:s.round||8,minutes:s.minutes||15,mic:s.mic!==false,fbVoice:true,dinoUnlock:false,msg:null},
   girl:{tiles:[],unlock:false,msg:null}};}
function family(){const d=defaults(),f=read(FKEY,{});const e={...d.boy,...f.boy};
  // tiles added in a later version join the saved order
  d.boy.tiles.forEach((t,i)=>{if(!e.tiles.some(x=>x.id===t.id))e.tiles.splice(i,0,t);});
  return {v:1,boy:e,girl:{...d.girl,...f.girl}};}
const net=()=>window.__net||null,phone=()=>net()?.role==='phone';
function change(fn){const f=family();fn(f);const ok=write(FKEY,f);if(net())net().poke();toast(ok?'נשמר':'לא נשמר, אין מקום במכשיר');applyLive();drawParent();}
const progress=()=>read(PKEY,{});
const EM_LEVELS=25,ET_LEVELS=15,tables=()=>read('em_state',{}),dino=()=>read('et_state',{});
const dayNo=()=>{const d=new Date();return Math.floor((d.getTime()-d.getTimezoneOffset()*60000)/864e5);};
const dueNow=()=>{const s=tables();return (s.learned||[]).filter(k=>s.leit?.[k]&&s.leit[k].due<=dayNo()).length;};
const device=()=>read(DKEY,{open:'pick'});

/* ---------- applying the parent's choices to Boy's world ---------- */
let view='',mine=[];
window.__raPool=(k,base)=>{const c=family().boy,own=k==='s'?c.sents:c.words.map(w=>w.w);
  if(own.length&&Math.random()<.4)return own;
  const l=base.filter(x=>!c.hidden.includes(x));return l.length?l:base;};
window.__raHidden=x=>family().boy.hidden.includes(x);
function applyBoy(){const c=family().boy,S=A.S(),s=S.settings;
  const every=s.vidEvery||5;
  S.name=K.boy.name;S.open=c.open;s.round=c.round;s.minutes=c.minutes;s.mic=c.mic;s.fbVoice=c.fbVoice;s.vidOn=c.vidOn;s.vidEvery=c.vidEvery;s.vidLen=c.vidLen;
  if(JSON.stringify(S.vids)!==JSON.stringify(c.vids)){S.vids=c.vids.slice();S.vidIdx=null;}
  if(every!==c.vidEvery)A.vidReset();
  mine.forEach(w=>{const i=A.WORDS.indexOf(w);if(i>=0)A.WORDS.splice(i,1);});
  mine=c.words.filter(w=>w.e&&!A.WORDS.some(x=>x.w===w.w)).map(w=>{const v=(w.w.match(/[\u05B0-\u05BB\u05C7]/g)||[]).length||bare(w.w).length-1;return {w:w.w,e:w.e,l:v<=1?2:v===2?3:4};});
  A.WORDS.push(...mine);
  c.tiles.forEach((t,i)=>{const el=$(t.id);if(el){el.style.order=i;el.style.display=t.on?'':'none';}});
  document.querySelector('.tiles').style.setProperty('--n',(n=>n>5?Math.ceil(n/2):n)(c.tiles.filter(t=>t.on).length));
  drawDino();A.save();A.refresh();}
function applyLive(){if(frame)return;if(view==='boy'){applyBoy();letter('boy');}else if(view==='girl'){drawGirl();letter('girl');}}
// Another window on this device (parent panel or tablet) changed something
// A change that came from the network was written to this device's storage
window.__remoteApplied=k=>{if(k==='names')useNames();if(k==='family')applyLive();if(view==='pick')drawPick();if(view==='girl'&&!frame&&k!=='family')drawGirl();quietParent();};
window.__inUse=k=>k==='boy'?view==='boy':k==='tables'||k==='dino'?!!frame:false;
window.__setOpen=o=>{if(device().open===o)return;write(DKEY,{open:o});if(view==='pick')drawPick();};
window.__netChanged=()=>{if(phone()){const n=net();if(!n.ready)return;if(!n.user&&view!=='login')return go('login');if(n.user&&view==='login')return go('parent');if(view==='login')drawLogin();}quietParent();};
function useNames(){const n=read('kids-names-v1',null);if(n&&!window.KIDS_PRIVATE)for(const id in K)if(n[id]){K[id].name=String(n[id].name);K[id].plain=String(n[id].plain);}}
useNames();
const quietParent=()=>{if(view==='parent'&&!frame&&P.classList.contains('on')&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))drawParent();};
addEventListener('storage',e0=>{const e={key:window.KIDS_PC?String(e0.key).replace(/^pc:/,''):e0.key};if(e.key===FKEY)applyLive();if(([PKEY,FKEY,'em_state','et_state'].includes(e.key))&&view==='parent'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))drawParent();});

/* ---------- views ---------- */
const face=id=>K[id].photo?`<span class="k-face"><img src="${K[id].photo}" alt=""></span>`:`<span class="k-face">${esc(K[id].plain[0])}</span>`;
document.body.insertAdjacentHTML('beforeend','<div class="k-scr" id="kPick"></div><div class="k-scr" id="kGirl"></div><div class="k-scr" id="kPar"></div><div id="kFrame"><div class="k-bar"><button aria-label="חזרה">🏠 חזרה</button><b></b><span></span></div></div><div id="kMsg" role="dialog" aria-modal="true"></div><div class="p-toast" id="kToast" role="status"></div>');
let toastT;function toast(t){const e=$('kToast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),1600);}
function go(v){
  if(view==='boy'&&v!=='boy')A.leave();
  closeFrame();A.stopSpeak();$('kMsg').classList.remove('on');view=v;window.__shellOpen=v!=='boy';document.body.classList.toggle('k-shell',v!=='boy');
  $('kPick').classList.toggle('on',v==='pick');$('kGirl').classList.toggle('on',v==='girl');$('kPar').classList.toggle('on',v==='parent'||v==='login');
  if(v==='login')drawLogin();if(v==='pick'){if(updateReady)return location.reload();drawPick();}if(v==='parent')drawParent();
  if(v==='girl'){drawGirl();letter('girl');}
  if(v==='boy'){A.reload();applyBoy();$('hSwitch').hidden=device().open!=='pick';
    if($('start')){$('nameBox').hidden=true;$('startBtn').click();}else{A.goHome();}
    letter('boy');}
}
const home=()=>go('pick');
window.__noVoice=()=>toast('הקול עוד נטען. נסו שוב בעוד רגע');
// The tablet app downloaded a newer version: switch to it only from the opening screen
let updateReady=false;window.__updateReady=()=>{updateReady=true;if(view==='pick'&&!$('gate').classList.contains('on'))location.reload();};
// the version is the time this page was published
const VER=(b=>/^\d{12}$/.test(b)?new Date(Date.UTC(b.slice(0,4),b.slice(4,6)-1,b.slice(6,8),b.slice(8,10),b.slice(10))).toLocaleString('he-IL',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jerusalem'}).replace(',',''):'')(window.KIDS_BUILD||'');
window.__restNow=()=>updateReady&&!frame&&!$('gate').classList.contains('on')&&(view==='girl'||view==='boy'&&$('sHome').classList.contains('on'))&&location.reload();
function drawPick(){const o=device().open;$('kPick').innerHTML=`<div class="k-pick"><h1 class="nk">${o==='pick'?'מִי מְשַׂחֵק הַיּוֹם?':'שָׁלוֹם!'}</h1><div class="k-kids${o==='pick'?'':' one'}">${(o==='pick'?['boy','girl']:[o]).map(id=>`<button class="k-kid" data-id="${id}">${face(id)}<b class="nk">${esc(K[id].name)}</b></button>`).join('')}</div><button class="k-par">🔒 הורים</button>${VER?`<small class="k-ver">גרסה ${VER}</small>`:''}</div>`;}
$('kPick').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.id)go(b.dataset.id);else A.openGate();};
const HELLO=()=>`שָׁלוֹם ${K.girl.name}! בְּמָה נַתְחִיל הַיּוֹם?`;
const ART={
 home:'<svg viewBox="0 0 80 64" aria-hidden="true"><path d="M8 54 Q28 58 28 40 T50 26 T70 10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 10"/><circle cx="10" cy="52" r="8" fill="#ffc531"/><circle cx="36" cy="34" r="8" fill="#fff"/><path d="M62 30V6l16 6-16 7" fill="#ffc531" stroke="#ffc531" stroke-width="3" stroke-linejoin="round"/></svg>',
 review:'<svg viewBox="0 0 80 64" aria-hidden="true"><circle cx="40" cy="34" r="22" fill="#fff"/><path d="M40 20v15l10 6" fill="none" stroke="#f0653c" stroke-width="5" stroke-linecap="round"/><path d="M12 26A30 30 0 0 1 62 13M64 4v12H52" fill="none" stroke="#ffe08a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 games:'<svg viewBox="0 0 80 64" aria-hidden="true"><rect x="8" y="14" width="64" height="38" rx="19" fill="#fff"/><path d="M26 25v16M18 33h16" stroke="#1c7ed6" stroke-width="6" stroke-linecap="round"/><circle cx="52" cy="38" r="5" fill="#ff6b6b"/><circle cx="60" cy="28" r="5" fill="#ffc531"/></svg>',
 pet:'<svg viewBox="0 0 80 64" aria-hidden="true"><path d="M22 20 18 3l15 10zM58 20 62 3 47 13z" fill="#fff"/><ellipse cx="40" cy="36" rx="27" ry="26" fill="#fff"/><circle cx="31" cy="31" r="4.5" fill="#1b1f3b"/><circle cx="49" cy="31" r="4.5" fill="#1b1f3b"/><path d="M32 42q8 9 16 0" fill="none" stroke="#1b1f3b" stroke-width="4" stroke-linecap="round"/><circle cx="22" cy="40" r="4" fill="#ffa8c5"/><circle cx="58" cy="40" r="4" fill="#ffa8c5"/></svg>',
 table:'<svg viewBox="0 0 80 64" aria-hidden="true">'+[0,1,2].map(y=>[0,1,2,3].map(x=>`<rect x="${9+x*16}" y="${8+y*17}" width="13" height="14" rx="3" fill="${!x||!y?'#ffc531':'#fff'}"/>`).join('')).join('')+'</svg>'};
function girlTiles(){const s=tables(),due=dueNow(),done=Object.keys(s.done||{}).length;
  return [['home','הַמַּסָּע',done>=EM_LEVELS?'סִיַּמְתְּ אֶת הַכֹּל!':`שָׁלָב ${done+1} מִתּוֹךְ ${EM_LEVELS}`,'#b06ef5,#f15bb5'],
   ...(due?[['review','חֲזָרָה יוֹמִית',due===1?'תַּרְגִּיל אֶחָד מְחַכֶּה':`${Math.min(12,due)} תַּרְגִּילִים מְחַכִּים`,'#ff9a3c,#ff5f5f']]:[]),
   ['games','מִשְׂחָקִים','בּוּעוֹת, מִפְלֶצֶת וְזוּגוֹת','#1c9bf0,#4c6ef5'],['pet','הֶחָבֵר שֶׁלִּי',`${s.coins||0} מַטְבְּעוֹת`,'#0fa57a,#12b886'],['table','הַלּוּחַ',`לָמַדְתְּ ${(s.learned||[]).length} מִתּוֹךְ 55`,'#7048e8,#9b5de5']];}
function drawGirl(){const c=family().girl,t=girlTiles();$('kGirl').innerHTML=`<div class="k-bg"></div><div class="k-em"><div class="k-top">${device().open==='pick'?'<button data-a="home" aria-label="חזרה לבחירת ילד">👥</button>':'<span></span>'}<b class="nk">הָעוֹלָם שֶׁל ${esc(K.girl.name)}</b><button data-a="gate" aria-label="הורים">🔒</button></div><div class="k-hero">${face('girl')}<h1 class="nk"><span>${esc(HELLO())}</span><button data-a="hello" class="k-hear" aria-label="להשמיע">🔊</button></h1></div><div class="k-water"><h2 class="nk">חֶשְׁבּוֹן: לוּחַ הַכֶּפֶל</h2><div class="k-math" style="--n:${t.length}">${t.map(([v,n,sub,g])=>`<button data-m="${v}" style="background:linear-gradient(160deg,${g})">${ART[v]}<b class="nk">${n}</b><small class="nk">${sub}</small></button>`).join('')}</div>${c.tiles.length?`<h2 class="nk">בְּקָרוֹב</h2><div class="k-soon">${c.tiles.map((x,i)=>`<button data-t="${i}"><span>${esc(x.e)}</span><b class="nk">${esc(x.t)}</b></button>`).join('')}</div>`:''}</div></div>`;}
$('kGirl').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.a==='home')return home();if(b.dataset.a==='gate')return A.openGate();if(b.dataset.a==='hello')return void A.speak(HELLO());if(b.dataset.m)return openFrame('girl',b.dataset.m);
  const t=family().girl.tiles[b.dataset.t];if(!t)return;if(!matchMedia('(prefers-reduced-motion: reduce)').matches)b.firstChild.animate([{transform:'scale(1)'},{transform:'scale(1.4) rotate(12deg)'},{transform:'scale(1)'}],600);A.speak(t.t+'. בְּקָרוֹב!');};

/* ---------- the times tables engine runs in a frame, with the tablet's voice lent to it ---------- */
let frame=null;
window.KIDS_NAMES=[K.girl.name,K.girl.plain,K.boy.name,K.boy.plain];
window.__say=(t,done)=>{A.speak(t.replace(/[{}]/g,'')).then(done,done);};window.__hush=()=>A.stopSpeak();
window.__frameBusy=()=>!!(frame&&frame.contentWindow&&frame.contentWindow.__busy&&frame.contentWindow.__busy());
function openFrame(kid,v){closeFrame();A.stopSpeak();frame=document.createElement('iframe');frame.title=kid==='girl'?'לוח הכפל':'חיבור וחיסור';
  frame.srcdoc=window.MATH_HTML.replaceAll('__GIRL__',esc(K.girl.plain)).replaceAll('__BOY__',esc(K.boy.plain)).replace('<head>',`<head><script>if(parent.KIDS_PC)Object.defineProperty(window,'localStorage',{value:parent.localStorage});window.__KID='${kid}';window.__VIEW='${v}';window.__UNLOCK=${kid==='girl'?!!family().girl.unlock:!!family().boy.dinoUnlock}<\/script>`);
  $('kFrame').querySelector('b').textContent=frame.title;$('kFrame').append(frame);$('kFrame').classList.add('on');}
function closeFrame(){if(!frame)return;frame.remove();frame=null;$('kFrame').classList.remove('on');A.stopSpeak();}
function frameBack(){const w=frame.contentWindow;if(w.__back&&w.__back())return;closeFrame();if(view==='girl')drawGirl();if(view==='parent')drawParent();if(view==='boy')drawDino();}
$('kFrame').querySelector('button').onclick=frameBack;
// a prize video that came due during a dinosaur round starts when the round ends
setInterval(()=>{if(frame&&view==='boy'&&!window.__frameBusy())window.__vidCheck();},1000);
$('goMath').insertAdjacentHTML('afterend','<button class="tile t-dino" id="goDino"><span class="big">🦖</span><span><b class="nk">הַדִּינוֹ</b><small class="nk" id="dinoInfo"></small></span></button>');
$('goDino').onclick=()=>openFrame('boy','home');
function drawDino(){const n=Object.keys(dino().done||{}).length;$('dinoInfo').textContent=`חִבּוּר וְחִסּוּר · ${n} מִתּוֹךְ ${ET_LEVELS}`;}
function letter(id){const m=family()[id].msg,seen=read(SEEN,{});if(!m||seen[id]===m.at)return false;
  const g=id==='girl';$('kMsg').innerHTML=`<div><div class="k-e">💌</div><h2 class="nk">הוֹדָעָה מֵאַבָּא</h2><p class="nk">${esc(m.t)}</p><button class="btn k-say" aria-label="להשמיע">🔊</button> <button class="btn pri nk k-ok">תּוֹדָה, אַבָּא!</button></div>`;
  $('kMsg').className='on'+(g?' over':'');$('kMsg').querySelector('.k-ok').onclick=()=>{seen[id]=m.at;write(SEEN,seen);A.stopSpeak();$('kMsg').className='';};
  $('kMsg').querySelector('.k-say').onclick=()=>A.speak('הוֹדָעָה מֵאַבָּא. '+m.t);return true;}

/* ---------- parent panel ---------- */
let kid=null,tab='prog',find='';
const sw=(on,act,label)=>`<button class="p-sw" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" ${act}></button>`;
const sel=(k,list,v,label)=>`<select data-set="${k}" aria-label="${esc(label)}">${(list.includes(v)?list:[...list,v].sort((a,b)=>a-b)).map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('')}</select>`;
const dayKey=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
function stats(){const p=progress(),days=p.days||{},r=[0,1,2,3,4,5,6].map(n=>days[dayKey(n)]||{ms:0,q:0,ok:0});const sum=k=>r.reduce((a,x)=>a+(x[k]||0),0);
  const sk=p.skills||{};return {p,today:r[0],q:sum('q'),ok:sum('ok'),min:Math.round(sum('ms')/60000),stars:A.SKILLS.reduce((a,s)=>a+Math.min(3,sk[s.id]?.stars||0),0),max:A.SKILLS.length*3};}
function drawParent(){if(view!=='parent')return;const y=$('kPar').scrollTop;
  $('kPar').innerHTML=`<div class="p-head"><div><button data-a="${kid?'up':phone()?'signout':'exit'}">${kid?'חזרה':phone()?'יציאה מהחשבון':'למסך הילדים'}</button><h1>${kid?esc(K[kid].plain):'לוח ההורים'}</h1><span></span></div></div><div class="p-body">${kid?drawKid():drawHome()}</div>`;$('kPar').scrollTop=y;}
function drawHome(){const s=stats(),o=device().open;
  return `<div class="p-two"><button class="p-kid" data-kid="boy">${face('boy')}<b>${esc(K.boy.plain)}</b><small>${s.today.q?s.today.q===1?'היום: תשובה אחת':`היום: ${s.today.q} תשובות`:'היום עוד לא תרגל'}</small><i>ניהול</i></button><button class="p-kid" data-kid="girl">${face('girl')}<b>${esc(K.girl.plain)}</b><small>${tables().daily?.day===dayNo()?`היום: ${tables().daily.correct===1?'תשובה נכונה אחת':tables().daily.correct+' תשובות נכונות'}`:'היום עוד לא תרגלה'}</small><i>ניהול</i></button></div>
  ${phone()?drawTablets():`<div class="p-card"><h2>מה נפתח בטאבלט הזה</h2><p class="p-sub">בטאבלט של ילד אחד אפשר לדלג על מסך הבחירה.</p>${opener('',o)}</div>
  ${net()?drawPairing():''}
  ${window.KIDS_PC?`<div class="p-card"><h2>מיקרופון</h2><p class="p-sub" id="micInfo">מאשרים פעם אחת כאן, וזה נשאר לכל התרגילים.</p><button class="p-btn w" data-a="mic">הפעלת המיקרופון</button></div><div class="p-card"><h2>תמונות והקלטות</h2><p class="p-sub">${window.KIDS_PRIVATE?'נטענו ושמורות רק במכשיר הזה.':'טוענים פעם אחת את הקובץ family-pack.json. הוא נשמר רק במכשיר הזה ולא עולה לרשת.'}</p><label class="p-btn w" style="display:block;text-align:center;cursor:pointer">${window.KIDS_PRIVATE?'טעינה מחדש':'בחירת הקובץ'}<input type="file" data-pack hidden></label></div>`:''}
  <div class="p-card"><h2>קול ותמונות</h2><p class="p-sub">קול ההקראה, תמונות המשפחה וקוד הכניסה נשמרים רק בטאבלט.</p><button class="p-btn l w" data-a="device">פתיחת הגדרות הטאבלט</button></div>
  ${net()?'':'<p class="p-empty">הכול נשמר במכשיר הזה בלבד, בלי חיבור לרשת.</p>'}`}`;}
const opener=(id,o)=>`<div class="p-tabs" style="margin:0">${[['boy',K.boy.plain],['pick','בחירת ילד'],['girl',K.girl.plain]].map(([v,t])=>`<button data-open="${v}" data-dev="${esc(id)}" class="${o===v?'on':''}" aria-pressed="${o===v}">${esc(t)}</button>`).join('')}</div>`;
let code='',dropId='',codeErr='';
function ago(t){if(!t)return '';const m=Math.round((Date.now()-t.toMillis())/60000);return m<15?'היה פעיל עכשיו':m<60?`היה פעיל לפני ${m} דקות`:m<120?'היה פעיל לפני שעה':m<1440?`היה פעיל לפני ${Math.floor(m/60)} שעות`:m<2880?'היה פעיל אתמול':`היה פעיל לפני ${Math.floor(m/1440)} ימים`;}
function drawTablets(){const n=net();if(n.error==='denied')return '<div class="p-card"><h2>אין הרשאה</h2><p class="p-sub">החשבון הזה לא מוגדר כהורה. צאו מהחשבון והיכנסו עם החשבון הנכון.</p></div>';
  return `<div class="p-card"><h2>הטאבלטים והמחשב</h2>${n.devices.length?'':'<p class="p-sub">עוד לא חובר טאבלט או מחשב.</p>'}${n.devices.map(d=>`<div class="p-dev"><div class="p-row"><input data-name="${esc(d.id)}" value="${esc(d.name)}" maxlength="40" aria-label="שם הטאבלט"><button class="p-ic" data-drop="${esc(d.id)}">${dropId===d.id?'לנתק?':'✕'}</button></div><p class="p-sub">${ago(d.seen)}. מה נפתח בו:</p>${opener(d.id,d.open)}</div>`).join('')}
  ${code?`<p class="p-sub" style="margin-top:14px">בטאבלט או במחשב של הילדים: הורים, ואז "חיבור לטלפון". הקוד תקף ל־15 דקות.</p><div class="p-code" dir="ltr">${code.slice(0,4)} ${code.slice(4)}</div>`:'<button class="p-btn w" data-a="code">חיבור טאבלט או מחשב</button>'+(codeErr?`<p class="p-empty" role="alert">${esc(codeErr)}</p>`:'')}</div>`;}
function drawPairing(){const n=net();return n.fid?`<div class="p-card"><h2>חיבור לטלפון</h2><p class="p-sub" style="margin:0">${n.synced?'מחובר. שינויים מהטלפון מגיעים לבד.':navigator.onLine?'מתחבר…':'אין אינטרנט כרגע. הכול נשמר ויעלה כשיהיה חיבור.'}</p></div>`:`<div class="p-card"><h2>חיבור לטלפון</h2><p class="p-sub">בלוח ההורים: "חיבור טאבלט או מחשב". כתבו כאן את הקוד שמופיע שם.</p><form class="p-add" data-f="pair"><input name="w" inputmode="numeric" maxlength="9" dir="ltr" placeholder="0000 0000" aria-label="קוד חיבור" autocomplete="off"><button class="p-btn">חיבור</button></form></div>`;}
let loginErr='';
function drawLogin(){$('kPar').innerHTML=`<div class="p-head"><div><span></span><h1>לוח ההורים</h1><span></span></div></div><div class="p-body"><div class="p-card p-login"><img src="icon-192.png" alt="" width="112" height="112"><h2>שליטה בתכנים</h2><p class="p-sub">נכנסים עם חשבון Google של ההורה.</p><button class="p-btn w" data-a="signin">כניסה עם Google</button>${loginErr?`<p class="p-empty">${loginErr}</p>`:''}</div></div>`;}
function drawKid(){const tabs=kid==='boy'?[['prog','התקדמות'],['cont','תכנים'],['time','זמנים'],['msg','הודעה']]:[['prog','התקדמות'],['cont','תכנים'],['msg','הודעה']];
  if(!tabs.some(t=>t[0]===tab))tab=tabs[0][0];
  return `<div class="p-tabs">${tabs.map(([k,t])=>`<button data-tab="${k}" class="${k===tab?'on':''}" aria-pressed="${k===tab}">${t}</button>`).join('')}</div>`+({prog:kid==='boy'?tProg:tTables,cont:kid==='boy'?tCont:tGirl,time:tTime,msg:tMsg})[tab]();}
function tProg(){const s=stats(),c=family().boy,sk=s.p.skills||{};
  const list=tr=>A.SKILLS.filter(x=>x.tr===tr).map(x=>{const r=sk[x.id]||{},n=Math.min(3,r.stars||0);return `<div class="p-row"><span>${esc(bare(x.t))}<small>${'★'.repeat(n)+'☆'.repeat(3-n)}${r.att?` · ${Math.round(r.ok/r.att*100)}% הצלחה`:''}</small></span>${sw(c.open.includes(x.id),`data-open-skill="${x.id}"`,'לפתוח עכשיו את '+bare(x.t))}</div>`;}).join('');
  const label=e=>{const i=e.item||{};return i.word||(i.type==='sent'&&A.SENTS[i.si]?.t.replace('{N}',K.boy.name))||i.q||String(e.key).split(':')[1]+(i.ans!=null?' ← '+i.ans:'');};
  const er=(s.p.errors||[]).slice().sort((a,b)=>(b.n||1)-(a.n||1)).slice(0,6);
  return `<div class="p-kpi"><div><b>${Math.round((s.today.ms||0)/60000)}</b>דקות היום</div><div><b>${s.q}</b>תשובות השבוע</div><div><b>${s.q?Math.round(s.ok/s.q*100)+'%':'–'}</b>הצלחה</div><div><b>${s.stars}/${s.max}</b>כוכבים</div></div>
  <div class="p-card"><h2>קשה לו כרגע</h2>${er.length?er.map(e=>`<div class="p-row"><span class="nk">${esc(label(e))}</span><small>${e.n>1?e.n+' פעמים':'פעם אחת'}</small></div>`).join(''):'<p class="p-empty">אין טעויות שמחכות לחזרה.</p>'}</div>
  <div class="p-card"><h2>שלבי הקריאה</h2><p class="p-sub">מתג דלוק פותח את השלב כבר עכשיו, בלי לחכות לכוכבים.</p>${list('r')}</div><div class="p-card"><h2>שלבי החשבון</h2>${list('m')}</div>${dinoCard()}`;}
function dinoCard(){const d=dino(),n=(d.right||0)+(d.wrong||0);return `<div class="p-card"><h2>הדינו: חיבור וחיסור</h2><p class="p-sub">${Object.keys(d.done||{}).length} מתוך ${ET_LEVELS} שלבים${n?` · ${Math.round(d.right/n*100)}% הצלחה`:''}</p><div class="p-row"><span>לפתוח את כל השלבים</span>${sw(family().boy.dinoUnlock,'data-flip="dinoUnlock"','לפתוח את כל השלבים של הדינו')}</div>${phone()?'':'<button class="p-btn l w" data-frame="boy">צלילים ואיפוס</button>'}</div>`;}
function tTables(){const s=tables(),st=Object.entries(s.stats||{});let c=0,w=0;st.forEach(([,x])=>{c+=x.c;w+=x.w;});
  const hard=st.filter(([,x])=>x.w>0).sort((a,b)=>(b[1].w-b[1].c/2)-(a[1].w-a[1].c/2)).slice(0,8);
  return `<div class="p-kpi"><div><b>${s.daily?.day===dayNo()?s.daily.correct:0}</b>נכונות היום</div><div><b>${c+w?Math.round(c/(c+w)*100)+'%':'–'}</b>הצלחה</div><div><b>${Object.keys(s.done||{}).length}/${EM_LEVELS}</b>שלבים</div><div><b>${(s.learned||[]).length}/55</b>תרגילים</div></div>
  <div class="p-card"><h2>קשה לה כרגע</h2>${hard.length?`<div class="p-chips">${hard.map(([k])=>{const [a,b]=k.split('-').map(Number);return `<span dir="ltr">${a} × ${b} = ${a*b}</span>`;}).join('')}</div>`:'<p class="p-empty">אין עדיין טעויות.</p>'}</div>
  <div class="p-card"><h2>עוד</h2><div class="p-row"><span>לפתוח את כל השלבים<small>אם היא כבר יודעת חלק מהלוח.</small></span>${sw(family().girl.unlock,'data-flip="unlock"','לפתוח את כל השלבים של לוח הכפל')}</div><div class="p-row"><span>דקות תרגול היום</span><b>${Math.round((s.minutes||{})[dayNo()]||0)}</b></div><div class="p-row"><span>שיא תשובות בדקה</span><b>${s.best?.sprint??'–'}</b></div>${phone()?'':'<button class="p-btn l w" data-frame="girl">צלילים, גרף מהירות ואיפוס</button>'}</div>`;}
const banks=()=>[...A.RA.w1,...A.RA.w2,...A.RA.w3,...A.RA.s];
function tCont(){const c=family().boy;
  return `<div class="p-card"><h2>המילים שלך</h2><p class="p-sub">מופיעות ב"קוראים בקול" יותר מהאחרות. מילה עם אימוג'י נכנסת גם למשחק התמונות. כדאי לכתוב עם ניקוד.</p><form class="p-add" data-f="word"><input name="w" placeholder="מילה" maxlength="24" aria-label="מילה" autocomplete="off"><input name="e" class="p-emo" placeholder="🙂" maxlength="8" aria-label="אימוג'י"><button class="p-btn">הוספה</button></form><div class="p-chips">${c.words.map((w,i)=>`<button class="nk" data-del="words" data-i="${i}" aria-label="מחיקת ${esc(w.w)}">${esc(w.e||'')} ${esc(w.w)} ✕</button>`).join('')}</div></div>
  <div class="p-card"><h2>המשפטים שלך</h2><form class="p-add" data-f="sent"><input name="w" placeholder="משפט קצר" maxlength="70" aria-label="משפט" autocomplete="off"><button class="p-btn">הוספה</button></form>${c.sents.map((t,i)=>`<div class="p-row"><span class="nk">${esc(t)}</span><button class="p-ic" data-del="sents" data-i="${i}" aria-label="מחיקה">✕</button></div>`).join('')}</div>
  <div class="p-card"><h2>המילים שבאפליקציה</h2><p class="p-sub">${banks().length} מילים ומשפטים. מחפשים, ונגיעה מסתירה או מחזירה.</p><input id="kFind" placeholder="חיפוש" value="${esc(find)}" aria-label="חיפוש מילה" autocomplete="off"><div class="p-chips" id="kFound">${found()}</div></div>
  <div class="p-card"><h2>הכפתורים במסך שלו</h2>${c.tiles.map((t,i)=>{const d=TILES.find(x=>x[0]===t.id);return `<div class="p-row"><span>${d[1]} ${d[2]}</span><button class="p-ic" data-mv="${i}" data-d="-1" ${i?'':'disabled'} aria-label="להעלות">▲</button><button class="p-ic" data-mv="${i}" data-d="1" ${i<c.tiles.length-1?'':'disabled'} aria-label="להוריד">▼</button>${sw(t.on,`data-tile="${i}"`,'להציג את '+d[2])}</div>`;}).join('')}</div>
  <div class="p-card"><h2>סרטוני הפרס</h2><p class="p-sub">${c.vids.length} סרטונים, בסדר אקראי.</p><form class="p-add" data-f="vid"><input name="w" placeholder="קישור מיוטיוב" dir="ltr" aria-label="קישור מיוטיוב" autocomplete="off"><button class="p-btn">הוספה</button></form>${c.vids.map((v,i)=>`<div class="p-row"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/${esc(v)}/mqdefault.jpg"><a class="p-g" href="https://youtu.be/${esc(v)}" target="_blank" rel="noopener">סרטון ${i+1}</a><button class="p-ic" data-del="vids" data-i="${i}" aria-label="הסרת סרטון ${i+1}">✕</button></div>`).join('')}</div>`;}
function found(){const h=family().boy.hidden,q=bare(find);const l=q?banks().filter(w=>bare(w).includes(q)):h;
  return l.slice(0,30).map(w=>`<button class="nk ${h.includes(w)?'off':''}" data-hide="${esc(w)}" aria-pressed="${h.includes(w)}">${esc(w)}</button>`).join('')||(q?'<p class="p-empty">לא נמצאה מילה כזאת.</p>':'');}
function tGirl(){const c=family().girl;return `<div class="p-card"><h2>העולם של ${esc(K.girl.plain)}</h2><p class="p-sub">לוח הכפל כבר בפנים. כאן מוסיפים כפתורי "בקרוב" לדברים שיגיעו בהמשך.</p><form class="p-add" data-f="tile"><input name="e" class="p-emo" placeholder="🙂" maxlength="8" aria-label="אימוג'י"><input name="w" placeholder="שם הפעילות" maxlength="20" aria-label="שם הפעילות" autocomplete="off"><button class="p-btn">הוספה</button></form>${c.tiles.map((t,i)=>`<div class="p-row"><span class="nk">${esc(t.e)} ${esc(t.t)}</span><button class="p-ic" data-del="tiles" data-i="${i}" aria-label="מחיקה">✕</button></div>`).join('')}</div>`;}
function tTime(){const c=family().boy,r=(t,s,x)=>`<div class="p-row"><span>${t}${s?`<small>${s}</small>`:''}</span>${x}</div>`;
  return `<div class="p-card"><h2>סרטון פרס</h2>${r('סרטון פרס פעיל','',sw(c.vidOn,'data-flip="vidOn"','סרטון פרס'))}${r('דקות למידה עד סרטון','',sel('vidEvery',[3,5,7,10,15],c.vidEvery,'דקות למידה עד סרטון'))}${r('דקות צפייה','',sel('vidLen',[2,3,4,5],c.vidLen,'דקות צפייה'))}</div>
  <div class="p-card"><h2>תרגול</h2>${r('שאלות בכל סבב','',sel('round',[6,8,10,12],c.round,'שאלות בכל סבב'))}${r('דקות עד הצעה להפסקה','ההפסקה היא המלצה. נעילה של הטאבלט עושים ב־Family Link.',sel('minutes',[10,15,20,30],c.minutes,'דקות עד הצעה להפסקה'))}${r('מיקרופון','כשהוא כבוי, מבוגר מאשר את הקריאה.',sw(c.mic,'data-flip="mic"','מיקרופון'))}${r('עידוד בקול אחרי תשובה','כל דיבור אחר נשמע רק בלחיצה על הרמקול.',sw(c.fbVoice,'data-flip="fbVoice"','עידוד בקול אחרי תשובה'))}</div>`;}
function tMsg(){const m=family()[kid].msg;return `<div class="p-card"><h2>הודעה ל${esc(K[kid].plain)}</h2><p class="p-sub">מופיעה פעם אחת בכניסה. לחיצה על הרמקול מקריאה אותה.</p><form data-f="msg"><textarea name="w" rows="3" maxlength="160" aria-label="הודעה"></textarea><button class="p-btn w">שליחה</button></form></div>${m?`<div class="p-card"><h2>ההודעה האחרונה</h2><div class="p-row"><span>${esc(m.t)}<small>${read(SEEN,{})[kid]===m.at?'נקראה':'מחכה בכניסה הבאה'}</small></span><button class="p-ic" data-a="delmsg" aria-label="מחיקת ההודעה">✕</button></div></div>`:''}`;}
const P=$('kPar');
P.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,ei=f=>f.boy;
  if(d.frame)return openFrame(d.frame,'parent');
  if(d.a==='signin'){loginErr='';return void net().signIn().catch(e=>{if(/popup-closed|cancelled/.test(e.code))return;loginErr=e.code==='auth/popup-blocked'?'הדפדפן חסם את חלון הכניסה. אשרו חלונות קופצים ונסו שוב.':'הכניסה לא הצליחה ('+esc(e.code||'')+').';drawLogin();});}
  if(d.a==='signout')return void net().signOut();
  if(d.a==='code'){const was=b.textContent;b.disabled=true;b.textContent='רגע, מכינים קוד…';codeErr='';return void net().newCode().then(c=>{code=c;setTimeout(()=>{code='';quietParent();},15*60000);drawParent();},e=>{b.disabled=false;b.textContent=was;codeErr=e.code==='permission-denied'?'החשבון הזה לא מוגדר כהורה. צאו מהחשבון והיכנסו עם החשבון הנכון.':/^timeout|unavailable|unknown|network/.test(e.code)?'אין תשובה מהרשת ('+e.code+'). בדקו את האינטרנט ולחצו שוב.':'לא הצליח ('+(e.code||e.message)+'). נסו שוב.';drawParent();});}
  if(d.a==='exit')return start();if(d.a==='up'){kid=null;P.scrollTop=0;return drawParent();}
  if(d.a==='mic'){const say=t=>{const i=$('micInfo');if(i)i.textContent=t;};say('רגע, בעוד כמה שניות תופיע בקשה. לחצו "אישור".');return void window.__askMic().then(()=>say('המיקרופון פועל.'),async e=>say(await window.__micState()==='denied'?'המיקרופון חסום לאתר הזה. בשורת הכתובת לוחצים על הסמל שליד הכתובת, ואז הרשאות.':'לא אושר. סגרו אפליקציות שמציגות משהו מעל המסך ונסו שוב.'));}if(d.a==='device')return deviceSettings();if(d.a==='delmsg')return change(f=>{f[kid].msg=null;});
  if(d.kid){kid=d.kid;tab='prog';drawParent();P.scrollTop=0;return;}
  if(d.tab){tab=d.tab;drawParent();P.scrollTop=0;return;}
  if(d.open&&d.dev)return net().setDevice(d.dev,{open:d.open}).then(()=>toast('נשמר'),()=>toast('לא נשמר, אין חיבור'));
  if(d.drop){if(dropId!==d.drop){dropId=d.drop;return drawParent();}dropId='';return void net().removeDevice(d.drop).then(()=>toast('הטאבלט נותק'),()=>toast('לא הצליח, אין חיבור'));}
  if(d.open&&net()?.fid)return toast('הטאבלט מחובר, משנים את זה מהטלפון');
  if(d.open){write(DKEY,{open:d.open});toast('נשמר');return drawParent();}
  if(d.openSkill)return change(f=>{const o=ei(f).open,i=o.indexOf(d.openSkill);i<0?o.push(d.openSkill):o.splice(i,1);});
  if(d.del)return change(f=>{f[kid][d.del].splice(+d.i,1);});
  if(d.hide)return change(f=>{const h=ei(f).hidden,i=h.indexOf(d.hide);i<0?h.push(d.hide):h.splice(i,1);});
  if(d.mv)return change(f=>{const l=ei(f).tiles,i=+d.mv,[x]=l.splice(i,1);l.splice(i+ +d.d,0,x);});
  if(d.tile){const l=family().boy.tiles;if(l[d.tile].on&&l.filter(t=>t.on).length===1)return toast('צריך להשאיר לפחות כפתור אחד');return change(f=>{const t=ei(f).tiles[d.tile];t.on=!t.on;});}
  if(d.flip)return change(f=>{f[kid][d.flip]=!f[kid][d.flip];});
});
P.addEventListener('change',e=>{if('pack' in e.target.dataset){const f=e.target.files[0];if(f){toast('טוען…');window.__loadPack(f).then(()=>location.reload(),()=>toast('זה לא הקובץ הנכון'));}return;}const nm=e.target.dataset.name;if(nm&&e.target.value.trim())return void net().setDevice(nm,{name:e.target.value.trim()}).then(()=>toast('נשמר'),()=>toast('לא נשמר, אין חיבור'));const k=e.target.dataset.set;if(k)change(f=>{f.boy[k]=+e.target.value;});});
P.addEventListener('input',e=>{if(e.target.id==='kFind'){find=e.target.value;$('kFound').innerHTML=found();}});
P.addEventListener('submit',e=>{e.preventDefault();const f=e.target,kind=f.dataset.f,clean=t=>t.replace(/[<>&{}"]/g,'').replace(/\s+/g,' ').trim(),v=kind==='vid'?f.w.value.trim():clean(f.w.value),em=f.e?clean(f.e.value):'';if(!v)return f.w.focus();
  if(kind==='pair'){const c=v.replace(/\D/g,'');if(c.length!==8)return toast('הקוד הוא 8 ספרות');f.w.blur();toast('מתחבר…');return void net().pair(c).then(()=>{toast('הטאבלט מחובר');drawParent();},e=>toast(e.message==='code'?'הקוד לא נכון או שפג תוקפו':'אין חיבור. נסו שוב'));}
  if(kind==='msg')return change(x=>{x[kid].msg={t:v,at:Date.now()};});
  if(kind==='tile')return change(x=>{x.girl.tiles.push({e:em||'⭐',t:v});});
  if(kind==='vid'){const id=A.vidId(v);if(!id)return toast('זה לא קישור לסרטון ביוטיוב');if(family().boy.vids.includes(id))return toast('הסרטון כבר ברשימה');return change(x=>{x.boy.vids.unshift(id);});}
  if(!/[א-ת]/.test(v))return toast('צריך לכתוב בעברית');
  // Typed without nikud but known to the app: use the version with nikud
  const known=v===bare(v)?[...A.WORDS.map(x=>x.w),...banks()].find(x=>bare(x)===v):null,t=known||v;
  const cur=family().boy;if((kind==='word'?cur.words.map(x=>x.w):cur.sents).includes(t))return toast('כבר ברשימה');
  change(x=>{kind==='word'?x.boy.words.push({w:t,e:em}):x.boy.sents.push(t);});
});
// Voice, photos and entry code are set in the engine's own panel; what moved here is hidden there
function deviceSettings(){A.reload();P.classList.remove('on');A.parent();
  ['stName','stRound','stMin','stMic','stVE','stVL','stVO','stAll'].forEach(i=>{const el=$(i);if(el)el.closest('label').style.display='none';});
  const v=$('stVids');if(v){v.style.display='none';v.previousElementSibling.style.display='none';v.nextElementSibling.style.display='none';}
  document.querySelectorAll('#parCard h3').forEach(h=>{if(/סרטון פרס/.test(h.textContent))h.style.display='none';});
  // progress is shown in the new panel, so keep only the settings part
  for(const el of [...$('parCard').children].slice(1)){if(el.tagName==='H3'&&el.textContent.trim()==='הגדרות')break;el.style.display='none';}
  document.body.classList.add('k-dev');document.body.classList.remove('k-shell');
  const s=$('start');if(s)s.style.display='none';
  $('pX').textContent='חזרה ללוח ההורים';$('pX').onclick=()=>{document.body.classList.remove('k-dev');document.body.classList.add('k-shell');if(s)s.style.display='';A.leave();P.classList.add('on');drawParent();};}
window.__onGate=()=>{kid=null;go('parent');};
function start(){const o=device().open;go(o);}

/* ---------- wiring into the engine's header and the Android back button ---------- */
$('hName').insertAdjacentHTML('beforebegin','<button class="hb" id="hSwitch" aria-label="החלפת ילד">👥</button>');$('hSwitch').onclick=home;$('hName').insertAdjacentHTML('beforebegin',`<span class="k-mini">${face('boy')}</span>`);
const back=window.__nativeBack;
window.__nativeBack=()=>{if($('gate').classList.contains('on'))return $('gate').classList.remove('on');
  if(frame)return frameBack();if(view==='login')return;
  if(view==='parent'){if(!P.classList.contains('on'))return $('pX').click();if(kid){kid=null;return drawParent();}return start();}
  if(view==='girl')return device().open==='pick'?home():undefined;
  if(view==='boy'){if($('sHome').classList.contains('on')&&device().open==='pick')return home();back();}};
// Sound needs a first touch, so every opening starts on the picker screen
if(phone())go('login');else{go('pick');if(location.hash==='#parent')A.openGate();}
if(window.Native&&Native.pageOk)Native.pageOk();
})();
