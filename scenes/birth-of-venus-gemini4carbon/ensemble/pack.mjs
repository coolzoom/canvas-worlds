// Packs MakeHuman CC0 base mesh, 3 body morph archetypes (V, M, A),
// 163-bone skeleton hierarchy, and normalized top-6 vertex skin weights.
import { readFileSync } from 'node:fs';

const loadBase = f => readFileSync('ensemble/base/' + f, 'utf8');

const rawVerts = [];
const bodyQuads = [];
let isBodyGroup = false;
for (const line of loadBase('base.obj').split('\n')) {
  const tok = line.trim().split(/\s+/);
  if (tok[0] === 'g') isBodyGroup = tok[1] === 'body';
  else if (tok[0] === 'v') rawVerts.push([Number(tok[1]), Number(tok[2]), Number(tok[3])]);
  else if (isBodyGroup && tok[0] === 'f') {
    if (tok.length !== 5) throw new Error('Expected quad face in body mesh');
    bodyQuads.push(
      parseInt(tok[1], 10) - 1,
      parseInt(tok[2], 10) - 1,
      parseInt(tok[3], 10) - 1,
      parseInt(tok[4], 10) - 1
    );
  }
}

const mhSkel = JSON.parse(loadBase('default.mhskel'));
const mhWeights = JSON.parse(loadBase('default_weights.mhw')).weights;
const boneNames = Object.keys(mhSkel.bones);
const nameToIdx = new Map(boneNames.map((n, i) => [n, i]));
const parentIdx = boneNames.map(n => {
  const p = mhSkel.bones[n].parent;
  return p ? (nameToIdx.get(p) ?? -1) : -1;
});

const nVerts = bodyQuads.reduce((m, v) => (v > m ? v : m), 0) + 1;
const vWeights = Array.from({ length: nVerts }, () => []);
for (const [bName, list] of Object.entries(mhWeights)) {
  const bi = nameToIdx.get(bName);
  if (bi === undefined) continue;
  for (const [vi, w] of list) {
    if (vi < nVerts && w > 0) vWeights[vi].push([bi, w]);
  }
}

const packedSkin = new Uint8Array(nVerts * 12);
for (let i = 0; i < nVerts; i++) {
  const top6 = vWeights[i].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const total = top6.reduce((s, x) => s + x[1], 0);
  if (!total) throw new Error('Vertex missing skin weights: ' + i);
  for (let k = 0; k < top6.length; k++) {
    packedSkin[i * 12 + k * 2] = top6[k][0];
    packedSkin[i * 12 + k * 2 + 1] = Math.max(1, Math.round((top6[k][1] / total) * 255));
  }
}

const MORPHS = {
  V: { 'female-young': 1.0 },
  M: { 'male-young': 1.0 },
  A: { 'male-baby': 0.80, 'female-child': 0.20 }
};

const Q = 3000;
const allCoords = [];
const typedBones = {};

for (const [key, recipe] of Object.entries(MORPHS)) {
  const pts = rawVerts.map(v => [v[0], v[1], v[2]]);
  for (const [tName, w] of Object.entries(recipe)) {
    for (const line of loadBase(`caucasian-${tName}.target`).split('\n')) {
      if (!/^\d/.test(line)) continue;
      const [vi, dx, dy, dz] = line.trim().split(/\s+/).map(Number);
      pts[vi][0] += w * dx;
      pts[vi][1] += w * dy;
      pts[vi][2] += w * dz;
    }
  }
  const avgJoint = jName => {
    const ids = mhSkel.joints[jName];
    let sx = 0, sy = 0, sz = 0;
    for (const i of ids) { sx += pts[i][0]; sy += pts[i][1]; sz += pts[i][2]; }
    return [sx / ids.length, sy / ids.length, sz / ids.length];
  };
  const anchor = avgJoint(mhSkel.bones.spine05.head);
  const toI16 = p => [
    Math.round((p[0] - anchor[0]) * Q),
    Math.round((p[1] - anchor[1]) * Q),
    Math.round((p[2] - anchor[2]) * Q)
  ];

  typedBones[key] = boneNames.map(bn => {
    const b = mhSkel.bones[bn];
    return [...toI16(avgJoint(b.head)), ...toI16(avgJoint(b.tail))];
  });
  for (let i = 0; i < nVerts; i++) allCoords.push(...toI16(pts[i]));
}

const enc = arr => Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength).toString('base64');

export const model = JSON.stringify({
  names: boneNames,
  parents: parentIdx,
  bones: typedBones,
  n: nVerts,
  quads: enc(new Uint16Array(bodyQuads)),
  skin: enc(packedSkin),
  coords: enc(new Int16Array(allCoords))
});
