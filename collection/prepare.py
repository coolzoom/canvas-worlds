"""Turn the offline references into vertex heights for Three.js. Never upsample originals."""
from pathlib import Path
import argparse, hashlib, json, subprocess
import cv2
import numpy as np
import onnxruntime as ort

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument('model', type=Path)
parser.add_argument('numbers', type=int, nargs='*')
args = parser.parse_args()
opts = ort.SessionOptions()
opts.intra_op_num_threads = 4
session = ort.InferenceSession(str(args.model), opts, providers=['CPUExecutionProvider'])
cv2.setNumThreads(1)

def relief(path):
    # The patch stride is 14. Keep the original aspect ratio within one patch.
    src = cv2.imread(str(path))
    h,w = src.shape[:2]
    wh = [14*max(10, round(42*d/max(h,w))) for d in (w,h)]
    rgb = cv2.resize(src,wh,interpolation=cv2.INTER_AREA)[:,:,::-1]/255.
    x = (rgb - [.485,.456,.406]) / [.229,.224,.225]
    d, = session.run(None, {'pixel_values':x.transpose(2,0,1)[None].astype('float32')})
    z = d.squeeze()
    lo,hi = np.percentile(z,[1,99.7])
    z = np.clip((z-lo)/max(.00001,hi-lo),0,1)
    z = cv2.bilateralFilter(z.astype('float32'),7,.085,3)
    # Dense vertex data, in top-down order. No RGB pixels in this file.
    z = cv2.resize(z,(256,256),interpolation=cv2.INTER_AREA)
    assert np.isfinite(z).all() and np.ptp(z)>.5
    return np.rint(z*255).astype(np.uint8).tobytes()

def encode(src,dest,size):
    subprocess.run(['sips','-Z',str(size),'-s','format','jpeg','-s','formatOptions','91',
                    str(src),'--out',str(dest)],check=True,stdout=subprocess.DEVNULL)
    assert dest.stat().st_size > 1024

for item in json.loads((root/'catalog.json').read_text()):
    n = item['no']
    if n == 27 or (args.numbers and n not in args.numbers): continue
    folder = root.parent/'scenes'/item['slug']
    folder.mkdir(exist_ok=True)
    if n in (7,58): continue  # symbolic settings only
    for i, source in enumerate(item['sources']):
        src = root/source['path']
        digest = hashlib.sha256(src.read_bytes()).hexdigest()
        if digest != source['sha256']:raise ValueError(src)
        tex = folder/f'texture{i}.jpg'
        grid = folder/f'relief{i}.bin'
        thumb = folder/'thumb.jpg'
        stamp = folder/f'relief{i}.sha256'
        if (stamp.exists() and stamp.read_text().strip()==digest and tex.exists()
            and grid.exists() and grid.stat().st_size==65536 and thumb.exists()):continue
        print(f"{n:02} • {item['title']} • {i+1}",flush=True)
        encode(src,tex,min(3200,max(source['width'],source['height'])))
        if not i:encode(tex,thumb,440)
        data = relief(tex)
        grid.write_bytes(data)
        stamp.write_text(digest+'\n')
