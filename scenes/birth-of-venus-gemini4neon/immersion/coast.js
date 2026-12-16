// Classical Aegean 3D architectural world:
// - Giant iridescent ribbed scallop shell (Pecten) with nacre mother-of-pearl shader
// - East promontory with Pentelic marble Doric temple, terracotta pediment frieze, & cypress groves
// - West ancient Greek bireme/galley with billowing striped linen sail & bronze-tipped oars
// - Sunken marble ruin columns emerging from turquoise shoals
// - Floating semicircular marble Sea-Gallery Pavilion framing the full HD Bouguereau painting
import * as T from 'three';
import { PI, TAU, makeRng, marbleTexture, sailTexture, textureFromImage } from './art.js';

export function makeScallopShell() {
  const group = new T.Group();

  // Parametric giant fluted Pecten scallop valve: 21 radial flutes, scalloped edge, pearl beads
  const U = 96; // angular
  const V = 40; // radial
  const pos = [];
  const uv = [];
  const idx = [];

  for (let j = 0; j <= V; j++) {
    const r = j / V;
    for (let i = 0; i <= U; i++) {
      const u = i / U;
      const theta = (u - 0.5) * PI * 1.16; // Smooth cradling pearl cup opening forward (+Z) & laterally
      const fan = Math.cos(theta * 0.42);
      const radiusX = 2.08 * Math.pow(r, 0.88);
      const radiusZ = 1.46 * Math.pow(r, 0.88);

      // 15 gentle classical rounded flutes (soft scalloped rim, never spiky)
      const ribWave = Math.cos(u * 15 * TAU);
      const ribAmp = (0.028 + 0.034 * Math.pow(r, 1.35)) * (0.4 + 0.6 * fan);
      const edgeScallop = 1.0 + 0.018 * Math.pow(r, 2.4) * ribWave;

      // Graceful buoyant shell cradle: hinge at back (-Z), fluted fan sweeping forward (+Z)
      const bowl = -0.26 * Math.sin(r * PI * 0.72) + 0.42 * Math.pow(r, 2.2);
      const x = Math.sin(theta) * radiusX * edgeScallop;
      const z = Math.cos(theta) * radiusZ * edgeScallop - 0.58;
      const y = bowl + ribWave * ribAmp + 0.12;

      pos.push(x, y, z);
      uv.push(u, r);
    }
  }
  for (let j = 0; j < V; j++) {
    for (let i = 0; i < U; i++) {
      const a = j * (U + 1) + i;
      const b = a + 1;
      const c = a + U + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  // Shell hinge ears (auricles) at back base
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  // Custom iridescent mother-of-pearl nacre shader (warm pearl-rose inner, cream-coral ribs outer)
  const nacreMat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      uSunDir: { value: new T.Vector3(-0.48, 0.24, -0.84).normalize() }
    },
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
      uniform vec3 uSunDir;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vWNorm);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float ndotv = max(0.0, dot(N, V));
        float ndotl = dot(N, L) * 0.5 + 0.5;
        float rib = cos(vUv.x * 17.0 * 6.2831853) * 0.5 + 0.5;

        // Subtle pearlescent thin-film iridescence (rose-opal-champagne, never neon plastic)
        float phase = (1.0 - ndotv) * 4.2 + vUv.y * 2.2 + rib * 0.5;
        vec3 irid = vec3(
          0.98 + 0.06 * sin(phase),
          0.91 + 0.06 * sin(phase + 2.1),
          0.90 + 0.07 * sin(phase + 4.2)
        );
        vec3 innerBase = mix(vec3(0.95, 0.87, 0.85), vec3(0.99, 0.96, 0.92), vUv.y) * irid;
        vec3 outerBase = mix(vec3(0.86, 0.75, 0.70), vec3(0.94, 0.88, 0.83), rib);
        vec3 base = gl_FrontFacing ? innerBase : outerBase;

        // Golden scalloped lip tint along outer 7% edge
        float lip = smoothstep(0.91, 0.995, vUv.y);
        base = mix(base, vec3(0.88, 0.74, 0.48), lip * 0.55);

        float diff = 0.42 + 0.68 * ndotl;
        float skyFill = (N.y * 0.5 + 0.5) * 0.16;
        float spec = pow(max(0.0, dot(N, H)), 48.0) * 0.42;
        float fres = pow(1.0 - ndotv, 3.0) * 0.22;

        vec3 col = base * (diff + skyFill) + vec3(1.0, 0.95, 0.86) * (spec + fres);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const shellMesh = new T.Mesh(geo, nacreMat);
  group.add(shellMesh);

  // Delicate luminous pearls nestled inside the scalloped rim
  const pearlGeo = new T.SphereGeometry(0.036, 12, 10);
  const pearlMat = new T.MeshStandardMaterial({
    color: 0xfff7ee,
    roughness: 0.18,
    metalness: 0.12,
    emissive: 0x261c16,
    emissiveIntensity: 0.25
  });
  for (let k = 0; k < 13; k++) {
    const u = (k + 1) / 14;
    const theta = (u - 0.5) * PI * 1.08;
    const r = 0.87;
    const px = Math.sin(theta) * 2.08 * Math.pow(r, 0.88);
    const pz = Math.cos(theta) * 1.46 * Math.pow(r, 0.88) - 0.58;
    const py = -0.26 * Math.sin(r * PI * 0.72) + 0.42 * Math.pow(r, 2.2) + 0.16;
    const pearl = new T.Mesh(pearlGeo, pearlMat);
    pearl.position.set(px, py, pz);
    group.add(pearl);
  }

  group.position.set(0, 0.04, 0);
  return group;
}

// Fluted Greek column with Attic base and Doric/Ionic echinus capital
function makeColumn(height, radius, marbleMat, goldMat) {
  const g = new T.Group();
  const base = new T.Mesh(new T.CylinderGeometry(radius * 1.32, radius * 1.42, height * 0.06, 16), marbleMat);
  base.position.y = height * 0.03;
  g.add(base);

  // Fluted shaft using radial modulation
  const shaftGeo = new T.CylinderGeometry(radius * 0.88, radius, height * 0.86, 32, 6);
  const p = shaftGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.01) {
      const a = Math.atan2(z, x);
      const flute = 1.0 - 0.055 * Math.pow(Math.abs(Math.sin(a * 8)), 0.75);
      p.setX(i, x * flute);
      p.setZ(i, z * flute);
    }
  }
  shaftGeo.computeVertexNormals();
  const shaft = new T.Mesh(shaftGeo, marbleMat);
  shaft.position.y = height * 0.49;
  g.add(shaft);

  const neck = new T.Mesh(new T.CylinderGeometry(radius * 1.24, radius * 0.90, height * 0.05, 16), goldMat);
  neck.position.y = height * 0.935;
  g.add(neck);

  const abacus = new T.Mesh(new T.BoxGeometry(radius * 2.65, height * 0.05, radius * 2.65), marbleMat);
  abacus.position.y = height * 0.975;
  g.add(abacus);
  return g;
}

// Naturalistic Mediterranean Italian Cypress (Cupressus sempervirens): slender organic flame silhouette
function makeCypress(height, seed, leafMat, trunkMat) {
  const rng = makeRng(seed);
  const g = new T.Group();
  const trunk = new T.Mesh(new T.CylinderGeometry(0.08, 0.15, height * 0.24, 7), trunkMat);
  trunk.position.y = height * 0.12;
  g.add(trunk);

  // Tapered flame-shaped sculpted foliage column with organic painterly bumps
  const segs = 12;
  const colGeo = new T.CylinderGeometry(0.06, 0.22, height * 0.84, 12, segs);
  const p = colGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = Math.max(0, Math.min(1, y / (height * 0.84) + 0.5)); // clamped [0..1] avoids NaN
    const profile = Math.sin(Math.pow(t, 0.62) * PI) * 0.92 + (1 - t) * 0.18;
    const a = Math.atan2(z, x);
    const ruffle = 1 + 0.14 * Math.sin(a * 5 + t * 14 + seed) + 0.08 * Math.cos(t * 22 - a * 3);
    const r = height * 0.112 * profile * ruffle;
    const curR = Math.hypot(x, z);
    if (curR > 1e-4) {
      p.setXYZ(i, (x / curR) * r, y, (z / curR) * r);
    }
  }
  colGeo.computeVertexNormals();
  const foliage = new T.Mesh(colGeo, leafMat);
  foliage.position.y = height * 0.56;
  g.add(foliage);

  // Extra soft organic shoulder puffs near lower third
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + rng() * 0.6;
    const puff = new T.Mesh(new T.DodecahedronGeometry(height * (0.075 + rng() * 0.03), 1), leafMat);
    puff.scale.set(0.85, 1.55, 0.85);
    puff.position.set(Math.cos(a) * height * 0.055, height * (0.30 + rng() * 0.28), Math.sin(a) * height * 0.055);
    g.add(puff);
  }
  return g;
}

function makeRockIsland(radiusX, radiusZ, height, seed, stoneMat, mossMat) {
  const rng = makeRng(seed);
  const g = new T.Group();
  const geo = new T.DodecahedronGeometry(1, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    let y = p.getY(i);
    let z = p.getZ(i);
    const n = 0.84 + 0.28 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed * 0.5);
    y = y > 0 ? Math.pow(y, 0.75) * height : y * height * 0.55;
    p.setXYZ(i, x * radiusX * n, y, z * radiusZ * n);
  }
  geo.computeVertexNormals();
  const rock = new T.Mesh(geo, stoneMat);
  rock.position.y = -height * 0.12;
  g.add(rock);

  // Mediterranean olive & coastal shrubs
  for (let i = 0; i < 12; i++) {
    const a = rng() * TAU;
    const d = (0.28 + rng() * 0.55);
    const bush = new T.Mesh(new T.DodecahedronGeometry(0.65 + rng() * 0.85, 1), mossMat);
    bush.scale.set(1.2, 0.62, 1.1);
    bush.position.set(Math.cos(a) * radiusX * d, height * (0.45 + rng() * 0.35), Math.sin(a) * radiusZ * d);
    g.add(bush);
  }
  return g;
}

export function makeCoastWorld(photoImg) {
  const root = new T.Group();
  const mTex = marbleTexture(1879);
  const marbleMat = new T.MeshStandardMaterial({ map: mTex, color: 0xf6efe4, roughness: 0.44, metalness: 0.04 });
  const warmStoneMat = new T.MeshStandardMaterial({ map: mTex, color: 0xdccbb4, roughness: 0.82, metalness: 0.02 });
  const terracottaMat = new T.MeshStandardMaterial({ color: 0xb05f52, roughness: 0.65, metalness: 0.05 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xd8b468, roughness: 0.32, metalness: 0.68 });
  const bronzeMat = new T.MeshStandardMaterial({ color: 0x3f4e52, roughness: 0.42, metalness: 0.55 });
  const cypressMat = new T.MeshStandardMaterial({ color: 0x4b6352, roughness: 0.86 });
  const oliveMat = new T.MeshStandardMaterial({ color: 0x6f8264, roughness: 0.88 });
  const trunkMat = new T.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.92 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x6c4330, roughness: 0.72 });
  const woodTrimMat = new T.MeshStandardMaterial({ color: 0x9c4639, roughness: 0.65 });

  // --- 1. East Promontory & Pentelic Marble Temple of Aphrodite ---
  const templeSite = new T.Group();
  templeSite.position.set(22, 0, -29);
  templeSite.rotation.y = -0.58;
  templeSite.add(makeRockIsland(13.5, 10.5, 3.6, 401, warmStoneMat, oliveMat));

  const temple = new T.Group();
  temple.position.y = 3.0;
  // 3-step marble crepidoma
  for (let s = 0; s < 3; s++) {
    const step = new T.Mesh(new T.BoxGeometry(12.8 - s * 0.7, 0.36, 15.8 - s * 0.7), marbleMat);
    step.position.y = s * 0.36;
    temple.add(step);
  }
  const deckY = 1.08;
  // Inner cella sanctuary with terracotta panels & bronze-gold doors
  const cella = new T.Mesh(new T.BoxGeometry(7.2, 5.4, 9.8), marbleMat);
  cella.position.set(0, deckY + 2.7, 0);
  temple.add(cella);
  const doorFrame = new T.Mesh(new T.BoxGeometry(3.2, 4.4, 0.26), goldMat);
  doorFrame.position.set(0, deckY + 2.25, 4.92);
  temple.add(doorFrame);
  const doorPanel = new T.Mesh(new T.BoxGeometry(2.7, 4.0, 0.30), bronzeMat);
  doorPanel.position.set(0, deckY + 2.2, 4.94);
  temple.add(doorPanel);
  // Decorative terracotta side piers
  for (const sx of [-2.4, 2.4]) {
    const pier = new T.Mesh(new T.BoxGeometry(1.1, 4.5, 0.22), terracottaMat);
    pier.position.set(sx, deckY + 2.3, 4.91);
    temple.add(pier);
  }

  // Peripteral colonnade: 6 front/back, 7 along sides
  const colPositions = [];
  for (let i = 0; i < 6; i++) {
    const x = -5.0 + i * 2.0;
    colPositions.push([x, 6.4], [x, -6.4]);
  }
  for (let j = 1; j < 6; j++) {
    const z = -6.4 + j * (12.8 / 6);
    colPositions.push([-5.0, z], [5.0, z]);
  }
  for (const [cx, cz] of colPositions) {
    const col = makeColumn(5.6, 0.36, marbleMat, goldMat);
    col.position.set(cx, deckY, cz);
    temple.add(col);
  }

  // Entablature & terracotta frieze band
  const architrave = new T.Mesh(new T.BoxGeometry(11.4, 0.56, 14.2), marbleMat);
  architrave.position.y = deckY + 5.88;
  temple.add(architrave);
  const frieze = new T.Mesh(new T.BoxGeometry(11.1, 0.42, 13.9), terracottaMat);
  frieze.position.y = deckY + 6.32;
  temple.add(frieze);
  const cornice = new T.Mesh(new T.BoxGeometry(11.8, 0.34, 14.6), marbleMat);
  cornice.position.y = deckY + 6.66;
  temple.add(cornice);

  // Classical triangular pediment & pitched marble roof
  const pedShape = new T.Shape();
  pedShape.moveTo(-5.85, 0);
  pedShape.lineTo(5.85, 0);
  pedShape.lineTo(0, 2.15);
  pedShape.closePath();
  const pedGeo = new T.ExtrudeGeometry(pedShape, { depth: 14.2, bevelEnabled: false });
  pedGeo.translate(0, 0, -7.1);
  const roof = new T.Mesh(pedGeo, marbleMat);
  roof.position.y = deckY + 6.82;
  temple.add(roof);

  // Gilded sunburst pediment relief & apex acroterion
  for (let k = -4; k <= 4; k++) {
    const ray = new T.Mesh(new T.BoxGeometry(0.16, 1.25 - Math.abs(k) * 0.16, 0.18), goldMat);
    ray.position.set(k * 0.55, deckY + 7.55 - Math.abs(k) * 0.12, 7.12);
    ray.rotation.z = -k * 0.19;
    temple.add(ray);
  }
  const acro = new T.Mesh(new T.OctahedronGeometry(0.36, 1), goldMat);
  acro.position.set(0, deckY + 9.25, 7.1);
  temple.add(acro);

  templeSite.add(temple);

  // Cypress groves flanking the sanctuary
  const treeSpecs = [
    [-9.2, 2.2, 7.8], [-10.8, 1.5, 6.2], [-8.0, 4.4, 5.4],
    [8.8, 2.8, 8.2], [10.4, 1.6, 6.8], [7.8, 5.0, 5.8],
    [9.6, -4.0, 7.2], [-8.8, -5.0, 6.6]
  ];
  treeSpecs.forEach(([tx, tz, th], i) => {
    const tree = makeCypress(th, 510 + i * 17, cypressMat, trunkMat);
    tree.position.set(tx, 1.9, tz);
    templeSite.add(tree);
  });
  root.add(templeSite);

  // --- 2. Ancient Greek Galley / Bireme Sailing on West Horizon ---
  const ship = new T.Group();
  ship.position.set(-18.5, 0.08, -24.5);
  ship.rotation.y = 0.42;

  // Sculpted curved wooden hull
  const hullLen = 11.8;
  const hullGeo = new T.CylinderGeometry(1.32, 0.82, hullLen, 20, 14, false, 0, PI);
  hullGeo.rotateZ(PI / 2);
  hullGeo.rotateX(PI);
  const hp = hullGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i);
    const y = hp.getY(i);
    const z = hp.getZ(i);
    const t = x / (hullLen * 0.5); // -1..1
    const taper = Math.max(0.06, 1 - Math.pow(Math.abs(t), 2.1));
    const sheer = Math.pow(t, 2) * 1.15;
    hp.setXYZ(i, x, y * (0.7 + 0.3 * taper) + sheer, z * taper);
  }
  hullGeo.computeVertexNormals();
  const hull = new T.Mesh(hullGeo, woodMat);
  hull.position.y = 0.92;
  ship.add(hull);

  // Crimson gunwale trim & swan-neck prow/stern posts
  const rail = new T.Mesh(new T.BoxGeometry(hullLen * 0.88, 0.18, 2.1), woodTrimMat);
  rail.position.y = 1.16;
  ship.add(rail);

  for (const dir of [-1, 1]) {
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(dir * 5.2, 1.4, 0),
      new T.Vector3(dir * 6.3, 2.4, 0),
      new T.Vector3(dir * 6.55, 3.35, 0),
      new T.Vector3(dir * 6.05, 3.65, 0)
    ]);
    const post = new T.Mesh(new T.TubeGeometry(curve, 16, 0.14, 8, false), woodTrimMat);
    ship.add(post);
  }

  // Mast, yardarm, pennant, billowing woven linen square sail & oars
  const mast = new T.Mesh(new T.CylinderGeometry(0.11, 0.16, 8.6, 10), woodMat);
  mast.position.set(0.2, 4.9, 0);
  ship.add(mast);
  const yard = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 7.6, 8), woodMat);
  yard.rotation.z = PI / 2;
  yard.position.set(0.2, 7.55, 0);
  ship.add(yard);

  const sailGeo = new T.PlaneGeometry(7.0, 5.1, 20, 14);
  const sp = sailGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const u = x / 3.5;
    const v = y / 2.55;
    // Graceful billowing belly pushed by dawn sea breeze
    const belly = (1 - u * u * 0.55) * (1 - v * v * 0.72) * 1.15;
    sp.setZ(i, belly);
  }
  sailGeo.computeVertexNormals();
  const sailMat = new T.MeshStandardMaterial({
    map: sailTexture(),
    side: T.DoubleSide,
    roughness: 0.78
  });
  const sail = new T.Mesh(sailGeo, sailMat);
  sail.position.set(0.2, 4.95, 0.25);
  ship.add(sail);

  // Crimson masthead pennant
  const penShape = new T.Shape();
  penShape.moveTo(0, 0);
  penShape.lineTo(-2.1, -0.25);
  penShape.lineTo(0, -0.52);
  penShape.closePath();
  const pennant = new T.Mesh(new T.ShapeGeometry(penShape), woodTrimMat);
  pennant.material.side = T.DoubleSide;
  pennant.position.set(0.2, 9.15, 0);
  ship.add(pennant);

  // Stay ropes
  const ropeMat = new T.LineBasicMaterial({ color: 0x6f5a44, transparent: true, opacity: 0.75 });
  for (const [ax, ay, bx, by] of [
    [0.2, 8.6, 5.8, 2.5], [0.2, 8.6, -5.8, 2.5],
    [3.8, 7.55, 4.8, 1.7], [-3.4, 7.55, -4.8, 1.7]
  ]) {
    const rGeo = new T.BufferGeometry().setFromPoints([new T.Vector3(ax, ay, 0), new T.Vector3(bx, by, 0)]);
    ship.add(new T.Line(rGeo, ropeMat));
  }

  // Row of classical oars dipping softly toward water
  for (let k = -3; k <= 3; k++) {
    for (const side of [-1, 1]) {
      const oar = new T.Mesh(new T.CylinderGeometry(0.03, 0.045, 3.2, 6), woodMat);
      oar.position.set(k * 0.92, 0.45, side * 1.65);
      oar.rotation.x = side * 1.18;
      ship.add(oar);
    }
  }
  root.add(ship);

  // --- 3. Sunken Ruin Columns & Distant Scenic Isles ---
  const ruins = new T.Group();
  ruins.position.set(-11.2, 0, 1.2);
  ruins.add(makeRockIsland(3.4, 2.8, 0.85, 612, warmStoneMat, oliveMat));
  const tallCol = makeColumn(6.6, 0.42, marbleMat, goldMat);
  tallCol.position.set(-0.6, 0.35, -0.8);
  ruins.add(tallCol);
  const brokenCol = makeColumn(3.3, 0.40, marbleMat, goldMat);
  brokenCol.position.set(1.1, 0.2, 0.9);
  brokenCol.rotation.z = 0.05;
  ruins.add(brokenCol);
  root.add(ruins);

  // Flanking poetic rocky shoals & distant temple silhouette on far horizon
  for (const [ix, iz, rx, rz, h, s] of [
    [-27, 6, 8.5, 6.2, 2.8, 701],
    [25, 16, 9.2, 7.0, 3.2, 719],
    [-11, 28, 7.8, 5.8, 2.4, 733],
    [11, 1.2, 2.5, 2.2, 0.75, 749]
  ]) {
    const isle = makeRockIsland(rx, rz, h, s, warmStoneMat, oliveMat);
    isle.position.set(ix, 0, iz);
    if (rx > 5) {
      for (let t = 0; t < 4; t++) {
        const cy = makeCypress(4.5 + (t % 3) * 1.4, s + t * 13, cypressMat, trunkMat);
        cy.position.set((t - 1.5) * 1.6, h * 0.65, ((t % 2) - 0.5) * 2.2);
        isle.add(cy);
      }
    }
    root.add(isle);
  }

  // --- 4. Floating Semicircular Sea-Gallery Pavilion (Behind Viewer at z = +17) ---
  // Displays the full 4014x5670 HD original Bouguereau painting for live 3D comparison!
  const gallery = new T.Group();
  gallery.position.set(0, 0, 17.5);

  // Circular stepped marble plinth rising from sea
  for (let s = 0; s < 3; s++) {
    const disc = new T.Mesh(new T.CylinderGeometry(6.4 - s * 0.45, 6.6 - s * 0.45, 0.34, 48), marbleMat);
    disc.position.y = 0.15 + s * 0.34;
    gallery.add(disc);
  }
  const floorY = 1.02;

  // Semicircular colonnade curving behind the artwork
  const colRad = 4.9;
  for (let i = -5; i <= 5; i++) {
    if (Math.abs(i) <= 1) continue; // Keep center opening wide for the gilded painting easel
    const a = i * 0.27;
    const col = makeColumn(5.3, 0.30, marbleMat, goldMat);
    col.position.set(Math.sin(a) * colRad, floorY, Math.cos(a) * colRad);
    gallery.add(col);
  }

  // Curved marble architrave crowning the pavilion directly over the +Z colonnade
  const arcPts = [];
  for (let s = 0; s <= 32; s++) {
    const a = -1.42 + (s / 32) * 2.84;
    arcPts.push(new T.Vector3(Math.sin(a) * colRad, 0, Math.cos(a) * colRad));
  }
  const arcCurve = new T.CatmullRomCurve3(arcPts);
  const arcGeo = new T.TubeGeometry(arcCurve, 36, 0.42, 4, false);
  arcGeo.scale(1, 0.72, 1);
  const arch = new T.Mesh(arcGeo, marbleMat);
  arch.position.y = floorY + 5.52;
  gallery.add(arch);

  // Draped crimson-terracotta classical salon curtains flanking the painting
  const drapeMat = new T.MeshStandardMaterial({ color: 0xae5b52, roughness: 0.78, side: T.DoubleSide });
  for (const sx of [-2.25, 2.25]) {
    const dGeo = new T.PlaneGeometry(1.15, 4.7, 10, 12);
    const dp = dGeo.attributes.position;
    for (let i = 0; i < dp.count; i++) {
      const x = dp.getX(i);
      const y = dp.getY(i);
      dp.setZ(i, Math.sin(x * 11) * 0.10 + Math.cos(y * 0.6) * 0.06);
    }
    dGeo.computeVertexNormals();
    const drape = new T.Mesh(dGeo, drapeMat);
    drape.position.set(sx, floorY + 2.75, 2.55);
    drape.rotation.y = PI;
    gallery.add(drape);
  }

  // Gilded museum frame holding the full-resolution Bouguereau original
  const pH = 4.25;
  const pW = pH * (4014 / 5670);
  const frameBox = new T.Mesh(new T.BoxGeometry(pW + 0.34, pH + 0.34, 0.16), goldMat);
  frameBox.position.set(0, floorY + 2.65, 2.35);
  gallery.add(frameBox);

  const photoTex = textureFromImage(photoImg, { aniso: 8 });
  const paintPlane = new T.Mesh(
    new T.PlaneGeometry(pW, pH),
    new T.MeshBasicMaterial({ map: photoTex })
  );
  paintPlane.position.set(0, floorY + 2.65, 2.25);
  paintPlane.rotation.y = PI; // Faces toward Venus (north / -Z)
  gallery.add(paintPlane);

  root.add(gallery);

  return {
    root,
    ship,
    update(t) {
      // Gentle Aegean swell motion on the galley
      ship.position.y = 0.08 + Math.sin(t * 0.92) * 0.09;
      ship.rotation.z = Math.sin(t * 0.85 + 0.6) * 0.028;
      ship.rotation.x = Math.cos(t * 0.68) * 0.016;
    }
  };
}
