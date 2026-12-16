// Checks the traced data, the rig and the fit to the painting. Exits non-zero on failure.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {model} from './pack.mjs';
import {unpack, solve, skin} from './rig.js';
import {stage, CAMERA, SPECS} from './poses.js';
import {JOINTS} from './editor.js';
import {layers, venus} from '../src/contours.js';
import {polygons} from '../src/raster.js';

const figures = JSON.parse(readFileSync('src/figures.json', 'utf8'));
const actors = figures.actors;
assert.equal(actors.length, 22, '22 figures');
assert.equal(new Set(actors.map(a => a.name)).size, 22, 'unique names');
assert.equal(actors.filter(a => a.layer >= 1 && a.layer <= 3).length, 13, '13 putti in the sky');
assert.equal(actors.filter(a => a.type === 'A').length, 15, '15 putti in all');
for (const a of actors) {
  assert.ok(SPECS[a.id], 'spec for ' + a.id);
  for (const [k, [u, v]] of Object.entries(a.joints)) assert.ok(Number.isFinite(u) && Number.isFinite(v) && u > -50 && u < 1050 && v > -50 && v < 1700, a.id + ' ' + k);
}
assert.equal(layers.length, 8, 'eight traced layers plus the sky');
for (const l of layers) assert.ok(polygons(l.path).length > 0, l.name);
assert.ok(polygons(venus).reduce((n, p) => n + p.length, 0) > 200, 'Venus outline');

const bases = unpack(model), MAP = {neck: 'neck01', lsho: 'upperarm01.L', rsho: 'upperarm01.R', lelb: 'lowerarm01.L', relb: 'lowerarm01.R',
  lwri: 'wrist.L', rwri: 'wrist.R', lhip: 'upperleg01.L', rhip: 'upperleg01.R', lkne: 'lowerleg01.L', rkne: 'lowerleg01.R', lank: 'foot.L', rank: 'foot.R'};
let triangles = 0, total = 0, joints = 0;
const rows = [];
for (const a of actors) {
  const base = bases[a.type], st = stage(base, a), edits = {}, pose = solve(base, st.goal, edits);
  const out = skin(base, pose, new Float32Array(base.n * 3)), rest = out.slice();
  assert.ok(out.every(Number.isFinite), a.id + ' finite skin');
  assert.ok(base.index.every(i => i < base.n), a.id + ' index');
  triangles += base.index.length / 3;
  // Rigid bones: every posed bone keeps its rest offset from its parent.
  for (const [i, b] of base.bones.entries()) if (b.parent >= 0) {
    const restLen = b.head.distanceTo(base.bones[b.parent].head), posed = pose.H[i].distanceTo(pose.H[b.parent]);
    assert.ok(Math.abs(restLen - posed) < 1e-5, a.id + ' bone ' + b.name);
  }
  // An edit at the right shoulder moves the right wrist only, and clearing it restores the pose exactly.
  edits['upperarm01.R'] = [12, -15, 10];
  const moved = solve(base, st.goal, edits);
  assert.ok(moved.H[base.id['wrist.R']].distanceTo(pose.H[base.id['wrist.R']]) > .01, a.id + ' edit moves the arm');
  assert.ok(moved.H[base.id['wrist.L']].distanceTo(pose.H[base.id['wrist.L']]) < 1e-9, a.id + ' edit stays local');
  skin(base, moved, out);
  assert.ok(out.some((x, i) => Math.abs(x - rest[i]) > 1e-3), a.id + ' skin follows the edit');
  delete edits['upperarm01.R'];
  skin(base, solve(base, st.goal, edits), out);
  assert.ok(out.every((x, i) => x === rest[i]), a.id + ' exact reset');
  // Fit: project the solved joints through the painter's camera and compare with the traced points.
  let sum = 0, n = 0;
  for (const [k, b] of Object.entries(MAP)) {
    if (!a.joints[k]) continue;
    const w = pose.H[base.id[b]].clone().multiplyScalar(st.scale).add(st.root), d = CAMERA.z - w.z;
    sum += Math.hypot(CAMERA.u0 + CAMERA.f * (w.x - CAMERA.x) / d - a.joints[k][0], CAMERA.v0 - CAMERA.f * (w.y - CAMERA.y) / d - a.joints[k][1]);
    n++;
  }
  total += sum; joints += n;
  rows.push(a.id.padEnd(9) + (sum / n).toFixed(1).padStart(6));
  assert.ok(sum / n < 45, a.id + ' fits the painting (' + (sum / n).toFixed(1) + ' units)');
}
assert.ok(total / joints < 25, 'mean fit ' + (total / joints).toFixed(1));

const example = JSON.parse(readFileSync('notes/pose-example.json', 'utf8'));
assert.equal(example.version, 1);
assert.deepEqual(example.actors.map(a => a.name), actors.map(a => a.name), 'example names');
for (const {angles} of example.actors) for (const [k, v] of Object.entries(angles)) assert.ok(JOINTS[k] && v.every(x => Math.abs(x) <= JOINTS[k][1]), 'example ' + k);

console.log('Mean distance between traced and fitted joints, in image units (1000 = canvas width):');
for (let i = 0; i < rows.length; i += 4) console.log('  ' + rows.slice(i, i + 4).join('   '));
console.log('OK: 22 figures, ' + triangles + ' body triangles before subdivision, mean fit ' + (total / joints).toFixed(1) + ' units. Rig lengths, local edits, exact reset and pose file verified.');
