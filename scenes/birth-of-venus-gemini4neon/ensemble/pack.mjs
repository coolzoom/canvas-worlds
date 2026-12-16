// Packs MakeHuman CC0 base mesh, 3 morphed body archetypes (V female, M male, A cherub),
// 163-bone skeleton hierarchy, and normalized top-6 vertex skinning weights into compact JSON.
import { readFileSync } from 'node:fs';

const readBase = name => readFileSync('ensemble/base/' + name, 'utf8');

const verts = [];
const quads = [];
let inBody = false;
for (const line of readBase('base.obj').split('\n')) {
  const parts = line.trim().split(/\s+/);
  const tag = parts[0];
  if (tag === 'g') inBody = parts[1] === 'body';
  else if (tag === 'v') verts.push([Number(parts[1]), Number(parts[2]), Number(parts[3])]);
  else if (inBody && tag === 'f') {
    if (parts.length !== 5) throw new Error('Expected quad face in MakeHuman body group');
    quads.push(
      parseInt(parts[1], 10) - 1,
      parseInt(parts[2], 10) - 1,
      parseInt(parts[3], 10) - 1,
      parseInt(parts[4], 10) - 1
    );
  }
}

const skel = JSON.parse(readBase('default.mhskel'));
const rawWeights = JSON.parse(readBase('default_weights.mhw')).weights;
const boneNames = Object.keys(skel.bones);
const boneIndex = new Map(boneNames.map((n, i) => [n, i]));
const parents = boneNames.map(n => {
  const p = skel.bones[n].parent;
  return p ? (boneIndex.get(p) ?? -1) : -1;
});

const vertCount = quads.reduce((m, i) => (i > m ? i : m), 0) + 1;
const influences = Array.from({ length: vertCount }, () => []);
for (const [bName, entries] of Object.entries(rawWeights)) {
  const bi = boneIndex.get(bName);
  if (bi === undefined) continue;
  for (const [vi, w] of entries) {
    if (vi < vertCount && w > 0) influences[vi].push([bi, w]);
  }
}

// Keep top 6 influences per vertex, quantized to Uint8 summing to ~255
const skinPack = new Uint8Array(vertCount * 12);
for (let i = 0; i < vertCount; i++) {
  const top = influences[i].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const sum = top.reduce((s, e) => s + e[1], 0);
  if (!sum) throw new Error('Unweighted vertex: ' + i);
  for (let k = 0; k < top.length; k++) {
    skinPack[i * 12 + k * 2] = top[k][0];
    skinPack[i * 12 + k * 2 + 1] = Math.max(1, Math.round((top[k][1] / sum) * 255));
  }
}

const ARCHETYPES = {
  V: { 'female-young': 1.0 },
  M: { 'male-young': 1.0 },
  A: { 'male-baby': 0.80, 'female-child': 0.20 }
};

const SCALE_Q = 3000;
const coordsAll = [];
const bonesByType = {};

for (const [code, blend] of Object.entries(ARCHETYPES)) {
  const p = verts.map(r => [r[0], r[1], r[2]]);
  for (const [target, weight] of Object.entries(blend)) {
    for (const line of readBase(`caucasian-${target}.target`).split('\n')) {
      if (!/^\d/.test(line)) continue;
      const [id, dx, dy, dz] = line.trim().split(/\s+/).map(Number);
      p[id][0] += weight * dx;
      p[id][1] += weight * dy;
      p[id][2] += weight * dz;
    }
  }
  const jointCenter = jId => {
    const ids = skel.joints[jId];
    let sx = 0, sy = 0, sz = 0;
    for (const vi of ids) { sx += p[vi][0]; sy += p[vi][1]; sz += p[vi][2]; }
    return [sx / ids.length, sy / ids.length, sz / ids.length];
  };
  const origin = jointCenter(skel.bones.spine05.head);
  const quant = pt => [
    Math.round((pt[0] - origin[0]) * SCALE_Q),
    Math.round((pt[1] - origin[1]) * SCALE_Q),
    Math.round((pt[2] - origin[2]) * SCALE_Q)
  ];

  bonesByType[code] = boneNames.map(bn => {
    const b = skel.bones[bn];
    return [...quant(jointCenter(b.head)), ...quant(jointCenter(b.tail))];
  });
  for (let i = 0; i < vertCount; i++) {
    const q = quant(p[i]);
    coordsAll.push(q[0], q[1], q[2]);
  }
}

const b64 = typed => Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength).toString('base64');

export const model = JSON.stringify({
  names: boneNames,
  parents,
  bones: bonesByType,
  n: vertCount,
  quads: b64(new Uint16Array(quads)),
  skin: b64(skinPack),
  coords: b64(new Int16Array(coordsAll))
});
