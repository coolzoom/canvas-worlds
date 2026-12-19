// Shared upgraded world assembler for collection-helium and collection-mixed.
// Uses esbuild alias '@variant' -> scenes/birth-of-venus-{geminihelium|mixed}.
import * as T from 'three';
import { finishFigure } from './figure.js';
import { plan } from '../collection/poses.js';
import { actor } from '@variant/ensemble/atelier.js';
import { unpack } from '@variant/ensemble/rig.js';
import { makeSky, bakeEnvironment, SUN_DIR, PI, TAU, vec, foliageClusterTexture } from '@variant/immersion/art.js';
import { makeSea } from '@variant/immersion/sea.js';
import { makeScallopShell } from '@variant/immersion/coast.js';
import { buildDurer01, buildBotticelli10, buildIngres12, buildMichelangelo14, buildHammam20 } from './bespoke.js';

const BESPOKE = { 1: buildDurer01, 10: buildBotticelli10, 12: buildIngres12, 14: buildMichelangelo14, 20: buildHammam20 };

const IS_MIXED = __VARIANT__ === 'mixed';
const makeMat = (color, props = {}) => new T.MeshStandardMaterial({ color, roughness: 0.72, ...props });
const addMesh = (parent, geo, mat, x = 0, y = 0, z = 0) => {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};
const cluster = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
const surfaceGeo = (nx, ny, get) => {
  const p = [], uv = [], tri = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny;
    p.push(...get(u, v)); uv.push(u, v);
    if (i && j) { const k = j * (nx + 1) + i; tri.push(k - 1, k - nx - 2, k - nx - 1, k - 1, k - nx - 1, k); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(tri); g.computeVertexNormals();
  return g;
};

const stone = makeMat(IS_MIXED ? 0xd2b38f : 0xbba894, { roughness: 0.78 });
const marble = makeMat(IS_MIXED ? 0xf5e2c2 : 0xebe3d8, { roughness: 0.38 });
const basalt = makeMat(IS_MIXED ? 0x5c4f49 : 0x454a50, { roughness: 0.72 });
const brass = makeMat(IS_MIXED ? 0xeec068 : 0xdcb05c, { metalness: 0.48, roughness: 0.28, emissive: IS_MIXED ? 0x3b2a10 : 0x20180a, emissiveIntensity: 0.28 });
const cloth = makeMat(IS_MIXED ? 0xa34942 : 0x863a38, { side: T.DoubleSide });
const blue = makeMat(IS_MIXED ? 0x346170 : 0x274354, { side: T.DoubleSide });
const white = makeMat(0xfff0d8, { side: T.DoubleSide });
const walnut = makeMat(0x5b3628);
const leaf = makeMat(IS_MIXED ? 0x5a6e4a : 0x41543d, { roughness: 0.84 });
const green = makeMat(IS_MIXED ? 0x7b8c58 : 0x596d49, { roughness: 0.84 });
const rose = makeMat(0xd67c6a);

const box = (g, m, x, y, z, w, h, d) => addMesh(g, new T.BoxGeometry(w, h, d), m, x, y, z);
const drum = (g, m, x, y, z, r, h, r2 = r) => addMesh(g, new T.CylinderGeometry(r, r2, h, 28), m, x, y, z);
const oval = (g, m, x, y, z, w, h = w, d = w) => { const a = addMesh(g, new T.SphereGeometry(1, 18, 12), m, x, y, z); a.scale.set(w, h, d); return a; };
const cable = (g, m, pts, r) => addMesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(pt => vec(...pt))), 24, r, 7), m);

function pot(g, x, y, z, r, m = blue) {
  const v = cluster(g, x, y, z); v.scale.setScalar(r);
  const pts = [[0.02, 0], [0.57, 0], [0.61, 0.1], [0.39, 0.2], [0.6, 0.5], [0.83, 1.15], [0.78, 1.39], [0.52, 1.57], [0.32, 1.61], [0.33, 1.91], [0.42, 2], [0.28, 2], [0.29, 1.59], [0.01, 1.3]];
  addMesh(v, new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 36), m);
  for (const [a, b] of [[0.58, 0.1], [0.79, 1.05], [0.81, 1.25], [0.4, 1.97]]) drum(v, brass, 0, b, 0, a + 0.02, 0.046);
  for (const s of [-1, 1]) cable(v, brass, [[s * 0.34, 1.86, 0], [s * 0.93, 1.66, 0], [s * 0.79, 1.23, 0]], 0.064);
  return v;
}

function horse(g, x, z, scale = 1) {
  const h = cluster(g, x, 0.26, z); h.scale.setScalar(scale);
  oval(h, walnut, 0, 1.06, 0, 0.89, 0.42, 0.35);
  oval(h, cloth, 0.1, 1.27, 0, 0.56, 0.24, 0.41);
  for (const s of [-1, 1]) for (const d of [-1, 1]) {
    const lx = s * 0.56, lz = d * 0.18;
    oval(h, walnut, lx, 0.95, lz, 0.26, 0.41, 0.18);
    cable(h, walnut, [[lx, 1, lz], [lx - 0.08 * s, 0.54, lz], [lx + 0.12 * d, 0.13, lz]], 0.071);
    drum(h, basalt, lx + 0.12 * d, 0.095, lz, 0.084, 0.15, 0.11);
  }
  oval(h, walnut, -0.72, 1.48, 0, 0.28, 0.59, 0.245).rotation.z = 0.55;
  oval(h, walnut, -1.15, 1.72, 0, 0.182, 0.408, 0.161).rotation.z = -0.67;
  for (const s of [-1, 1]) {
    oval(h, walnut, -0.97, 2.08, s * 0.102, 0.05, 0.132, 0.053);
    oval(h, basalt, -1.14, 1.837, s * 0.15, 0.033);
    cable(h, brass, [[-1.29, 1.58, s * 0.15], [-0.83, 1.32, s * 0.345], [-0.22, 1.71, s * 0.21]], 0.014);
  }
  for (let i = 0; i < 16; i++) cable(h, basalt, [[0.78, 1.27, i * 0.009], [1.06, 0.86, 0.08], [1.14 + i * 0.013, 0.28, 0.06]], 0.022);
}

// Smooth painting-specific atmospheric gradient sky dome (replaces Bouguereau sunset on all non-bespoke works!)
function makePaintingSky(pal, inside) {
  const boost = c => { const col = new T.Color(c); if (!pal?.dark) col.lerp(new T.Color(0xcbc3b4), 0.14); return col; };
  const top = boost(pal?.top || (inside ? '#3c3a37' : '#6c8294'));
  const mid = boost(pal?.mid || (inside ? '#5a5046' : '#b8b0a0'));
  const bot = boost(pal?.bot || (inside ? '#382f28' : '#4a4e3e'));
  // Ensure outdoor forest scenes (e.g. Manet #41) keep soft olive canopy light instead of pitch black!
  if (!inside && !pal?.dark && top.r + top.g + top.b < 0.72) top.lerp(new T.Color(0x525a42), 0.45);
  if (!inside && !pal?.dark && mid.r + mid.g + mid.b < 0.85) mid.lerp(new T.Color(0x767c60), 0.40);
  const matSky = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: top }, uMid: { value: mid }, uBot: { value: bot }, uDark: { value: pal?.dark ? 1.0 : 0.0 } },
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uTop, uMid, uBot;
      uniform float uDark;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        // Soft painterly cloud brush variation without forcing orange sunset!
        float wisp = 0.035 * sin(d.x * 7.0 + d.z * 5.0) + 0.025 * cos(d.x * 13.0 - d.y * 9.0);
        vec3 sky = mix(uMid, uTop, smoothstep(-0.02, 0.55, h));
        sky = mix(uBot * 0.72, sky, smoothstep(-0.22, 0.04, h));
        sky += wisp * (1.0 - uDark * 0.8);
        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
  const mesh = new T.Mesh(new T.SphereGeometry(180, 48, 28), matSky);
  mesh.renderOrder = -100;
  return mesh;
}

function scenery(scene, row, span, pal, skip = {}) {
  const env = row.environment, g = cluster(scene), wide = span / 2 + 1.75;
  let seed = row.no * 8819;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const garden = ['garden', 'meadow', 'grove'].includes(env) && !skip.suppressGenericGarden;
  const inside = ['bath', 'silk', 'hall', 'forum', 'city'].includes(env) && !skip.suppressGenericInside;
  const botCol = new T.Color(pal?.bot || '#4a543c');
  const midCol = new T.Color(pal?.mid || '#6d6254');
  const topCol = new T.Color(pal?.top || '#3d3934');

  if (garden) {
    // Natural painting-tinted earth/meadow ground (NO bright fake white circus disc!)
    const gMat = makeMat(botCol.clone().lerp(new T.Color(0x4b5c3a), 0.35), { roughness: 0.94 });
    const ground = addMesh(g, new T.CircleGeometry(68, 48), gMat, 0, 0.0, 0);
    ground.rotation.x = -PI / 2;
    const leafTex = foliageClusterTexture('#' + botCol.clone().lerp(new T.Color(0x2f4828), 0.65).getHexString(), '#' + botCol.clone().lerp(new T.Color(0x789258), 0.55).getHexString(), row.no * 31 + 7);
    const cardMat = new T.MeshStandardMaterial({ map: leafTex, alphaTest: 0.24, side: T.DoubleSide, roughness: 0.88 });
    for (let i = 0; i < 42; i++) {
      const a = i * 2.4, r = wide + 8 + random() * 18, x = r * Math.cos(a), z = r * Math.sin(a), h = 2.6 + random() * 5.2;
      if (env === 'meadow' && i % 4 !== 0) { oval(g, gMat, x * 1.6, 0, z * 1.6, 5.5, h * 0.28, 4.5); continue; }
      drum(g, walnut, x, h / 2, z, 0.09, h, 0.24);
      const sz = 2.8 + random() * 2.0;
      for (let k = 0; k < 3; k++) {
        const pl = addMesh(g, new T.PlaneGeometry(sz, sz * 1.05), cardMat, x + (random() - 0.5) * 0.8, h + 0.5 + random() * 0.9, z + (random() - 0.5) * 0.8);
        pl.rotation.y = (k * PI) / 3 + random() * 0.5;
      }
    }
    for (let i = 0; i < 200; i++) {
      const a = random() * TAU, r = wide + 0.8 + random() * 7;
      const o = addMesh(g, new T.ConeGeometry(0.038, 0.34 + random() * 0.38, 4), i % 2 ? green : leaf, r * Math.cos(a), 0.14, r * Math.sin(a));
      o.rotation.z = random() - 0.5;
    }
  }
  if (inside) {
    // REAL enclosed chamber tinted strictly to painting's wall/floor/vault palette!
    const room = wide + 7.5;
    const wallMat = makeMat(midCol.clone().lerp(topCol, 0.55), { roughness: 0.90, side: T.BackSide });
    addMesh(scene, new T.CylinderGeometry(room + 0.5, room + 0.5, 6.4, 36, 1, true), wallMat, 0, 3.0, -0.5);
    const ceil = addMesh(scene, new T.SphereGeometry(room + 0.6, 32, 16, 0, TAU, 0, PI * 0.5), makeMat(topCol, { roughness: 0.94, side: T.BackSide }), 0, 6.0, -0.5);
    ceil.scale.y = 0.42;
    const floorA = makeMat(botCol.clone().lerp(new T.Color(pal?.dark ? 0x564e44 : 0xa89d8c), pal?.dark ? 0.35 : 0.28), { roughness: 0.62 });
    const floorB = makeMat(botCol.clone().lerp(new T.Color(0x3e3832), 0.45), { roughness: 0.66 });
    for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
      if (i * i + j * j > 90) continue;
      box(g, (i + j) % 2 ? floorA : floorB, i * 1.25, 0.14, j * 1.25, 1.249, 0.18, 1.249);
    }
    const accentMat = makeMat(pal?.accent || '#8a3a35', { side: T.DoubleSide, roughness: 0.80 });
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14, x = room * Math.sin(a), z = -room * Math.cos(a) - 0.5;
      const col = cluster(g, x, 0.15, z); col.rotation.y = -a;
      drum(col, stone, 0, 2.5, 0, 0.25, 5.0, 0.34);
      if ((env === 'silk' || env === 'bath' || env === 'hall') && i % 3 === 0) {
        addMesh(col, surfaceGeo(28, 10, (u, v) => [(u - 0.5) * 2.2, 0.2 + 4.8 * v, 0.14 * Math.sin(24 * u)]), accentMat);
      }
    }
  }
  const r = wide + 0.42;
  if (!skip.suppressPedestal) {
    if (garden || [2, 41].includes(row.no)) {
      // Natural mossy earthen terrace matching garden/meadow palette
      drum(g, makeMat(botCol.clone().lerp(new T.Color(0x4b5836), 0.4), { roughness: 0.94 }), 0, 0.08, -0.53, r + 0.8, 0.30);
    } else if (inside || pal?.dark) {
      // Quiet stone/slate platform blending smoothly into room/dark backdrop
      const pMat = makeMat(botCol.clone().lerp(new T.Color(0x3a3632), pal?.dark ? 0.5 : 0.2), { roughness: 0.82 });
      const o = drum(g, pMat, 0, 0.09, -0.53, r, 0.30);
      o.scale.z = Math.min(1, (row.cast.length > 10 ? 4.57 : 3.07) / r);
    } else if (env === 'sea' && row.motif === 'shell') {
      const shell = makeScallopShell();
      shell.scale.set(1.22, 1.05, 1.22);
      scene.add(shell);
    } else {
      // Muted classical travertine base matching painting bottom tone
      const o = drum(g, makeMat(botCol.clone().lerp(new T.Color(0xcabca6), 0.45), { roughness: 0.78 }), 0, 0.09, -0.53, r, 0.30);
      o.scale.z = Math.min(1, (row.cast.length > 10 ? 4.57 : 3.07) / r);
    }
  }
  g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
}

function emblem(g, row, w, actors) {
  const motif = row.motif, X = w / 2 + 0.62, z = -0.55;
  if (motif === 'apple') {
    cable(g, walnut, [[0, 0.25, z], [-0.2, 1.94, z], [0.02, 3.24, z]], 0.114);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.46, y = 3.47 - Math.abs(x) * 0.28, depth = z + Math.cos(i) * 0.3;
      cable(g, walnut, [[0, 2.44, z], [0.54 * x, y - 0.37, z], [x, y, depth]], 0.043);
      oval(g, i % 2 ? green : leaf, x, y, depth, 0.62, 0.36, 0.49);
      oval(g, cloth, x - 0.09, y - 0.38, depth, 0.097);
    }
    cable(g, green, Array.from({ length: 42 }, (_, i) => [0.187 * Math.sin(i * 0.54) - 0.09, 0.61 + i * 0.049, z + 0.182 * Math.cos(i * 0.54)]), 0.034);
  }
  if (['sun', 'moon', 'globe', 'mirror', 'shield', 'coins'].includes(motif)) {
    const globe = motif === 'globe', mirror = ['mirror', 'shield'].includes(motif);
    const x = globe || !mirror ? 0 : X, y = globe ? 0.51 : mirror ? 1.41 : 2.61;
    oval(g, globe ? blue : motif === 'shield' ? brass : white, x, y, -1.36, 0.64, 0.64, globe ? 0.64 : 0.062);
    for (const rad of [0.65, 0.69, 0.79]) addMesh(g, new T.TorusGeometry(rad, 0.017, 7, 72), brass, x, y, -1.36);
    if (mirror) drum(g, brass, x, 0.67, -1.36, 0.045, 0.94);
    if (motif === 'coins') for (let k = 1; k <= 51; k++) drum(g, brass, Math.sin(k * 37) * 1.12, 0.42 + (2.09 * (k % 19)) / 19, -0.79, 0.045, 0.022).rotation.x = k;
  }
  if (['wreath', 'masks'].includes(motif)) {
    for (let k = 0; k < 3; k++) {
      const o = addMesh(g, new T.TorusGeometry(1.51 + k * 0.11, 0.032, 7, 84, PI * 1.2), [brass, green, cloth][k], 0, 1.23, -1.53);
      o.rotation.z = -0.1 * PI;
    }
    for (let i = 0; i <= 70; i++) {
      const a = i * 0.051 - 0.22;
      oval(g, [rose, white, green, brass, leaf][i % 5], 1.65 * Math.cos(a), 1.21 + 1.65 * Math.sin(a), -1.4, 0.081, 0.093, 0.08);
    }
    if (motif === 'masks') for (const s of [-1, 1]) {
      oval(g, marble, s * 0.22, 0.52, 0.98, 0.18, 0.24, 0.1);
      for (const t of [-1, 1]) oval(g, basalt, s * 0.22 + t * 0.07, 0.56, 1.07, 0.041, 0.021, 0.015);
    }
  }
  if (['urn', 'jar', 'wine', 'hookah'].includes(motif)) {
    const jar = pot(g, -X, 0.264, 0.29, 0.46, cloth);
    if (motif === 'urn' && actors[0]) {
      const a = actors[0];
      const grip = side => a.joints['finger3-1.' + side].start.clone().multiplyScalar(a.p.scale).applyQuaternion(a.group.quaternion).add(a.group.position);
      const top = grip('R'), bottom = grip('L');
      top.y -= 0.034; top.x += 0.032; bottom.x += 0.074;
      jar.position.copy(top); jar.scale.set(0.215, top.distanceTo(bottom) * 0.5, 0.215);
      jar.quaternion.setFromUnitVectors(vec(0, 1, 0), bottom.clone().sub(top).normalize());
      cable(g, makeMat(0x86c7c1, { transparent: true, opacity: 0.62 }), [bottom.toArray(), [bottom.x + 0.14, bottom.y - 0.085, bottom.z], [bottom.x + 0.18, 0.29, bottom.z + 0.05]], 0.017);
    }
    if (motif === 'hookah') cable(g, brass, [[-X, 1.12, 0.26], [-0.3, 0.28, 1], [0.3, 0.48, 0.23]], 0.026);
  }
  if (motif === 'fan' && actors[0]) {
    const a = actors[0];
    const wrist = a.joints['finger3-1.R'].start.clone().multiplyScalar(a.p.scale).applyQuaternion(a.group.quaternion).add(a.group.position);
    const fan = cluster(g, ...wrist.toArray());
    for (let i = -6; i <= 6; i++) {
      const f = oval(fan, i % 2 ? brass : green, 0.168, -0.116 + i * 0.019, 0.029, 0.17, 0.032, 0.009);
      f.rotation.z = -0.67 + i * 0.078;
    }
  }
  if (motif === 'light' && actors[0]) {
    const a = actors[0];
    const hand = a.joints['finger3-1.R'].start.clone().multiplyScalar(a.p.scale).applyQuaternion(a.group.quaternion).add(a.group.position);
    const lt = cluster(g, ...hand.toArray());
    drum(lt, brass, 0, 0.063, 0, 0.018, 0.28);
    oval(lt, white, 0, 0.282, 0, 0.131, 0.131, 0.023);
    addMesh(lt, new T.TorusGeometry(0.134, 0.012, 8, 40), brass, 0, 0.282, 0);
  }
  if (['lyre', 'bow', 'flute', 'books'].includes(motif)) {
    const y = 0.36;
    if (motif === 'books') for (let i = 0; i < 4; i++) box(g, i % 2 ? cloth : blue, -X, y + 0.104 * i, 0.4, 0.56, 0.093, 0.41).rotation.y = i * 0.51;
    else if (motif === 'flute') cable(g, brass, [[-X, 0.29, 0.57], [-X + 0.43, 0.57, 0.51], [-X + 0.84, 0.83, 0.41]], 0.037);
    else if (motif === 'bow') {
      cable(g, walnut, [[-X, 0.29, 0.83], [-X - 0.28, 1, 0.83], [-X, 1.7, 0.83]], 0.03);
      drum(g, brass, -X, 1, 0.83, 0.006, 1.41);
    } else {
      oval(g, walnut, -X, 0.45, 0.55, 0.35, 0.18, 0.14);
      cable(g, brass, [[-X - 0.32, 1.36, 0.55], [-X - 0.24, 0.46, 0.55], [-X + 0.24, 0.46, 0.55], [-X + 0.32, 1.36, 0.55]], 0.035);
      box(g, brass, -X, 1.16, 0.55, 0.69, 0.036, 0.042);
      for (let i = -4; i <= 4; i++) drum(g, brass, -X + i * 0.058, 0.861, 0.55, 0.006, 0.61);
    }
  }
  if (motif === 'flag' && actors[3]) {
    const a = actors[3], grip = a.joints['finger3-1.R'].start.clone().multiplyScalar(a.p.scale).applyQuaternion(a.group.quaternion).add(a.group.position);
    const flag = cluster(g, ...grip.toArray()); flag.rotation.z = -0.32;
    drum(flag, walnut, 0, -0.31, 0, 0.026, 1.57);
    for (let i = 0; i < 3; i++) addMesh(flag, surfaceGeo(22, 10, (u, v) => [-0.43 * (u + i), 0.39 - 0.77 * v - 0.23 * Math.sin((u + i) * 1.2), 0.19 * Math.sin(3 * (u + i) + v)]), [blue, white, cloth][i]);
  }
  if (['trident', 'ship', 'spear'].includes(motif)) {
    const x = X - 0.35;
    drum(g, brass, x, 1.83, -0.19, 0.029, 3.22);
    if (motif === 'ship') { oval(g, walnut, x, 0.62, -1.16, 1.7, 0.42, 0.49); box(g, white, x, 2.21, -0.19, 1.43, 1.89, 0.06); }
    if (motif === 'trident') for (const s of [-1, 1]) cable(g, brass, [[x, 2.9, -0.19], [x + s * 0.2, 3.06, -0.19], [x + s * 0.2, 3.44, -0.19]], 0.021);
  }
  if (motif === 'horse') horse(g, 0, row.no === 70 ? 0 : -2.1, row.no === 70 ? 1 : 1.44);
}

export function buildWorld(row, packed, skyImgs, renderer, pal = null, backdropImg = null) {
  const scene = new T.Scene();
  const bases = unpack(packed);
  const plans = plan(row);
  const span = Math.max(...plans.map(p => Math.abs(p.at[0]) * 2));
  const actors = plans.map(p => actor(bases[p.type], p));
  const stage = cluster(scene), bounds = new T.Box3();
  const insideEnv = ['bath', 'silk', 'hall', 'forum', 'city'].includes(row.environment);

  // Subtle painting-matched lighting & fog (NO more forced orange sunset on dark/interior/cool works!)
  const fogHex = pal?.dark ? pal.top : (pal?.mid || (IS_MIXED ? '#d8cbb8' : '#cec9c4'));
  scene.fog = new T.Fog(fogHex, 14, 58);
  scene.add(new T.HemisphereLight(pal?.top ? new T.Color(pal.top).lerp(new T.Color(0xffffff), 0.62) : 0xeeeae2, pal?.bot ? new T.Color(pal.bot).lerp(new T.Color(0x555555), 0.3) : 0x625a52, pal?.dark ? 0.62 : 0.98));

  const sun = new T.DirectionalLight(IS_MIXED ? 0xfff0d8 : 0xfff6e8, pal?.dark ? 2.25 : 1.95);
  sun.position.copy(SUN_DIR).multiplyScalar(14);
  scene.add(sun);

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  const cone = Math.max(3, span * 0.76 + 1.6);
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.017;
  sun.shadow.bias = -0.00032;
  Object.assign(sun.shadow.camera, { left: -cone, right: cone, top: cone, bottom: -cone, near: 0.3, far: 36 });
  sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const rim = new T.DirectionalLight(pal?.accent || 0xe8dfd0, pal?.dark ? 0.72 : 0.65);
  rim.position.set(2, 4, -6);
  scene.add(rim);

  // Dispatch bespoke museum-grade 3D scene module when available (01, 10, 12, 14, 20)
  const bespokeCfg = BESPOKE[row.no] ? BESPOKE[row.no](scene, stage, actors, backdropImg, makeScallopShell) : {};
  const ocean = row.environment === 'sea' && !bespokeCfg.suppressGenericSea;
  if (!bespokeCfg.suppressBackdrop) {
    scene.add(makePaintingSky(pal, insideEnv));
  }
  const seaObj = ocean ? makeSea(renderer) : null;
  if (seaObj) scene.add(seaObj.mesh);

  scenery(scene, row, span, pal, bespokeCfg);

  for (const a of actors) {
    const { group, p } = a;
    finishFigure(a, row.no, IS_MIXED);
    const lying = ['maja', 'sleep', 'rest', 'touch'].includes(p.kind);
    const sit = p.kind === 'sit' || p.kind === 'seatedHair';
    const floor = row.motif === 'shell' ? 0.19 + 0.08 * Math.abs(p.at[0]) : 0.26;

    if (lying && p.kind !== 'touch') {
      const feet = ['L', 'R'].map(side => a.joints['foot.' + side].start.clone().applyQuaternion(group.quaternion));
      const foot = feet[0].y < feet[1].y ? feet[0] : feet[1];
      const tilt = Math.atan2(foot.y + 0.47, Math.abs(foot.x)) * Math.sign(foot.x);
      group.rotateOnWorldAxis(vec(0, 0, 1), -T.MathUtils.clamp(tilt, -0.56, 0.56));
    }
    const lift = lying && !p.grounded ? 0.275 : 0;
    if (p.kind === 'ride') group.position.y = 1.813;
    group.updateMatrixWorld(true);
    const measured = new T.Box3().setFromObject(group.children[0], true);
    if (p.kind !== 'ride') group.position.y += floor + p.at[1] + lift - measured.min.y;
    if (p.grounded && sit) {
      const vertices = a.rig.geo.attributes.position, rest = a.rig.geo.attributes.rest;
      let lowest = Infinity;
      const pt = vec();
      for (let i = 0; i < vertices.count; i++) if (Math.abs(rest.getX(i)) < 1.7 && Math.abs(rest.getY(i)) < 1.8) {
        lowest = Math.min(lowest, pt.fromBufferAttribute(vertices, i).applyQuaternion(group.quaternion).y * p.scale);
      }
      group.position.y = floor + p.at[1] - lowest + 0.006;
    }

    const { x, y, z } = group.position;
    const surfaceHeight = floor + p.at[1];
    if (row.no === 14 && p.kind === 'god') {
      const tip = (act, side) => act.joints['finger2-3.' + side].end.clone().multiplyScalar(act.p.scale).applyQuaternion(act.group.quaternion).add(act.group.position);
      const offset = tip(actors[0], 'L').sub(tip(a, 'R'));
      group.position.add(offset.add(vec(0.061, 0.021, 0)));
    }
    if (row.no === 1 && a === actors[0]) {
      const fruit = oval(group, cloth, 0, 0, 0, 0.44);
      const sync = a.sync;
      a.sync = refresh => { sync(refresh); fruit.position.copy(a.joints['finger3-1.L'].start); fruit.position.y += 0.34; };
      a.sync(false);
    }
    if ((lying || sit) && !p.grounded) {
      const h = lying ? 0.24 : Math.max(0.14, y - surfaceHeight - 0.198);
      const seat = cluster(stage, x, surfaceHeight, z);
      seat.quaternion.setFromAxisAngle(vec(0, 1, 0), (p.yaw * PI) / 180);
      if (p.kind === 'touch') {
        oval(seat, stone, 0.12, 0.12, 0, 1.26, 0.18, 0.51);
        oval(seat, basalt, -0.18, 0.30, 0, 0.69, 0.32, 0.4);
      } else if (lying) {
        const linen = [2, 5, 8, 15, 32, 45, 51, 52, 63].includes(row.no) ? white : cloth;
        const pillow = row.no === 2 ? cloth : row.no === 51 ? white : row.no === 5 ? blue : linen;
        const head = a.joints.head.start.clone().applyQuaternion(group.quaternion).multiplyScalar(p.scale);
        const back = y + head.y - surfaceHeight;
        box(seat, row.no === 52 ? marble : row.no === 2 ? green : walnut, 0, 0.077, 0, 2.46, 0.15, 0.9);
        box(seat, linen, 0, 0.188, 0, 2.44, 0.096, 0.89);
        oval(seat, linen, 0, 0.228, 0, 1.23, 0.064, 0.457);
        if (back > 0.42 && row.no !== 52 && !p.grounded) {
          const side = Math.sign(head.x);
          const support = oval(seat, pillow, head.x * 0.85, (back + 0.04) * 0.5, head.z * 0.72 - 0.062, 0.47, 0.146, 0.358);
          support.rotation.z = side * 0.4;
          if (back > 0.65) oval(seat, pillow, head.x * 0.83, 0.315, head.z * 0.72, 0.463, 0.142, 0.381);
        }
      } else {
        const cushion = [8, 43, 49, 60].includes(row.no) ? white : cloth;
        box(seat, walnut, 0, h / 2, -0.081, 0.6, h, 0.52);
        oval(seat, cushion, 0, h, -0.072, 0.37, 0.104, 0.317);
        if (row.no === 8 || row.no === 43) addMesh(seat, surfaceGeo(40, 12, (u, v) => [(u - 0.5) * 0.74, h + 0.058 - v * h * 0.92 + 0.021 * Math.sin(u * 12), -0.397 - 0.026 * Math.sin(u * 42)]), white);
      }
    }
    if (p.at[1] > 0 && !['fly', 'float', 'god'].includes(p.kind)) {
      box(stage, stone, x, floor + p.at[1] / 2, z, lying ? 2.52 : 0.89, p.at[1], 1);
    }
    group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    scene.add(group);
    group.updateMatrixWorld(true);
    bounds.expandByObject(group.children[0], true);
  }

  if (!bespokeCfg.suppressEmblem) emblem(stage, row, span, actors);
  stage.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const center = bounds.getCenter(vec()), size = bounds.getSize(vec());
  center.z = bespokeCfg.centerZ ?? -0.38;
  if (row.no === 70) center.y = 1.36;
  const frame = [Math.max(3, size.x + 1.3), Math.max(size.y + 0.58, row.no === 70 ? 3.5 : 2.95)];

  return {
    scene, actors, center, frame, stage,
    update(time, cam) {
      if (bespokeCfg.update) bespokeCfg.update(time, cam);
      if (seaObj) {
        seaObj.uniforms.uTime.value = time;
        seaObj.renderMirror(scene, cam, !renderer.xr.isPresenting);
      }
    }
  };
}
