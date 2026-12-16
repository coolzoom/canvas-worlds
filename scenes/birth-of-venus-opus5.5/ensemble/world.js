import * as T from 'three';
import {SUN, decode, image, shell, group} from '../immersion/art.js';
import {paintSky, dome} from '../immersion/sky.js';
import {sea, waterHeight} from '../immersion/sea.js';
import {coast} from '../immersion/coast.js';
import {air} from '../immersion/air.js';
import {unpack} from './rig.js';
import {actor} from './atelier.js';
import {dolphins} from './sea-life.js';
import {bake} from './light.js';
import figures from '../src/figures.json';

// Skin tones are read from the photograph itself: the lit flesh around each figure's chest and limbs.
function palette(img) {
  const c = document.createElement('canvas');
  c.width = 500; c.height = Math.round(500 * img.naturalHeight / img.naturalWidth);
  const g = c.getContext('2d', {willReadFrequently: true});
  g.drawImage(img, 0, 0, c.width, c.height);
  const k = c.width / 1000;
  return a => {
    const J = a.joints, spots = [];
    const add = (p, q, t) => { if (p && q) spots.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); };
    add(J.neck, J.pelvis, .3); add(J.neck, J.pelvis, .55); add(J.lsho, J.lelb, .5); add(J.rsho, J.relb, .5); add(J.lhip, J.lkne, .4); add(J.rhip, J.rkne, .4);
    const samples = spots.map(([x, y]) => {
      const d = g.getImageData(Math.max(0, Math.round(x * k) - 3), Math.max(0, Math.round(y * k) - 3), 7, 7).data;
      let r = 0, gg = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
      return [r / 49, gg / 49, b / 49];
    }).filter(([r, gg, b]) => r > gg && gg > b * .9).sort((p, q) => (q[0] + q[1]) - (p[0] + p[1]));
    const fallback = {V: [240, 206, 186], M: [190, 140, 108], A: [245, 210, 182]}[a.type];
    const [r, gg, b] = samples.length ? samples[Math.min(1, samples.length - 1)] : fallback;
    // Lift toward the lit tone: the photograph's flesh already contains the painter's shadows.
    const lift = a.type === 'M' ? 1.12 : 1.2, mix = (x, f) => Math.min(1, (x * .65 + f * .35) * lift / 255);
    return new T.Color(mix(r, fallback[0]), mix(gg, fallback[1]), mix(b, fallback[2]));
  };
}

// Soft cumulus puffs drawn once to a canvas and used as billboards beneath the flying putti.
function puffs(scene, actors) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const x = 128 + (rnd() - .5) * 120, y = 150 + (rnd() - .5) * 60 - Math.abs(x - 128) * .15, r = 26 + rnd() * 34;
    const grad = g.createRadialGradient(x - r * .25, y - r * .35, r * .1, x, y, r);
    grad.addColorStop(0, 'rgba(255,248,238,.95)'); grad.addColorStop(.6, 'rgba(236,226,232,.7)'); grad.addColorStop(1, 'rgba(206,198,220,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.SpriteMaterial({map, transparent: true, depthWrite: false, opacity: .72, fog: false});
  const group = new T.Group();
  let n = 0;
  for (const a of actors) {
    if (a.p.layer < 1 || a.p.layer > 3 || a.st.root.y < 1.9) continue;
    for (let k = 0; k < 2; k++, n++) {
      const sprite = new T.Sprite(mat), r = a.st.root, s = .7 + ((n * 7) % 5) * .12;
      sprite.position.set(r.x + ((n * 13) % 7 - 3) * .12, r.y - .2 - k * .1, r.z - .7 - k * .25);
      sprite.scale.set(s * 1.4, s * .85, 1);
      group.add(sprite);
    }
  }
  scene.add(group);
  return group;
}

export async function makeWorld(renderer) {
  const scene = new T.Scene();
  const img = await image('photo', 'image/jpeg'), photo = new T.Texture(img);
  photo.needsUpdate = true;
  photo.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const {texture: sky, env} = paintSky(renderer);
  scene.environment = env;
  scene.environmentIntensity = .9;
  dome(scene, sky);
  const sun = new T.DirectionalLight(0xffe2bd, 2.2);
  sun.position.copy(SUN).multiplyScalar(50);
  scene.add(sun, new T.HemisphereLight(0xd7def0, 0x46706f, .55));
  const float = group(scene);
  shell(float);
  const bases = unpack(document.getElementById('figure').textContent);
  document.getElementById('figure').remove();
  const tone = palette(img);
  const actors = figures.actors.map(a => actor(bases[a.type], a, tone(a)));
  actors.forEach(a => (a.p.id === 'venus' ? float : scene).add(a.group));
  const water = sea(scene, sky, renderer), shore = coast(scene, photo), life = air(scene, null), pod = dolphins(scene, actors[7]);
  water.foam[0].set(0, -.05, .82, .78);
  let f = 1;
  for (const a of actors) {
    const r = a.st.root;
    if (r.y < .75 && f < 16) water.foam[f++].set(r.x, r.z, a.p.type === 'A' ? .2 : .32, 1.15);
  }
  const clouds = puffs(scene, actors);
  const rest = actors.map(a => a.group.position.clone());
  await bake(renderer, actors);
  function update(t, camera) {
    const h = waterHeight(0, 0, t);
    float.position.y = h * .55 + .012 * Math.sin(t * .9);
    float.rotation.z = .01 * Math.sin(t * .6);
    float.rotation.x = .012 * Math.sin(t * .8 + 1);
    actors.forEach((a, i) => {
      if (a.p.id === 'venus') return;
      const sky = a.p.type === 'A' && a.st.root.y > .9;
      a.group.position.y = rest[i].y + (sky ? .05 * Math.sin(.7 * t + i * 1.9) : waterHeight(rest[i].x, rest[i].z, t) * .4);
      if (sky && a.feathers) a.feathers.children.forEach((w, s) => { w.rotation.z = (s ? 1 : -1) * (.35 + .12 * Math.sin(t * 2.2 + i)); });
    });
    pod(t); shore(t); life(t); water(t, camera);
  }
  function solo(id) {
    clouds.visible = id == null;
    float.visible = id == null || id === 0;
    pod.pod.visible = id == null || id === 7 || id === 8;
    actors.forEach((a, i) => { a.group.visible = id == null || id === i; });
  }
  return {scene, update, actors, solo, photo, blocks: shore.blocks, float};
}
