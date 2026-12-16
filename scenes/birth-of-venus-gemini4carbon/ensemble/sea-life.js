// Sculpted Aegean Dolphins, Live Hand-Anchored Golden Reins & High-Altitude Morning Mist Clouds.
import * as T from 'three';
import { PI, TAU, vec, seeded, createMistSpriteTex } from '../immersion/art.js';

function sculptDolphin() {
  const g = new T.Group();
  const dorsalMat = new T.MeshStandardMaterial({
    color: 0x2a4050,
    roughness: 0.21,
    metalness: 0.14,
    emissive: 0x101f29,
    emissiveIntensity: 0.30
  });
  const eyeMat = new T.MeshStandardMaterial({ color: 0x60727c, roughness: 0.22 });

  const spine = new T.CatmullRomCurve3([
    vec(0, -0.05, 1.38),
    vec(0, 0.08, 1.02),
    vec(0, 0.34, 0.36),
    vec(0, 0.28, -0.45),
    vec(0, -0.04, -1.18),
    vec(0, -0.24, -1.68)
  ]);

  const segs = 26, ring = 16;
  const pos = [], idx = [];
  const profile = u => u < 0.14 ? 0.05 + u * 1.1 : u < 0.24 ? 0.20 + (u - 0.14) * 1.85 : Math.max(0.05, 0.40 * Math.sin(Math.pow((1 - u) / 0.80, 0.72) * PI * 0.92));

  for (let j = 0; j <= segs; j++) {
    const u = j / segs;
    const p = spine.getPoint(u);
    const up = vec(1, 0, 0).cross(spine.getTangent(u)).normalize();
    const r = profile(u);
    for (let i = 0; i <= ring; i++) {
      const a = (i / ring) * TAU;
      pos.push(p.x + Math.cos(a) * r * 0.88, p.y + up.y * Math.sin(a) * r * 1.04, p.z + up.z * Math.sin(a) * r);
    }
  }
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < ring; i++) {
      const a = j * (ring + 1) + i, b = a + 1, c = a + ring + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(new T.Mesh(geo, dorsalMat));

  const fin = new T.Shape();
  fin.moveTo(0, 0); fin.quadraticCurveTo(0.10, 0.32, -0.22, 0.38); fin.quadraticCurveTo(-0.08, 0.16, -0.24, 0); fin.closePath();
  const dorsal = new T.Mesh(new T.ExtrudeGeometry(fin, { depth: 0.04, bevelEnabled: false }), dorsalMat);
  dorsal.rotation.y = PI / 2;
  dorsal.position.set(-0.02, 0.34, 0.08);
  g.add(dorsal);

  const pec = new T.Shape();
  pec.moveTo(0, 0); pec.quadraticCurveTo(0.32, 0.04, 0.50, -0.22); pec.quadraticCurveTo(0.22, -0.26, 0, -0.14); pec.closePath();
  const pecGeo = new T.ExtrudeGeometry(pec, { depth: 0.035, bevelEnabled: false });
  for (const s of [-1, 1]) {
    const f = new T.Mesh(pecGeo, dorsalMat);
    f.scale.x = s;
    f.position.set(s * 0.28, -0.02, 0.42);
    f.rotation.set(0.25, -s * 0.42, -s * 0.32);
    g.add(f);
  }

  const tail = new T.Shape();
  tail.moveTo(0, 0);
  tail.quadraticCurveTo(0.35, -0.08, 0.56, -0.34);
  tail.quadraticCurveTo(0.18, -0.24, 0, -0.12);
  tail.quadraticCurveTo(-0.18, -0.24, -0.56, -0.34);
  tail.quadraticCurveTo(-0.35, -0.08, 0, 0);
  const fluke = new T.Mesh(new T.ExtrudeGeometry(tail, { depth: 0.035, bevelEnabled: false }), dorsalMat);
  fluke.rotation.x = PI / 2 + 0.25;
  fluke.position.set(0, -0.24, -1.65);
  g.add(fluke);

  for (const s of [-1, 1]) {
    const e = new T.Mesh(new T.SphereGeometry(0.026, 8, 8), eyeMat);
    e.position.set(s * 0.19, 0.09, 0.96);
    g.add(e);
  }
  return g;
}

export function buildMarineCompanions() {
  const root = new T.Group();
  const lead = sculptDolphin();
  lead.position.set(1.88, -0.14, 2.34);
  lead.rotation.set(-0.06, 0.68, 0.04);
  lead.scale.setScalar(0.76);
  root.add(lead);

  const second = sculptDolphin();
  second.position.set(3.48, -0.26, 0.78);
  second.rotation.set(0.14, -0.88, 0.08);
  second.scale.setScalar(0.62);
  root.add(second);

  const reinMat = new T.LineBasicMaterial({ color: 0xe8c880, transparent: true, opacity: 0.88 });
  const reinL = new T.Line(new T.BufferGeometry(), reinMat);
  const reinR = new T.Line(new T.BufferGeometry(), reinMat);
  root.add(reinL, reinR);

  function syncReins(rider) {
    if (!rider) return;
    lead.updateMatrixWorld(true);
    rider.group.updateMatrixWorld(true);
    const aL = lead.localToWorld(vec(0.13, 0.04, 1.18));
    const aR = lead.localToWorld(vec(-0.13, 0.04, 1.18));
    const bL = rider.worldJoint('wrist.L');
    const bR = rider.worldJoint('wrist.R');
    const curvePts = (p0, p1) => {
      const m = p0.clone().lerp(p1, 0.5);
      m.y -= 0.14;
      return new T.QuadraticBezierCurve3(p0, m, p1).getPoints(14);
    };
    reinL.geometry.dispose();
    reinR.geometry.dispose();
    reinL.geometry = new T.BufferGeometry().setFromPoints(curvePts(aL, bL));
    reinR.geometry = new T.BufferGeometry().setFromPoints(curvePts(aR, bR));
  }

  return {
    root,
    syncReins,
    update(t, rider) {
      lead.position.y = -0.14 + Math.sin(t * 1.24) * 0.035;
      lead.rotation.z = 0.04 + Math.cos(t * 1.08) * 0.024;
      second.position.y = -0.26 + Math.sin(t * 1.14 + 1.4) * 0.04;
      syncReins(rider);
    }
  };
}

export function buildAerialClouds() {
  const root = new T.Group();
  const tex = createMistSpriteTex(2879);
  const rng = seeded(3030);
  const specs = [
    [-4.3, 3.1, -3.9, 3.2], [-3.0, 3.4, -4.3, 3.6], [-1.9, 3.2, -4.0, 3.1],
    [-1.3, 4.7, -4.6, 3.8], [0.1, 5.2, -5.0, 4.2], [1.5, 5.0, -4.7, 3.8],
    [2.2, 3.8, -4.2, 3.6], [3.4, 3.6, -4.1, 3.8], [4.4, 3.3, -4.3, 3.3]
  ];
  const puffs = specs.map(([x, y, z, sc]) => {
    const sp = new T.Sprite(new T.SpriteMaterial({
      map: tex,
      color: new T.Color().setHSL(0.95 + (rng() - 0.5) * 0.05, 0.20, 0.96),
      transparent: true,
      opacity: 0.24 + rng() * 0.08,
      depthWrite: false
    }));
    sp.position.set(x, y, z);
    sp.scale.set(sc * 1.35, sc * 0.92, 1);
    root.add(sp);
    return { sp, y0: y, ph: rng() * TAU };
  });
  return {
    root,
    update(t) {
      for (const p of puffs) p.sp.position.y = p.y0 + Math.sin(t * 0.32 + p.ph) * 0.08;
    }
  };
}
