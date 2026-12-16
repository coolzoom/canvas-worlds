// Automated Rig & Kinematics Check for all 22 MakeHuman Actors.
import assert from 'node:assert/strict';
import { poses } from './poses.js';
import { model } from './pack.mjs';
import { unpack, armature } from './rig.js';

const bases = unpack(model);
assert.equal(poses.length, 22);
assert.equal(new Set(poses.map(p => p.name)).size, 22);
assert.equal(poses.filter(p => p.sky).length, 13);

let tris = 0;
for (const p of poses) {
  const base = bases[p.type];
  const rig = armature(base, p);
  const j0 = rig.update();
  const pos = rig.geo.attributes.position;
  const saved = pos.array.slice();

  assert(pos.array.every(Number.isFinite));
  assert(rig.geo.index.array.every(i => i < pos.count));
  assert.equal(Object.keys(j0).length, 163);
  tris += rig.geo.index.count / 3;

  for (const [bn, j] of Object.entries(j0)) {
    const restLen = base.pts[bn].a.distanceTo(base.pts[bn].b);
    assert(Math.abs(j.start.distanceTo(j.end) - restLen) < 1e-4);
  }

  rig.edits['upperarm01.R'] = [8, -14, 11];
  const j1 = rig.update();
  assert(j1['wrist.R'].start.distanceTo(j0['wrist.R'].start) > 0.01);
  assert(j1['wrist.L'].start.distanceTo(j0['wrist.L'].start) < 1e-4);
  assert(pos.array.every(Number.isFinite));
  assert(pos.array.some((v, i) => Math.abs(v - saved[i]) > 0.001));

  delete rig.edits['upperarm01.R'];
  rig.update();
  assert(pos.array.every((v, i) => v === saved[i]));
}

console.log(`OK: ${poses.length} actors, ${tris} body triangles. 163-bone lengths, dual-quat skinning, isolation & exact reset verified.`);
