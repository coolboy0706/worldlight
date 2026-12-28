import json,sys,os,hashlib,re,shutil
from pathlib import Path
base=Path(__file__).resolve().parent
home=Path.home()
source=base.parent.resolve()
extid=''.join(chr(97+int(c,16)) for c in hashlib.sha256(str(source).encode()).hexdigest()[:32])
if len(sys.argv)>1:extid=sys.argv[1]
assert re.fullmatch('[a-p]{32}',extid)
origin='chrome-extension://'+extid+'/'
os.umask(0o077)
install=home/'Library/Application Support/Worldlight'
install.mkdir(mode=0o700,exist_ok=True)
install.chmod(0o700)
for f in ['host.py','server.py']:
    shutil.copyfile(base/f,install/f)
(install/'host.py').chmod(0o700)
(install/'origin').write_text(origin)
manifest={'name':'com.worldlight.book','description':'Worldlight local vocabulary','type':'stdio','path':str(install/'host.py'),'allowed_origins':[origin]}
root=home/'Library/Application Support/Google/Chrome/NativeMessagingHosts'
root.mkdir(parents=True,exist_ok=True)
path=root/'com.worldlight.book.json'
if path.exists() and json.loads(path.read_text())['path']!=manifest['path']:raise RuntimeError('Other native host registered')
path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
assert json.loads(path.read_text())==manifest
print('Registered:',origin,path)
