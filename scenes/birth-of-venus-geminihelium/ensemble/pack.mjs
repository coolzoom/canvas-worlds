// Packs MakeHuman CC0 body mesh, 3 morph targets (Venus / Triton / Putto),
// 163-bone skeleton, and top-6 normalized vertex skin weights into compact base64 JSON.
import { readFileSync } from 'node:fs';

const read = f => readFileSync('ensemble/base/' + f, 'utf8');
const lines = read('base.obj').split('\n');
const obj = [], quads = [];
let inBody = false;

for (const line of lines) {
  const [k, ...a] = line.trim().split(/\s+/);
  if (k === 'g') inBody = a[0] === 'body';
  if (k === 'v') obj.push(a.map(Number));
  if (inBody && k === 'f') {
    if (a.length !== 4) throw new Error('Expected quad topology in body group');
    quads.push(...a.map(t => parseInt(t, 10) - 1));
  }
}

const skel = JSON.parse(read('default.mhskel'));
const rawWeights = JSON.parse(read('default_weights.mhw')).weights;
const n = 1 + quads.reduce((a, b) => Math.max(a, b), 0);
const names = Object.keys(skel.bones);
const influences = Array.from({ length: n }, () => []);

for (const [bone, pairs] of Object.entries(rawWeights)) {
  const bi = names.indexOf(bone);
  if (bi < 0) continue;
  for (const [vi, w] of pairs) {
    if (vi < n && w > 0) influences[vi].push([bi, w]);
  }
}

const pack = [];
for (const inf of influences) {
  const top = inf.sort((a, b) => b[1] - a[1]).slice(0, 6);
  const sum = top.reduce((a, b) => a + b[1], 0);
  if (!sum) throw new Error('Unweighted vertex in body mesh');
  for (let i = 0; i < 6; i++) {
    pack.push(...(top[i] ? [top[i][0], Math.round((top[i][1] * 255) / sum)] : [0, 0]));
  }
}

const positions = [];
const bones = {};
const parents = names.map(k => names.indexOf(skel.bones[k].parent));

const archetypes = {
  V: { 'female-young': 1 },
  M: { 'male-young': 1 },
  A: { 'male-baby': 0.80, 'female-child': 0.20 }
};

for (const [type, forms] of Object.entries(archetypes)) {
  const p = obj.map(row => row.slice());
  for (const [form, weight] of Object.entries(forms)) {
    for (const line of read(`caucasian-${form}.target`).split('\n')) {
      if (!/^\d/.test(line)) continue;
      const [id, ...d] = line.split(/\s+/).map(Number);
      for (let i = 0; i < 3; i++) p[id][i] += weight * d[i];
    }
  }
  const jointPos = id => [0, 1, 2].map(j => skel.joints[id].reduce((acc, vi) => acc + p[vi][j], 0) / skel.joints[id].length);
  const center = jointPos(skel.bones.spine05.head);
  const quant = arr => arr.map((v, j) => Math.round((v - center[j]) * 3000));
  bones[type] = names.map(k => ['head', 'tail'].flatMap(end => quant(jointPos(skel.bones[k][end]))));
  positions.push(...p.slice(0, n).flatMap(quant));
}

const b64 = typed => Buffer.from(typed.buffer).toString('base64');
export const model = JSON.stringify({
  names,
  parents,
  bones,
  n,
  quads: b64(new Uint16Array(quads)),
  skin: b64(new Uint8Array(pack)),
  coords: b64(new Int16Array(positions))
});
