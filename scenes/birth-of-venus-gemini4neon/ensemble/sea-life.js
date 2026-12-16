// Sculpted Aegean dolphins, live hand-anchored golden silk reins, and soft 3D morning clouds
// cradling the airborne winged cherub arcs.
import * as T from 'three';
import { PI, TAU, vec, makeRng, cloudPuffTexture } from '../immersion/art.js';

function makeSingleDolphin() {
  const g = new T.Group();
  const skinMat = new T.MeshStandardMaterial({
    color: 0x2c4252,
    roughness: 0.22,
    metalness: 0.14,
    emissive: 0x11202a,
    emissiveIntensity: 0.30
  });
  const bellyMat = new T.MeshStandardMaterial({
    color: 0x5c6f78,
    roughness: 0.24,
    metalness: 0.10
  });

  // Fusiform arched body swept smoothly along spine curve
  const spine = new T.CatmullRomCurve3([
    vec(0, -0.05, 1.38),   // rostrum beak tip
    vec(0, 0.08, 1.02),    // forehead melon
    vec(0, 0.34, 0.36),    // arched back
    vec(0, 0.28, -0.45),   // mid torso
    vec(0, -0.04, -1.18),  // peduncle
    vec(0, -0.24, -1.68)   // tail fluke root
  ]);
  const segs = 26, radSegs = 16;
  const pos = [];
  const idx = [];
  const radii = u => {
    if (u < 0.14) return 0.05 + u * 1.1; // beak
    if (u < 0.24) return 0.20 + (u - 0.14) * 1.85; // melon
    return Math.max(0.05, 0.40 * Math.sin(Math.pow((1 - u) / 0.80, 0.72) * PI * 0.92));
  };

  for (let j = 0; j <= segs; j++) {
    const u = j / segs;
    const p = spine.getPoint(u);
    const tan = spine.getTangent(u);
    const side = vec(1, 0, 0);
    const up = side.clone().cross(tan).normalize();
    const r = radii(u);
    for (let i = 0; i <= radSegs; i++) {
      const a = (i / radSegs) * TAU;
      const vx = p.x + Math.cos(a) * r * 0.88;
      const vy = p.y + up.y * Math.sin(a) * r * 1.04;
      const vz = p.z + up.z * Math.sin(a) * r;
      pos.push(vx, vy, vz);
    }
  }
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < radSegs; i++) {
      const a = j * (radSegs + 1) + i;
      const b = a + 1;
      const c = a + radSegs + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const bodyGeo = new T.BufferGeometry();
  bodyGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  bodyGeo.setIndex(idx);
  bodyGeo.computeVertexNormals();
  g.add(new T.Mesh(bodyGeo, skinMat));

  // Curved falcate dorsal fin
  const finShape = new T.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(0.10, 0.32, -0.22, 0.38);
  finShape.quadraticCurveTo(-0.08, 0.16, -0.24, 0);
  finShape.closePath();
  const dorsal = new T.Mesh(new T.ExtrudeGeometry(finShape, { depth: 0.04, bevelEnabled: false }), skinMat);
  dorsal.rotation.y = PI / 2;
  dorsal.position.set(-0.02, 0.34, 0.08);
  g.add(dorsal);

  // Swept pectoral flippers
  const flipShape = new T.Shape();
  flipShape.moveTo(0, 0);
  flipShape.quadraticCurveTo(0.32, 0.04, 0.50, -0.22);
  flipShape.quadraticCurveTo(0.22, -0.26, 0, -0.14);
  flipShape.closePath();
  const flipGeo = new T.ExtrudeGeometry(flipShape, { depth: 0.035, bevelEnabled: false });
  for (const s of [-1, 1]) {
    const flip = new T.Mesh(flipGeo, skinMat);
    flip.scale.x = s;
    flip.position.set(s * 0.28, -0.02, 0.42);
    flip.rotation.set(0.25, -s * 0.42, -s * 0.32);
    g.add(flip);
  }

  // Broad horizontal dolphin tail flukes
  const flukeShape = new T.Shape();
  flukeShape.moveTo(0, 0);
  flukeShape.quadraticCurveTo(0.35, -0.08, 0.56, -0.34);
  flukeShape.quadraticCurveTo(0.18, -0.24, 0, -0.12);
  flukeShape.quadraticCurveTo(-0.18, -0.24, -0.56, -0.34);
  flukeShape.quadraticCurveTo(-0.35, -0.08, 0, 0);
  const flukes = new T.Mesh(new T.ExtrudeGeometry(flukeShape, { depth: 0.035, bevelEnabled: false }), skinMat);
  flukes.rotation.x = PI / 2 + 0.25;
  flukes.position.set(0, -0.24, -1.65);
  g.add(flukes);

  // Subtle wet eye glint
  const eyeGeo = new T.SphereGeometry(0.026, 8, 8);
  for (const s of [-1, 1]) {
    const eye = new T.Mesh(eyeGeo, bellyMat);
    eye.position.set(s * 0.19, 0.09, 0.96);
    g.add(eye);
  }
  return g;
}

export function makeSeaLife() {
  const root = new T.Group();

  // Primary foreground dolphin supporting the two winged cupids without intersecting them
  const dolphin = makeSingleDolphin();
  dolphin.position.set(1.88, -0.14, 2.34);
  dolphin.rotation.set(-0.06, 0.68, 0.04);
  dolphin.scale.setScalar(0.76);
  root.add(dolphin);

  // Companion dolphin arching across the right surf
  const companion = makeSingleDolphin();
  companion.position.set(3.48, -0.26, 0.78);
  companion.rotation.set(0.14, -0.88, 0.08);
  companion.scale.setScalar(0.62);
  root.add(companion);

  // Live golden silk reins anchored from dolphin bridle to the rider cherub's hands
  const reinMat = new T.LineBasicMaterial({ color: 0xe7c77f, transparent: true, opacity: 0.88 });
  const reinL = new T.Line(new T.BufferGeometry(), reinMat);
  const reinR = new T.Line(new T.BufferGeometry(), reinMat);
  root.add(reinL, reinR);

  function updateReins(riderActor) {
    if (!riderActor) return;
    dolphin.updateMatrixWorld(true);
    riderActor.group.updateMatrixWorld(true);
    const bridleL = dolphin.localToWorld(vec(0.13, 0.04, 1.18));
    const bridleR = dolphin.localToWorld(vec(-0.13, 0.04, 1.18));
    const handL = riderActor.getWorldJoint('wrist.L');
    const handR = riderActor.getWorldJoint('wrist.R');

    const mkSag = (a, b) => {
      const mid = a.clone().lerp(b, 0.5);
      mid.y -= 0.14;
      const curve = new T.QuadraticBezierCurve3(a, mid, b);
      return curve.getPoints(14);
    };
    reinL.geometry.dispose();
    reinR.geometry.dispose();
    reinL.geometry = new T.BufferGeometry().setFromPoints(mkSag(bridleL, handL));
    reinR.geometry = new T.BufferGeometry().setFromPoints(mkSag(bridleR, handR));
  }

  return {
    root,
    dolphin,
    updateReins,
    update(t, riderActor) {
      dolphin.position.y = -0.14 + Math.sin(t * 1.25) * 0.035;
      dolphin.rotation.z = 0.04 + Math.cos(t * 1.1) * 0.025;
      companion.position.y = -0.26 + Math.sin(t * 1.15 + 1.4) * 0.04;
      updateReins(riderActor);
    }
  };
}

// Luminous translucent 3D morning cloud puffs cradling the West, Zenith & East cherub arcs
export function makeCloudBanks() {
  const root = new T.Group();
  const tex = cloudPuffTexture(1879);
  const rng = makeRng(2026);

  const cloudSpecs = [
    // Soft high-altitude morning mist cradling the aerial cherub arcs (never blocking temple)
    [-4.3, 3.1, -3.9, 3.2], [-3.0, 3.4, -4.3, 3.6], [-1.9, 3.2, -4.0, 3.1],
    [-1.3, 4.7, -4.6, 3.8], [0.1, 5.2, -5.0, 4.2], [1.5, 5.0, -4.7, 3.8],
    [2.2, 3.8, -4.2, 3.6], [3.4, 3.6, -4.1, 3.8], [4.4, 3.3, -4.3, 3.3]
  ];

  const sprites = [];
  for (const [x, y, z, scale] of cloudSpecs) {
    const mat = new T.SpriteMaterial({
      map: tex,
      color: new T.Color().setHSL(0.95 + (rng() - 0.5) * 0.05, 0.20, 0.96),
      transparent: true,
      opacity: 0.24 + rng() * 0.08,
      depthWrite: false
    });
    const sp = new T.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.set(scale * 1.35, scale * 0.92, 1);
    root.add(sp);
    sprites.push({ sp, baseY: y, phase: rng() * TAU });
  }

  return {
    root,
    update(t) {
      for (const s of sprites) {
        s.sp.position.y = s.baseY + Math.sin(t * 0.32 + s.phase) * 0.08;
      }
    }
  };
}
