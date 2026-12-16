// Classical Paphos / Cythera Coastal World for birth-of-venus-gemini4carbon:
// - Giant Fluted Mother-of-Pearl Scallop Cradle (Pecten) with smooth rounded flutes & pearls
// - Circular Parian Marble Tholos Sanctuary of Aphrodite on the East Cliff (12 fluted Ionic
//   columns, conical marble-and-terracotta tholos dome, golden finial & glowing sacred braziers)
// - Ancient Aegean Galley with solar-medallion striped linen sail & ramming prow on the West Sea
// - Sunken Marble Colonnade Ruins & Mediterranean Cypress / Stone-Pine Groves
// - Open-Air Marble Sea-Gallery Rotunda framing the full 4014x5670 HD Bouguereau original
import * as T from 'three';
import { PI, TAU, vec, seeded, createParianMarble, createAegeanSail, makeTex } from './art.js';

export function buildGiantScallop() {
  const group = new T.Group();
  const U = 96, V = 40;
  const pos = [];
  const uvs = [];
  const idx = [];

  for (let j = 0; j <= V; j++) {
    const r = j / V;
    for (let i = 0; i <= U; i++) {
      const u = i / U;
      const theta = (u - 0.5) * PI * 1.15;
      const fan = Math.cos(theta * 0.42);
      const rx = 2.06 * Math.pow(r, 0.88);
      const rz = 1.45 * Math.pow(r, 0.88);

      // 15 gentle classical flutes with soft rounded scalloped lip
      const flute = Math.cos(u * 15 * TAU);
      const fluteH = (0.026 + 0.033 * Math.pow(r, 1.35)) * (0.4 + 0.6 * fan);
      const lobe = 1.0 + 0.017 * Math.pow(r, 2.3) * flute;
      const cup = -0.25 * Math.sin(r * PI * 0.72) + 0.41 * Math.pow(r, 2.2);

      pos.push(
        Math.sin(theta) * rx * lobe,
        cup + flute * fluteH + 0.12,
        Math.cos(theta) * rz * lobe - 0.56
      );
      uvs.push(u, r);
    }
  }
  for (let j = 0; j < V; j++) {
    for (let i = 0; i < U; i++) {
      const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { uSun: { value: vec(-0.44, 0.25, -0.86).normalize() } },
    vertexShader: `
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        vWNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSun;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vWNorm);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 L = normalize(uSun);
        vec3 H = normalize(L + V);

        float ndotv = max(0.0, dot(N, V));
        float ndotl = dot(N, L) * 0.5 + 0.5;
        float rib = cos(vUv.x * 15.0 * 6.2831853) * 0.5 + 0.5;

        float ph = (1.0 - ndotv) * 4.0 + vUv.y * 2.1 + rib * 0.45;
        vec3 nacre = vec3(0.99 + 0.05 * sin(ph), 0.92 + 0.05 * sin(ph + 2.1), 0.91 + 0.06 * sin(ph + 4.2));
        vec3 innerCol = mix(vec3(0.95, 0.87, 0.85), vec3(0.99, 0.96, 0.93), vUv.y) * nacre;
        vec3 outerCol = mix(vec3(0.85, 0.74, 0.69), vec3(0.94, 0.88, 0.83), rib);
        vec3 base = gl_FrontFacing ? innerCol : outerCol;
        base = mix(base, vec3(0.88, 0.74, 0.48), smoothstep(0.91, 0.995, vUv.y) * 0.52);

        float diff = 0.44 + 0.66 * ndotl + (N.y * 0.5 + 0.5) * 0.15;
        float spec = pow(max(0.0, dot(N, H)), 50.0) * 0.42 + pow(1.0 - ndotv, 3.0) * 0.20;
        gl_FragColor = vec4(base * diff + vec3(1.0, 0.95, 0.86) * spec, 1.0);
      }
    `
  });

  group.add(new T.Mesh(geo, mat));

  const pearlGeo = new T.SphereGeometry(0.035, 12, 10);
  const pearlMat = new T.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.16, metalness: 0.12 });
  for (let k = 0; k < 13; k++) {
    const u = (k + 1) / 14;
    const th = (u - 0.5) * PI * 1.08;
    const r = 0.87;
    const pearl = new T.Mesh(pearlGeo, pearlMat);
    pearl.position.set(
      Math.sin(th) * 2.06 * Math.pow(r, 0.88),
      -0.25 * Math.sin(r * PI * 0.72) + 0.41 * Math.pow(r, 2.2) + 0.16,
      Math.cos(th) * 1.45 * Math.pow(r, 0.88) - 0.56
    );
    group.add(pearl);
  }

  group.position.y = 0.04;
  return group;
}

function makeIonicColumn(h, rad, marbleMat, giltMat) {
  const g = new T.Group();
  const base = new T.Mesh(new T.CylinderGeometry(rad * 1.30, rad * 1.42, h * 0.06, 16), marbleMat);
  base.position.y = h * 0.03;
  g.add(base);

  const shaftGeo = new T.CylinderGeometry(rad * 0.87, rad, h * 0.86, 32, 6);
  const p = shaftGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if (Math.hypot(x, z) > 0.01) {
      const f = 1.0 - 0.055 * Math.pow(Math.abs(Math.sin(Math.atan2(z, x) * 8)), 0.75);
      p.setX(i, x * f);
      p.setZ(i, z * f);
    }
  }
  shaftGeo.computeVertexNormals();
  const shaft = new T.Mesh(shaftGeo, marbleMat);
  shaft.position.y = h * 0.49;
  g.add(shaft);

  // Ionic volute bolsters + abacus
  const echinus = new T.Mesh(new T.CylinderGeometry(rad * 1.22, rad * 0.90, h * 0.045, 16), giltMat);
  echinus.position.y = h * 0.935;
  g.add(echinus);
  for (const sx of [-1, 1]) {
    const volute = new T.Mesh(new T.CylinderGeometry(rad * 0.34, rad * 0.34, rad * 2.1, 12), giltMat);
    volute.rotation.x = PI / 2;
    volute.position.set(sx * rad * 1.08, h * 0.945, 0);
    g.add(volute);
  }
  const abacus = new T.Mesh(new T.BoxGeometry(rad * 2.6, h * 0.045, rad * 2.4), marbleMat);
  abacus.position.y = h * 0.978;
  g.add(abacus);
  return g;
}

function makeFlameCypress(height, seed, leafMat, trunkMat) {
  const rng = seeded(seed);
  const g = new T.Group();
  const trunk = new T.Mesh(new T.CylinderGeometry(0.08, 0.15, height * 0.24, 7), trunkMat);
  trunk.position.y = height * 0.12;
  g.add(trunk);

  const geo = new T.CylinderGeometry(0.06, 0.22, height * 0.84, 12, 12);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = Math.max(0, Math.min(1, y / (height * 0.84) + 0.5));
    const prof = Math.sin(Math.pow(t, 0.62) * PI) * 0.92 + (1 - t) * 0.18;
    const a = Math.atan2(z, x);
    const ruf = 1 + 0.13 * Math.sin(a * 5 + t * 14 + seed) + 0.08 * Math.cos(t * 22 - a * 3);
    const r = height * 0.11 * prof * ruf;
    const cr = Math.hypot(x, z);
    if (cr > 1e-4) p.setXYZ(i, (x / cr) * r, y, (z / cr) * r);
  }
  geo.computeVertexNormals();
  const crown = new T.Mesh(geo, leafMat);
  crown.position.y = height * 0.56;
  g.add(crown);

  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + rng() * 0.5;
    const lobe = new T.Mesh(new T.DodecahedronGeometry(height * (0.07 + rng() * 0.03), 1), leafMat);
    lobe.scale.set(0.85, 1.5, 0.85);
    lobe.position.set(Math.cos(a) * height * 0.055, height * (0.30 + rng() * 0.28), Math.sin(a) * height * 0.055);
    g.add(lobe);
  }
  return g;
}

function makeHeadland(rx, rz, h, seed, rockMat, shrubMat) {
  const rng = seeded(seed);
  const g = new T.Group();
  const geo = new T.DodecahedronGeometry(1, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y0 = p.getY(i), z = p.getZ(i);
    const n = 0.84 + 0.26 * Math.sin(x * 3.2 + seed) * Math.cos(z * 2.6 - seed * 0.4);
    const y = y0 > 0 ? Math.pow(y0, 0.76) * h : y0 * h * 0.55;
    p.setXYZ(i, x * rx * n, y, z * rz * n);
  }
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, rockMat);
  mesh.position.y = -h * 0.12;
  g.add(mesh);

  for (let i = 0; i < 11; i++) {
    const a = rng() * TAU, d = 0.28 + rng() * 0.54;
    const bush = new T.Mesh(new T.DodecahedronGeometry(0.62 + rng() * 0.82, 1), shrubMat);
    bush.scale.set(1.2, 0.60, 1.1);
    bush.position.set(Math.cos(a) * rx * d, h * (0.44 + rng() * 0.34), Math.sin(a) * rz * d);
    g.add(bush);
  }
  return g;
}

export function buildClassicalCoast(photoImg) {
  const root = new T.Group();
  const marbleTex = createParianMarble(2879);
  const marbleMat = new T.MeshStandardMaterial({ map: marbleTex, color: 0xf7f0e6, roughness: 0.42, metalness: 0.04 });
  const cliffMat = new T.MeshStandardMaterial({ map: marbleTex, color: 0xdecbb4, roughness: 0.82, metalness: 0.02 });
  const friezeMat = new T.MeshStandardMaterial({ color: 0xac5c50, roughness: 0.64 });
  const giltMat = new T.MeshStandardMaterial({ color: 0xdab66b, roughness: 0.30, metalness: 0.70 });
  const bronzeMat = new T.MeshStandardMaterial({ color: 0x3b4d50, roughness: 0.42, metalness: 0.55 });
  const cypressMat = new T.MeshStandardMaterial({ color: 0x486251, roughness: 0.85 });
  const oliveMat = new T.MeshStandardMaterial({ color: 0x6d8163, roughness: 0.88 });
  const barkMat = new T.MeshStandardMaterial({ color: 0x5b4637, roughness: 0.92 });
  const timberMat = new T.MeshStandardMaterial({ color: 0x6a412e, roughness: 0.72 });
  const crimsonMat = new T.MeshStandardMaterial({ color: 0x9b4338, roughness: 0.64 });

  // --- 1. Circular Parian Marble Tholos Sanctuary of Aphrodite on East Promontory ---
  const sanctuaryIsle = new T.Group();
  sanctuaryIsle.position.set(22, 0, -29);
  sanctuaryIsle.add(makeHeadland(13.2, 10.6, 3.5, 411, cliffMat, oliveMat));

  const tholos = new T.Group();
  tholos.position.y = 2.95;
  // 3-step circular marble crepidoma
  for (let s = 0; s < 3; s++) {
    const step = new T.Mesh(new T.CylinderGeometry(7.2 - s * 0.48, 7.45 - s * 0.48, 0.36, 48), marbleMat);
    step.position.y = s * 0.36;
    tholos.add(step);
  }
  const podiumY = 1.08;

  // Cylindrical inner marble cella with bronze sanctuary portal
  const cella = new T.Mesh(new T.CylinderGeometry(3.8, 3.8, 5.4, 36), marbleMat);
  cella.position.y = podiumY + 2.7;
  tholos.add(cella);
  const doorArch = new T.Mesh(new T.BoxGeometry(2.3, 3.9, 0.45), giltMat);
  doorArch.position.set(-1.9, podiumY + 2.0, 3.25);
  doorArch.rotation.y = -0.52;
  tholos.add(doorArch);
  const doorInner = new T.Mesh(new T.BoxGeometry(1.9, 3.5, 0.50), bronzeMat);
  doorInner.position.copy(doorArch.position);
  doorInner.rotation.y = -0.52;
  tholos.add(doorInner);

  // Peripteral ring of 12 fluted Ionic columns
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const col = makeIonicColumn(5.6, 0.34, marbleMat, giltMat);
    col.position.set(Math.cos(a) * 5.65, podiumY, Math.sin(a) * 5.65);
    col.rotation.y = -a + PI / 2;
    tholos.add(col);
  }

  // Circular entablature, terracotta frieze & conical marble tholos dome with golden finial
  const ringArch = new T.Mesh(new T.CylinderGeometry(6.25, 6.25, 0.54, 48), marbleMat);
  ringArch.position.y = podiumY + 5.87;
  tholos.add(ringArch);
  const ringFrieze = new T.Mesh(new T.CylinderGeometry(6.16, 6.16, 0.40, 48), friezeMat);
  ringFrieze.position.y = podiumY + 6.32;
  tholos.add(ringFrieze);
  const dome = new T.Mesh(new T.ConeGeometry(6.55, 2.65, 48), marbleMat);
  dome.position.y = podiumY + 7.82;
  tholos.add(dome);
  const finial = new T.Mesh(new T.SphereGeometry(0.38, 16, 12), giltMat);
  finial.position.y = podiumY + 9.30;
  tholos.add(finial);

  sanctuaryIsle.add(tholos);

  // Flanking Mediterranean cypresses around the Tholos sanctuary
  [
    [-9.2, 2.2, 7.6], [-10.6, 0.8, 6.2], [-8.2, 4.4, 5.5],
    [8.6, 2.6, 8.0], [10.2, 1.2, 6.6], [7.8, 4.8, 5.6],
    [9.2, -3.8, 7.0], [-8.6, -4.6, 6.5]
  ].forEach(([tx, tz, th], i) => {
    const tree = makeFlameCypress(th, 600 + i * 19, cypressMat, barkMat);
    tree.position.set(tx, 1.9, tz);
    sanctuaryIsle.add(tree);
  });
  root.add(sanctuaryIsle);

  // --- 2. Ancient Aegean Galley with Solar-Medallion Sail on West Horizon ---
  const galley = new T.Group();
  galley.position.set(-18.2, 0.08, -24.2);
  galley.rotation.y = 0.44;

  const hullLen = 11.8;
  const hullGeo = new T.CylinderGeometry(1.32, 0.82, hullLen, 20, 14, false, 0, PI);
  hullGeo.rotateZ(PI / 2);
  hullGeo.rotateX(PI);
  const hp = hullGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const t = x / (hullLen * 0.5);
    const tap = Math.max(0.06, 1 - Math.pow(Math.abs(t), 2.1));
    hp.setXYZ(i, x, y * (0.7 + 0.3 * tap) + t * t * 1.15, z * tap);
  }
  hullGeo.computeVertexNormals();
  const hull = new T.Mesh(hullGeo, timberMat);
  hull.position.y = 0.92;
  galley.add(hull);

  const gunwale = new T.Mesh(new T.BoxGeometry(hullLen * 0.88, 0.18, 2.08), crimsonMat);
  gunwale.position.y = 1.16;
  galley.add(gunwale);

  for (const dir of [-1, 1]) {
    const c = new T.CatmullRomCurve3([
      vec(dir * 5.2, 1.4, 0), vec(dir * 6.3, 2.4, 0), vec(dir * 6.55, 3.35, 0), vec(dir * 6.0, 3.65, 0)
    ]);
    galley.add(new T.Mesh(new T.TubeGeometry(c, 16, 0.14, 8, false), crimsonMat));
  }

  const mast = new T.Mesh(new T.CylinderGeometry(0.11, 0.16, 8.6, 10), timberMat);
  mast.position.set(0.2, 4.9, 0);
  galley.add(mast);
  const yard = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 7.6, 8), timberMat);
  yard.rotation.z = PI / 2;
  yard.position.set(0.2, 7.55, 0);
  galley.add(yard);

  const sailGeo = new T.PlaneGeometry(7.0, 5.1, 20, 14);
  const sp = sailGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const u = sp.getX(i) / 3.5, v = sp.getY(i) / 2.55;
    sp.setZ(i, (1 - u * u * 0.55) * (1 - v * v * 0.72) * 1.18);
  }
  sailGeo.computeVertexNormals();
  const sail = new T.Mesh(sailGeo, new T.MeshStandardMaterial({ map: createAegeanSail(), side: T.DoubleSide, roughness: 0.76 }));
  sail.position.set(0.2, 4.95, 0.25);
  galley.add(sail);

  const pen = new T.Shape();
  pen.moveTo(0, 0); pen.lineTo(-2.1, -0.25); pen.lineTo(0, -0.52); pen.closePath();
  const penMesh = new T.Mesh(new T.ShapeGeometry(pen), crimsonMat);
  penMesh.material.side = T.DoubleSide;
  penMesh.position.set(0.2, 9.15, 0);
  galley.add(penMesh);

  const stayMat = new T.LineBasicMaterial({ color: 0x6f5a44, transparent: true, opacity: 0.75 });
  for (const [ax, ay, bx, by] of [[0.2, 8.6, 5.8, 2.5], [0.2, 8.6, -5.8, 2.5], [3.8, 7.55, 4.8, 1.7], [-3.4, 7.55, -4.8, 1.7]]) {
    galley.add(new T.Line(new T.BufferGeometry().setFromPoints([vec(ax, ay, 0), vec(bx, by, 0)]), stayMat));
  }
  for (let k = -3; k <= 3; k++) {
    for (const s of [-1, 1]) {
      const oar = new T.Mesh(new T.CylinderGeometry(0.03, 0.045, 3.2, 6), timberMat);
      oar.position.set(k * 0.92, 0.45, s * 1.65);
      oar.rotation.x = s * 1.18;
      galley.add(oar);
    }
  }
  root.add(galley);

  // --- 3. Sunken Ionic Ruin Shoal & Distant Aegean Islets ---
  const ruins = new T.Group();
  ruins.position.set(-11.2, 0, 1.2);
  ruins.add(makeHeadland(3.4, 2.8, 0.85, 622, cliffMat, oliveMat));
  const c1 = makeIonicColumn(6.5, 0.40, marbleMat, giltMat);
  c1.position.set(-0.6, 0.35, -0.8);
  const c2 = makeIonicColumn(3.2, 0.38, marbleMat, giltMat);
  c2.position.set(1.1, 0.2, 0.9);
  c2.rotation.z = 0.05;
  ruins.add(c1, c2);
  root.add(ruins);

  for (const [ix, iz, rx, rz, h, sd] of [
    [-27, 6, 8.5, 6.2, 2.8, 711],
    [25, 16, 9.2, 7.0, 3.2, 729],
    [-11, 28, 7.8, 5.8, 2.4, 743],
    [11, 1.2, 2.5, 2.2, 0.75, 759]
  ]) {
    const isl = makeHeadland(rx, rz, h, sd, cliffMat, oliveMat);
    isl.position.set(ix, 0, iz);
    if (rx > 5) {
      for (let t = 0; t < 4; t++) {
        const cy = makeFlameCypress(4.5 + (t % 3) * 1.4, sd + t * 13, cypressMat, barkMat);
        cy.position.set((t - 1.5) * 1.6, h * 0.65, ((t % 2) - 0.5) * 2.2);
        isl.add(cy);
      }
    }
    root.add(isl);
  }

  // --- 4. Semicircular Marble Sea-Gallery Rotunda Behind Viewer (z = +17.5) ---
  const gallery = new T.Group();
  gallery.position.set(0, 0, 17.5);
  for (let s = 0; s < 3; s++) {
    const step = new T.Mesh(new T.CylinderGeometry(6.4 - s * 0.45, 6.6 - s * 0.45, 0.34, 48), marbleMat);
    step.position.y = 0.15 + s * 0.34;
    gallery.add(step);
  }
  const floorY = 1.02;
  const colR = 4.9;
  for (let i = -5; i <= 5; i++) {
    if (Math.abs(i) <= 1) continue;
    const a = i * 0.27;
    const col = makeIonicColumn(5.3, 0.30, marbleMat, giltMat);
    col.position.set(Math.sin(a) * colR, floorY, Math.cos(a) * colR);
    gallery.add(col);
  }
  const arcPts = [];
  for (let s = 0; s <= 32; s++) {
    const a = -1.42 + (s / 32) * 2.84;
    arcPts.push(vec(Math.sin(a) * colR, 0, Math.cos(a) * colR));
  }
  const beam = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(arcPts), 36, 0.42, 4, false), marbleMat);
  beam.scale.set(1, 0.72, 1);
  beam.position.y = floorY + 5.52;
  gallery.add(beam);

  const velvetMat = new T.MeshStandardMaterial({ color: 0xa8554e, roughness: 0.76, side: T.DoubleSide });
  for (const sx of [-2.25, 2.25]) {
    const dg = new T.PlaneGeometry(1.15, 4.7, 10, 12);
    const dp = dg.attributes.position;
    for (let i = 0; i < dp.count; i++) dp.setZ(i, Math.sin(dp.getX(i) * 11) * 0.10 + Math.cos(dp.getY(i) * 0.6) * 0.06);
    dg.computeVertexNormals();
    const drape = new T.Mesh(dg, velvetMat);
    drape.position.set(sx, floorY + 2.75, 2.55);
    drape.rotation.y = PI;
    gallery.add(drape);
  }

  const pH = 4.25, pW = pH * (4014 / 5670);
  const easelFrame = new T.Mesh(new T.BoxGeometry(pW + 0.34, pH + 0.34, 0.16), giltMat);
  easelFrame.position.set(0, floorY + 2.65, 2.35);
  gallery.add(easelFrame);

  const canvasMesh = new T.Mesh(new T.PlaneGeometry(pW, pH), new T.MeshBasicMaterial({ map: makeTex(photoImg, { aniso: 8 }) }));
  canvasMesh.position.set(0, floorY + 2.65, 2.25);
  canvasMesh.rotation.y = PI;
  gallery.add(canvasMesh);

  root.add(gallery);

  return {
    root,
    galley,
    update(t) {
      galley.position.y = 0.08 + Math.sin(t * 0.90) * 0.09;
      galley.rotation.z = Math.sin(t * 0.84 + 0.6) * 0.027;
      galley.rotation.x = Math.cos(t * 0.66) * 0.015;
    }
  };
}
