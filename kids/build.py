#!/usr/bin/env python3
"""Build the family app from the learning engine plus the shell.
usage: build.py engine.html math.html out/index.html [family.js]
With family.js the names and photos are built in (preview file); without it the page reads private/family.js."""
import sys,pathlib,json,subprocess
eng,math,out=map(pathlib.Path,sys.argv[1:4]);fam=pathlib.Path(sys.argv[4]) if len(sys.argv)>4 else None;src=pathlib.Path(__file__).resolve().parent/'src'
h=eng.read_text('utf8')
def sub(a,b):
    global h
    assert h.count(a)==1,(h.count(a),a[:70]);h=h.replace(a,b)
# word bank and hidden words come from the parent panel
sub("const pool=RA[lv.k].concat(lv.k==='s'?[]:[]);","const pool=window.__raPool?window.__raPool(lv.k,RA[lv.k]):RA[lv.k];")
sub("Object.keys(st.weak).filter(x=>st.weak[x]>0)","Object.keys(st.weak).filter(x=>st.weak[x]>0&&!(window.__raHidden&&window.__raHidden(x)))")
sub("if(S.settings.unlockAll)return true;","if(S.settings.unlockAll||(S.open||[]).includes(s.id))return true;")
# nothing in the engine runs behind the shell's screens
sub("function vidTick(){","function vidTick(){if(window.__shellOpen)return;")
sub("if(S.settings.autoFull!==false&&!isFull())goFull();","if(!window.__shellOpen&&S.settings.autoFull!==false&&!isFull())goFull();")
sub("classList.remove('on');parent();}else{gateV=''","classList.remove('on');(window.__onGate||parent)();}else{gateV=''")
sub("window.__app={","window.__app={cur:()=>RD&&RD.cur,startSkill,fbSay,speakWhat:it=>[it.ask,it.say,it.story,it.q,it.word,it.explSay,it.expl],RA,DEF_VIDS,vidId,goHome,refresh,save,stopSpeak,leave(){RD=null;RAbusy=false;clearTimeout(idleT);stopSpeak();goHome();},reload(){try{const r=localStorage.getItem(KEY);if(r){S=Object.assign(fresh(),JSON.parse(r));S.settings=Object.assign(fresh().settings,S.settings);}}catch(e){}},")
sub("family=Varela+Round","family=Heebo:wght@400;700;800&family=Varela+Round")
sub("</head>","<style>\n"+(src/'shell.css').read_text('utf8')+"</style>\n"+("<script>window.KIDS_PRIVATE=true;\n"+fam.read_text('utf8')+"</script>" if fam else '<script src="private/family.js" onerror="void 0"></script>')+"\n<script>\n"+(src/'family.example.js').read_text('utf8')+(src/'firebase-config.js').read_text('utf8')+"window.KIDS_BUILD='__BUILD__';window.VOICE="+(src.parent/'voice/index.json').read_text('utf8')+";</script>\n</head>")
sub("function inExercise(){","function inExercise(){if(window.__frameBusy&&window.__frameBusy())return true;")
sub("function vidCheckpoint(){","window.__vidCheck=()=>vidCheckpoint();function vidCheckpoint(){")

# ---- second engine: times tables (Girl) and the dinosaur's plus and minus (Boy), shown inside a frame ----
main,h=h,math.read_text('utf8')
assert 'data:image/jpeg' not in h
sub("const canSpeak = ","const canSpeak = !!parent.__say || ")
sub("function stopSpeak(){ try","function stopSpeak(){ if(parent.__hush) parent.__hush(); try")
sub("  if(again) return;\n","""  if(again) return;
  if(parent.__say){ if(btn){ btn.classList.add('on'); spkBtn = btn; } parent.__say(txt, () => { if(btn) btn.classList.remove('on'); if(spkBtn === btn) spkBtn = null; }); return; }
""")
sub("/* ---------- start: who is playing? ---------- */\nshowPicker();",(src/'math-frame.js').read_text('utf8'))
sub("</head>","<style>[data-act=switch],[data-act=parent],#eSwitch2,#eParent,.switch:has([data-act=unlock]),.switch:has(#swAll){display:none!important}#eSwitch{visibility:hidden}</style>\n</head>")
frame=json.dumps(h,ensure_ascii=False).replace("</","<\\/").replace("<!--","<\\!--")
h=main
i=h.rindex("</body>");net=subprocess.run(["node_modules/.bin/esbuild",str(src/"sync.js"),"--bundle","--minify","--format=iife","--target=es2020","--legal-comments=none"],cwd=pathlib.Path(__file__).parent,check=True,capture_output=True,text=True).stdout.replace("</script","<\\/script")
h=h[:i]+"<script>window.MATH_HTML="+frame+";</script>\n<script>\n"+(src/'shell.js').read_text('utf8')+"</script>\n<script>\n"+net+"</script>\n"+h[i:]
if len(sys.argv)<=4:
    # the computer version: the same page, acting like a tablet
    p=h.replace('<head>','<head>\n<script>\n'+(src/'pc.js').read_text('utf8')+'</script>',1).replace('טאבלט או מחשב','@@').replace('טאבלט','מכשיר').replace('@@','טאבלט או מחשב')
    (out.parent/'play').mkdir(parents=True,exist_ok=True);(out.parent/'play/index.html').write_text(p,'utf8')
out.parent.mkdir(parents=True,exist_ok=True);out.write_text(h,'utf8');print('built',out,len(h)//1024,'KB')
