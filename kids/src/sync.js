/* Online copy of the family's data. Every screen keeps working from the device's own storage;
   this file only mirrors that storage to Firestore and back. For each key the newest change wins. */
import {initializeApp} from 'firebase/app';
import {getAuth,initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,connectAuthEmulator,onAuthStateChanged,signInAnonymously,signInWithPopup,signInWithCredential,signOut,GoogleAuthProvider} from 'firebase/auth';
import {initializeFirestore,memoryLocalCache,connectFirestoreEmulator,doc as liveDoc,collection as liveCollection,onSnapshot} from 'firebase/firestore';
import {getFirestore as plainFirestore,connectFirestoreEmulator as plainEmulator,doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,Timestamp} from 'firebase/firestore/lite';

const cfg=window.FIREBASE;
if(cfg){
const KEYS={family:'kids-family-v1',boy:'kids-world-v1',tables:'em_state',dino:'et_state',seen:'kids-msg-seen-v1',names:'kids-names-v1'};
const META='kids-sync-v1',FID='kids-fid',GAP=20000;
const role=window.Native||window.KIDS_PC||/[?&]tablet\b/.test(location.search)?'tablet':'phone';
const app=window.KIDS_PC?initializeApp(cfg,'play'):initializeApp(cfg);
// Tablets never use the Google window, so they skip the code that opens it
const auth=role==='tablet'?initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence]}):getAuth(app);
// The pages already keep everything in localStorage. Firestore's shared disk cache let a sleeping tab block every write from the other tabs.
// Two doors to the same data. Reading and writing use plain requests, which pass through ad blockers and phone filters
// that cut long-lived streams. The stream only makes changes arrive at once; without it the page asks every 15 seconds.
const db=plainFirestore(app),live=initializeFirestore(app,{localCache:memoryLocalCache()});
if(cfg.emulator){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(live,'127.0.0.1',8085);plainEmulator(db,'127.0.0.1',8085);}
const get=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
const put=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch(e){return false;}};
let meta={};try{meta=JSON.parse(get(META))||{};}catch(e){}
const saveMeta=()=>put(META,JSON.stringify(meta));
const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))|0;return s.length+':'+h;};

// Without a connection Firestore waits forever, so anything a person is waiting for gives up with an error
const soon=(p,step='data')=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Object.assign(new Error('timeout'),{code:'timeout-'+step})),15000))]);
const net=window.__net={role,ready:false,user:null,fid:null,devices:[],error:'',synced:false};
const tell=()=>window.__netChanged&&window.__netChanged();
const remote={},pushing={};let last={},stops=[];
const mayPush=k=>role==='tablet'||k==='family';

// How much practice a copy holds; used once, when a tablet with its own progress joins
const weight=(k,v)=>{try{const o=JSON.parse(v);return k==='boy'?Object.values(o.days||{}).reduce((a,d)=>a+(d.q||0),0):k==='tables'?o.totalCorrect||0:k==='dino'?(o.right||0)+(o.wrong||0):0;}catch(e){return 0;}};

function adopt(k){const r=remote[k];if(!put(KEYS[k],r.v))return;meta[k]={at:r.at,h:hash(r.v),synced:true};saveMeta();window.__remoteApplied&&window.__remoteApplied(k);}
async function push(k,v){if(pushing[k])return;pushing[k]=true;last[k]=Date.now();const at=meta[k].at;
  try{await soon(setDoc(doc(db,'families',net.fid,'sync',k),{at,v,by:auth.currentUser.uid}));if(k in remote&&(!remote[k]||remote[k].at<at))remote[k]={at,v};}catch(e){if(e.code==='permission-denied')check();}
  pushing[k]=false;}
function step(now){if(!net.fid||!auth.currentUser)return;
  for(const k in KEYS){if(!(k in remote))continue;// nothing moves before the server's copy is known
    const v=get(KEYS[k]),r=remote[k],busy=window.__inUse&&window.__inUse(k);let m=meta[k];
    if(!m||!m.synced){
      if(r&&(v===null||weight(k,v)<=weight(k,r.v))){if(!busy)adopt(k);continue;}
      if(v===null||!mayPush(k))continue;
      m=meta[k]={at:Math.max(Date.now(),r?r.at+1:0),h:hash(v),synced:true};saveMeta();push(k,v);continue;}
    if(v!==null&&hash(v)!==m.h&&mayPush(k)){m.at=Math.max(Date.now(),m.at+1,r?r.at+1:0);m.h=hash(v);saveMeta();}
    if(r&&r.at>m.at){if(!busy)adopt(k);continue;}
    if(v!==null&&mayPush(k)&&(!r||r.at<m.at)&&(now||k==='family'||Date.now()-(last[k]||0)>GAP))push(k,v);}}
net.poke=()=>step(true);
setInterval(()=>step(false),3000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)step(true);else{beat();if(!streaming)ask();}});

function stop(){stops.forEach(f=>f());stops=[];for(const k in remote)delete remote[k];net.devices=[];net.synced=false;}
let streaming=false,left=new Set();
function got(k,data){remote[k]=data;left.delete(k);step(false);if(!left.size&&!net.synced){net.synced=true;tell();}}
function gotDevices(docs){net.error='';net.devices=docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.name.localeCompare(b.name));tell();}
function gotDevice(data){if(!data)return unpair();net.name=data.name;window.__setOpen&&window.__setOpen(data.open);tell();}
const trouble=e=>{net.error=e.code==='permission-denied'?'denied':'offline';tell();};
function follow(){stop();const fid=net.fid;left=new Set(Object.keys(KEYS));streaming=false;
  for(const k in KEYS)stops.push(onSnapshot(liveDoc(live,'families',fid,'sync',k),{includeMetadataChanges:true},s=>{
    if(s.metadata.fromCache)return;streaming=true;got(k,s.exists()?s.data():null);},()=>{}));
  if(role==='phone')stops.push(onSnapshot(liveCollection(live,'families',fid,'devices'),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache){streaming=true;gotDevices(s.docs);}},trouble));
  else{stops.push(onSnapshot(liveDoc(live,'families',fid,'devices',auth.currentUser.uid),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache){streaming=true;gotDevice(s.exists()?s.data():null);}},()=>{}));beat();}
  setTimeout(()=>{if(!streaming)ask();},4000);tell();}
let asking=false;
async function ask(){const fid=net.fid;if(asking||!fid||!auth.currentUser||document.hidden)return;asking=true;const mine=()=>net.fid===fid;
  try{if(role==='phone'){const s=await soon(getDocs(collection(db,'families',fid,'devices')));if(mine())gotDevices(s.docs);}
    else{const s=await soon(getDoc(doc(db,'families',fid,'devices',auth.currentUser.uid)));if(mine())gotDevice(s.exists()?s.data():null);}
    for(const k in KEYS){if(!mine())break;const s=await soon(getDoc(doc(db,'families',fid,'sync',k)));if(mine())got(k,s.exists()?s.data():null);}
  }catch(e){if(mine()&&role==='phone')trouble(e);}
  asking=false;}
setInterval(()=>{if(!streaming)ask();},15000);
// Something was refused: maybe the parent disconnected this tablet
async function check(){if(role!=='tablet'||!net.fid)return;try{const s=await getDoc(doc(db,'families',net.fid,'devices',auth.currentUser.uid));if(!s.exists())unpair();}catch(e){}}
function unpair(){stop();net.fid=null;meta={};saveMeta();try{localStorage.removeItem(FID);}catch(e){}tell();}
let beatAt=0;function beat(){if(role!=='tablet'||!net.fid||!auth.currentUser||Date.now()-beatAt<6e5)return;beatAt=Date.now();updateDoc(doc(db,'families',net.fid,'devices',auth.currentUser.uid),{seen:Timestamp.now()}).catch(()=>{beatAt=0;});}
setInterval(beat,6e4);

onAuthStateChanged(auth,u=>{net.ready=true;net.user=u?{email:u.email||''}:null;
  if(role==='phone'){if(u&&!u.isAnonymous){
      // a different account on this phone starts clean
      if(get(FID)&&get(FID)!==u.uid){Object.values(KEYS).forEach(k=>localStorage.removeItem(k));meta={};saveMeta();}
      put(FID,u.uid);net.fid=u.uid;net.error='';follow();}else{stop();net.fid=null;tell();}}
  else{net.fid=u?get(FID):null;if(net.fid)follow();else tell();}});

// the emulator accepts an unsigned test account, so tests need no Google window
net.signIn=()=>cfg.emulator?signInWithCredential(auth,GoogleAuthProvider.credential(JSON.stringify({sub:cfg.testEmail,email:cfg.testEmail,email_verified:true}))):signInWithPopup(auth,new GoogleAuthProvider());
net.signOut=async()=>{stop();await signOut(auth);Object.values(KEYS).concat(META,FID).forEach(k=>localStorage.removeItem(k));location.reload();};
net.newCode=async()=>{const n=crypto.getRandomValues(new Uint32Array(2)),code=String(n[0]%10000).padStart(4,'0')+String(n[1]%10000).padStart(4,'0');
  await soon(auth.currentUser.getIdToken(),'login');
  await soon(setDoc(doc(db,'pairs',code),{f:net.fid,until:Timestamp.fromMillis(Date.now()+15*60000)}));return code;};
net.pair=async code=>{if(!auth.currentUser)await soon(signInAnonymously(auth));
  const p=await soon(getDoc(doc(db,'pairs',code)));if(!p.exists()||p.data().until.toMillis()<Date.now())throw new Error('code');
  const fid=p.data().f;
  await soon(setDoc(doc(db,'families',fid,'devices',auth.currentUser.uid),{code,name:(window.KIDS_PC&&!window.KIDS_TAB?'מחשב ':'טאבלט ')+code.slice(-2),open:'pick',seen:Timestamp.now()}));
  if(window.KIDS_PRIVATE)put(KEYS.names,JSON.stringify(Object.fromEntries(Object.entries(window.KIDS).map(([k,x])=>[k,{name:x.name,plain:x.plain}]))));
  meta={};saveMeta();put(FID,fid);net.fid=fid;follow();};
net.streaming=()=>streaming;
net.setDevice=(id,x)=>soon(updateDoc(doc(db,'families',net.fid,'devices',id),x)).then(()=>{if(!streaming)ask();});
net.removeDevice=id=>soon(deleteDoc(doc(db,'families',net.fid,'devices',id))).then(()=>{if(!streaming)ask();});
}
