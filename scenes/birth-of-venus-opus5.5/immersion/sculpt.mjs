// Builds immersion/venus.bin: a closed sculpture of Venus in the painting's 1000-unit space.
// Anatomical solids give the depth. The traced outline from contours.js trims them, so seen
// head-on the sculpture covers exactly the painted figure and the photograph registers on it.
import {triTable, edgeTable} from 'three/addons/objects/MarchingCubes.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {venus as outline} from '../src/contours.js';
import {polygons, fill, edt} from '../src/raster.js';

const figures = JSON.parse(readFileSync('src/figures.json', 'utf8'));
const J = Object.fromEntries(Object.entries(figures.actors.find(a => a.id === 'venus').joints));
const X0 = 250, Y0 = 325, Z0 = -110, STEP = 2.2, NX = 162, NY = 377, NZ = 101, P = NX * NY;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Signed distance to the painted outline in the picture plane, positive inside.
const sx = NX * 2, sy = NY * 2, half = STEP / 2, polys = polygons(outline);
const inside = fill(polys, sx, sy, X0, Y0, half);
const din = edt(k => !inside[k], sx, sy, half), dout = edt(k => inside[k], sx, sy, half);
const signed = new Float32Array(sx * sy);
for (let k = 0; k < signed.length; k++) signed[k] = inside[k] ? din[k] - half / 2 : -dout[k] + half / 2;
const sil = (x, y) => {
  const u = clamp((x - X0) / half, 0, sx - 1.001), v = clamp((y - Y0) / half, 0, sy - 1.001);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * sx + i;
  return (signed[k] * (1 - fu) + signed[k + 1] * fu) * (1 - fv) + (signed[k + sx] * (1 - fu) + signed[k + sx + 1] * fu) * fv;
};
const solid = (x, y) => inside[clamp(Math.round((y - Y0) / half), 0, sy - 1) * sx + clamp(Math.round((x - X0) / half), 0, sx - 1)];
const table = (rows, y) => {
  let i = 1;
  while (i < rows.length - 1 && rows[i][0] < y) i++;
  const [ya, ...a] = rows[i - 1], [yb, ...b] = rows[i], t = clamp((y - ya) / (yb - ya), 0, 1), u = t * t * (3 - 2 * t);
  return a.map((v, n) => v + (b[n] - v) * u);
};

const field = new Float32Array(P * NZ).fill(1e3);
function smin(a, b, k) { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); }
function paint(box, k, sdf) {
  const [x0, y0, z0, x1, y1, z1] = box;
  const i0 = clamp(Math.floor((x0 - k - X0) / STEP), 0, NX - 1), i1 = clamp(Math.ceil((x1 + k - X0) / STEP), 0, NX - 1);
  const j0 = clamp(Math.floor((y0 - k - Y0) / STEP), 0, NY - 1), j1 = clamp(Math.ceil((y1 + k - Y0) / STEP), 0, NY - 1);
  const l0 = clamp(Math.floor((z0 - k - Z0) / STEP), 0, NZ - 1), l1 = clamp(Math.ceil((z1 + k - Z0) / STEP), 0, NZ - 1);
  for (let l = l0; l <= l1; l++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const id = l * P + j * NX + i;
    field[id] = smin(field[id], sdf(X0 + i * STEP, Y0 + j * STEP, Z0 + l * STEP), k);
  }
}
// Ellipsoid with radii (a, b, c), turned by angle (degrees) in the picture plane.
function ellipsoid([x, y, z], [a, b, c], angle = 0, k = 8) {
  const cs = Math.cos(angle * Math.PI / 180), sn = Math.sin(angle * Math.PI / 180), r = Math.max(a, b, c);
  paint([x - r, y - r, z - c, x + r, y + r, z + c], k, (px, py, pz) => {
    const u = (px - x) * cs + (py - y) * sn, v = -(px - x) * sn + (py - y) * cs, w = pz - z;
    const q = Math.hypot(u / a, v / b, w / c);
    return (q - 1) * Math.min(a, b, c);
  });
}
// Tapered limb between two joints. Depth radii are a fraction of the width.
function limb(A, B, ra, rb, depth = 1, k = 6) {
  const [ax, ay, az] = A, [bx, by, bz] = B, r = Math.max(ra, rb);
  paint([Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.min(az, bz) - r * depth, Math.max(ax, bx) + r, Math.max(ay, by) + r, Math.max(az, bz) + r * depth], k,
    (px, py, pz) => {
      const vx = bx - ax, vy = by - ay, vz = (bz - az) / depth, L = vx * vx + vy * vy + vz * vz;
      const wx = px - ax, wy = py - ay, wz = (pz - az) / depth;
      const t = clamp((wx * vx + wy * vy + wz * vz) / L, 0, 1);
      return Math.hypot(wx - t * vx, wy - t * vy, wz - t * vz) - (ra + (rb - ra) * t);
    });
}
// Width of a limb read from the outline: the distance from its axis to the nearest painted edge.
const width = (A, B, t, fallback) => {
  const w = sil(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t);
  return clamp(w > 0 ? w : fallback, fallback * .7, fallback * 1.25);
};
const at = (name, z) => [...J[name], z];

// Torso: a loft of elliptical sections. Each row takes its width from the painted outline, kept
// inside anatomical bounds where hair or a raised arm joins the silhouette, and its depth from a
// side profile: chest, waist, the hollow of the back and the buttocks.
const LEFT = [[488, 381], [530, 366], [560, 356], [610, 373], [680, 371], [730, 375], [780, 389], [805, 402]];
const RIGHT = [[488, 516], [530, 511], [560, 506], [610, 497], [650, 506], [690, 531], [722, 540], [760, 536], [805, 518]];
const SIDE = [[480, 10, -30], [500, 24, -38], [530, 36, -44], [565, 40, -45], [605, 35, -40], [640, 30, -33], [680, 33, -36],
  [720, 34, -46], [755, 30, -52], [790, 22, -40], [810, 12, -26]];
const rows = [], TOP = 482, BOTTOM = 792;
for (let j = 0; j < NY; j++) {
  const y = Y0 + j * STEP;
  if (y < TOP || y > BOTTOM) { rows.push(null); continue; }
  const [lo] = table(LEFT, y), [hi] = table(RIGHT, y), mid = (lo + hi) / 2;
  let a = mid, b = mid;
  while (a > lo && solid(a - .5, y)) a -= .5;
  while (b < hi && solid(b + .5, y)) b += .5;
  const [front, back] = table(SIDE, y);
  rows.push({y, x: (a + b) / 2, w: Math.max(8, (b - a) / 2 * .96), z: (front + back) / 2, d: (front - back) / 2});
}
// Smooth the sections along the body so brush-scale wiggles in the outline do not become ridges.
const live = rows.map((r, j) => r && j).filter(j => j !== null);
const soft = live.map(j => {
  let x = 0, w = 0, n = 0;
  for (let q = -6; q <= 6; q++) { const r = rows[j + q]; if (r) { const g = Math.exp(-q * q / 18); x += r.x * g; w += r.w * g; n += g; } }
  return {...rows[j], x: x / n, w: w / n};
});
live.forEach((j, n) => {
  const r = soft[n], t = Math.min(1, (r.y - TOP) / 24, (BOTTOM - r.y) / 30), e = Math.sqrt(Math.max(0, t));
  rows[j] = {...r, w: r.w * (.6 + .4 * e), d: r.d * (.62 + .38 * e)};
});
paint([350, TOP, -60, 545, BOTTOM, 45], 10, (x, y, z) => {
  const f = clamp((y - Y0) / STEP, 0, NY - 1.001), j = Math.floor(f), u = f - j, a = rows[j], b = rows[j + 1] || a;
  if (!a || !b) return 1e3;
  const cx = a.x + (b.x - a.x) * u, w = a.w + (b.w - a.w) * u, cz = a.z + (b.z - a.z) * u, d = a.d + (b.d - a.d) * u;
  return (Math.hypot((x - cx) / w, (z - cz) / d) - 1) * Math.min(w, d);
});
ellipsoid([381, 561, 30], [23, 22, 17], 0, 8);
ellipsoid([469, 564, 31], [24, 22, 17], 0, 8);
ellipsoid([437, 672, 18], [36, 42, 16], 0, 12);
ellipsoid([418, 756, -34], [34, 40, 27], 0, 14);
ellipsoid([494, 762, -32], [36, 40, 27], 0, 14);
// Neck and head. The face turns down and to her left.
limb([451, 500, -6], [466, 462, 4], 20, 17, 1, 8);
ellipsoid([477, 426, 0], [33, 40, 37], -26, 8);
ellipsoid([493, 458, 16], [25, 29, 23], -30, 8);
ellipsoid([508, 456, 38], [5, 9, 7], -30, 3);
// Arms raised behind the head. The right hand is hidden in the hair, the left rests on the crown.
const relb = at('relb', -40), rwri = at('rwri', -44), lelb = at('lelb', -38), lwri = at('lwri', -26);
limb([452, 497, -8], at('rsho', -12), 21, 21, .9, 10);
limb([452, 497, -8], at('lsho', -12), 21, 21, .9, 10);
limb(at('rsho', -12), relb, width(J.rsho, J.relb, .3, 20) * .95, width(J.rsho, J.relb, .8, 15) * .95, .95, 8);
limb(relb, rwri, width(J.relb, J.rwri, .2, 14) * .95, width(J.relb, J.rwri, .85, 10) * .95, .9, 5);
limb(rwri, [426, 444, -40], 10, 8, .7, 4);
limb(at('lsho', -12), lelb, width(J.lsho, J.lelb, .3, 21) * .95, width(J.lsho, J.lelb, .8, 15) * .95, .95, 8);
limb(lelb, lwri, width(J.lelb, J.lwri, .2, 14) * .95, width(J.lelb, J.lwri, .85, 10) * .95, .9, 5);
limb(lwri, [452, 355, -14], 11, 8, .7, 4);
// Contrapposto: the right leg carries the weight, the left knee comes forward.
const rhip = [404, 742, -4], rkne = at('rkne', 6), rank = at('rank', -8), lhip = [503, 750, 0], lkne = at('lkne', 26), lank = at('lank', 4);
limb(rhip, rkne, 35, 22, .88, 12); // the hair joins this thigh in the outline, so its width is set by hand
limb(rkne, rank, width(J.rkne, J.rank, .15, 22) * .95, width(J.rkne, J.rank, .9, 11) * .95, .95, 6);
ellipsoid([413, 1000, -16], [14, 46, 19], 12, 10);
limb(lhip, lkne, width(J.lhip, J.lkne, .35, 38) * .95, width(J.lhip, J.lkne, .85, 23) * .95, .85, 12);
limb(lkne, lank, width(J.lkne, J.lank, .15, 22) * .95, width(J.lkne, J.lank, .9, 11) * .95, .95, 6);
ellipsoid([472, 994, -2], [14, 46, 19], 10, 10);
// The feet point toward the viewer, so they are long in depth and short in the picture.
limb(rank, [370, 1112, 22], 12, 11, .65, 5);
limb([370, 1112, 22], [350, 1122, 52], 11, 8, .55, 4);
limb(lank, [451, 1118, 34], 12, 11, .65, 5);
limb([451, 1118, 34], [450, 1135, 70], 11, 8, .55, 4);

// Trim to the painted outline with a softened edge, then march the zero level.
for (let l = 0; l < NZ; l++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
  const id = l * P + j * NX + i, s = -sil(X0 + i * STEP, Y0 + j * STEP) + .6, d = field[id];
  const h = clamp(.5 - .5 * (s - d) / 3, 0, 1);
  field[id] = s + (d - s) * h + 3 * h * (1 - h);
}
const shifts = [0, 1, NX + 1, NX, P, P + 1, P + NX + 1, P + NX];
const ends = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
const vertices = [], triangles = [], cache = new Map(), slot = new Int32Array(12);
function vertex(a, b) {
  if (a > b) [a, b] = [b, a];
  const key = a * 3 + (b - a === 1 ? 0 : b - a === NX ? 1 : 2);
  if (cache.has(key)) return cache.get(key);
  const t = field[a] / (field[a] - field[b]), i = a % NX, j = Math.floor(a / NX) % NY, l = Math.floor(a / P);
  const id = vertices.length / 3;
  vertices.push(X0 + STEP * (i + (b - a === 1 ? t : 0)), Y0 + STEP * (j + (b - a === NX ? t : 0)), Z0 + STEP * (l + (b - a === P ? t : 0)));
  cache.set(key, id);
  return id;
}
for (let l = 0; l < NZ - 1; l++) for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
  const p = i + j * NX + l * P;
  let config = 0;
  for (let u = 0; u < 8; u++) if (field[p + shifts[u]] < 0) config |= 1 << u;
  const bits = edgeTable[config];
  if (!bits) continue;
  for (let u = 0; u < 12; u++) if (bits & (1 << u)) slot[u] = vertex(p + shifts[ends[u][0]], p + shifts[ends[u][1]]);
  for (let q = config * 16; triTable[q] !== -1; q += 3) triangles.push(slot[triTable[q]], slot[triTable[q + 1]], slot[triTable[q + 2]]);
}
// Taubin smoothing removes the lattice steps without shrinking the forms.
const pos = new Float32Array(vertices), sum = new Float32Array(pos.length), count = new Float32Array(pos.length / 3);
for (const v of triangles) count[v] += 2;
for (let pass = 0; pass < 12; pass++) {
  sum.fill(0);
  for (let n = 0; n < triangles.length; n += 3) for (let q = 0; q < 3; q++) {
    const a = triangles[n + q] * 3, b = triangles[n + (q + 1) % 3] * 3, c = triangles[n + (q + 2) % 3] * 3;
    for (let e = 0; e < 3; e++) sum[a + e] += pos[b + e] + pos[c + e];
  }
  const f = pass % 2 ? -.53 : .5;
  for (let i = 0; i < pos.length; i++) pos[i] += (sum[i] / count[Math.floor(i / 3)] - pos[i]) * f;
}
const buf = Buffer.alloc(8 + pos.length * 2 + triangles.length * 4);
buf.writeUInt32LE(pos.length / 3, 0);
buf.writeUInt32LE(triangles.length / 3, 4);
pos.forEach((v, i) => buf.writeInt16LE(Math.round(v * 16), 8 + i * 2));
triangles.forEach((v, i) => buf.writeUInt32LE(v, 8 + pos.length * 2 + i * 4));
writeFileSync('immersion/venus.bin', buf);
console.log('venus.bin', pos.length / 3, 'vertices,', triangles.length / 3, 'triangles');
