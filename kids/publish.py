#!/usr/bin/env python3
"""Put the built page into <repo>/family, signed so that the tablets accept it.
usage: publish.py <repo> <private key folder>   (run make.sh first; the key never leaves its folder)"""
import base64,tempfile,hashlib,json,pathlib,re,shutil,subprocess,sys,time
here=pathlib.Path(__file__).parent;out=pathlib.Path(sys.argv[1])/'family';key=pathlib.Path(sys.argv[2]);out.mkdir(exist_ok=True)
html=(here/'site/index.html').read_bytes()
# Never publish names, photos or an address
plain=re.sub('[\u0591-\u05c7]','',html.decode('utf8')+(here/'site/play/index.html').read_text('utf8'));block=[w.strip() for w in (key/'never-publish.txt').read_text('utf8').splitlines() if w.strip()]
found=[w for w in block if w.lower() in plain.lower()]
if found:sys.exit('private text in the public page, stopped: %d matches'%len(found))
build=time.strftime('%Y%m%d%H%M',time.gmtime());html=html.replace(b'__BUILD__',build.encode());sha=hashlib.sha256(html).hexdigest()
pw='file:'+str(key/'keystore-password.txt')
pem=subprocess.run(['openssl','pkcs12','-in',str(key/'myworld-release.jks'),'-passin',pw,'-nodes','-nocerts'],capture_output=True)
if pem.returncode:sys.exit('cannot read the key')

with tempfile.NamedTemporaryFile(dir='/dev/shm') as t:
    t.write(pem.stdout);t.flush()
    sig=subprocess.run(['openssl','dgst','-sha256','-sign',t.name],input=f'{build}\n{sha}'.encode(),capture_output=True,check=True).stdout
(out/'index.html').write_bytes(html);(out/'build.txt').write_text(build)
(out/'update.json').write_text(json.dumps({'build':int(build),'sha256':sha,'sig':base64.b64encode(sig).decode()}))
for f in('src/sw.js','src/manifest.json','icon/icon-192.png','icon/icon-512.png'):shutil.copy(here/f,out/pathlib.Path(f).name)
play=out.parent/'play';play.mkdir(exist_ok=True)
for d in(out,play):shutil.copy(here/'art/capybaras.webp',d)
(play/'index.html').write_text((here/'site/play/index.html').read_text('utf8').replace('__BUILD__',build),'utf8')
for a,b in(('src/sw-play.js','sw.js'),('src/manifest-play.json','manifest.json'),('src/manifest-play-tablet.json','manifest-tablet.json'),('icon/icon-192.png','icon-192.png'),('icon/icon-512.png','icon-512.png')):shutil.copy(here/a,play/b)
voice=play/'voice';voice.mkdir(exist_ok=True);want=json.loads((here/'voice/index.json').read_text('utf8'))['f']
for f in voice.iterdir():
    if f.name!=want:f.unlink()
if not (voice/want).exists():shutil.copy(here/'voice'/want,voice)
print('build',build,len(html)//1024,'KB')
