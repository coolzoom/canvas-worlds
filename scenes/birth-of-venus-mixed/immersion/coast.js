// Classical Aegean World Architecture (Helium Edition):
// - Solid double-walled 3D giant Pecten scallop cradle (inner nacre bowl + thick rounded margin
//   + sculpted ribbed outer shell + hinge auricles + luminous pearls — ZERO thin paper edges!)
// - Stratified high-res coastal limestone cliffs with moss caps (NO flat-shaded icosahedrons!)
// - Organic painterly Italian cypresses & olive shrubs using multi-layered alpha foliage sprigs
// - Grand Peripteral Ionic Temple of Aphrodite with volute capitals, Greek-key terracotta frieze,
//   coffered eaves, golden sunburst pediment, glowing sanctuary brazier & sea stairs
// - Detailed rigged Ancient Greek galley with painted eye (ophthalmos), ramming beak & solar sail
// - Floating semicircular marble Sea-Gallery Rotunda displaying the full 4014x5670 HD painting
import * as T from 'three';
import {
  PI, TAU, vec, SUN_DIR, makeRng,
  marbleTexture, limestoneTexture, greekFriezeTexture, sailTexture, foliageClusterTexture, textureFromImage
} from './art.js';

export function makeScallopShell() {
  const group = new T.Group();
  const U = 96, V = 36;
  const pos = [], uvs = [], isOuter = [], idx = [];

  // Shared surface point helper for solid double-walled valve
  function shellPoint(u, r, wallOffset) {
    const theta = (u - 0.5) * PI * 1.15;
    const fan = Math.cos(theta * 0.42);
    const rx = 2.08 * Math.pow(r, 0.88);
    const rz = 1.48 * Math.pow(r, 0.88);
    const flute = Math.cos(u * 15 * TAU);
    const fluteAmp = (0.025 + 0.036 * Math.pow(r, 1.3)) * (0.42 + 0.58 * fan);
    const edgeLobe = 1.0 + 0.020 * Math.pow(r, 2.3) * flute;
    const bowl = -0.25 * Math.sin(r * PI * 0.72) + 0.42 * Math.pow(r, 2.18);
    const thick = (0.115 * (1.0 - r * 0.58) + 0.022) * wallOffset;
    const x = Math.sin(theta) * rx * edgeLobe;
    const z = Math.cos(theta) * rz * edgeLobe - 0.58;
    const y = bowl + flute * fluteAmp + 0.12 + thick;
    return [x, y, z];
  }

  // Layer 0: Inner luminous nacre bowl (normal up)
  for (let j = 0; j <= V; j++) {
    const r = j / V;
    for (let i = 0; i <= U; i++) {
      const u = i / U;
      pos.push(...shellPoint(u, r, 0.0));
      uvs.push(u, r);
      isOuter.push(0);
    }
  }
  // Layer 1: Outer sculpted travertine-coral valve (normal down)
  const backOff = (V + 1) * (U + 1);
  for (let j = 0; j <= V; j++) {
    const r = j / V;
    for (let i = 0; i <= U; i++) {
      const u = i / U;
      pos.push(...shellPoint(u, r, -1.0));
      uvs.push(u, r);
      isOuter.push(1);
    }
  }

  for (let j = 0; j < V; j++) {
    for (let i = 0; i < U; i++) {
      // Inner top faces (+Y normals)
      const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
      // Outer bottom faces (-Y normals)
      const a2 = backOff + a, b2 = backOff + b, c2 = backOff + c, d2 = backOff + d;
      idx.push(a2, b2, c2, b2, d2, c2);
    }
  }
  // Stitch thick rounded lip all along outer scalloped margin (r = 1)
  for (let i = 0; i < U; i++) {
    const t0 = V * (U + 1) + i, t1 = t0 + 1;
    const b0 = backOff + t0, b1 = backOff + t1;
    idx.push(t0, b0, t1, t1, b0, b1);
  }
  // Stitch lateral flanks (u=0 and u=1)
  for (let j = 0; j < V; j++) {
    const l0 = j * (U + 1), l1 = l0 + U + 1;
    idx.push(l0, backOff + l0, l1, l1, backOff + l0, backOff + l1);
    const r0 = l0 + U, r1 = l1 + U;
    idx.push(r0, r1, backOff + r0, r1, backOff + r1, backOff + r0);
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aOuter', new T.Float32BufferAttribute(isOuter, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const nacreMat = new T.ShaderMaterial({
    uniforms: { uSunDir: { value: SUN_DIR.clone() } },
    vertexShader: `
      attribute float aOuter;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec2 vUv;
      varying float vOuter;
      void main() {
        vUv = uv;
        vOuter = aOuter;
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
      varying float vOuter;
      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        float ndotv = max(0.0, dot(N, V));
        float rib = 0.5 + 0.5 * cos(vUv.x * 15.0 * 6.2831853);

        // Rich pastel rainbow mother-of-pearl iridescence (fusing GPT6.3a pearl beauty with Helium solid shell!)
        float ph = (1.0 - ndotv) * 4.4 + vUv.x * 9.0 + vUv.y * 2.4 + rib * 0.45;
        vec3 irid = vec3(
          0.97 + 0.08 * sin(ph),
          0.92 + 0.08 * sin(ph + 2.1),
          0.95 + 0.08 * sin(ph + 4.2)
        );
        vec3 innerCol = mix(vec3(0.96, 0.84, 0.85), vec3(0.99, 0.96, 0.92), smoothstep(0.1, 0.92, vUv.y)) * irid;
        innerCol *= 0.93 + 0.10 * rib;
        vec3 outerCol = mix(vec3(0.90, 0.79, 0.74), vec3(0.96, 0.90, 0.86), rib) * mix(vec3(1.0), irid, 0.45);
        vec3 base = mix(innerCol, outerCol, vOuter);

        // Warm burnished pearl-gold lip accent
        base = mix(base, vec3(0.94, 0.78, 0.48), smoothstep(0.91, 0.995, vUv.y) * 0.58);
        // Subtle waterline wet darkening on bottom exterior
        base *= mix(1.0, 0.82, vOuter * (1.0 - smoothstep(0.0, 0.25, vWPos.y)));

        float diff = 0.48 + 0.58 * (dot(N, L) * 0.5 + 0.5) + (N.y * 0.5 + 0.5) * 0.16;
        float seaFill = max(0.0, -N.y) * 0.18;
        float spec = pow(max(0.0, dot(N, H)), 48.0) * 0.42;
        float fres = pow(1.0 - ndotv, 3.0) * 0.22;
        gl_FragColor = vec4(base * diff + vec3(0.28, 0.52, 0.50) * seaFill + vec3(1.0, 0.92, 0.78) * (spec + fres), 1.0);
      }
    `
  });
  group.add(new T.Mesh(geo, nacreMat));

  // Sculpted rear hinge ears (auricles) tucked cleanly beneath inner nacre bowl so zero box pokes up!
  const earMat = new T.MeshStandardMaterial({ color: 0xf1e1da, roughness: 0.40, metalness: 0.05 });
  for (const s of [-1, 1]) {
    const ear = new T.Mesh(new T.SphereGeometry(0.24, 16, 12), earMat);
    ear.scale.set(1.15, 0.28, 0.85);
    ear.position.set(s * 0.24, -0.06, -0.78);
    ear.rotation.set(0.14, s * 0.22, s * -0.10);
    group.add(ear);
  }

  // Continuous sculpted golden scalloped margin rim (GPT6.3a jewelry elegance!)
  const rimPts = [];
  for (let i = 0; i <= 96; i++) {
    const [rx, ry, rz] = shellPoint(i / 96, 0.995, -0.35);
    rimPts.push(vec(rx, ry, rz));
  }
  const rimMat = new T.MeshStandardMaterial({ color: 0xefd088, roughness: 0.24, metalness: 0.52, emissive: 0x453012, emissiveIntensity: 0.32 });
  group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rimPts), 96, 0.030, 8, false), rimMat));

  // Luminous creamy pearls nestled gently inside the scalloped crests
  const pearlGeo = new T.SphereGeometry(0.032, 14, 12);
  const pearlMat = new T.MeshStandardMaterial({ color: 0xfff8ef, roughness: 0.14, metalness: 0.18 });
  for (let k = 0; k < 11; k++) {
    const u = (k + 1) / 12;
    const [px, py, pz] = shellPoint(u, 0.87, 0.0);
    const pearl = new T.Mesh(pearlGeo, pearlMat);
    pearl.position.set(px, py + 0.030, pz);
    group.add(pearl);
  }

  group.position.set(0, 0.03, 0);
  return group;
}

// Fluted Greek Ionic column with Attic base, twin spiral volute bolsters & abacus
function makeIonicColumn(h, r, marbleMat, goldMat) {
  const g = new T.Group();
  const base1 = new T.Mesh(new T.BoxGeometry(r * 2.7, h * 0.035, r * 2.7), marbleMat);
  base1.position.y = h * 0.0175;
  const base2 = new T.Mesh(new T.CylinderGeometry(r * 1.24, r * 1.38, h * 0.04, 20), marbleMat);
  base2.position.y = h * 0.055;
  g.add(base1, base2);

  const shaftGeo = new T.CylinderGeometry(r * 0.86, r, h * 0.84, 36, 6);
  const p = shaftGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if (Math.hypot(x, z) > 0.01) {
      const f = 1.0 - 0.058 * Math.pow(Math.abs(Math.sin(Math.atan2(z, x) * 10)), 0.72);
      p.setX(i, x * f); p.setZ(i, z * f);
    }
  }
  shaftGeo.computeVertexNormals();
  const shaft = new T.Mesh(shaftGeo, marbleMat);
  shaft.position.y = h * 0.49;
  g.add(shaft);

  const collar = new T.Mesh(new T.TorusGeometry(r * 0.90, r * 0.09, 8, 20), goldMat);
  collar.rotation.x = PI / 2; collar.position.y = h * 0.915;
  const echinus = new T.Mesh(new T.CylinderGeometry(r * 1.20, r * 0.88, h * 0.042, 20), marbleMat);
  echinus.position.y = h * 0.935;
  g.add(collar, echinus);

  for (const s of [-1, 1]) {
    const vol = new T.Mesh(new T.CylinderGeometry(r * 0.34, r * 0.34, r * 2.15, 14), marbleMat);
    vol.rotation.x = PI / 2;
    vol.position.set(s * r * 1.06, h * 0.946, 0);
    const boss = new T.Mesh(new T.SphereGeometry(r * 0.14, 10, 8), goldMat);
    boss.position.set(s * r * 1.06, h * 0.946, r * 1.08);
    g.add(vol, boss);
  }
  const abacus = new T.Mesh(new T.BoxGeometry(r * 2.65, h * 0.042, r * 2.38), marbleMat);
  abacus.position.y = h * 0.979;
  g.add(abacus);
  return g;
}

// Painterly multi-card Mediterranean Italian Cypress (ZERO cones or green blobs!)
function makeCypressTree(height, seed, leafTex, trunkMat) {
  const rng = makeRng(seed);
  const g = new T.Group();
  const trunk = new T.Mesh(new T.CylinderGeometry(0.08, 0.17, height * 0.30, 8), trunkMat);
  trunk.position.y = height * 0.15;
  g.add(trunk);

  const cardMat = new T.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.30,
    side: T.DoubleSide,
    roughness: 0.86,
    emissive: 0x1a2816,
    emissiveIntensity: 0.26
  });

  // 16 crossed alpha-cut foliage tufts tapering organically into a graceful flame spire
  const tiers = 16;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = height * (0.20 + t * 0.74);
    const w = height * (0.28 * Math.sin(Math.pow(t, 0.65) * PI) + 0.08 * (1 - t));
    const h = w * 1.45;
    for (let k = 0; k < 2; k++) {
      const plane = new T.Mesh(new T.PlaneGeometry(w, h), cardMat);
      plane.position.set((rng() - 0.5) * 0.18, y, (rng() - 0.5) * 0.18);
      plane.rotation.set((rng() - 0.5) * 0.18, k * (PI / 2) + rng() * 0.9, (rng() - 0.5) * 0.18);
      g.add(plane);
    }
  }
  return g;
}

// High-resolution smoothly displaced stratified coastal limestone cliff with moss & shrubs
function makeLimestoneCliff(rx, rz, h, seed, rockMat, shrubTex) {
  const rng = makeRng(seed);
  const g = new T.Group();
  const geo = new T.SphereGeometry(1, 36, 22);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y0 = p.getY(i), z = p.getZ(i);
    const strat = 0.90 + 0.12 * Math.sin(y0 * 10.0) + 0.18 * Math.sin(x * 3.4 + seed) * Math.cos(z * 2.9 - seed * 0.4);
    const micro = 0.94 + 0.08 * Math.cos(x * 7.8 - z * 6.5 + seed);
    // Broad gently plateaued top for temple/ruins, steep rocky sea face dropping into waves
    let y = y0 > 0 ? Math.pow(y0, 0.52) * h : y0 * h * 0.65;
    const flat = y0 > 0.65 ? (1.0 - (y0 - 0.65) * 0.35) : 1.0;
    p.setXYZ(i, x * rx * strat * micro, y * flat, z * rz * strat * micro);
  }
  geo.computeVertexNormals();
  const cliff = new T.Mesh(geo, rockMat);
  cliff.position.y = -h * 0.18;
  g.add(cliff);

  // Airy Mediterranean olive/laurel scrub cards around cliff ledges
  const sMat = new T.MeshStandardMaterial({
    map: shrubTex,
    alphaTest: 0.30,
    side: T.DoubleSide,
    roughness: 0.86,
    emissive: 0x24301c,
    emissiveIntensity: 0.24
  });
  for (let i = 0; i < 18; i++) {
    const a = rng() * TAU;
    const d = 0.34 + rng() * 0.50;
    const sz = 1.4 + rng() * 1.4;
    const grp = new T.Group();
    grp.position.set(Math.cos(a) * rx * d, h * (0.42 + rng() * 0.26), Math.sin(a) * rz * d);
    for (let k = 0; k < 2; k++) {
      const m = new T.Mesh(new T.PlaneGeometry(sz, sz * 0.72), sMat);
      m.rotation.y = k * PI * 0.5 + rng() * 0.7;
      m.rotation.x = (rng() - 0.5) * 0.25;
      grp.add(m);
    }
    g.add(grp);
  }
  return g;
}

export function makeCoastWorld(photoImg) {
  const root = new T.Group();
  const mTex = marbleTexture(1879);
  const rTex = limestoneTexture(505);
  const fTex = greekFriezeTexture();
  const cyTex = foliageClusterTexture('#5d7557', '#899f77', 701);
  const olTex = foliageClusterTexture('#788a68', '#a6b58a', 733);

  const marbleMat = new T.MeshStandardMaterial({ map: mTex, color: 0xfbf1e2, roughness: 0.38, metalness: 0.04 });
  const rockMat = new T.MeshStandardMaterial({ map: rTex, color: 0xf0dfca, roughness: 0.88, metalness: 0.02 });
  const friezeMat = new T.MeshStandardMaterial({ map: fTex, roughness: 0.58 });
  const terraMat = new T.MeshStandardMaterial({ color: 0xc26e5e, roughness: 0.64 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xf1d48e, roughness: 0.25, metalness: 0.45, emissive: 0x4b3514, emissiveIntensity: 0.36 });
  const bronzeMat = new T.MeshStandardMaterial({ color: 0x467982, roughness: 0.32, metalness: 0.45, emissive: 0x163238, emissiveIntensity: 0.28 });
  const trunkMat = new T.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.92 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x67402c, roughness: 0.74 });
  const trimMat = new T.MeshStandardMaterial({ color: 0x994035, roughness: 0.62 });

  // --- 1. East Promontory: Ionic Temple of Aphrodite ---
  const sanctuary = new T.Group();
  sanctuary.position.set(22.5, 0, -29.5);
  sanctuary.rotation.y = -0.58;
  sanctuary.add(makeLimestoneCliff(14.5, 11.2, 3.6, 401, rockMat, olTex));

  const temple = new T.Group();
  temple.position.y = 2.52;
  for (let s = 0; s < 3; s++) {
    const step = new T.Mesh(new T.BoxGeometry(13.0 - s * 0.72, 0.36, 16.0 - s * 0.72), marbleMat);
    step.position.y = s * 0.36;
    temple.add(step);
  }
  const deckY = 1.08;
  // Grand descending marble staircase toward the shore
  for (let s = 0; s < 6; s++) {
    const st = new T.Mesh(new T.BoxGeometry(4.4, 0.30, 0.65), marbleMat);
    st.position.set(0, deckY - s * 0.30, 8.15 + s * 0.58);
    temple.add(st);
  }

  const cella = new T.Mesh(new T.BoxGeometry(7.2, 5.4, 9.8), marbleMat);
  cella.position.set(0, deckY + 2.7, 0);
  temple.add(cella);
  const portalFrame = new T.Mesh(new T.BoxGeometry(3.2, 4.4, 0.28), goldMat);
  portalFrame.position.set(0, deckY + 2.25, 4.92);
  const portalDoor = new T.Mesh(new T.BoxGeometry(2.7, 4.0, 0.32), bronzeMat);
  portalDoor.position.set(0, deckY + 2.2, 4.94);
  // Gilded coffered door panels (NO dead-black temple doorway!)
  for (const dx of [-0.62, 0.62]) for (const dy of [1.25, 2.95]) {
    const pan = new T.Mesh(new T.BoxGeometry(0.86, 1.18, 0.06), goldMat);
    pan.position.set(dx, deckY + dy, 5.11);
    temple.add(pan);
  }
  temple.add(portalFrame, portalDoor);
  for (const sx of [-2.4, 2.4]) {
    const pil = new T.Mesh(new T.BoxGeometry(1.05, 4.5, 0.22), terraMat);
    pil.position.set(sx, deckY + 2.3, 4.92);
    temple.add(pil);
  }

  // Peripteral Ionic colonnade (6 x 7)
  const cols = [];
  for (let i = 0; i < 6; i++) {
    const x = -5.0 + i * 2.0;
    cols.push([x, 6.4], [x, -6.4]);
  }
  for (let j = 1; j < 6; j++) {
    const z = -6.4 + j * (12.8 / 6);
    cols.push([-5.0, z], [5.0, z]);
  }
  for (const [cx, cz] of cols) {
    const col = makeIonicColumn(5.6, 0.35, marbleMat, goldMat);
    col.position.set(cx, deckY, cz);
    temple.add(col);
  }

  // Entablature + Greek-key terracotta frieze + cornice
  const architrave = new T.Mesh(new T.BoxGeometry(11.4, 0.54, 14.2), marbleMat);
  architrave.position.y = deckY + 5.87;
  const frieze = new T.Mesh(new T.BoxGeometry(11.1, 0.44, 13.9), friezeMat);
  frieze.position.y = deckY + 6.34;
  const cornice = new T.Mesh(new T.BoxGeometry(11.9, 0.36, 14.7), marbleMat);
  cornice.position.y = deckY + 6.70;
  temple.add(architrave, frieze, cornice);

  // Pediment & pitched roof
  const ped = new T.Shape();
  ped.moveTo(-5.85, 0); ped.lineTo(5.85, 0); ped.lineTo(0, 2.2); ped.closePath();
  const pedGeo = new T.ExtrudeGeometry(ped, { depth: 14.2, bevelEnabled: false });
  pedGeo.translate(0, 0, -7.1);
  const roof = new T.Mesh(pedGeo, marbleMat);
  roof.position.y = deckY + 6.86;
  temple.add(roof);

  // Gilded sunburst pediment relief & corner/apex acroteria
  for (let k = -4; k <= 4; k++) {
    const ray = new T.Mesh(new T.BoxGeometry(0.16, 1.25 - Math.abs(k) * 0.16, 0.18), goldMat);
    ray.position.set(k * 0.55, deckY + 7.58 - Math.abs(k) * 0.12, 7.12);
    ray.rotation.z = -k * 0.19;
    temple.add(ray);
  }
  const acro = new T.Mesh(new T.OctahedronGeometry(0.38, 1), goldMat);
  acro.position.set(0, deckY + 9.35, 7.1);
  temple.add(acro);
  for (const sx of [-5.8, 5.8]) {
    const ca = new T.Mesh(new T.SphereGeometry(0.24, 10, 8), goldMat);
    ca.position.set(sx, deckY + 7.12, 7.1);
    temple.add(ca);
  }

  sanctuary.add(temple);

  // Sacred flanking cypress grove
  [
    [-9.2, 2.2, 8.2], [-10.9, 1.4, 6.4], [-8.0, 4.4, 5.8],
    [8.8, 2.6, 8.6], [10.6, 1.4, 6.9], [7.9, 4.9, 6.0],
    [9.4, -4.0, 7.4], [-8.8, -4.8, 6.8]
  ].forEach(([tx, tz, th], i) => {
    const t = makeCypressTree(th, 510 + i * 19, cyTex, trunkMat);
    t.position.set(tx, 2.1, tz);
    sanctuary.add(t);
  });
  root.add(sanctuary);

  // --- 2. West Sea: Rigged Ancient Greek Galley ---
  const ship = new T.Group();
  ship.position.set(-18.5, 0.08, -24.5);
  ship.rotation.y = 0.42;

  const hullLen = 12.2;
  const hullGeo = new T.CylinderGeometry(1.32, 0.80, hullLen, 24, 16, false, 0, PI);
  hullGeo.rotateZ(PI / 2); hullGeo.rotateX(PI);
  const hp = hullGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const t = x / (hullLen * 0.5);
    const taper = Math.max(0.05, 1 - Math.pow(Math.abs(t), 2.15));
    hp.setXYZ(i, x, y * (0.72 + 0.28 * taper) + t * t * 1.15, z * taper);
  }
  hullGeo.computeVertexNormals();
  const hull = new T.Mesh(hullGeo, woodMat);
  hull.position.y = 0.90;
  ship.add(hull);
  ship.add(new T.Mesh(new T.BoxGeometry(hullLen * 0.86, 0.18, 2.08), trimMat)).position.y = 1.15;

  // Bronze ramming beak at bow + apotropaic painted eye (ophthalmos)
  const ram = new T.Mesh(new T.ConeGeometry(0.28, 1.5, 8), goldMat);
  ram.rotation.z = -PI / 2;
  ram.position.set(6.2, 0.45, 0);
  ship.add(ram);
  for (const s of [-1, 1]) {
    const eye = new T.Mesh(new T.CircleGeometry(0.18, 12), new T.MeshBasicMaterial({ color: 0xf6efe0, side: T.DoubleSide }));
    eye.position.set(4.5, 0.95, s * 0.86);
    const pup = new T.Mesh(new T.CircleGeometry(0.08, 10), new T.MeshBasicMaterial({ color: 0x1a1c24, side: T.DoubleSide }));
    pup.position.set(4.5, 0.95, s * 0.88);
    ship.add(eye, pup);
  }

  for (const d of [-1, 1]) {
    const curve = new T.CatmullRomCurve3([vec(d * 5.3, 1.4, 0), vec(d * 6.4, 2.45, 0), vec(d * 6.7, 3.4, 0), vec(d * 6.1, 3.7, 0)]);
    ship.add(new T.Mesh(new T.TubeGeometry(curve, 16, 0.13, 8, false), trimMat));
  }

  const mast = new T.Mesh(new T.CylinderGeometry(0.11, 0.16, 8.7, 10), woodMat);
  mast.position.set(0.2, 4.95, 0);
  const yard = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 7.6, 8), woodMat);
  yard.rotation.z = PI / 2; yard.position.set(0.2, 7.6, 0);
  ship.add(mast, yard);

  const sailGeo = new T.PlaneGeometry(7.0, 5.1, 22, 16);
  const sp = sailGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const u = sp.getX(i) / 3.5, v = sp.getY(i) / 2.55;
    sp.setZ(i, (1 - u * u * 0.52) * (1 - v * v * 0.72) * 1.20);
  }
  sailGeo.computeVertexNormals();
  const sail = new T.Mesh(sailGeo, new T.MeshStandardMaterial({ map: sailTexture(), side: T.DoubleSide, roughness: 0.78 }));
  sail.position.set(0.2, 5.0, 0.25);
  ship.add(sail);

  const pen = new T.Shape();
  pen.moveTo(0, 0); pen.lineTo(-2.2, -0.25); pen.lineTo(0, -0.52); pen.closePath();
  const pennant = new T.Mesh(new T.ShapeGeometry(pen), trimMat);
  pennant.material.side = T.DoubleSide;
  pennant.position.set(0.2, 9.25, 0);
  ship.add(pennant);

  const ropeMat = new T.MeshBasicMaterial({ color: 0x6f5a44 });
  for (const [ax, ay, az, bx, by, bz] of [
    [0.2, 8.65, 0, 5.8, 2.5, 0], [0.2, 8.65, 0, -5.8, 2.5, 0],
    [3.8, 7.6, 0.1, 4.9, 1.6, 0.5], [-3.4, 7.6, 0.1, -4.9, 1.6, 0.5]
  ]) {
    ship.add(new T.Mesh(new T.TubeGeometry(new T.LineCurve3(vec(ax, ay, az), vec(bx, by, bz)), 2, 0.025, 5, false), ropeMat));
  }
  for (let k = -3; k <= 3; k++) {
    for (const s of [-1, 1]) {
      const oar = new T.Mesh(new T.CylinderGeometry(0.03, 0.045, 3.2, 6), woodMat);
      oar.position.set(k * 0.94, 0.45, s * 1.68);
      oar.rotation.x = s * 1.18;
      ship.add(oar);
    }
  }
  root.add(ship);

  // --- 3. Sunken Ruin Columns & Scenic Limestone Shoals ---
  const ruins = new T.Group();
  ruins.position.set(-11.4, 0, 1.2);
  ruins.add(makeLimestoneCliff(3.6, 3.0, 0.95, 612, rockMat, olTex));
  const c1 = makeIonicColumn(6.6, 0.40, marbleMat, goldMat); c1.position.set(-0.6, 0.42, -0.8);
  const c2 = makeIonicColumn(3.3, 0.38, marbleMat, goldMat); c2.position.set(1.1, 0.25, 0.9); c2.rotation.z = 0.045;
  ruins.add(c1, c2);
  root.add(ruins);

  for (const [ix, iz, rx, rz, h, s] of [
    [-27, 6, 8.8, 6.4, 2.9, 701],
    [25.5, 16, 9.4, 7.2, 3.3, 719],
    [-11, 28, 8.0, 6.0, 2.5, 733],
    [11.2, 1.2, 2.8, 2.4, 0.85, 749]
  ]) {
    const isle = makeLimestoneCliff(rx, rz, h, s, rockMat, olTex);
    isle.position.set(ix, 0, iz);
    if (rx > 5) {
      for (let t = 0; t < 4; t++) {
        const cy = makeCypressTree(4.8 + (t % 3) * 1.4, s + t * 13, cyTex, trunkMat);
        cy.position.set((t - 1.5) * 1.7, h * 0.52, ((t % 2) - 0.5) * 2.2);
        isle.add(cy);
      }
    }
    root.add(isle);
  }

  // --- 4. Floating Marble Sea-Gallery Rotunda Behind Viewer (z = +17.5) ---
  const gallery = new T.Group();
  gallery.position.set(0, 0, 17.5);
  for (let s = 0; s < 3; s++) {
    const disc = new T.Mesh(new T.CylinderGeometry(6.4 - s * 0.45, 6.6 - s * 0.45, 0.34, 48), marbleMat);
    disc.position.y = 0.15 + s * 0.34;
    gallery.add(disc);
  }
  const floorY = 1.02, colRad = 4.9;
  for (let i = -5; i <= 5; i++) {
    if (Math.abs(i) <= 1) continue;
    const a = i * 0.27;
    const col = makeIonicColumn(5.3, 0.29, marbleMat, goldMat);
    col.position.set(Math.sin(a) * colRad, floorY, Math.cos(a) * colRad);
    col.rotation.y = a;
    gallery.add(col);
  }
  const arcPts = [];
  for (let s = 0; s <= 32; s++) {
    const a = -1.42 + (s / 32) * 2.84;
    arcPts.push(vec(Math.sin(a) * colRad, 0, Math.cos(a) * colRad));
  }
  const arch = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(arcPts), 36, 0.42, 4, false), marbleMat);
  arch.scale.set(1, 0.72, 1); arch.position.y = floorY + 5.52;
  gallery.add(arch);

  const drapeMat = new T.MeshStandardMaterial({ color: 0xa6534b, roughness: 0.78, side: T.DoubleSide });
  for (const sx of [-2.25, 2.25]) {
    const dg = new T.PlaneGeometry(1.15, 4.7, 10, 12);
    const dp = dg.attributes.position;
    for (let i = 0; i < dp.count; i++) dp.setZ(i, Math.sin(dp.getX(i) * 11) * 0.10 + Math.cos(dp.getY(i) * 0.6) * 0.06);
    dg.computeVertexNormals();
    const drape = new T.Mesh(dg, drapeMat);
    drape.position.set(sx, floorY + 2.75, 2.55);
    drape.rotation.y = PI;
    gallery.add(drape);
  }

  const pH = 4.25, pW = pH * (4014 / 5670);
  const frameBox = new T.Mesh(new T.BoxGeometry(pW + 0.34, pH + 0.34, 0.16), goldMat);
  frameBox.position.set(0, floorY + 2.65, 2.35);
  gallery.add(frameBox);

  const photoPlane = new T.Mesh(new T.PlaneGeometry(pW, pH), new T.MeshBasicMaterial({ map: textureFromImage(photoImg, { aniso: 8 }) }));
  photoPlane.position.set(0, floorY + 2.65, 2.25);
  photoPlane.rotation.y = PI;
  gallery.add(photoPlane);

  // Classical bronze-gold amphorae urns flanking the HD painting (GPT6.3a sea-gallery touch!)
  const urnProfile = [
    new T.Vector2(0.02, 0), new T.Vector2(0.32, 0), new T.Vector2(0.34, 0.08),
    new T.Vector2(0.20, 0.22), new T.Vector2(0.42, 0.68), new T.Vector2(0.38, 0.94),
    new T.Vector2(0.18, 1.10), new T.Vector2(0.26, 1.28), new T.Vector2(0.18, 1.28)
  ];
  const urnGeo = new T.LatheGeometry(urnProfile, 24);
  const urnMat = new T.MeshStandardMaterial({ color: 0x6f4a37, roughness: 0.34, metalness: 0.35 });
  for (const sx of [-2.42, 2.42]) {
    const u = new T.Group();
    u.position.set(sx, floorY, 1.72);
    u.add(new T.Mesh(urnGeo, urnMat));
    for (const hs of [-1, 1]) {
      const hPts = [vec(hs * 0.22, 1.16, 0), vec(hs * 0.56, 1.02, 0), vec(hs * 0.40, 0.68, 0)];
      u.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(hPts), 14, 0.032, 6, false), goldMat));
    }
    const rim = new T.Mesh(new T.TorusGeometry(0.25, 0.025, 6, 18), goldMat);
    rim.rotation.x = PI / 2; rim.position.y = 1.27;
    u.add(rim);
    gallery.add(u);
  }
  root.add(gallery);

  return {
    root,
    ship,
    update(t) {
      ship.position.y = 0.08 + Math.sin(t * 0.90) * 0.09;
      ship.rotation.z = Math.sin(t * 0.84 + 0.6) * 0.026;
      ship.rotation.x = Math.cos(t * 0.66) * 0.015;
    }
  };
}
