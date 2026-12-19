// Dual-quaternion skeletal rig (163 MakeHuman bones, +Y up, +Z forward)
// with analytical limb plane alignment, clavicle lift, finger curl, joint-localized relaxation,
// and 1-level Catmull-Clark subdivision for hero Venus.
import * as T from 'three';
import { vec, PI } from '../immersion/art.js';

const quat = () => new T.Quaternion();
const rot = (v = [0, 0, 0]) => quat().setFromEuler(new T.Euler(...v.map(x => (x * PI) / 180), 'ZXY'));
const axisQ = (a, deg) => quat().setFromAxisAngle(a, (deg * PI) / 180);
const norm = a => vec(...a).normalize();
const decode = (str, Type) => new Type(Uint8Array.from(atob(str), ch => ch.charCodeAt(0)).buffer);

export function unpack(raw) {
  const { names, parents, bones, coords, n, skin, quads } = JSON.parse(raw);
  const pos = decode(coords, Int16Array);
  const w = decode(skin, Uint8Array);
  const faces = decode(quads, Uint16Array);
  const triangles = [];
  const sets = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < faces.length; i += 4) {
    const [a, b, c, d] = faces.subarray(i, i + 4);
    triangles.push(a, b, c, a, c, d);
    for (const [x, y] of [[a, b], [b, c], [c, d], [d, a]]) {
      sets[x].add(y);
      sets[y].add(x);
    }
  }
  const near = sets.map(s => Array.from(s));
  const index = new T.Uint16BufferAttribute(triangles, 1);

  return Object.fromEntries(
    Object.keys(bones).map((type, j) => {
      const rest = Float32Array.from(pos.subarray(j * n * 3, (j + 1) * n * 3), x => x / 3000);
      const pts = Object.fromEntries(
        names.map((k, i) => {
          const p = bones[type][i].map(x => x / 3000);
          return [k, { a: vec(...p.slice(0, 3)), b: vec(...p.slice(3)), parent: names[parents[i]] }];
        })
      );
      return [type, { type, n, names, pts, rest, index, near, w, faces }];
    })
  );
}

function align(a, b, u, v) {
  const simple = quat().setFromUnitVectors(a, u);
  const n = b.clone().applyQuaternion(simple).projectOnPlane(u).normalize();
  const t = v.clone().projectOnPlane(u).normalize();
  const angle = Math.atan2(u.dot(n.clone().cross(t)), n.dot(t));
  return simple.premultiply(quat().setFromAxisAngle(u, angle));
}

function solve(base, pose, edits) {
  const { pts, names } = base;
  const Q = {};
  const set = (k, q) => { Q[k] = q; };
  const root = rot(pose.hips);
  const chest = rot(pose.chest);
  const head = rot(pose.head);

  set('root', root);
  for (let i = 1; i <= 5; i++) set('spine0' + i, root.clone().slerp(chest, [0, 1, 0.95, 0.75, 0.43, 0.15][i]));
  for (let i = 1; i <= 3; i++) set('neck0' + i, chest.clone().slerp(head, i * 0.24));
  set('head', head);

  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const tag = '.' + side;
    const [a, b, c = b, twist = 0, curl = 9] = pose[side];
    const up = norm(a), fore = norm(b), hand = norm(c);
    const rise = Math.max(0, up.y + 0.53);
    const lift = rot([0, -sign * 13 * Math.max(0, up.z), sign * rise * 24]);

    set('clavicle' + tag, chest.clone().multiply(quat().slerp(lift, 0.72)));
    set('shoulder01' + tag, chest.clone().multiply(lift));

    const pt = k => pts[k + tag].a;
    const dir = (k, j) => pt(j).clone().sub(pt(k)).normalize();
    const arm = dir('upperarm01', 'lowerarm01');
    const lower = dir('lowerarm01', 'wrist');
    const palm = dir('wrist', 'finger3-1');

    const armQ = align(arm, lower, up, fore);
    const foreQ = align(lower, arm, fore, up);
    const handQ = foreQ.clone().premultiply(quat().setFromUnitVectors(fore, hand)).premultiply(axisQ(hand, twist));
    const global = q => chest.clone().multiply(q);
    const gentle = quat().setFromUnitVectors(arm, up);

    set('upperarm01' + tag, global(gentle.slerp(armQ, 0.46)));
    set('upperarm02' + tag, global(armQ));
    set('lowerarm01' + tag, global(foreQ));
    set('lowerarm02' + tag, global(foreQ.clone().premultiply(axisQ(fore, twist * 0.6))));
    const adjust = quat().setFromUnitVectors(palm, lower);
    set('wrist' + tag, global(handQ.multiply(adjust)));

    for (let f = 2; f <= 5; f++) {
      const k = 'finger' + f + '-';
      const bend = dir(k + '1', k + '2').cross(dir('finger2-1', 'finger5-1')).normalize().multiplyScalar(sign);
      for (let j = 1; j <= 3; j++) {
        set(k + j + tag, Q['wrist' + tag].clone().multiply(axisQ(bend, (curl + (f - 3) * 2) * [0, 0.62, 1.55, 2][j])));
      }
    }

    const [u, v, foot] = pose['leg' + side] || [[sign * 0.06, -1, 0.16], [sign * 0.04, -1, -0.15], [6, sign * 10, 0]];
    const thigh = dir('upperleg01', 'lowerleg01');
    const shin = dir('lowerleg01', 'foot');
    const u1 = norm(u), v1 = norm(v);
    const q1 = quat().setFromUnitVectors(thigh, u1);
    const q2 = quat().setFromUnitVectors(shin, v1);
    const alignThigh = align(thigh, shin, u1, v1);
    q1.rotateTowards(alignThigh, Math.min(0.66, 2 * u1.clone().cross(v1).length()));
    const transported = q1.clone().premultiply(quat().setFromUnitVectors(thigh.clone().applyQuaternion(q1), v1));
    q2.rotateTowards(transported, 0.46);

    set('upperleg01' + tag, q1);
    set('upperleg02' + tag, q1);
    set('lowerleg01' + tag, q2);
    set('lowerleg02' + tag, q2);
    set('foot' + tag, rot(foot));
  }

  const result = {};
  const packed = new Float64Array(names.length * 8);
  function visit(k) {
    if (result[k]) return result[k];
    const { a, b, parent } = pts[k];
    const prev = parent && visit(parent);
    const q = Q[k] || prev?.original || quat();
    const delta = prev ? prev.delta.clone() : quat();
    if (edits[k]) delta.multiply(rot(edits[k]));
    const rotQ = delta.clone().multiply(q);
    const start = prev ? a.clone().applyQuaternion(prev.q).add(prev.d) : a.clone().applyQuaternion(rotQ);
    const d = start.clone().sub(a.clone().applyQuaternion(rotQ));
    const end = b.clone().applyQuaternion(rotQ).add(d);
    return (result[k] = { q: rotQ, d, start, end, original: q, delta });
  }

  names.forEach((k, i) => {
    const { q, d } = visit(k);
    const dual = new T.Quaternion(d.x * 0.5, d.y * 0.5, d.z * 0.5, 0).multiply(q);
    q.toArray(packed, i * 8);
    dual.toArray(packed, i * 8 + 4);
  });
  return { joints: result, packed };
}

function deform({ n, rest, w, near, type }, q, out) {
  for (let i = 0; i < n; i++) {
    const first = w[12 * i] * 8;
    let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0;
    for (let k = i * 12; k < i * 12 + 12 && w[k + 1]; k += 2) {
      const j = w[k] * 8;
      let t = w[k + 1];
      if (q[first] * q[j] + q[first + 1] * q[j + 1] + q[first + 2] * q[j + 2] + q[first + 3] * q[j + 3] < 0) t = -t;
      a += t * q[j]; b += t * q[j + 1]; c += t * q[j + 2]; d += t * q[j + 3];
      e += t * q[j + 4]; f += t * q[j + 5]; g += t * q[j + 6]; h += t * q[j + 7];
    }
    const r = 2 / (a * a + b * b + c * c + d * d);
    const l = i * 3;
    const x = rest[l], y = rest[l + 1], z = rest[l + 2];
    const u = b * z - c * y, v = c * x - a * z, m = a * y - b * x;
    out[l] = x + r * (d * (u + e) + b * (m + g) - c * (v + f) - a * h);
    out[l + 1] = y + r * (d * (v + f) + c * (u + e) - a * (m + g) - b * h);
    out[l + 2] = z + r * (d * (m + g) + a * (v + f) - b * (u + e) - c * h);
  }
  const tmp = out.slice();
  for (let pass = 0; pass < 5; pass++) {
    tmp.set(out);
    for (let i = 0; i < n; i++) {
      const y = rest[3 * i + 1], x = Math.abs(rest[3 * i]);
      if (type === 'A' ? (y > 2.26 || x > 1.92 || y < -2.72) : (y > 5.47 || x > 4.06 || y < -7.1)) continue;
      const alpha = (type === 'A' ? y > 1.13 : y > 3.9) && x > (type === 'A' ? 0.41 : 0.93) ? 0.48 : 0.22;
      for (let j = 0; j < 3; j++) {
        let sum = 0;
        for (const nb of near[i]) sum += tmp[nb * 3 + j];
        out[i * 3 + j] += (sum / near[i].length - tmp[i * 3 + j]) * alpha;
      }
    }
  }
}

function subdivide(base) {
  const { faces, n, near } = base;
  const edges = new Map();
  const index = [];
  const corners = near.map(() => []);
  const faceStart = n;

  for (let f = 0; f < faces.length; f += 4) {
    const center = faceStart + f / 4;
    const ring = [];
    for (let i = 0; i < 4; i++) {
      const a = faces[f + i], b = faces[f + ((i + 1) % 4)];
      const id = Math.min(a, b) * n + Math.max(a, b);
      if (!edges.has(id)) edges.set(id, { a, b, k: n + faces.length / 4 + edges.size, shared: [] });
      const edge = edges.get(id);
      edge.shared.push(center);
      ring.push(edge.k);
      corners[a].push(center);
    }
    for (let i = 0; i < 4; i++) {
      index.push(faces[f + i], ring[i], center, faces[f + i], center, ring[(i + 3) % 4]);
    }
  }
  const count = n + faces.length / 4 + edges.size;
  return {
    index: new T.Uint16BufferAttribute(index, 1),
    eval(src) {
      const dst = new Float32Array(count * 3);
      for (let f = 0; f < faces.length; f += 4) {
        for (let j = 0; j < 3; j++) {
          dst[(n + f / 4) * 3 + j] = 0.25 * (
            src[faces[f] * 3 + j] + src[faces[f + 1] * 3 + j] +
            src[faces[f + 2] * 3 + j] + src[faces[f + 3] * 3 + j]
          );
        }
      }
      for (const { a, b, k, shared } of edges.values()) {
        for (let j = 0; j < 3; j++) {
          dst[k * 3 + j] = shared.length === 2
            ? 0.25 * (src[a * 3 + j] + src[b * 3 + j] + dst[shared[0] * 3 + j] + dst[shared[1] * 3 + j])
            : 0.5 * (src[a * 3 + j] + src[b * 3 + j]);
        }
      }
      for (let i = 0; i < n; i++) {
        const deg = near[i].length;
        for (let j = 0; j < 3; j++) {
          let sum = 0;
          for (const nb of near[i]) sum += src[nb * 3 + j];
          for (const cn of corners[i]) sum += dst[cn * 3 + j];
          dst[i * 3 + j] = corners[i].length === deg ? src[i * 3 + j] * (1 - 2 / deg) + sum / (deg * deg) : src[i * 3 + j];
        }
      }
      return dst;
    }
  };
}

export function armature(base, pose) {
  const hi = pose.star ? (base.sub ??= subdivide(base)) : null;
  const geo = new T.BufferGeometry();
  const baked = new Float32Array(base.n * 3);
  geo.setIndex(hi ? hi.index : base.index);
  geo.setAttribute('rest', new T.BufferAttribute(hi ? hi.eval(base.rest) : base.rest, 3));
  const edits = {};
  function update() {
    const { joints, packed } = solve(base, pose, edits);
    deform(base, packed, baked);
    const pos = hi ? hi.eval(baked) : baked;
    const attr = geo.attributes.position;
    if (attr) {
      attr.array.set(pos);
      attr.needsUpdate = true;
    } else {
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    }
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return joints;
  }
  return { geo, update, edits };
}
