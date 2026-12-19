// 22-Actor Ensemble World Assembler (Helium Edition)
import * as T from 'three';
import { decodeBase64, makeSky, bakeEnvironment, SUN_DIR } from '../immersion/art.js';
import { makeSea } from '../immersion/sea.js';
import { makeScallopShell, makeCoastWorld } from '../immersion/coast.js';
import { makeAirLife } from '../immersion/air.js';
import { unpack } from './rig.js';
import { cast } from './atelier.js';
import { buildSeaLife } from './sea-life.js';

export function createEnsembleWorld(renderer, { dawnImg, westImg, photoImg }) {
  const scene = new T.Scene();
  scene.environment = bakeEnvironment(renderer, dawnImg, westImg);
  scene.fog = new T.Fog(0xeed4b8, 26, 175);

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

  const air = makeAirLife(photoImg, { showSkyPutti: false });
  scene.add(air.root);

  // Unpack MakeHuman rig & attach baked 32-direction AO buffer per actor
  const figStr = document.getElementById('figure').textContent.trim();
  const bases = unpack(figStr);
  const aoBytes = decodeBase64('ao');
  const { actors, update: updateCast } = cast(scene, shell, bases);

  let off = 0;
  for (const a of actors) {
    const n = a.rig.geo.attributes.position.count;
    const vis = new Float32Array(n);
    for (let i = 0; i < n; i++) vis[i] = off + i < aoBytes.length ? aoBytes[off + i] / 255 : 1;
    off += n;
    a.rig.geo.setAttribute('visibility', new T.BufferAttribute(vis, 1));
  }

  const seaLife = buildSeaLife(scene, actors);

  let isolatedIdx = -1;
  function setSolo(idx) {
    isolatedIdx = idx === isolatedIdx ? -1 : idx;
    const isSolo = isolatedIdx >= 0;
    actors.forEach((a, i) => { a.group.visible = !isSolo || i === isolatedIdx; });
    shell.visible = !isSolo || isolatedIdx === 0;
    coast.root.visible = !isSolo;
    air.root.visible = !isSolo;
    seaLife.root.visible = !isSolo;
    return isolatedIdx;
  }

  return {
    scene,
    sea,
    shell,
    actors,
    setSolo,
    getSolo: () => isolatedIdx,
    update(t, camera, mirrorEnabled) {
      sea.uniforms.uTime.value = t;
      coast.update(t);
      air.update(t);
      const bob = Math.sin(t * 1.08) * 0.025;
      const sway = Math.sin(t * 0.72) * 0.008;
      shell.position.y = 0.03 + bob;
      shell.rotation.z = sway;
      updateCast(t);
      seaLife.update(t);
      sea.renderMirror(scene, camera, mirrorEnabled);
    }
  };
}
