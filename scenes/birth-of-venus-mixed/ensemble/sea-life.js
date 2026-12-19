// Aegean Sea Life & Atmosphere (Helium Ensemble Edition):
// - Two sculpted organic counter-shaded dolphins (slate-indigo-olive back -> silver-pearl belly,
//   swept curved dorsal/pectoral/fluke foils — NO glossy black submarines!)
// - Thick 3D braided golden silk reins anchored live from dolphin bridle to #08 cherub's finger3-1.L/R
// - Translucent high-altitude dawn cloud puffs cradling West / Zenith / East putti arcs
// - Subtle swirling sea-foam collars hugging immersed Tritons, Nereids & dolphin waterline
import * as T from 'three';
import { PI, TAU, SUN_DIR, vec, makeRng, cloudPuffTexture } from '../immersion/art.js';

function makeDolphinMaterial() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { uSunDir: { value: SUN_DIR.clone() } },
    vertexShader: `
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying float vLocalY;
      void main() {
        vLocalY = position.y;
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
      varying float vLocalY;
      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        // Natural Mediterranean counter-shading: slate-indigo-olive back -> warm pearl-silver belly
        float dorsal = smoothstep(-0.18, 0.16, vLocalY);
        vec3 belly = vec3(0.76, 0.78, 0.79);
        vec3 back = vec3(0.24, 0.34, 0.37);
        vec3 base = mix(belly, back, dorsal);

        float diff = smoothstep(-0.15, 1.0, dot(N, L) * 0.5 + 0.5);
        float wetSpec = pow(max(0.0, dot(N, H)), 56.0) * 0.42;
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2) * 0.28;

        vec3 col = base * mix(vec3(0.45, 0.52, 0.58), vec3(1.12, 1.06, 0.98), diff);
        col += vec3(0.08, 0.20, 0.22) * max(0.0, -N.y);
        col += vec3(1.0, 0.94, 0.86) * (wetSpec + fresnel * 0.5);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

function buildDolphinMesh(scale = 1.0) {
  const grp = new T.Group();
  const mat = makeDolphinMaterial();
  const goldMat = new T.MeshStandardMaterial({ color: 0xdfb162, roughness: 0.28, metalness: 0.72 });

  // Smooth anatomical spine curve (tail aft -> arched back -> melon brow -> rostrum beak)
  const curve = new T.CatmullRomCurve3([
    vec(0, -0.32, -1.62),
    vec(0, -0.05, -0.95),
    vec(0, 0.22, -0.25),
    vec(0, 0.18, 0.42),
    vec(0, 0.02, 0.96),
    vec(0, -0.05, 1.32)
  ]);
  const segs = 36, rSegs = 16;
  const bodyGeo = new T.TubeGeometry(curve, segs, 1, rSegs, false);
  const bp = bodyGeo.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const c = curve.getPointAt(t);
    // Natural fusiform profile: slender peduncle -> thick ribcage -> tapered melon -> narrow beak
    let rx, ry;
    if (t < 0.82) {
      const k = t / 0.82;
      rx = 0.08 + 0.34 * Math.pow(Math.sin(k * PI * 0.96), 0.78);
      ry = 0.07 + 0.36 * Math.pow(Math.sin(k * PI * 0.96), 0.80);
    } else {
      const k = (t - 0.82) / 0.18;
      rx = 0.16 * (1 - k * 0.65);
      ry = 0.11 * (1 - k * 0.62);
    }
    for (let j = 0; j <= rSegs; j++) {
      const idx = i * (rSegs + 1) + j;
      bp.setXYZ(idx, c.x + (bp.getX(idx) - c.x) * rx, c.y + (bp.getY(idx) - c.y) * ry, c.z + (bp.getZ(idx) - c.z) * rx);
    }
  }
  bodyGeo.computeVertexNormals();
  grp.add(new T.Mesh(bodyGeo, mat));

  // Smooth rounded caps sealing both rostrum snout & tail peduncle (ZERO hollow opening!)
  const snoutCap = new T.Mesh(new T.SphereGeometry(0.068, 12, 10), mat);
  snoutCap.scale.set(0.95, 0.68, 1.55);
  snoutCap.position.set(0, -0.05, 1.32);
  const tailCap = new T.Mesh(new T.SphereGeometry(0.075, 10, 8), mat);
  tailCap.position.set(0, -0.32, -1.62);
  grp.add(snoutCap, tailCap);

  // Smooth tapered curved airfoil helper (replaces blocky ExtrudeGeometry slabs!)
  const foilMesh = (ptsLen, ptsWid, fn) => {
    const pos = [], idx = [];
    for (let j = 0; j <= ptsWid; j++) {
      const v = j / ptsWid;
      for (let i = 0; i <= ptsLen; i++) pos.push(...fn(i / ptsLen, v));
    }
    for (let j = 0; j < ptsWid; j++) {
      for (let i = 0; i < ptsLen; i++) {
        const a = j * (ptsLen + 1) + i, b = a + 1, c = a + ptsLen + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new T.Mesh(g, mat);
  };

  // Swept smooth dorsal fin (closed rounded volume)
  for (const side of [-1, 1]) {
    const dFin = foilMesh(12, 8, (u, v) => {
      const baseZ = 0.08 - u * 0.42;
      const topZ = -0.14 - u * 0.24;
      const y = 0.44 + v * (0.38 * Math.sin(Math.pow(u, 0.72) * PI));
      const z = baseZ + (topZ - baseZ) * v;
      const thick = side * 0.036 * Math.sin(u * PI) * Math.sin((1 - v * 0.85) * PI * 0.5);
      return [thick, y, z];
    });
    grp.add(dFin);
  }

  // Paired curved tapered pectoral flippers (organic swept hydrofoils!)
  for (const s of [-1, 1]) {
    for (const face of [-1, 1]) {
      const fl = foilMesh(12, 8, (u, v) => {
        const span = 0.62 * u;
        const chord = 0.28 * Math.sin(Math.pow(u, 0.58) * PI * 0.94) + 0.04 * (1 - u);
        const sweepZ = 0.42 - Math.pow(u, 1.35) * 0.48 + (v - 0.5) * chord;
        const y = -0.02 - u * 0.22 + face * 0.024 * Math.sin(v * PI) * (1 - u * 0.75);
        return [s * (0.24 + span), y, sweepZ];
      });
      grp.add(fl);
    }
  }

  // Graceful horizontal crescent tail flukes
  for (const s of [-1, 1]) {
    for (const face of [-1, 1]) {
      const flk = foilMesh(12, 8, (u, v) => {
        const span = 0.64 * u;
        const chord = 0.28 * Math.sin(Math.pow(u, 0.6) * PI * 0.96) + 0.04 * (1 - u);
        const sweepZ = -1.58 - Math.pow(u, 1.4) * 0.40 + (v - 0.5) * chord;
        const y = -0.32 + face * 0.020 * Math.sin(v * PI) * (1 - u * 0.8);
        return [s * span, y, sweepZ];
      });
      grp.add(flk);
    }
  }

  // Sculpted dark eyes
  const eyeGeo = new T.SphereGeometry(0.026, 10, 8);
  const eyeMat = new T.MeshStandardMaterial({ color: 0x161c20, roughness: 0.14 });
  for (const s of [-1, 1]) {
    const eye = new T.Mesh(eyeGeo, eyeMat);
    eye.position.set(s * 0.195, 0.10, 0.72);
    grp.add(eye);
  }

  // Snug ornate bronze-gold bridle collar hugging jaw/head (ZERO floating halo!)
  const bridle = new T.Mesh(new T.TorusGeometry(0.185, 0.019, 8, 24), goldMat);
  bridle.position.set(0, 0.055, 0.74);
  bridle.rotation.x = 0.28;
  grp.add(bridle);

  const ringL = new T.Mesh(new T.TorusGeometry(0.036, 0.010, 6, 12), goldMat);
  ringL.position.set(0.188, 0.055, 0.74);
  const ringR = ringL.clone();
  ringR.position.x = -0.188;
  grp.add(ringL, ringR);

  grp.scale.setScalar(scale);
  return { group: grp, ringL, ringR };
}

function buildFoamCollars() {
  const g = new T.Group();
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const rng = makeRng(4049);
  for (let i = 0; i < 95; i++) {
    const a = rng() * TAU;
    const rad = 64 + rng() * 38;
    const r = 8 + rng() * 20;
    const gr = ctx.createRadialGradient(128 + Math.cos(a) * rad, 128 + Math.sin(a) * rad, 1, 128 + Math.cos(a) * rad, 128 + Math.sin(a) * rad, r);
    gr.addColorStop(0, 'rgba(248, 244, 240, 0.62)');
    gr.addColorStop(1, 'rgba(240, 236, 232, 0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(128 + Math.cos(a) * rad, 128 + Math.sin(a) * rad, r, 0, TAU); ctx.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false });
  const spots = [
    [-2.18, -0.84, 1.05], [-2.70, -0.32, 0.95], [2.72, -0.96, 1.15],
    [3.54, -1.24, 0.92], [1.66, -0.24, 0.98], [-2.22, 2.18, 1.18],
    [1.68, 2.08, 1.55], [2.85, 0.75, 1.25]
  ];
  const planeGeo = new T.PlaneGeometry(2, 2);
  planeGeo.rotateX(-PI / 2);
  for (const [x, z, r] of spots) {
    const m = new T.Mesh(planeGeo, mat);
    m.position.set(x, 0.055, z);
    m.scale.setScalar(r);
    m.rotation.y = rng() * TAU;
    g.add(m);
  }
  return g;
}

function buildAerialClouds() {
  const g = new T.Group();
  const rng = makeRng(8821);
  const tex = cloudPuffTexture(909);
  const warmMat = new T.SpriteMaterial({ map: tex, color: 0xfce7da, transparent: true, opacity: 0.24, depthWrite: false });
  const coolMat = new T.SpriteMaterial({ map: tex, color: 0xd9cde0, transparent: true, opacity: 0.18, depthWrite: false });

  // Delicate low-lying pastel dawn wisps tucked BELOW putti arcs so sunrise sky & faces stay razor-crisp!
  const clusters = [
    [-3.5, 2.35, -3.4, 2.8], [-2.1, 2.25, -3.3, 2.4],
    [-0.9, 4.10, -4.4, 3.0], [0.9, 4.05, -4.4, 2.9],
    [2.3, 2.55, -3.6, 2.6], [3.8, 2.40, -3.6, 2.6]
  ];
  for (const [cx, cy, cz, sc] of clusters) {
    for (let i = 0; i < 2; i++) {
      const sp = new T.Sprite(i === 0 ? warmMat : coolMat);
      sp.position.set(cx + (rng() - 0.5) * 1.4, cy + (rng() - 0.5) * 0.35, cz + (rng() - 0.5) * 0.8);
      const s = sc * (0.78 + rng() * 0.42);
      sp.scale.set(s * 2.1, s * 0.46, 1);
      g.add(sp);
    }
  }
  return g;
}

export function buildSeaLife(scene, actors) {
  const root = new T.Group();
  scene.add(root);

  // Primary dolphin carrying twin cupids (#08 & #09) + companion dolphin rising mid-right
  const mainDolphin = buildDolphinMesh(1.06);
  mainDolphin.group.position.set(1.66, 0.08, 2.10);
  mainDolphin.group.rotation.set(-0.08, -0.58, 0.06);
  root.add(mainDolphin.group);

  const companion = buildDolphinMesh(0.84);
  companion.group.position.set(2.92, -0.02, 0.68);
  companion.group.rotation.set(-0.14, -1.08, -0.10);
  root.add(companion.group);

  root.add(buildFoamCollars());
  const clouds = buildAerialClouds();
  root.add(clouds);

  // Thick 3D braided golden silk reins anchored live from dolphin bridle rings to #08 cherub hands
  const reinMat = new T.MeshStandardMaterial({ color: 0xe6bf70, roughness: 0.34, metalness: 0.52 });
  const reinMeshes = [new T.Mesh(new T.BufferGeometry(), reinMat), new T.Mesh(new T.BufferGeometry(), reinMat)];
  root.add(...reinMeshes);

  const rider = actors[7]; // 海豚 · 牵缰
  const vHand = vec(), vRing = vec(), vMid = vec();
  const prevHands = [vec(99, 99, 99), vec(99, 99, 99)];
  const prevRings = [vec(99, 99, 99), vec(99, 99, 99)];

  function updateReins() {
    if (!rider || !rider.joints) return;
    rider.group.updateMatrixWorld(true);
    mainDolphin.group.updateMatrixWorld(true);

    const pairs = [
      ['finger3-1.L', mainDolphin.ringL],
      ['finger3-1.R', mainDolphin.ringR]
    ];
    pairs.forEach(([bone, ring], i) => {
      vHand.copy(rider.joints[bone].start).applyMatrix4(rider.group.matrixWorld);
      ring.getWorldPosition(vRing);
      // Skip rebuilding TubeGeometry unless hand/ring actually moved > 2mm
      if (vHand.distanceToSquared(prevHands[i]) < 4e-6 && vRing.distanceToSquared(prevRings[i]) < 4e-6) return;
      prevHands[i].copy(vHand);
      prevRings[i].copy(vRing);
      vMid.copy(vHand).lerp(vRing, 0.5);
      vMid.y -= 0.14;
      const curve = new T.CatmullRomCurve3([vHand.clone(), vMid.clone(), vRing.clone()]);
      const old = reinMeshes[i].geometry;
      reinMeshes[i].geometry = new T.TubeGeometry(curve, 16, 0.017, 6, false);
      old.dispose();
    });
  }

  updateReins();

  return {
    root,
    update(t) {
      mainDolphin.group.position.y = 0.08 + Math.sin(t * 1.24) * 0.032;
      mainDolphin.group.rotation.x = -0.08 + Math.sin(t * 1.24 + 0.6) * 0.028;
      companion.group.position.y = -0.02 + Math.sin(t * 1.06 + 1.4) * 0.042;
      companion.group.rotation.x = -0.14 + Math.sin(t * 1.06 + 2.0) * 0.036;
      clouds.position.y = Math.sin(t * 0.42) * 0.06;
      updateReins();
    }
  };
}
