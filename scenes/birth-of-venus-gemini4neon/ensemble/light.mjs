// Build-time 32-direction Fibonacci-sphere depth-map Ambient Occlusion baker.
// Captures self-occlusion and inter-figure contact shadow across all 22 actors,
// hair, wings, conches, and props, then smooths and packs into compact base64 Uint8.
import { poses } from './poses.js';
import { createActor } from './atelier.js';
import { unpack } from './rig.js';
import { model } from './pack.mjs';
import { vec } from '../immersion/art.js';

const bases = unpack(model);
const actors = poses.map(p => createActor(bases[p.type], p));

const MAP_SIZE = 1280;
const SCALE_PX = MAP_SIZE / 12.5;
const depthBuf = new Float32Array(MAP_SIZE * MAP_SIZE);

const meshes = [];
let totalVerts = 0;
for (const a of actors) {
  a.group.updateMatrixWorld(true);
  a.group.traverseVisible(obj => {
    if (!obj.isMesh || !obj.geometry.index) return;
    const g = obj.geometry;
    const worldGeo = g.clone().applyMatrix4(obj.matrixWorld);
    const pos = worldGeo.attributes.position.array;
    const norm = worldGeo.attributes.normal.array;
    const idx = g.index.array;
    const n = pos.length / 3;
    const isBody = g === a.rig.geo;
    meshes.push({
      pos, norm, idx, n, isBody,
      offset: totalVerts,
      vis: isBody ? new Float32Array(n) : null,
      wSum: isBody ? new Float32Array(n) : null
    });
    totalVerts += n;
  });
}

const px = new Float32Array(totalVerts);
const py = new Float32Array(totalVerts);
const pz = new Float32Array(totalVerts);

const DIRS = 32;
const GOLDEN_ANGLE = 2.399963229728653;

for (let d = 0; d < DIRS; d++) {
  const y = 1 - (2 * (d + 0.5)) / DIRS;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = GOLDEN_ANGLE * d;
  const dirZ = vec(r * Math.cos(theta), y, r * Math.sin(theta)).normalize();
  const dirX = vec(dirZ.z, 0, -dirZ.x).normalize();
  const dirY = dirZ.clone().cross(dirX);

  depthBuf.fill(-30);

  for (const m of meshes) {
    const { pos, n, offset, idx } = m;
    for (let i = 0; i < n; i++) {
      const vx = pos[i * 3];
      const vy = pos[i * 3 + 1] - 2.3;
      const vz = pos[i * 3 + 2];
      px[offset + i] = (vx * dirX.x + vz * dirX.z) * SCALE_PX + MAP_SIZE * 0.5;
      py[offset + i] = (vx * dirY.x + vy * dirY.y + vz * dirY.z) * SCALE_PX + MAP_SIZE * 0.5;
      pz[offset + i] = vx * dirZ.x + vy * dirZ.y + vz * dirZ.z;
    }

    for (let i = 0; i < idx.length; i += 3) {
      const ia = offset + idx[i];
      const ib = offset + idx[i + 1];
      const ic = offset + idx[i + 2];
      const ax = px[ia], ay = py[ia];
      const ux = px[ib] - ax, uy = py[ib] - ay;
      const vx = px[ic] - ax, vy = py[ic] - ay;
      const det = ux * vy - vx * uy;
      if (Math.abs(det) < 0.015) continue;
      const invDet = 1 / det;

      const x0 = Math.max(0, Math.ceil(Math.min(ax, px[ib], px[ic])));
      const x1 = Math.min(MAP_SIZE - 1, Math.floor(Math.max(ax, px[ib], px[ic])));
      const y0 = Math.max(0, Math.ceil(Math.min(ay, py[ib], py[ic])));
      const y1 = Math.min(MAP_SIZE - 1, Math.floor(Math.max(ay, py[ib], py[ic])));

      for (let row = y0; row <= y1; row++) {
        const dy = row - ay;
        const rowOff = row * MAP_SIZE;
        for (let col = x0; col <= x1; col++) {
          const dx = col - ax;
          const s = (dx * vy - dy * vx) * invDet;
          if (s < 0) continue;
          const t = (ux * dy - uy * dx) * invDet;
          if (t < 0 || s + t > 1) continue;
          const zVal = pz[ia] * (1 - s - t) + pz[ib] * s + pz[ic] * t;
          if (zVal > depthBuf[rowOff + col]) depthBuf[rowOff + col] = zVal;
        }
      }
    }
  }

  // Gather sky-weighted directional visibility for each body vertex
  for (const m of meshes) {
    if (!m.isBody) continue;
    const { n, offset, norm, vis, wSum } = m;
    for (let i = 0; i < n; i++) {
      const cos = dirZ.x * norm[i * 3] + dirZ.y * norm[i * 3 + 1] + dirZ.z * norm[i * 3 + 2];
      if (cos <= 0) continue;
      const j = offset + i;
      const gx = Math.max(0, Math.min(MAP_SIZE - 1, Math.round(px[j])));
      const gy = Math.max(0, Math.min(MAP_SIZE - 1, Math.round(py[j])));
      const dz = depthBuf[gy * MAP_SIZE + gx] - pz[j];
      const weight = cos * (1 + 0.32 * dirZ.y);
      wSum[i] += weight;
      const open = (dz < 0.01 / cos || dz > 1.15) ? 1.0 : Math.min(1.0, dz * 0.82);
      vis[i] += weight * open;
    }
  }
}

// Smooth AO across mesh neighborhoods (4 Laplacian passes) and pack as base64
const chunks = [];
for (const m of meshes) {
  if (!m.isBody) continue;
  const { n, vis, wSum, idx } = m;
  const aoVals = new Float32Array(n);
  for (let i = 0; i < n; i++) aoVals[i] = wSum[i] > 1e-5 ? vis[i] / wSum[i] : 1.0;

  const deg = new Uint16Array(n);
  for (let i = 0; i < idx.length; i++) deg[idx[i]]++;
  const tmp = new Float32Array(n);
  for (let pass = 0; pass < 4; pass++) {
    tmp.fill(0);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      tmp[a] += aoVals[b] + aoVals[c];
      tmp[b] += aoVals[a] + aoVals[c];
      tmp[c] += aoVals[a] + aoVals[b];
    }
    for (let i = 0; i < n; i++) {
      if (deg[i]) aoVals[i] = aoVals[i] * 0.5 + (0.25 * tmp[i]) / deg[i];
    }
  }
  const u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8[i] = Math.round(Math.max(0, Math.min(1, aoVals[i])) * 255);
  chunks.push(Buffer.from(u8));
}

export const ao = Buffer.concat(chunks).toString('base64');
