// 360° 22-Actor Ensemble Scene Assembler for birth-of-venus-gemini4carbon.
import * as T from 'three';
import { unpackBytes, createSkyDome } from '../immersion/art.js';
import { createOcean } from '../immersion/sea.js';
import { buildGiantScallop, buildClassicalCoast } from '../immersion/coast.js';
import { buildAtmosphere } from '../immersion/air.js';
import { unpack } from './rig.js';
import { poses } from './poses.js';
import { createActor } from './atelier.js';
import { buildMarineCompanions, buildAerialClouds } from './sea-life.js';

export function buildEnsembleScene(renderer, { dawnImg, westImg, photoImg }) {
  const scene = new T.Scene();

  scene.add(new T.HemisphereLight(0xcdd9f4, 0x3b6c73, 0.96));
  const sun = new T.DirectionalLight(0xfff1dc, 1.48);
  sun.position.set(-22, 16, -40);
  scene.add(sun);
  const fill = new T.DirectionalLight(0xeee0ec, 0.62);
  fill.position.set(16, 12, 26);
  scene.add(fill);

  const sky = createSkyDome(dawnImg, westImg);
  scene.add(sky.mesh);

  const sea = createOcean(renderer);
  scene.add(sea.mesh);

  const scallop = buildGiantScallop();
  scene.add(scallop);

  const coast = buildClassicalCoast(photoImg);
  scene.add(coast.root);

  const air = buildAtmosphere(photoImg, { withPuttiFrieze: false });
  scene.add(air.root);

  const clouds = buildAerialClouds();
  scene.add(clouds.root);

  const modelJson = new TextDecoder().decode(unpackBytes('figure'));
  const bases = unpack(modelJson);
  const aoBytes = unpackBytes('ao');

  const actors = [];
  let cursor = 0;
  for (const p of poses) {
    const base = bases[p.type];
    const count = p.star ? base.ccTopo.totalV : base.n;
    const slice = aoBytes.subarray(cursor, cursor + count);
    cursor += count;
    const a = createActor(base, p, slice);
    scene.add(a.group);
    actors.push(a);
  }

  const marine = buildMarineCompanions();
  scene.add(marine.root);

  // Live 3D Skeleton Overlay Group
  const skelGrp = new T.Group();
  skelGrp.visible = false;
  scene.add(skelGrp);

  const CHAINS = [
    ['root', 'spine05'], ['spine05', 'spine03'], ['spine03', 'spine01'], ['spine01', 'neck01'], ['neck01', 'head'],
    ['spine01', 'shoulder01.L'], ['shoulder01.L', 'upperarm01.L'], ['upperarm01.L', 'lowerarm01.L'], ['lowerarm01.L', 'wrist.L'],
    ['spine01', 'shoulder01.R'], ['shoulder01.R', 'upperarm01.R'], ['upperarm01.R', 'lowerarm01.R'], ['lowerarm01.R', 'wrist.R'],
    ['root', 'upperleg01.L'], ['upperleg01.L', 'lowerleg01.L'], ['lowerleg01.L', 'foot.L'],
    ['root', 'upperleg01.R'], ['upperleg01.R', 'lowerleg01.R'], ['lowerleg01.R', 'foot.R']
  ];
  const DOTS = [
    'head', 'neck01', 'spine01', 'spine03', 'root',
    'shoulder01.L', 'upperarm01.L', 'lowerarm01.L', 'wrist.L',
    'shoulder01.R', 'upperarm01.R', 'lowerarm01.R', 'wrist.R',
    'upperleg01.L', 'lowerleg01.L', 'foot.L',
    'upperleg01.R', 'lowerleg01.R'
  ];

  const skelLines = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0x164c44, depthTest: false, transparent: true, opacity: 0.92 })
  );
  skelLines.renderOrder = 999;
  skelGrp.add(skelLines);

  const dotGeo = new T.SphereGeometry(0.032, 10, 8);
  const dotMat = new T.MeshBasicMaterial({ color: 0xf7d57e, depthTest: false });
  const dots = DOTS.map(() => {
    const m = new T.Mesh(dotGeo, dotMat);
    m.renderOrder = 1000;
    skelGrp.add(m);
    return m;
  });

  function updateSkeleton(actorIdx, show) {
    skelGrp.visible = Boolean(show);
    if (!show) return;
    const a = actors[actorIdx];
    if (!a) return;
    a.group.updateMatrixWorld(true);
    const j = a.rig.joints;
    const pts = [];
    for (const [b0, b1] of CHAINS) {
      if (j[b0] && j[b1]) pts.push(a.root.localToWorld(j[b0].start.clone()), a.root.localToWorld(j[b1].start.clone()));
    }
    pts.push(a.root.localToWorld(j.head.start.clone()), a.root.localToWorld(j.head.end.clone()));
    skelLines.geometry.dispose();
    skelLines.geometry = new T.BufferGeometry().setFromPoints(pts);
    DOTS.forEach((bn, i) => {
      if (j[bn]) dots[i].position.copy(a.root.localToWorld(j[bn].start.clone()));
    });
  }

  let soloIdx = null;
  function setSolo(idx) {
    soloIdx = idx;
    actors.forEach((a, i) => { a.group.visible = idx == null || i === idx; });
    marine.root.visible = idx == null || idx === 7 || idx === 8;
    clouds.root.visible = idx == null || actors[idx]?.pose.sky;
    scallop.visible = idx == null || idx === 0;
  }

  const restY = actors.map(a => a.group.position.y);

  return {
    scene,
    sea,
    actors,
    marine,
    setSolo,
    getSolo: () => soloIdx,
    updateSkeleton,
    update(t, camera, mirrorOn) {
      sea.uniforms.uTime.value = t;
      coast.update(t);
      air.update(t);
      clouds.update(t);

      const bob = Math.sin(t * 1.08) * 0.025;
      scallop.position.y = 0.04 + bob;
      actors.forEach((a, i) => {
        if (i === 0) a.group.position.y = restY[0] + bob;
        else if (a.pose.sky) a.group.position.y = restY[i] + Math.sin(t * 0.85 + i * 0.9) * 0.065;
        else a.group.position.y = restY[i] + Math.sin(t * 1.05 + i * 0.7) * 0.028;
      });

      marine.update(t, actors[7]);
      sea.captureMirror(scene, camera, mirrorOn);
    }
  };
}
