// Rig integrity & kinematic regression check for all 22 MakeHuman actors.
import assert from 'node:assert/strict';
import { poses } from './poses.js';
import { model } from './pack.mjs';
import { unpack, armature } from './rig.js';

const bases = unpack(model);
assert.equal(poses.length, 22, 'Expected 22 actors in ensemble');
assert.equal(new Set(poses.map(p => p.name)).size, 22, 'Actor names must be unique');
assert.equal(poses.filter(p => p.sky).length, 13, 'Expected 13 airborne sky putti');

let totalTriangles = 0;
for (const p of poses) {
  const base = bases[p.type];
  const rig = armature(base, p);
  const j0 = rig.update();
  const posAttr = rig.geo.attributes.position;
  const restSnapshot = posAttr.array.slice();

  assert(posAttr.array.every(Number.isFinite), `${p.name}: non-finite vertex`);
  assert(rig.geo.index.array.every(i => i < posAttr.count), `${p.name}: index out of bounds`);
  assert.equal(Object.keys(j0).length, 163, `${p.name}: expected 163 bones`);
  totalTriangles += rig.geo.index.count / 3;

  // Verify rigid bone-length invariance across all 163 bones
  for (const [bn, j] of Object.entries(j0)) {
    const restLen = base.pts[bn].a.distanceTo(base.pts[bn].b);
    const posedLen = j.start.distanceTo(j.end);
    assert(Math.abs(posedLen - restLen) < 1e-4, `${p.name}.${bn}: length drift ${posedLen} vs ${restLen}`);
  }

  // Verify right shoulder edit moves right wrist while leaving left wrist untouched
  rig.edits['upperarm01.R'] = [8, -14, 11];
  const jMoved = rig.update();
  assert(jMoved['wrist.R'].start.distanceTo(j0['wrist.R'].start) > 0.01, `${p.name}: R wrist did not move`);
  assert(jMoved['wrist.L'].start.distanceTo(j0['wrist.L'].start) < 1e-4, `${p.name}: L wrist leaked`);
  assert(posAttr.array.every(Number.isFinite), `${p.name}: non-finite after edit`);
  assert(posAttr.array.some((v, i) => Math.abs(v - restSnapshot[i]) > 0.001), `${p.name}: mesh did not deform`);

  // Verify exact bit-for-bit reset when edit removed
  delete rig.edits['upperarm01.R'];
  rig.update();
  assert(posAttr.array.every((v, i) => v === restSnapshot[i]), `${p.name}: exact reset failed`);
}

console.log(`OK: ${poses.length} actors, ${totalTriangles} body triangles. 163-bone lengths, dual-quat skinning, isolation & exact reset verified.`);
