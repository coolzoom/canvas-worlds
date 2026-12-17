"""Restore missing study files. Check the recorded bytes before installing or using them."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time

here=Path(__file__).resolve().parent
chosen=set(map(int,sys.argv[1:]))
errors=[]
(here/'originals').mkdir(exist_ok=True)
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def restore(r,i,s):
    file=(here/s['path']).resolve()
    file.relative_to(here.parent)
    if not file.exists():
        if not s['download']:raise FileNotFoundError(file)
        with tempfile.TemporaryDirectory(dir=here/'originals') as work:
            tmp=Path(work)/'candidate'
            subprocess.run(['curl','-fsSL','--proto','=https','--retry','2','--max-time','180',
                            '--max-filesize','150000000','-o',str(tmp),s['download']],check=True)
            time.sleep(2)
            if sha(tmp)!=s['sha256']:raise ValueError('Source changed. Verify the revision before updating catalog.json')
            tmp.replace(file)
    if sha(file)!=s['sha256']:raise ValueError('Existing file has changed. It has been preserved.')
    if r['no'] in (7,27,58):return
    dest=here.parent/'scenes'/r['slug']
    for size,name in [(3200,f'texture{i}.jpg'),(440,'thumb.jpg')]:
        if name=='thumb.jpg' and i>0:continue
        target=dest/name
        if target.exists() and target.stat().st_size>1024:continue
        src=file if size==3200 else dest/'texture0.jpg'
        subprocess.run(['sips','-Z',str(min(size,max(s['width'],s['height']))),
                        '-s','format','jpeg','-s','formatOptions','91',str(src),'--out',str(target)],
                       check=True,stdout=subprocess.DEVNULL)

for row in json.loads((here/'catalog.json').read_text()):
    n=row['no']
    if chosen and n not in chosen:continue
    for index,source in enumerate(row['sources']):
        try:restore(row,index,source)
        except Exception as error:
            errors.append((n,str(error)))
            print(n,error,file=sys.stderr)
if errors:raise SystemExit('Review sources '+str([n for n,_ in errors]))
print('Source checksums verified.')
