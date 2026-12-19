// Solo 360° Seascape Assembler (Helium Edition — upgraded MakeHuman Venus!)
// Reuses the finely sculpted Catmull-Clark subdivided MakeHuman Venus (downcast eyelashes,
// pearl hairpins, flowing wavy Titian-chestnut tresses, Bouguereau SSS skin + 32-dir baked AO)
// atop the solid double-walled scallop shell inside the seamless dawn oil-painting sky dome.
import * as T from 'three';
import { decodeBase64, makeSky, bakeEnvironment, SUN_DIR } from './art.js';
import { makeSea } from './sea.js';
import { makeScallopShell, makeCoastWorld } from './coast.js';
import { makeAirLife } from './air.js';
import { unpack } from '../ensemble/rig.js';
import { poses } from '../ensemble/poses.js';
import { actor } from '../ensemble/atelier.js';

export function createSoloWorld(renderer, { dawnImg, westImg, photoImg }) {
  const scene = new T.Scene();
  scene.environment = bakeEnvironment(renderer, dawnImg, westImg);
  scene.fog = new T.Fog(0xeed4b8, 24, 165);

  scene.add(new T.HemisphereLight(0xf3e8ff, 0x7ca2a0, 0.92));
  const sun = new T.DirectionalLight(0xffe9c8, 1.85);
  sun.position.copy(SUN_DIR).multiplyScalar(55);
  scene.add(sun);
  const fill = new T.DirectionalLight(0xffe5d0, 0.65);
  fill.position.set(18, 12, 26);
  scene.add(fill);

  const sky = makeSky(dawnImg, westImg);
  scene.add(sky.mesh);

  const sea = makeSea(renderer);
  scene.add(sea.mesh);

  const shell = makeScallopShell();
  shell.position.y = 0.03;
  scene.add(shell);

  const coast = makeCoastWorld(photoImg);
  scene.add(coast.root);

  // Pure seamless 360° sky dome with doves & rose petals (NO floating rectangular painting crop!)
  const air = makeAirLife(photoImg, { showSkyPutti: false });
  scene.add(air.root);

  // Hero sculpted MakeHuman Venus with 1-level Catmull-Clark subdivision & baked 32-dir AO
  const figStr = document.getElementById('figure').textContent.trim();
  const bases = unpack(figStr);
  const aoBytes = decodeBase64('ao');
  const venusPose = poses[0];
  const venus = actor(bases[venusPose.type], venusPose);
  const n = venus.rig.geo.attributes.position.count;
  const vis = new Float32Array(n);
  for (let i = 0; i < n; i++) vis[i] = i < aoBytes.length ? aoBytes[i] / 255 : 1;
  venus.rig.geo.setAttribute('visibility', new T.BufferAttribute(vis, 1));
  shell.add(venus.group);

  return {
    scene,
    sea,
    update(t, camera, mirrorEnabled) {
      sea.uniforms.uTime.value = t;
      coast.update(t);
      air.update(t);
      const bob = Math.sin(t * 1.08) * 0.026;
      const sway = Math.sin(t * 0.72) * 0.009;
      shell.position.y = 0.03 + bob;
      shell.rotation.z = sway;
      sea.renderMirror(scene, camera, mirrorEnabled);
    }
  };
}
