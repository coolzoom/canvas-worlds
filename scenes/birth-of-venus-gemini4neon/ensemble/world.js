// Assembles the complete 360° 22-Actor Ensemble world:
// Reuses the dual-panorama dawn sky, Aegean ocean with planar mirror reflection,
// iridescent giant scallop shell, temple/galley/sea-gallery coast, and air life
// (with flat sky-putti layer disabled in favor of 13 real 3D airborne winged cherubs
// nestled inside soft 3D morning clouds).
import * as T from 'three';
import { decodeBase64, makeSky } from '../immersion/art.js';
import { makeSea } from '../immersion/sea.js';
import { makeScallopShell, makeCoastWorld } from '../immersion/coast.js';
import { makeAirLife } from '../immersion/air.js';
import { unpack } from './rig.js';
import { poses } from './poses.js';
import { createActor } from './atelier.js';
import { makeSeaLife, makeCloudBanks } from './sea-life.js';

export function createEnsembleWorld(renderer, { dawnImg, westImg, photoImg }) {
  const scene = new T.Scene();

  // Warm morning sun + lavender-blue sky hemisphere + soft warm frontal fill
  scene.add(new T.HemisphereLight(0xcdd9f4, 0x3b6c73, 0.96));
  const sun = new T.DirectionalLight(0xfff1dc, 1.48);
  sun.position.set(-24, 16, -40);
  scene.add(sun);
  const fill = new T.DirectionalLight(0xeee0ec, 0.62);
  fill.position.set(16, 12, 26);
  scene.add(fill);

  const sky = makeSky(dawnImg, westImg);
  scene.add(sky.mesh);

  const sea = makeSea(renderer);
  scene.add(sea.mesh);

  const shell = makeScallopShell();
  scene.add(shell);

  const coast = makeCoastWorld(photoImg);
  scene.add(coast.root);

  // Air life without flat painted putti (replaced by real 3D MakeHuman cherubs)
  const air = makeAirLife(photoImg, { showSkyPutti: false });
  scene.add(air.root);

  const clouds = makeCloudBanks();
  scene.add(clouds.root);

  // Unpack embedded MakeHuman model + 32-direction baked AO
  const rawModel = new TextDecoder().decode(decodeBase64('figure'));
  const bases = unpack(rawModel);
  const aoAll = decodeBase64('ao');

  const actors = [];
  let aoCursor = 0;
  for (const p of poses) {
    const base = bases[p.type];
    const vCount = p.star ? base.subdivPlan.outCount : base.n;
    const slice = aoAll.subarray(aoCursor, aoCursor + vCount);
    aoCursor += vCount;
    const actor = createActor(base, p, slice);
    scene.add(actor.group);
    actors.push(actor);
  }

  const seaLife = makeSeaLife();
  scene.add(seaLife.root);

  // Live 3D skeleton overlay for Pose Studio inspection
  const skelGroup = new T.Group();
  skelGroup.visible = false;
  scene.add(skelGroup);

  const BONE_CHAINS = [
    ['root', 'spine05'], ['spine05', 'spine03'], ['spine03', 'spine01'], ['spine01', 'neck01'], ['neck01', 'head'],
    ['spine01', 'shoulder01.L'], ['shoulder01.L', 'upperarm01.L'], ['upperarm01.L', 'lowerarm01.L'], ['lowerarm01.L', 'wrist.L'],
    ['spine01', 'shoulder01.R'], ['shoulder01.R', 'upperarm01.R'], ['upperarm01.R', 'lowerarm01.R'], ['lowerarm01.R', 'wrist.R'],
    ['root', 'upperleg01.L'], ['upperleg01.L', 'lowerleg01.L'], ['lowerleg01.L', 'foot.L'],
    ['root', 'upperleg01.R'], ['upperleg01.R', 'lowerleg01.R'], ['lowerleg01.R', 'foot.R']
  ];
  const lineMat = new T.LineBasicMaterial({ color: 0x164a42, depthTest: false, transparent: true, opacity: 0.92 });
  const dotMat = new T.MeshBasicMaterial({ color: 0xf6d47d, depthTest: false });
  const dotGeo = new T.SphereGeometry(0.032, 10, 8);
  const skelLine = new T.LineSegments(new T.BufferGeometry(), lineMat);
  skelLine.renderOrder = 999;
  const jointDots = [];
  for (let i = 0; i < 18; i++) {
    const m = new T.Mesh(dotGeo, dotMat);
    m.renderOrder = 1000;
    jointDots.push(m);
    skelGroup.add(m);
  }
  skelGroup.add(skelLine);

  const KEY_DOT_BONES = [
    'head', 'neck01', 'spine01', 'spine03', 'root',
    'shoulder01.L', 'upperarm01.L', 'lowerarm01.L', 'wrist.L',
    'shoulder01.R', 'upperarm01.R', 'lowerarm01.R', 'wrist.R',
    'upperleg01.L', 'lowerleg01.L', 'foot.L',
    'upperleg01.R', 'lowerleg01.R'
  ];

  function refreshSkeleton(actorIdx, visible) {
    skelGroup.visible = Boolean(visible);
    if (!visible) return;
    const actor = actors[actorIdx];
    if (!actor) return;
    actor.group.updateMatrixWorld(true);
    const j = actor.rig.joints;
    const pts = [];
    for (const [a, b] of BONE_CHAINS) {
      if (!j[a] || !j[b]) continue;
      pts.push(actor.root.localToWorld(j[a].start.clone()), actor.root.localToWorld(j[b].start.clone()));
    }
    // Add head top segment & foot ends
    pts.push(
      actor.root.localToWorld(j.head.start.clone()),
      actor.root.localToWorld(j.head.end.clone())
    );
    skelLine.geometry.dispose();
    skelLine.geometry = new T.BufferGeometry().setFromPoints(pts);

    KEY_DOT_BONES.forEach((bn, idx) => {
      if (j[bn] && jointDots[idx]) {
        jointDots[idx].position.copy(actor.root.localToWorld(j[bn].start.clone()));
      }
    });
  }

  let soloIndex = null;
  function setSolo(idx) {
    soloIndex = idx;
    actors.forEach((a, i) => {
      a.group.visible = idx == null || i === idx;
    });
    seaLife.root.visible = idx == null || idx === 7 || idx === 8;
    clouds.root.visible = idx == null || actors[idx]?.pose.sky;
    shell.visible = idx == null || idx === 0;
  }

  const baseY = actors.map(a => a.group.position.y);

  return {
    scene,
    sea,
    actors,
    seaLife,
    setSolo,
    refreshSkeleton,
    getSolo: () => soloIndex,
    update(t, camera, mirrorEnabled) {
      sea.uniforms.uTime.value = t;
      coast.update(t);
      air.update(t);
      clouds.update(t);

      // Subtle living motion: gentle shell buoyancy and aerial cherub hover
      const bob = Math.sin(t * 1.08) * 0.025;
      shell.position.y = 0.04 + bob;
      actors.forEach((a, i) => {
        if (i === 0) {
          a.group.position.y = baseY[0] + bob;
        } else if (a.pose.sky) {
          a.group.position.y = baseY[i] + Math.sin(t * 0.85 + i * 0.9) * 0.065;
        } else {
          a.group.position.y = baseY[i] + Math.sin(t * 1.05 + i * 0.7) * 0.028;
        }
      });

      seaLife.update(t, actors[7]);
      sea.renderMirror(scene, camera, mirrorEnabled);
    }
  };
}
