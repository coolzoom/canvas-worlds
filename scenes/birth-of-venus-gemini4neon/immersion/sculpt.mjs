// Sculpted volumetric SDF + Marching Cubes mesh builder for solo Venus (venus.bin).
// Authored in the painting's 1000-unit coordinate frame (y downward, x right, z forward).
// Uses smooth polynomial smin blending + Taubin volume-preserving Laplacian smoothing
// to eliminate side-profile ridges while matching Bouguereau's contrapposto silhouette.
import { triTable, edgeTable } from 'three/addons/objects/MarchingCubes.js';
import { writeFileSync } from 'node:fs';

const X0 = 256, Y0 = 326, Z0 = -162, STEP = 2.4;
const NX = 152, NY = 352, NZ = 128;
const PLANE = NX * NY;
const field = new Float32Array(PLANE * NZ).fill(-1000);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function sminBlend(x1, x2, y1, y2, z1, z2, k, sdfFn) {
  const lo = (v, c) => Math.max(1, Math.floor((v - k - 4 - c) / STEP));
  const hi = (v, c, n) => Math.min(n - 2, Math.ceil((v + k + 4 - c) / STEP));
  const zi0 = lo(z1, Z0), zi1 = hi(z2, Z0, NZ);
  const yi0 = lo(y1, Y0), yi1 = hi(y2, Y0, NY);
  const xi0 = lo(x1, X0), xi1 = hi(x2, X0, NX);
  for (let l = zi0; l <= zi1; l++) {
    const z = Z0 + l * STEP;
    for (let j = yi0; j <= yi1; j++) {
      const y = Y0 + j * STEP;
      const row = l * PLANE + j * NX;
      for (let i = xi0; i <= xi1; i++) {
        const a = field[row + i];
        const b = sdfFn(X0 + i * STEP, y, z);
        const h = Math.max(0, k - Math.abs(a - b));
        field[row + i] = Math.max(a, b) + (h * h) / (4 * k);
      }
    }
  }
}

function ellipsoid(x, y, z, rx, ry, rz, k = 8) {
  const m = Math.min(rx, ry, rz);
  sminBlend(x - rx, x + rx, y - ry, y + ry, z - rz, z + rz, k, (px, py, pz) =>
    (1 - Math.hypot((px - x) / rx, (py - y) / ry, (pz - z) / rz)) * m
  );
}

function capsuleChain(pts, k = 6) {
  for (let n = 1; n < pts.length; n++) {
    const [x, y, z, r0] = pts[n - 1];
    const [u, v, w, r1] = pts[n];
    const dx = u - x, dy = v - y, dz = w - z;
    const lenSq = dx * dx + dy * dy + dz * dz || 1;
    sminBlend(
      Math.min(x - r0, u - r1), Math.max(x + r0, u + r1),
      Math.min(y - r0, v - r1), Math.max(y + r0, v + r1),
      Math.min(z - r0, w - r1), Math.max(z + r0, w + r1),
      k,
      (px, py, pz) => {
        const t = clamp(((px - x) * dx + (py - y) * dy + (pz - z) * dz) / lenSq, 0, 1);
        return r0 + t * (r1 - r0) - Math.hypot(x + t * dx - px, y + t * dy - py, z + t * dz - pz);
      }
    );
  }
}

// Smooth Catmull-Rom anatomical loft along Y: [y, cx, cz, rx, rz]
function loftBody(rows, k = 14) {
  for (let j = 1; j < NY - 1; j++) {
    const y = Y0 + j * STEP;
    const s = rows.findIndex(r => r[0] >= y);
    if (s <= 0) continue;
    const rPrev = rows[Math.max(0, s - 2)];
    const r0 = rows[s - 1];
    const r1 = rows[s];
    const rNext = rows[Math.min(rows.length - 1, s + 1)];
    const t = (y - r0[0]) / (r1[0] - r0[0]);
    const t2 = t * t, t3 = t2 * t;
    const interp = idx => 0.5 * (
      (2 * r0[idx]) +
      (-rPrev[idx] + r1[idx]) * t +
      (2 * rPrev[idx] - 5 * r0[idx] + 4 * r1[idx] - rNext[idx]) * t2 +
      (-rPrev[idx] + 3 * r0[idx] - 3 * r1[idx] + rNext[idx]) * t3
    );
    const cx = interp(1), cz = interp(2), rx = Math.max(2, interp(3)), rz = Math.max(2, interp(4));
    const m = Math.min(rx, rz);
    const l0 = Math.max(1, Math.floor((cz - rz - Z0 - k - 4) / STEP));
    const l1 = Math.min(NZ - 2, Math.ceil((cz + rz - Z0 + k + 4) / STEP));
    const i0 = Math.max(1, Math.floor((cx - rx - X0 - k - 4) / STEP));
    const i1 = Math.min(NX - 2, Math.ceil((cx + rx - X0 + k + 4) / STEP));
    for (let l = l0; l <= l1; l++) {
      const dz = (Z0 + l * STEP - cz) / rz;
      const row = l * PLANE + j * NX;
      for (let i = i0; i <= i1; i++) {
        const dx = (X0 + i * STEP - cx) / rx;
        const b = (1 - Math.hypot(dx, dz)) * m;
        const a = field[row + i];
        const h = Math.max(0, k - Math.abs(a - b));
        field[row + i] = Math.max(a, b) + (h * h) / (4 * k);
      }
    }
  }
}

// 1. Torso & Pelvis (smooth continuous sagittal S-curve avoiding harsh lumbar pinch)
loftBody([
  [466, 444, 2, 10, 11],
  [482, 444, 3, 38, 28],
  [502, 441, 2, 74, 38],
  [532, 437, 2, 69, 41],
  [566, 433, 2, 62, 42],
  [602, 430, 1, 56, 41],
  [632, 434, 2, 58, 42],
  [664, 444, 4, 68, 48],
  [698, 453, 5, 78, 54],
  [730, 456, 3, 76, 51],
  [752, 456, 0, 52, 36],
  [768, 455, -2, 18, 16]
], 16);

// Softly sculpted bust & natural iliac/gluteal harmony
ellipsoid(398, 554, 30, 29, 30, 22, 20);
ellipsoid(464, 554, 32, 31, 29, 24, 20);
ellipsoid(422, 712, -23, 44, 46, 33, 18);
ellipsoid(488, 714, -26, 43, 44, 33, 18);

// 2. Right Leg (viewer's left: slightly forward contrapposto knee, lifted heel)
loftBody([
  [692, 415, 2, 14, 16],
  [722, 420, 6, 40, 44],
  [756, 424, 12, 44, 54],
  [796, 426, 17, 44, 52],
  [840, 431, 24, 39, 44],
  [884, 438, 32, 31, 35],
  [916, 438, 33, 27, 29],
  [956, 429, 22, 28, 33],
  [998, 423, 12, 24, 29],
  [1040, 420, 4, 19, 20],
  [1078, 418, 3, 15, 16],
  [1100, 416, 4, 8, 9]
], 11);

// 3. Left Leg (viewer's right: weight-bearing vertical leg)
loftBody([
  [690, 488, -2, 12, 14],
  [726, 494, -4, 40, 46],
  [766, 499, -6, 42, 52],
  [810, 499, -7, 37, 45],
  [860, 491, -6, 30, 34],
  [904, 482, -8, 24, 27],
  [934, 480, -13, 24, 25],
  [968, 476, -21, 24, 31],
  [1012, 464, -29, 21, 26],
  [1060, 451, -34, 16, 18],
  [1096, 446, -36, 14, 15],
  [1112, 445, -35, 7, 8]
], 10);

// Feet & delicately articulated toes resting on scallop shell
capsuleChain([[418, 1082, 4, 14], [402, 1098, 18, 14], [384, 1112, 32, 14], [368, 1120, 39, 10]], 6);
ellipsoid(378, 1122, 36, 21, 9, 15, 4);
capsuleChain([[446, 1090, -34, 14], [446, 1110, -21, 15], [450, 1125, -2, 13]], 6);
ellipsoid(449, 1129, 3, 20, 10, 19, 5);

// 4. Neck, Head & Classical Turned Profile
capsuleChain([[440, 495, 2, 25], [449, 464, 4, 22], [468, 438, 11, 25]], 11);
ellipsoid(476, 428, 10, 37, 45, 44, 11);
ellipsoid(489, 444, 26, 22, 26, 23, 9);
ellipsoid(497, 440, 42, 7, 10, 9, 4); // delicate nose bridge

// 5. Raised Graceful Arms Gathering Hair
capsuleChain([
  [380, 507, 4, 25],
  [332, 494, 12, 21],
  [298, 478, 16, 18],
  [334, 456, 19, 16],
  [382, 438, 17, 14],
  [416, 428, 14, 12]
], 8);
capsuleChain([
  [502, 505, 4, 24],
  [544, 474, 10, 20],
  [571, 444, 12, 17],
  [542, 412, 13, 15],
  [496, 384, 13, 13],
  [456, 362, 12, 11]
], 8);

// 6. Cascading Wavy Chestnut Hair Veil Behind Right Shoulder & Hip
capsuleChain([
  [468, 412, -12, 42],
  [428, 446, -24, 38],
  [372, 512, -26, 35],
  [356, 594, -22, 33],
  [352, 682, -16, 29],
  [356, 764, -10, 24],
  [364, 828, -4, 16]
], 14);
capsuleChain([
  [486, 422, -20, 34],
  [478, 496, -34, 30],
  [452, 578, -36, 28],
  [408, 666, -32, 25]
], 14);

// --- Marching Cubes Iso-Surface Extraction (iso = 0) ---
const vertMap = new Map();
const verts = [];
const tris = [];

const edgeVerts = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7]
];
const cornerOff = [
  [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
  [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]
];

function getEdgeVertex(i, j, l, e, vals) {
  const [a, b] = edgeVerts[e];
  const ca = cornerOff[a], cb = cornerOff[b];
  const ax = i + ca[0], ay = j + ca[1], az = l + ca[2];
  const bx = i + cb[0], by = j + cb[1], bz = l + cb[2];
  const key = ax < bx || (ax === bx && (ay < by || (ay === by && az < bz)))
    ? `${ax},${ay},${az}|${bx},${by},${bz}`
    : `${bx},${by},${bz}|${ax},${ay},${az}`;
  let idx = vertMap.get(key);
  if (idx !== undefined) return idx;
  const va = vals[a], vb = vals[b];
  const t = Math.abs(vb - va) > 1e-6 ? -va / (vb - va) : 0.5;
  idx = verts.length / 3;
  verts.push(
    X0 + (ax + (bx - ax) * t) * STEP,
    Y0 + (ay + (by - ay) * t) * STEP,
    Z0 + (az + (bz - az) * t) * STEP
  );
  vertMap.set(key, idx);
  return idx;
}

const cubeVals = new Float32Array(8);
const eList = new Int32Array(12);
for (let l = 0; l < NZ - 1; l++) {
  for (let j = 0; j < NY - 1; j++) {
    for (let i = 0; i < NX - 1; i++) {
      let bits = 0;
      for (let c = 0; c < 8; c++) {
        const o = cornerOff[c];
        const v = field[(l + o[2]) * PLANE + (j + o[1]) * NX + (i + o[0])];
        cubeVals[c] = v;
        if (v > 0) bits |= 1 << c;
      }
      const edges = edgeTable[bits];
      if (!edges) continue;
      for (let e = 0; e < 12; e++) {
        if (edges & (1 << e)) eList[e] = getEdgeVertex(i, j, l, e, cubeVals);
      }
      const row = bits * 16;
      for (let k = 0; triTable[row + k] !== -1; k += 3) {
        tris.push(eList[triTable[row + k]], eList[triTable[row + k + 2]], eList[triTable[row + k + 1]]);
      }
    }
  }
}

// Taubin volume-preserving Laplacian smoothing (4 passes: lambda=+0.45, mu=-0.47)
const vCount = verts.length / 3;
const pos = new Float32Array(verts);
const acc = new Float32Array(verts.length);
const deg = new Uint16Array(vCount);
for (let t = 0; t < tris.length; t += 3) {
  const a = tris[t], b = tris[t + 1], c = tris[t + 2];
  deg[a] += 2; deg[b] += 2; deg[c] += 2;
}
function smoothStep(factor) {
  acc.fill(0);
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t], b = tris[t + 1], c = tris[t + 2];
    for (let d = 0; d < 3; d++) {
      const pa = pos[a * 3 + d], pb = pos[b * 3 + d], pc = pos[c * 3 + d];
      acc[a * 3 + d] += pb + pc;
      acc[b * 3 + d] += pa + pc;
      acc[c * 3 + d] += pa + pb;
    }
  }
  for (let i = 0; i < vCount; i++) {
    if (!deg[i]) continue;
    for (let d = 0; d < 3; d++) {
      const avg = acc[i * 3 + d] / deg[i];
      pos[i * 3 + d] += (avg - pos[i * 3 + d]) * factor;
    }
  }
}
for (let pass = 0; pass < 4; pass++) {
  smoothStep(0.42);
  smoothStep(-0.44);
}

// Pack compact binary: [u32 vCount, u32 tCount, i16[vCount*3] quantized, u32[tCount*3]]
const qPos = new Int16Array(vCount * 3);
for (let i = 0; i < vCount; i++) {
  qPos[i * 3] = Math.round((pos[i * 3] - 445) * 32);
  qPos[i * 3 + 1] = Math.round((pos[i * 3 + 1] - 740) * 32);
  qPos[i * 3 + 2] = Math.round(pos[i * 3 + 2] * 32);
}
const header = new Uint32Array([vCount, tris.length / 3]);
const idxBuf = new Uint32Array(tris);
const out = Buffer.concat([Buffer.from(header.buffer), Buffer.from(qPos.buffer), Buffer.from(idxBuf.buffer)]);
writeFileSync('immersion/venus.bin', out);
console.log(`immersion/venus.bin · ${vCount} verts, ${tris.length / 3} tris, ${(out.length / 1024).toFixed(1)} KiB`);
