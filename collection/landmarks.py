"""Measure projected joints and limb directions in the source painting (optional)."""
from pathlib import Path
import json,sys
import numpy as np
import cv2
import onnxruntime as ort
root=Path(__file__).resolve().parent
rows=json.loads((root/'catalog.json').read_text())
opt=ort.SessionOptions()
opt.intra_op_num_threads=3
ses=ort.InferenceSession(sys.argv[1],opt,providers=['CPUExecutionProvider'])

def detections(row):
    path=root.parent/'scenes'/row['slug']
    im=cv2.imread(str(path/'texture0.jpg'))
    h,w=im.shape[:2]
    if row['no']==22:
        right=cv2.imread(str(path/'texture1.jpg'))
        im=np.concatenate([im,cv2.resize(right,(int(h*right.shape[1]/right.shape[0]),h))],axis=1)
        h,w=im.shape[:2]
    sc=640/max(h,w)
    tw,th=round(w*sc),round(h*sc)
    data=np.full((640,640,3),114,dtype=np.uint8)
    x=(640-tw)//2
    y=(640-th)//2
    data[y:y+th,x:x+tw]=cv2.resize(im,(tw,th),interpolation=cv2.INTER_AREA)
    pred=ses.run(None,{"images":np.array(data[None,:,:,::-1].transpose(0,3,1,2),dtype=np.float32)/255})[0][0].T
    pred=pred[pred[:,4]>.24]
    boxes=pred[:,:4].copy()
    boxes[:,:2]-=boxes[:,2:]*.5
    for i in cv2.dnn.NMSBoxes(boxes.tolist(),pred[:,4].tolist(),.24,.48):
        kp=pred[i,5:].reshape((-1,3))
        yield float(pred[i,0]-x)/tw,kp,th,tw

# A one-to-one assignment. Reject implausible correspondences instead of filling
# a missing figure with a limb from its neighbour. Indices are zero-based.
anchors={5:{0:0},10:{0:0,2:1},41:{0:0,1:1,2:3,3:2},45:{0:0},49:{0:0,1:1},
         52:{0:0,1:1},69:{0:0,1:1},70:{0:0}}
def fit(row):
    points=sorted(detections(row),key=lambda x:x[0])
    n=row['no']
    pairs=[]
    for idx,spec in enumerate(row['cast']):
        kind,pos,*yaw=spec.split('.')
        if kind[0]=='A':continue
        if n in anchors and idx not in anchors[n]:continue
        for k,(u,pts,h,w) in enumerate(points):
            distance=abs(u-int(pos)/100)
            if n in anchors:
                if anchors[n][idx]!=k or distance>.28:continue
            elif distance>(.20 if len(row['cast'])<=3 else .084):continue
            count=sum(t[2]>.60 for t in pts[5:])
            if count<4:continue
            pairs.append((distance+.003*(12-count),idx,k))
    result={}
    taken=set()
    for _,idx,k in sorted(pairs):
        if k in taken or str(idx) in result:continue
        u,pts,h,w=points[k]
        # Keep a common scale on both axes. Subtracting padding is unnecessary
        # because the rig only consumes differences between landmark positions.
        points2d=[None if c<.63 else [round(float(x),2),round(float(-y),2)] for x,y,c in pts]
        result[str(idx)]=points2d
        taken.add(k)
    return result

mapping={}
for row in rows:
    n=row['no']
    if n in [7,27,58]:continue
    values=fit(row)
    if values:mapping[str(n)]=values
(root/'directions.json').write_text('{\n'+',\n'.join('  "' + k + '": ' + json.dumps(v,separators=(',',':')) for k,v in mapping.items())+'\n}\n')
print(len(mapping),'works',sum(len(x) for x in mapping.values()),'actors')
