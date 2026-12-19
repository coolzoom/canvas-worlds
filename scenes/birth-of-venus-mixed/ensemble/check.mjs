// Automated skeletal rig verification for all 22 actors (MakeHuman 163 bones).
import assert from 'node:assert/strict';
import { poses } from './poses.js';
import { model } from './pack.mjs';
import { unpack, armature } from './rig.js';

const data = unpack(model);
assert.equal(poses.length, 22);
assert.equal(new Set(poses.map(p => p.name)).size, 22);
assert.equal(poses.filter(p => p.sky).length, 13);

let triangles = 0;
for (const p of poses) {
  const base = data[p.type];
  const r = armature(base, p);
  const j = r.update();
  const pos = r.geo.attributes.position;
  const restPose = pos.array.slice();
  assert(pos.array.every(Number.isFinite));
  assert(r.geo.index.array.every(i => i < pos.count));
  assert.equal(Object.keys(j).length, 163);
  triangles += r.geo.index.count / 3;
  for (const [k, v] of Object.entries(j)) {
    const bone = base.pts[k];
    const len = bone.a.distanceTo(bone.b);
    assert(Math.abs(v.start.distanceTo(v.end) - len) < 1e-5);
  }
  r.edits['upperarm01.R'] = [7, -13, 10];
  const moved = r.update();
  assert(moved['wrist.R'].start.distanceTo(j['wrist.R'].start) > 0.01);
  assert(moved['wrist.L'].start.distanceTo(j['wrist.L'].start) < 1e-5);
  assert(pos.array.every(Number.isFinite));
  assert(pos.array.some((x, i) => Math.abs(x - restPose[i]) > 0.001));
  delete r.edits['upperarm01.R'];
  r.update();
  assert(pos.array.every((x, i) => x === restPose[i]));
}
console.log(`OK: ${poses.length} actors, ${triangles} body triangles. Rig lengths, skinning, hierarchy and exact reset verified.`);
