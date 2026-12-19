// Shared upgraded figure dressing for collection-helium and collection-mixed.
// Preserves exact garment assignments from collection/costumes.json (no clothes assigned by gender),
// while upgrading skin tone warmth, silk roughness, and gold trim on putti chitons.
import * as T from 'three';

const PI = Math.PI;
const TAU = PI * 2;
const sin = Math.sin, cos = Math.cos;
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

function makeMat(color, props = {}) {
  return new T.MeshStandardMaterial({ color, roughness: 0.72, ...props });
}
function addMesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function surfaceGeo(nx, ny, get) {
  const p = [], uv = [], tri = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny;
      p.push(...get(u, v));
      uv.push(u, v);
      if (i && j) {
        const k = j * (nx + 1) + i;
        tri.push(k - 1, k - nx - 2, k - nx - 1, k - 1, k - nx - 1, k);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(tri);
  geo.computeVertexNormals();
  return geo;
}
function tube(parent, mat, points, radius) {
  const curve = new T.CatmullRomCurve3(points);
  return addMesh(parent, new T.TubeGeometry(curve, 28, radius, 7), mat);
}

function createBodyMaterial(p, isMixed) {
  const baseSkin = p.type === 'M'
    ? (isMixed ? 0xdca988 : 0xdab092)
    : p.type === 'A'
      ? (isMixed ? 0xffe4ce : 0xffe5d0)
      : (isMixed ? 0xffe6d6 : 0xffebde);
  const ivory = makeMat(baseSkin, { side: T.DoubleSide, roughness: 0.62, metalness: 0.0 });
  const cut = p.cut;
  const upper = ['robe', 'coat', 'gown', 'symbol', 'putto'].includes(cut);
  const lower = ['skirt', 'drape', 'ruth', 'wrap', 'sarong'].includes(cut);
  if (!upper && !lower) return ivory;

  const child = cut === 'putto';
  const hem = child ? (isMixed ? -0.35 : -1.35) : cut === 'wrap' || cut === 'symbol' ? -2.1 : -7.61;
  const top = child ? 2.2 : cut === 'coat' ? 5.65 : cut === 'gown' ? 5.19 : upper ? 5.22 : cut === 'skirt' ? 1.25 : 0.48;

  ivory.onBeforeCompile = shader => {
    shader.uniforms.dye = { value: new T.Color(p.silk) };
    shader.uniforms.flowered = { value: p.flowered ? 1 : 0 };
    shader.uniforms.isChild = { value: child ? 1 : 0 };
    shader.uniforms.limits = { value: new T.Vector4(hem, top, child ? 1.06 : cut === 'coat' ? 5.06 : cut === 'gown' ? 4.45 : upper ? 2.14 : 1.94, child ? 0 : 1) };
    shader.vertexShader = 'attribute vec3 rest; varying vec3 neutral;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nneutral=rest;');
    shader.fragmentShader = 'uniform float flowered, isChild; uniform vec3 dye; uniform vec4 limits; varying vec3 neutral;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float u = abs(neutral.x), y = neutral.y;
        float edge = limits.y - 0.12 * sin(neutral.x * 3.0) - 0.25 * limits.w * exp(-u * u * 4.0);
        float seam = min(edge - y, min(y - limits.x, limits.z - u));
        float wrinkle = 0.94 + 0.09 * sin(16.0 * neutral.x + 0.55 * y) + 0.055 * sin(10.0 * neutral.z - y * 2.0);
        vec2 tile = fract(vec2(atan(neutral.x, neutral.z) * 1.7 + y * 0.25, y * 1.35)) - 0.5;
        float petal = 1.0 - smoothstep(0.105, 0.21, length(tile) + 0.035 * cos(5.0 * atan(tile.y, tile.x)));
        vec3 fabric = mix(dye, vec3(0.41, 0.075, 0.06), flowered * petal) * wrinkle;
        if (isChild > 0.5) {
          float gBand = step(abs(y - 0.50), 0.06) + step(abs(edge - y), 0.055) + step(abs(y - limits.x), 0.055);
          fabric = mix(fabric, vec3(0.92, 0.72, 0.38), clamp(gBand, 0.0, 1.0) * 0.92);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, fabric, smoothstep(-0.02, 0.02, seam));
      `);
  };
  return ivory;
}

function foliage(root) {
  const m = makeMat(0x526b3e, { side: T.DoubleSide, roughness: 0.68 });
  for (const s of [-1, 0, 1]) {
    const leaf = addMesh(root, surfaceGeo(10, 14, (u, v) => {
      const x = (u - 0.5) * Math.pow(Math.max(0, sin(PI * v)), 0.58) * (0.94 + 0.052 * cos(42 * v));
      return [x + s * 0.62 * v, -v * (s === 0 ? 1.31 : 0.83), 0.31 * sin(PI * v) - 0.29 * x * x];
    }), m, 0, -0.34, 1.04);
    leaf.rotation.y = s * 0.28;
  }
  tube(root, m, [vec(0, -0.42, 1.03), vec(0.55, -0.19, 1.05), vec(1.58, 0.32, 0.19)], 0.033);
}

function folds(a, m) {
  const { group, p } = a;
  const short = p.cut === 'wrap';
  const n = 60, rows = 20;
  const geometry = surfaceGeo(n, rows, (u, v) => [u, v, 0]);
  const mesh = addMesh(group, geometry, m);
  mesh.name = '衣褶';
  const across = (j, key) => ['R', 'L'].map(s => j[key + '.' + s].start.clone());
  return () => {
    const j = a.joints;
    const hips = across(j, 'upperleg01'), knees = across(j, 'lowerleg01'), feet = across(j, 'foot');
    const center = pair => pair[0].clone().lerp(pair[1], 0.5);
    const waist = center(hips).add(vec(0, p.cut === 'skirt' ? 1.26 : 0.74, 0).applyQuaternion(j.spine05.q));
    const thigh = center(hips), knee = center(knees), foot = center(feet);
    const path = new T.CatmullRomCurve3([waist, thigh, thigh.clone().lerp(knee, 0.5), knee, knee.clone().lerp(foot, 0.5), foot]);
    const pos = geometry.attributes.position;
    for (let b = 0; b <= rows; b++) {
      const v = b / rows, t = v * (short ? 0.51 : 0.974);
      const cp = path.getPoint(t);
      const delta = path.getTangent(t);
      const spread = hips[1].clone().sub(hips[0]).lerp(knees[1].clone().sub(knees[0]), Math.min(1, t * 1.8)).lerp(feet[1].clone().sub(feet[0]), Math.max(0, t * 2 - 1));
      const right = spread.clone().projectOnPlane(delta).normalize();
      const front = delta.clone().cross(right).normalize();
      const radius = Math.max(1.49 + 0.5 * Math.min(v * 4, 1), spread.length() / 2 + 0.87) + v * 0.32;
      for (let k = 0; k <= n; k++) {
        const u = (k * TAU) / n;
        const pleat = (0.058 + 0.086 * v) * sin(14 * u + v) + 0.037 * sin(7 * u - v);
        const pt = cp.clone()
          .addScaledVector(right, (radius + pleat) * sin(u))
          .addScaledVector(front, (1.03 + 0.31 * v + pleat) * cos(u))
          .addScaledVector(delta, 0.14 * v * sin(4 * u));
        pos.setXYZ(b * (n + 1) + k, pt.x, pt.y, pt.z);
      }
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  };
}

export function finishFigure(a, n, isMixed = false) {
  const { group, p } = a;
  p.flowered = n === 10 && p.cut === 'gown';
  const body = group.children.find(x => x.geometry === a.rig.geo);
  if (body) {
    body.material.dispose();
    body.material = createBodyMaterial(p, isMixed);
  }
  const fabric = makeMat(p.silk, { side: T.DoubleSide, roughness: 0.82 });
  const gold = makeMat(0xebd088, { roughness: 0.28, metalness: 0.58 });
  const updates = [];

  function attach(joint) {
    const part = new T.Group();
    group.add(part);
    updates.push(() => { part.position.copy(a.joints[joint].start); part.quaternion.copy(a.joints[joint].q); });
    return part;
  }

  if (p.cut === 'leaf') foliage(attach('spine05'));
  if (['turban', 'ruth', 'sarong'].includes(p.cut)) {
    const head = attach('head');
    const linen = makeMat(p.cut === 'ruth' ? 0xe7d7b7 : p.cut === 'sarong' ? 0xc07731 : p.silk);
    for (let i = 0; i < 6; i++) {
      const o = addMesh(head, new T.TorusGeometry(0.86 - i * 0.037, 0.168, 12, 42), linen, 0, 1.01 + i * 0.119, -0.24);
      o.rotation.set(1.29 + 0.07 * sin(i), i * 0.05, 0.15 * cos(i));
      o.scale.set(1, 1.18, 1);
    }
    const cap = addMesh(head, new T.SphereGeometry(1, 22, 14), linen, 0, 1.32, -0.29);
    cap.scale.set(0.87, 0.55, 1.03);
  }
  if (['drape', 'ruth', 'skirt', 'gown', 'robe', 'wrap', 'sarong'].includes(p.cut)) {
    updates.push(folds(a, fabric));
  }
  if (['cape', 'veil', 'ruth', 'drape'].includes(p.cut)) {
    const veil = p.cut === 'veil', shawl = ['ruth', 'drape'].includes(p.cut);
    const root = attach(veil ? 'head' : 'spine01');
    const mat = shawl ? makeMat(p.cut === 'ruth' ? 0xf1ead7 : 0x8eadaf, { side: T.DoubleSide }) : fabric;
    addMesh(root, surfaceGeo(56, 28, (u, v) => {
      const angle = (u - 0.5) * (veil ? 4.22 : 3.66), wave = 0.09 * cos(37 * u + 4 * v);
      if (shawl) return [(u - 0.5) * 3.45, -v * 1.31 - 3.43 * u + 1.07, 1.38 + 0.29 * sin(u * PI) + wave];
      return [(veil ? 1.17 : 1.89) * sin(angle) * (1 + v * 0.49) + wave, (veil ? 1.51 : 0.91) - v * (veil ? 8.3 : 6.58) + 0.22 * sin(u * 8), -1.25 * cos(angle) - 1.42 * v + wave];
    }), mat);
  }
  if (p.cut === 'coat') {
    const chest = attach('spine01');
    const shirt = makeMat(0xe7e1d1, { side: T.DoubleSide });
    addMesh(chest, surfaceGeo(18, 12, (u, v) => [(u - 0.5) * (1.16 - 0.95 * v), 1.13 - v * 2.28, 0.79 + 0.36 * v + 0.14 * sin(v * PI)]), shirt);
    for (const side of ['L', 'R']) {
      const shoe = addMesh(attach('foot.' + side), new T.SphereGeometry(1, 14, 10), fabric, 0, -0.45, 0.55);
      shoe.scale.set(0.47, 0.43, 1.21);
    }
  }
  if (p.hat) {
    const head = attach('head');
    addMesh(head, new T.CylinderGeometry(1.38, 1.38, 0.085, 32), fabric, 0, 1.21, -0.22);
    addMesh(head, new T.CylinderGeometry(0.84, 0.94, 0.96, 32), fabric, 0, 1.64, -0.22);
  }
  // Mixed edition adds subtle golden bracelet & diadem jewelry on lead beauties (uncovered wrists/brows!)
  if (isMixed && p.type === 'V' && p.cut === '-' && ['fold', 'fruit', 'jar', 'truth', 'lift'].includes(p.kind)) {
    const hd = attach('head');
    const band = addMesh(hd, new T.TorusGeometry(0.84, 0.032, 6, 28, PI * 0.9), gold, 0, 0.95, 0.12);
    band.rotation.set(1.22, 0, 0.15);
    for (const side of ['L', 'R']) {
      const w = attach('wrist.' + side);
      const b = addMesh(w, new T.TorusGeometry(0.20, 0.026, 6, 18), gold);
      b.rotation.x = PI / 2;
    }
  }
  if (n === 10 && p.cut === 'gown') {
    const rose = makeMat(0xb84f49, { side: T.DoubleSide });
    const mantle = addMesh(group, surfaceGeo(48, 36, (u, v) => [u, v, 0]), rose);
    updates.push(() => {
      const top = a.joints['finger3-1.L'].start, low = a.joints['finger3-1.R'].start;
      const pos = mantle.geometry.attributes.position;
      for (let j = 0; j <= 36; j++) {
        for (let i = 0; i <= 48; i++) {
          const u = i / 48, v = j / 36, pt = top.clone().lerp(low, v);
          pos.setXYZ(j * 49 + i, pt.x - 2.5 * u + sin(v * 5) * u, pt.y - v * u * 6 - 0.7 * u, pt.z - 3.5 * u + 0.32 * sin(28 * u + v * 7));
        }
      }
      pos.needsUpdate = true;
      mantle.geometry.computeVertexNormals();
      mantle.geometry.computeBoundingSphere();
    });
  }
  if ((n === 10 && p.kind === 'fold') || n === 70) {
    const hair = makeMat(p.hair, { roughness: 0.44, metalness: 0.10 });
    const root = attach('spine01');
    for (let i = 0; i < 24; i++) {
      const x = 0.08 * (i % 6), z = 0.055 * (i % 4);
      tube(root, hair, [
        vec(0.55 + x, 3.25, z), vec(1 + x, 2.1, 0.54 + z), vec(0.94 + x, 1, 1.24 + z),
        vec(0.97 + x, -0.12, 1.68 + z), vec(0.59 + x, -2.34, 1.39 + z), vec(0.04 + x, -3.48, 1.48 + z),
        vec(-0.18 + x, -5.25 + 0.44 * sin(i), 1.32 + z)
      ], 0.082);
    }
  }
  if (updates.length) {
    const sync = a.sync;
    a.sync = refresh => { sync(refresh); updates.forEach(fn => fn()); };
    a.sync(false);
  }
}
