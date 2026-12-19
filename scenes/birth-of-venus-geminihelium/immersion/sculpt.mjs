// Bakes dedicated 32-direction Fibonacci-sphere ambient occlusion solely for Solo Venus
// (Catmull-Clark subdivided MakeHuman V archetype + wavy tresses + shell contact).
// Writes raw Uint8 AO bytes to immersion/venus.bin (gitignored build artifact).
import { writeFileSync } from 'node:fs';
import { poses } from '../ensemble/poses.js';
import { actor } from '../ensemble/atelier.js';
import { unpack } from '../ensemble/rig.js';
import { model } from '../ensemble/pack.mjs';
import { vec } from './art.js';

const bases = unpack(model);
const venusPose = poses[0];
const venus = actor(bases[venusPose.type], venusPose);
venus.group.updateMatrixWorld(true);

const size = 1024;
const sw = size / 4.2;
const depth = new Float32Array(size * size);
let count = 0;
const meshes = [];

venus.group.traverseVisible(o => {
  if (!o.isMesh || !o.geometry.index) return;
  const g = o.geometry;
  const geo = g.clone().applyMatrix4(o.matrixWorld);
  const pos = geo.attributes.position.array;
  const norm = geo.attributes.normal.array;
  const n = pos.length / 3;
  const idx = g.index.array;
  const body = venus.rig.geo === g;
  meshes.push({ pos, norm, n, idx, body, offset: count, vis: new Float32Array(n), sum: new Float32Array(n) });
  count += n;
});

const px = new Float32Array(count);
const py = new Float32Array(count);
const pz = new Float32Array(count);
const maps = 32;

for (let d = 0; d < maps; d++) {
  const y = (2 * (d + 0.5)) / maps - 1;
  const l = Math.sqrt(1 - y * y);
  const a = 2.39996323 * d;
  const z = vec(l * Math.cos(a), y, l * Math.sin(a));
  const x = vec(z.z, 0, -z.x).normalize();
  const v = z.clone().cross(x);
  depth.fill(-20);

  for (const { pos, n, offset, idx } of meshes) {
    for (let i = 0; i < n; i++) {
      const h = pos[3 * i], j = pos[3 * i + 1] - 1.75, k = pos[3 * i + 2];
      px[offset + i] = (h * x.x + k * x.z) * sw + size / 2;
      py[offset + i] = (h * v.x + j * v.y + k * v.z) * sw + size / 2;
      pz[offset + i] = h * z.x + j * z.y + k * z.z;
    }
    for (let i = 0; i < idx.length; i += 3) {
      const a0 = offset + idx[i], b0 = offset + idx[i + 1], c0 = offset + idx[i + 2];
      const u = px[a0], w = py[a0];
      const ax = px[b0] - u, ay = py[b0] - w, bx = px[c0] - u, by = py[c0] - w;
      const det = ax * by - bx * ay;
      if (Math.abs(det) < 0.01) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(u, px[b0], px[c0])));
      const x1 = Math.min(size - 1, Math.floor(Math.max(u, px[b0], px[c0])));
      const y0 = Math.max(0, Math.ceil(Math.min(w, py[b0], py[c0])));
      const y1 = Math.min(size - 1, Math.floor(Math.max(w, py[b0], py[c0])));
      for (let j = y0; j <= y1; j++) {
        for (let k = x0; k <= x1; k++) {
          const s = ((k - u) * by - (j - w) * bx) / det;
          const t = (ax * (j - w) - ay * (k - u)) / det;
          if (s < 0 || t < 0 || s + t > 1) continue;
          const val = pz[a0] * (1 - s - t) + pz[b0] * s + pz[c0] * t;
          const m = j * size + k;
          if (val > depth[m]) depth[m] = val;
        }
      }
    }
  }

  for (const { n, offset, norm, vis, sum, body } of meshes) {
    if (!body) continue;
    for (let i = 0; i < n; i++) {
      const cos = z.x * norm[i * 3] + z.y * norm[i * 3 + 1] + z.z * norm[i * 3 + 2];
      if (cos <= 0) continue;
      const j = offset + i;
      const ry = Math.min(size - 1, Math.max(0, Math.round(py[j])));
      const rx = Math.min(size - 1, Math.max(0, Math.round(px[j])));
      const w = cos * (1 + 0.35 * z.y);
      const dz = depth[ry * size + rx] - pz[j];
      sum[i] += w;
      vis[i] += w * (dz < 0.008 / cos || dz > 1.08 ? 1 : Math.min(1, dz * 0.84));
    }
  }
}

const bodyMesh = meshes.find(m => m.body);
const { n, vis, sum, idx } = bodyMesh;
const v = Float32Array.from(vis, (j, i) => (sum[i] ? j / sum[i] : 1));
const tmp = new Float32Array(n);
const deg = new Uint16Array(n);
for (const x of idx) deg[x]++;
for (let pass = 0; pass < 4; pass++) {
  tmp.fill(0);
  for (let i = 0; i < idx.length; i += 3) {
    const a0 = idx[i], b0 = idx[i + 1], c0 = idx[i + 2];
    tmp[a0] += v[b0] + v[c0];
    tmp[b0] += v[a0] + v[c0];
    tmp[c0] += v[b0] + v[a0];
  }
  for (let j = 0; j < n; j++) v[j] = v[j] * 0.5 + (0.25 * tmp[j]) / Math.max(1, deg[j]);
}

const out = Buffer.from(Uint8Array.from(v, x => Math.round(Math.min(1, Math.max(0, x)) * 255)));
writeFileSync('immersion/venus.bin', out);
console.log(`immersion/venus.bin · solo Venus AO (${n} verts, ${(out.length / 1024).toFixed(1)} KiB)`);
