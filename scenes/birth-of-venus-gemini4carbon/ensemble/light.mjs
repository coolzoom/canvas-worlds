// Build-time 32-Direction Fibonacci-Sphere Depth-Map Ambient Occlusion Baker.
import { poses } from './poses.js';
import { createActor } from './atelier.js';
import { unpack } from './rig.js';
import { model } from './pack.mjs';
import { vec } from '../immersion/art.js';

const bases = unpack(model);
const cast = poses.map(p => createActor(bases[p.type], p));

const RES = 1280;
const SCALE = RES / 12.5;
const zBuf = new Float32Array(RES * RES);

const items = [];
let nTotal = 0;
for (const a of cast) {
  a.group.updateMatrixWorld(true);
  a.group.traverseVisible(o => {
    if (!o.isMesh || !o.geometry.index) return;
    const g = o.geometry;
    const wg = g.clone().applyMatrix4(o.matrixWorld);
    const pos = wg.attributes.position.array;
    const norm = wg.attributes.normal.array;
    const idx = g.index.array;
    const n = pos.length / 3;
    const body = g === a.rig.geo;
    items.push({
      pos, norm, idx, n, body,
      off: nTotal,
      open: body ? new Float32Array(n) : null,
      wt: body ? new Float32Array(n) : null
    });
    nTotal += n;
  });
}

const sx = new Float32Array(nTotal);
const sy = new Float32Array(nTotal);
const sz = new Float32Array(nTotal);
const SAMPLES = 32;
const PHI = 2.399963229728653;

for (let s = 0; s < SAMPLES; s++) {
  const y = 1 - (2 * (s + 0.5)) / SAMPLES;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const a = PHI * s;
  const az = vec(r * Math.cos(a), y, r * Math.sin(a)).normalize();
  const ax = vec(az.z, 0, -az.x).normalize();
  const ay = az.clone().cross(ax);

  zBuf.fill(-30);

  for (const it of items) {
    const { pos, n, off, idx } = it;
    for (let i = 0; i < n; i++) {
      const vx = pos[i * 3], vy = pos[i * 3 + 1] - 2.3, vz = pos[i * 3 + 2];
      sx[off + i] = (vx * ax.x + vz * ax.z) * SCALE + RES * 0.5;
      sy[off + i] = (vx * ay.x + vy * ay.y + vz * ay.z) * SCALE + RES * 0.5;
      sz[off + i] = vx * az.x + vy * az.y + vz * az.z;
    }
    for (let i = 0; i < idx.length; i += 3) {
      const i0 = off + idx[i], i1 = off + idx[i + 1], i2 = off + idx[i + 2];
      const x0 = sx[i0], y0 = sy[i0];
      const ux = sx[i1] - x0, uy = sy[i1] - y0;
      const vx = sx[i2] - x0, vy = sy[i2] - y0;
      const det = ux * vy - vx * uy;
      if (Math.abs(det) < 0.015) continue;
      const inv = 1 / det;
      const c0 = Math.max(0, Math.ceil(Math.min(x0, sx[i1], sx[i2])));
      const c1 = Math.min(RES - 1, Math.floor(Math.max(x0, sx[i1], sx[i2])));
      const r0 = Math.max(0, Math.ceil(Math.min(y0, sy[i1], sy[i2])));
      const r1 = Math.min(RES - 1, Math.floor(Math.max(y0, sy[i1], sy[i2])));
      for (let row = r0; row <= r1; row++) {
        const dy = row - y0, ro = row * RES;
        for (let col = c0; col <= c1; col++) {
          const dx = col - x0;
          const u = (dx * vy - dy * vx) * inv;
          if (u < 0) continue;
          const v = (ux * dy - uy * dx) * inv;
          if (v < 0 || u + v > 1) continue;
          const z = sz[i0] * (1 - u - v) + sz[i1] * u + sz[i2] * v;
          if (z > zBuf[ro + col]) zBuf[ro + col] = z;
        }
      }
    }
  }

  for (const it of items) {
    if (!it.body) continue;
    const { n, off, norm, open, wt } = it;
    for (let i = 0; i < n; i++) {
      const cos = az.x * norm[i * 3] + az.y * norm[i * 3 + 1] + az.z * norm[i * 3 + 2];
      if (cos <= 0) continue;
      const j = off + i;
      const c = Math.max(0, Math.min(RES - 1, Math.round(sx[j])));
      const r = Math.max(0, Math.min(RES - 1, Math.round(sy[j])));
      const dz = zBuf[r * RES + c] - sz[j];
      const w = cos * (1 + 0.32 * az.y);
      wt[i] += w;
      open[i] += w * ((dz < 0.01 / cos || dz > 1.15) ? 1.0 : Math.min(1.0, dz * 0.82));
    }
  }
}

const outBuffers = [];
for (const it of items) {
  if (!it.body) continue;
  const { n, open, wt, idx } = it;
  const v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = wt[i] > 1e-5 ? open[i] / wt[i] : 1.0;

  const deg = new Uint16Array(n);
  for (let i = 0; i < idx.length; i++) deg[idx[i]]++;
  const tmp = new Float32Array(n);
  for (let p = 0; p < 4; p++) {
    tmp.fill(0);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      tmp[a] += v[b] + v[c]; tmp[b] += v[a] + v[c]; tmp[c] += v[a] + v[b];
    }
    for (let i = 0; i < n; i++) if (deg[i]) v[i] = v[i] * 0.5 + (0.25 * tmp[i]) / deg[i];
  }
  const bytes = new Uint8Array(n);
  for (let i = 0; i < n; i++) bytes[i] = Math.round(Math.max(0, Math.min(1, v[i])) * 255);
  outBuffers.push(Buffer.from(bytes));
}

export const ao = Buffer.concat(outBuffers).toString('base64');
