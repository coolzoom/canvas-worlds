"""Authoring tool: segment the photograph into relief layers.

The build does not run this script. It needs Python 3, NumPy and OpenCV:
    python3 src/trace.py
Skeleton strokes from figures.json seed a marker-controlled watershed on the
2x-sampled photograph. Cool or pale pixels far from every skeleton seed the
sky and sea. The labels are grouped into depth layers, smoothed and written
to contours.js as even-odd SVG paths in the 1000-unit image space.
"""
import json, os
import numpy as np, cv2

HERE = os.path.dirname(os.path.abspath(__file__))
S = 2.0
W, H = int(1000 * S), int(round(1412.56 * S))
img = cv2.resize(cv2.imread(os.path.join(HERE, '..', 'Bouguereau-1879.jpg')), (W, H), interpolation=cv2.INTER_AREA)
doc = json.load(open(os.path.join(HERE, 'figures.json'), encoding='utf-8'))
actors = {a['id']: a for a in doc['actors']}
props = doc['props']

BONES = [('head','neck'),('neck','lsho'),('neck','rsho'),('lsho','lelb'),('lelb','lwri'),('rsho','relb'),('relb','rwri'),
         ('neck','pelvis'),('pelvis','lhip'),('pelvis','rhip'),('lhip','lkne'),('lkne','lank'),('rhip','rkne'),('rkne','rank'),
         ('lwri','lhand'),('rwri','rhand'),('lank','ltoe'),('rank','rtoe')]
# Marker widths in image units, head radius, joints left unmarked, extra strokes through visible flesh, torso fill.
SPEC = {
 'A': (6, 10, [], [[(475,20),(442,2)]], True), 'B': (6, 10, [], [], False), 'C': (7, 11, [], [[(560,140),(590,180)]], True),
 'D': (7, 11, [], [], True), 'J': (6, 10, [], [], False), 'K': (6, 10, [], [], True), 'L': (6, 10, [], [], True), 'M': (6, 10, [], [], False),
 'E': (7, 11, [], [], True), 'F': (6, 11, [], [[(612,355),(612,430)]], False), 'G': (6, 10, [], [], False), 'H': (6, 11, [], [], False),
 'I': (6, 8, [], [[(848,380),(846,430)]], False),
 'nymphL': (12, 16, [], [[(137,738),(125,960)], [(50,982),(160,982)]], True), 'tritonL': (12, 16, ['rwri'], [[(218,757),(245,955)]], False),
 'tritonR': (12, 16, [], [[(755,705),(790,990)]], True), 'nymphW': (11, 15, [], [[(905,765),(945,1035)]], True),
 'nymphX': (10, 14, ['rhip','rkne','rank'], [[(716,826),(690,885)],[(590,975),(525,990)],[(388,1038),(305,1046)],[(662,790),(600,822),(548,850)]], False),
 'venus': (11, 16, [], [[(430,405),(395,440),(365,480),(350,560),(345,650),(355,760),(365,880),(370,975)],[(515,475),(520,545)], [(388,520),(382,600),(388,690)], [(395,760),(405,850)], [(440,765),(452,900)], [(472,780),(472,905)]], True),
 'putto': (7, 12, [], [], True), 'liePutto': (7, 12, [], [], False), 'tritonF': (18, 30, [], [[(170,1265),(260,1400)]], False),
}
# Back to front, so nearer markers win where strokes cross.
ORDER = ['A','B','C','D','J','K','L','M','E','F','G','H','I','nymphL','tritonL','tritonR','nymphW','nymphX','venus','putto','liePutto','tritonF']
IDS = {k: i + 2 for i, k in enumerate(ORDER)}
PROPS = {  # label, width, strokes, polygons, drawn before this actor
 'shell': (40, 6, [], [[(300,1062),(420,1055),(520,1058),(555,1075),(540,1130),(450,1145),(350,1140),(300,1100)]], 'venus'),
 'fluke': (41, 7, [props['fluke']], [], 'venus'), 'dolphinR': (42, 10, [[(840,1135),(920,1140),(985,1125)]], [], 'venus'),
 'conchR': (43, 16, [props['conchR']], [], 'nymphW'), 'dolphin': (44, 16, [props['dolphin']], [], 'liePutto'),
 'wings': (45, 7, [[(585,950),(575,1000)], [(705,975),(712,1000)], [(485,1118),(540,1128)]], [], 'liePutto'),
 'conchF': (46, 16, [props['conchF']], [], 'tritonF'),
}
LAYERS = [
 ('Clouds at the zenith', ['A','B','C','D']), ('Western cloud', ['J','K','L','M']), ('Eastern cloud', ['E','F','G','H','I']),
 ('Sea gods and nymphs', ['nymphL','tritonL','tritonR','nymphW','conchR']), ('Reclining nymph', ['nymphX']),
 ('Venus on the shell', ['venus','shell']), ('Dolphin and putti', ['putto','liePutto','dolphin','fluke','dolphinR','wings']),
 ('Foreground conch', ['tritonF','conchF']),
]
BACKGROUND = [[(100,100),(300,50)], [(850,40),(980,150)], [(20,300),(250,380)], [(300,260),(420,320)], [(320,880),(375,990)],
              [(450,1300),(700,1380)], [(850,1340),(990,1400)], [(930,300),(990,420)], [(150,390),(270,430)], [(960,600),(990,680)],
              [(5,700),(30,760)], [(300,640),(330,700)], [(10,1062),(70,1080)],
              [(850,1192),(990,1212)], [(760,1362),(840,1392)]]

def P(pts): return np.array([[int(round(x * S)), int(round(y * S))] for x, y in pts], np.int32)
marks = np.zeros((H, W), np.int32)
def draw_props(before):
    for lid, w, strokes, polys, owner in PROPS.values():
        if owner != before: continue
        for s in strokes: cv2.polylines(marks, [P(s)], False, lid, int(w * S))
        for s in polys: cv2.fillPoly(marks, [P(s)], lid)
for key in ORDER:
    draw_props(key)
    w, r, hide, extra, torso = SPEC[key]
    hide = set(hide) | set(actors[key]['hidden'])
    k = {j: tuple(p) for j, p in actors[key]['joints'].items() if j not in hide}
    lid = IDS[key]
    for a, b in BONES:
        if a in k and b in k: cv2.polylines(marks, [P([k[a], k[b]])], False, lid, int(w * S))
    if 'head' in k: cv2.circle(marks, tuple(P([k['head']])[0]), int(r * S), lid, -1)
    if torso and all(j in k for j in ('lsho','rsho','rhip','lhip')):
        q = np.array([k['lsho'], k['rsho'], k['rhip'], k['lhip']], float); c = q.mean(0)
        cv2.fillPoly(marks, [P(c + (q - c) * .72)], lid)
    for s in extra: cv2.polylines(marks, [P(s)], False, lid, int(w * S))

putti = np.isin(marks, [IDS[k] for k in 'ABCDEFGHIJKLM'])
near_putto = cv2.distanceTransform((~putti).astype(np.uint8), cv2.DIST_L2, 5) / S
near_adult = cv2.distanceTransform(((marks == 0) | putti).astype(np.uint8), cv2.DIST_L2, 5) / S
hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
b, r = img[..., 0].astype(np.float32), img[..., 2].astype(np.float32)
cool = (b > r + 6) & (b > 70)
pale = (hsv[..., 1] < 50) & (hsv[..., 2] > 170)
seed = (cool & (near_putto > 8) & (near_adult > 9)) | (pale & (near_putto > 13) & (near_adult > 22))
for s in BACKGROUND: cv2.polylines(marks, [P(s)], False, 1, int(5 * S))
marks[(marks == 0) & seed] = 1
labels = marks.copy()
cv2.watershed(cv2.bilateralFilter(img, 9, 30, 6), labels)
ridge = labels == -1
labels[ridge] = 0
grown = cv2.dilate(labels.astype(np.uint16), np.ones((3, 3), np.uint8)).astype(np.int32)
labels[ridge] = grown[ridge]
# Small pockets of sea or sky enclosed by one figure group are paint, not openings: give them to the neighbour.
n, cc, stats, _ = cv2.connectedComponentsWithStats((labels == 1).astype(np.uint8), connectivity=4)
for c in range(1, n):
    x, y, w, h, area = stats[c]
    if area > 700 * S * S or x == 0 or y == 0 or x + w >= W or y + h >= H: continue
    pocket = (cc[y:y + h, x:x + w] == c).astype(np.uint8)
    ring = cv2.dilate(pocket, np.ones((3, 3), np.uint8)) - pocket
    around = labels[y:y + h, x:x + w][ring > 0]
    around = around[around > 1]
    if around.size: labels[y:y + h, x:x + w][pocket > 0] = np.bincount(around).argmax()

def path(mask):
    mask = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.6) > .5
    contours, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in contours:
        if cv2.contourArea(c) < 40 * S * S: continue
        c = cv2.approxPolyDP(c, 1.3, True)[:, 0, :] / S
        out.append('M' + ' '.join('%g %g' % (round(x * 2) / 2, round(y * 2) / 2) for x, y in c) + 'Z')
    return ''.join(out)

ids = dict(IDS, **{k: v[0] for k, v in PROPS.items()})
kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
lines = ['// Generated by trace.py from figures.json and the photograph. Even-odd paths, 1000-unit image space.',
         'export const layers=[']
for name, members in LAYERS:
    m = np.isin(labels, [ids[k] for k in members]).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, kernel)
    lines.append(" {name:'%s',path:'%s'}," % (name, path(m)))
lines.append('];')
lines.append("export const venus='%s';" % path(cv2.morphologyEx((labels == IDS['venus']).astype(np.uint8), cv2.MORPH_CLOSE, kernel)))
open(os.path.join(HERE, 'contours.js'), 'w').write('\n'.join(lines) + '\n')
print('contours.js', sum(len(l) for l in lines), 'bytes')
