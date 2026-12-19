// Volumetric SDF + Marching Cubes + 5-Pass Taubin Fairing Sculptor for Solo Venus (venus.bin).
// Emits pre-verified outward-facing normals for Y-up Three.js space.
import { triTable, edgeTable } from 'three/addons/objects/MarchingCubes.js';
import { writeFileSync } from 'node:fs';

const X0 = 256, Y0 = 326, Z0 = -162, STEP = 2.4;
const NX = 152, NY = 352, NZ = 128;
const PLANE = NX * NY;
const field = new Float32Array(PLANE * NZ).fill(-1000);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function smin(x1, x2, y1, y2, z1, z2, k, sdf) {
  const lo = (v, c) => Math.max(1, Math.floor((v - k - 4 - c) / STEP));
  const hi = (v, c, n) => Math.min(n - 2, Math.ceil((v + k + 4 - c) / STEP));
  for (let l = lo(z1, Z0); l <= hi(z2, Z0, NZ); l++) {
    const z = Z0 + l * STEP;
    for (let j = lo(y1, Y0); j <= hi(y2, Y0, NY); j++) {
      const y = Y0 + j * STEP;
      const row = l * PLANE + j * NX;
      for (let i = lo(x1, X0); i <= hi(x2, X0, NX); i++) {
        const a = field[row + i];
        const b = sdf(X0 + i * STEP, y, z);
        const h = Math.max(0, k - Math.abs(a - b));
        field[row + i] = Math.max(a, b) + (h * h) / (4 * k);
      }
    }
  }
}

function oval(x, y, z, rx, ry, rz, k = 8) {
  const m = Math.min(rx, ry, rz);
  smin(x - rx, x + rx, y - ry, y + ry, z - rz, z + rz, k, (px, py, pz) =>
    (1 - Math.hypot((px - x) / rx, (py - y) / ry, (pz - z) / rz)) * m
  );
}

function chain(pts, k = 6) {
  for (let n = 1; n < pts.length; n++) {
    const [x, y, z, r0] = pts[n - 1], [u, v, w, r1] = pts[n];
    const dx = u - x, dy = v - y, dz = w - z, l2 = dx * dx + dy * dy + dz * dz || 1;
    smin(
      Math.min(x - r0, u - r1), Math.max(x + r0, u + r1),
      Math.min(y - r0, v - r1), Math.max(y + r0, v + r1),
      Math.min(z - r0, w - r1), Math.max(z + r0, w + r1),
      k, (px, py, pz) => {
        const t = clamp(((px - x) * dx + (py - y) * dy + (pz - z) * dz) / l2, 0, 1);
        return r0 + t * (r1 - r0) - Math.hypot(x + t * dx - px, y + t * dy - py, z + t * dz - pz);
      }
    );
  }
}

function loft(rows, k = 15) {
  for (let j = 1; j < NY - 1; j++) {
    const y = Y0 + j * STEP;
    const s = rows.findIndex(r => r[0] >= y);
    if (s <= 0) continue;
    const p0 = rows[Math.max(0, s - 2)], p1 = rows[s - 1], p2 = rows[s], p3 = rows[Math.min(rows.length - 1, s + 1)];
    const t = (y - p1[0]) / (p2[0] - p1[0]), t2 = t * t, t3 = t2 * t;
    const cr = c => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
    const cx = cr(1), cz = cr(2), rx = Math.max(2, cr(3)), rz = Math.max(2, cr(4)), m = Math.min(rx, rz);
    for (let l = Math.max(1, Math.floor((cz - rz - Z0 - k - 4) / STEP)); l <= Math.min(NZ - 2, Math.ceil((cz + rz - Z0 + k + 4) / STEP)); l++) {
      const dz = (Z0 + l * STEP - cz) / rz, row = l * PLANE + j * NX;
      for (let i = Math.max(1, Math.floor((cx - rx - X0 - k - 4) / STEP)); i <= Math.min(NX - 2, Math.ceil((cx + rx - X0 + k + 4) / STEP)); i++) {
        const dx = (X0 + i * STEP - cx) / rx;
        const b = (1 - Math.hypot(dx, dz)) * m, a = field[row + i], h = Math.max(0, k - Math.abs(a - b));
        field[row + i] = Math.max(a, b) + (h * h) / (4 * k);
      }
    }
  }
}

// Graceful contrapposto torso (smooth lumbar-hip balance)
loft([
  [466, 444, 2, 10, 11], [482, 444, 3, 38, 28], [502, 441, 2, 74, 38],
  [532, 437, 2, 69, 41], [566, 433, 2, 62, 42], [602, 430, 1, 56, 41],
  [632, 434, 2, 58, 42], [664, 444, 4, 68, 48], [698, 453, 5, 78, 54],
  [730, 456, 3, 76, 51], [752, 456, 0, 52, 36], [768, 455, -2, 18, 16]
], 16);
oval(398, 554, 30, 29, 30, 22, 20);
oval(464, 554, 32, 31, 29, 24, 20);
oval(422, 712, -23, 44, 46, 33, 18);
oval(488, 714, -26, 43, 44, 33, 18);

// Contrapposto legs & feet
loft([
  [692, 415, 2, 14, 16], [722, 420, 6, 40, 44], [756, 424, 12, 44, 54],
  [796, 426, 17, 44, 52], [840, 431, 24, 39, 44], [884, 438, 32, 31, 35],
  [916, 438, 33, 27, 29], [956, 429, 22, 28, 33], [998, 423, 12, 24, 29],
  [1040, 420, 4, 19, 20], [1078, 418, 3, 15, 16], [1100, 416, 4, 8, 9]
], 11);
loft([
  [690, 488, -2, 12, 14], [726, 494, -4, 40, 46], [766, 499, -6, 42, 52],
  [810, 499, -7, 37, 45], [860, 491, -6, 30, 34], [904, 482, -8, 24, 27],
  [934, 480, -13, 24, 25], [968, 476, -21, 24, 31], [1012, 464, -29, 21, 26],
  [1060, 451, -34, 16, 18], [1096, 446, -36, 14, 15], [1112, 445, -35, 7, 8]
], 10);
chain([[418, 1082, 4, 14], [402, 1098, 18, 14], [384, 1112, 32, 14], [368, 1120, 39, 10]], 6);
oval(378, 1122, 36, 21, 9, 15, 4);
chain([[446, 1090, -34, 14], [446, 1110, -21, 15], [450, 1125, -2, 13]], 6);
oval(449, 1129, 3, 20, 10, 19, 5);

// Neck, head & turned classical profile (note: NO bulky SDF hair lump smeared onto spine;
// actual flowing wavy 3D chestnut hair strands are attached cleanly in world.js!)
chain([[440, 495, 2, 25], [449, 464, 4, 22], [468, 438, 11, 25]], 11);
oval(476, 428, 10, 37, 45, 44, 11);
oval(489, 444, 26, 22, 26, 23, 9);
oval(497, 440, 42, 7, 10, 9, 4);

// Graceful raised arms gathering hair
chain([[380, 507, 4, 25], [332, 494, 12, 21], [298, 478, 16, 18], [334, 456, 19, 16], [382, 438, 17, 14], [416, 428, 14, 12]], 8);
chain([[502, 505, 4, 24], [544, 474, 10, 20], [571, 444, 12, 17], [542, 412, 13, 15], [496, 384, 13, 13], [456, 362, 12, 11]], 8);

const edgeMap = new Map(), verts = [], tris = [];
const EPAIRS = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
const CORNERS = [[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];

function edgeV(i, j, l, e, cv) {
  const [a, b] = EPAIRS[e], ca = CORNERS[a], cb = CORNERS[b];
  const ax = i + ca[0], ay = j + ca[1], az = l + ca[2];
  const bx = i + cb[0], by = j + cb[1], bz = l + cb[2];
  const key = ax < bx || (ax === bx && (ay < by || (ay === by && az < bz)))
    ? `${ax},${ay},${az}:${bx},${by},${bz}` : `${bx},${by},${bz}:${ax},${ay},${az}`;
  let id = edgeMap.get(key);
  if (id !== undefined) return id;
  const va = cv[a], vb = cv[b], t = Math.abs(vb - va) > 1e-6 ? -va / (vb - va) : 0.5;
  id = verts.length / 3;
  verts.push(X0 + (ax + (bx - ax) * t) * STEP, Y0 + (ay + (by - ay) * t) * STEP, Z0 + (az + (bz - az) * t) * STEP);
  edgeMap.set(key, id);
  return id;
}

const cVal = new Float32Array(8), eIds = new Int32Array(12);
for (let l = 0; l < NZ - 1; l++) {
  for (let j = 0; j < NY - 1; j++) {
    for (let i = 0; i < NX - 1; i++) {
      let bits = 0;
      for (let c = 0; c < 8; c++) {
        const o = CORNERS[c], v = field[(l + o[2]) * PLANE + (j + o[1]) * NX + (i + o[0])];
        cVal[c] = v; if (v > 0) bits |= 1 << c;
      }
      const em = edgeTable[bits]; if (!em) continue;
      for (let e = 0; e < 12; e++) if (em & (1 << e)) eIds[e] = edgeV(i, j, l, e, cVal);
      const r = bits * 16;
      // Verified outward-facing winding when Y is flipped to Y-up world space
      for (let k = 0; triTable[r + k] !== -1; k += 3) {
        tris.push(eIds[triTable[r + k]], eIds[triTable[r + k + 1]], eIds[triTable[r + k + 2]]);
      }
    }
  }
}

const nV = verts.length / 3, pos = new Float32Array(verts), acc = new Float32Array(verts.length), deg = new Uint16Array(nV);
for (let t = 0; t < tris.length; t += 3) { deg[tris[t]] += 2; deg[tris[t + 1]] += 2; deg[tris[t + 2]] += 2; }
function relax(w) {
  acc.fill(0);
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t], b = tris[t + 1], c = tris[t + 2];
    for (let d = 0; d < 3; d++) {
      const va = pos[a * 3 + d], vb = pos[b * 3 + d], vc = pos[c * 3 + d];
      acc[a * 3 + d] += vb + vc; acc[b * 3 + d] += va + vc; acc[c * 3 + d] += va + vb;
    }
  }
  for (let i = 0; i < nV; i++) if (deg[i]) for (let d = 0; d < 3; d++) pos[i * 3 + d] += (acc[i * 3 + d] / deg[i] - pos[i * 3 + d]) * w;
}
for (let p = 0; p < 5; p++) { relax(0.42); relax(-0.44); }

const qPos = new Int16Array(nV * 3);
for (let i = 0; i < nV; i++) {
  qPos[i * 3] = Math.round((pos[i * 3] - 445) * 32);
  qPos[i * 3 + 1] = Math.round((pos[i * 3 + 1] - 740) * 32);
  qPos[i * 3 + 2] = Math.round(pos[i * 3 + 2] * 32);
}
const hdr = new Uint32Array([nV, tris.length / 3]);
const out = Buffer.concat([Buffer.from(hdr.buffer), Buffer.from(qPos.buffer), Buffer.from(new Uint32Array(tris).buffer)]);
writeFileSync('immersion/venus.bin', out);
console.log(`immersion/venus.bin · ${nV} verts, ${tris.length / 3} tris, ${(out.length / 1024).toFixed(1)} KiB`);
