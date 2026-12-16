// MakeHuman skeleton posing, dual-quaternion skinning and Catmull-Clark subdivision.
// Model space: metres, origin between the hip joints, +x is the figure's left, +y up, +z forward.
import * as T from 'three';

const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), quat = () => new T.Quaternion();
const rad = Math.PI / 180;
const euler = ([x = 0, y = 0, z = 0] = []) => quat().setFromEuler(new T.Euler(x * rad, y * rad, z * rad, 'YXZ'));
const decode = (text, Type) => {
  const bytes = typeof Buffer !== 'undefined' ? Uint8Array.from(Buffer.from(text, 'base64')) : Uint8Array.from(atob(text), c => c.charCodeAt(0));
  return new Type(bytes.buffer);
};

export function unpack(raw) {
  const {names, parents, n, scale, types, quads, skin} = JSON.parse(raw);
  const faces = decode(quads, Uint16Array), weights = decode(skin, Uint8Array);
  const tri = [], ring = Array.from({length: n}, () => new Set());
  for (let i = 0; i < faces.length; i += 4) {
    const [a, b, c, d] = faces.subarray(i, i + 4);
    tri.push(a, b, c, a, c, d);
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) { ring[p].add(q); ring[q].add(p); }
  }
  const near = ring.map(s => Int32Array.from(s)), index = new Uint16Array(tri);
  const bases = {};
  for (const [type, t] of Object.entries(types)) {
    const rest = Float32Array.from(decode(t.rest, Int16Array), v => v / scale);
    const bones = names.map((name, i) => ({name, parent: parents[i], head: vec(...t.bones[i].slice(0, 3)).divideScalar(scale), tail: vec(...t.bones[i].slice(3)).divideScalar(scale)}));
    const id = Object.fromEntries(names.map((k, i) => [k, i]));
    const order = [];
    const visit = i => { if (order.includes(i)) return; if (parents[i] >= 0) visit(parents[i]); order.push(i); };
    names.forEach((_, i) => visit(i));
    bases[type] = {type, n, rest, bones, id, order, faces, weights, near, index};
  }
  return bases;
}

// Rotation taking direction a to u, then turning about u so b (projected) points along v.
// Used to keep elbows and knees bending in the plane they bend in.
export function align(a, b, u, v) {
  const q = quat().setFromUnitVectors(a, u), n = b.clone().applyQuaternion(q).projectOnPlane(u), t = v.clone().projectOnPlane(u);
  if (n.lengthSq() < 1e-8 || t.lengthSq() < 1e-8) return q;
  n.normalize(); t.normalize();
  return q.premultiply(quat().setFromAxisAngle(u, Math.atan2(u.dot(n.clone().cross(t)), n.dot(t))));
}
// Two-bone IK: shoulder S, target W, pole P, lengths. Returns the joint position and the reachable end.
function reach(S, W, P, l1, l2, fallback) {
  const axis = W.clone().sub(S), d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, axis.length()));
  axis.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let bend = P ? P.clone().sub(S).projectOnPlane(axis) : vec();
  if (bend.lengthSq() < 1e-8) bend = fallback.clone().projectOnPlane(axis);
  bend.normalize();
  const end = S.clone().addScaledVector(axis, d);
  return {joint: S.clone().addScaledVector(axis, a).addScaledVector(bend, h), end};
}

// Global rest-relative rotations for every bone. `goal` holds model-space targets from poses.js.
export function solve(base, goal, edits = {}) {
  const {bones, id} = base, Q = bones.map(() => quat()), H = bones.map(b => b.head.clone());
  const dir = (k, j) => bones[id[j]].head.clone().sub(bones[id[k]].head).normalize();
  const length = (k, j) => bones[id[j]].head.distanceTo(bones[id[k]].head);
  const set = (k, q) => { Q[id[k]] = q; };
  const {pelvis: Rp, chest: Rc, head: Rh} = goal.frames;
  set('root', Rp.clone());
  ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].forEach((k, i) => set(k, Rp.clone().slerp(Rc, [.12, .32, .58, .84, 1][i])));
  ['neck01', 'neck02', 'neck03'].forEach((k, i) => set(k, Rc.clone().slerp(Rh, [.3, .55, .8][i])));
  set('head', Rh.clone());
  // Positions follow the hierarchy; only the bones solved so far matter for the limb roots.
  const place = () => {
    for (const i of base.order) {
      const b = bones[i];
      if (b.parent < 0) H[i].copy(b.head);
      else H[i].copy(b.head).sub(bones[b.parent].head).applyQuaternion(Q[b.parent]).add(H[b.parent]);
    }
  };
  for (const s of ['L', 'R']) {
    const tag = '.' + s, side = s === 'L' ? 1 : -1, arm = goal.arms[s];
    const restUpper = dir('upperarm01' + tag, 'lowerarm01' + tag), restFore = dir('lowerarm01' + tag, 'wrist' + tag);
    // Shrug the clavicle when the arm rises above the shoulder.
    const rise = Math.max(0, arm.elbow.clone().sub(arm.shoulderGuess).normalize().y + .25);
    const lift = Rc.clone().multiply(euler([0, -side * 6 * rise, side * 22 * rise]));
    set('clavicle' + tag, Rc.clone().slerp(lift, .65));
    set('shoulder01' + tag, lift);
    place();
    const S = H[id['upperarm01' + tag]].clone(), l1 = length('upperarm01' + tag, 'lowerarm01' + tag), l2 = length('lowerarm01' + tag, 'wrist' + tag);
    const {joint: E, end: Wr} = reach(S, arm.wrist, arm.elbow, l1, l2, vec(0, -.3, -1).applyQuaternion(Rc));
    const nu = E.clone().sub(S).normalize(), nf = Wr.clone().sub(E).normalize();
    const upper = align(restUpper, restFore, nu, nf), fore = align(restFore, restUpper.clone().negate(), nf, nu.clone().negate());
    set('upperarm01' + tag, upper.clone()); set('upperarm02' + tag, upper.clone());
    const twist = arm.twist || 0;
    set('lowerarm01' + tag, fore.clone().premultiply(quat().setFromAxisAngle(nf, twist * .25 * rad)));
    set('lowerarm02' + tag, fore.clone().premultiply(quat().setFromAxisAngle(nf, twist * .7 * rad)));
    const restHand = dir('wrist' + tag, 'finger3-1' + tag), handDir = (arm.hand ? arm.hand.clone().sub(Wr) : nf.clone().add(vec(0, -.15, 0))).normalize();
    const hand = quat().setFromUnitVectors(restHand.clone().applyQuaternion(fore), handDir).multiply(fore).premultiply(quat().setFromAxisAngle(handDir, twist * rad));
    set('wrist' + tag, hand);
    for (const m of ['metacarpal1', 'metacarpal2', 'metacarpal3', 'metacarpal4']) if (id[m + tag] !== undefined) set(m + tag, hand.clone());
    const across = dir('finger2-1' + tag, 'finger5-1' + tag);
    for (let f = 1; f <= 5; f++) {
      const k = 'finger' + f + '-', bend = dir(k + '1' + tag, k + '2' + tag).cross(across).normalize().multiplyScalar(side);
      const curl = (arm.curl ?? 14) * (f === 1 ? .45 : 1) + (f - 3) * 3;
      for (let j = 1; j <= 3; j++) set(k + j + tag, hand.clone().multiply(quat().setFromAxisAngle(bend, curl * [0, .7, 1.4, 1.9][j] * rad)));
    }
  }
  for (const s of ['L', 'R']) {
    const tag = '.' + s, leg = goal.legs[s];
    set('pelvis' + tag, Rp.clone());
    place();
    const restThigh = dir('upperleg01' + tag, 'lowerleg01' + tag), restShin = dir('lowerleg01' + tag, 'foot' + tag);
    const S = H[id['upperleg01' + tag]].clone(), l1 = length('upperleg01' + tag, 'lowerleg01' + tag), l2 = length('lowerleg01' + tag, 'foot' + tag);
    const {joint: K, end: A} = reach(S, leg.ankle, leg.knee, l1, l2, vec(0, 0, 1).applyQuaternion(Rp));
    const nt = K.clone().sub(S).normalize(), ns = A.clone().sub(K).normalize();
    const bent = restShin.clone().add(vec(0, 0, -.45)).normalize();
    const thigh = align(restThigh, bent, nt, ns);
    const shin = quat().setFromUnitVectors(restShin.clone().applyQuaternion(thigh), ns).multiply(thigh);
    set('upperleg01' + tag, thigh.clone()); set('upperleg02' + tag, thigh.clone());
    set('lowerleg01' + tag, shin.clone()); set('lowerleg02' + tag, shin.clone());
    const restFoot = dir('foot' + tag, 'toe3-1' + tag);
    const footDir = (leg.toe ? leg.toe.clone().sub(A) : restFoot.clone().applyQuaternion(shin).add(vec(0, -.25, 0))).normalize();
    const foot = quat().setFromUnitVectors(restFoot.clone().applyQuaternion(shin), footDir).multiply(shin);
    set('foot' + tag, foot);
  }
  // Bones not set above (fingers' tips, toes, face) inherit their parent's rotation.
  const touched = new Set(Q.map((q, i) => q.w !== 1 || q.x || q.y || q.z ? i : -1));
  for (const i of base.order) if (!touched.has(i) && bones[i].parent >= 0) Q[i] = Q[bones[i].parent].clone();
  // Pose edits: a local rotation at a bone turns everything below it.
  const M = bones.map(() => quat()), F = bones.map(() => quat());
  for (const i of base.order) {
    const p = bones[i].parent, e = edits[bones[i].name], parent = p >= 0 ? M[p] : quat();
    F[i] = parent.clone().multiply(Q[i]);
    if (e) F[i].multiply(euler(e));
    M[i] = F[i].clone().multiply(Q[i].clone().invert());
  }
  for (const i of base.order) {
    const b = bones[i];
    if (b.parent < 0) H[i].copy(b.head);
    else H[i].copy(b.head).sub(bones[b.parent].head).applyQuaternion(F[b.parent]).add(H[b.parent]);
  }
  return {Q: F, H};
}

// Dual quaternions keep wrists and shoulders round when they twist.
export function skin(base, {Q, H}, out) {
  const {n, rest, weights, bones} = base, dq = new Float32Array(bones.length * 8);
  bones.forEach((b, i) => {
    const q = Q[i], t = H[i].clone().sub(b.head.clone().applyQuaternion(q));
    const d = new T.Quaternion(t.x * .5, t.y * .5, t.z * .5, 0).multiply(q);
    dq.set([q.x, q.y, q.z, q.w, d.x, d.y, d.z, d.w], i * 8);
  });
  for (let v = 0; v < n; v++) {
    const k0 = weights[v * 8] * 8;
    let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0;
    for (let s = 0; s < 4; s++) {
      const w8 = weights[v * 8 + s * 2 + 1];
      if (!w8) continue;
      const j = weights[v * 8 + s * 2] * 8;
      let w = w8 / 255;
      if (dq[k0] * dq[j] + dq[k0 + 1] * dq[j + 1] + dq[k0 + 2] * dq[j + 2] + dq[k0 + 3] * dq[j + 3] < 0) w = -w;
      a += w * dq[j]; b += w * dq[j + 1]; c += w * dq[j + 2]; d += w * dq[j + 3];
      e += w * dq[j + 4]; f += w * dq[j + 5]; g += w * dq[j + 6]; h += w * dq[j + 7];
    }
    const len = Math.hypot(a, b, c, d) || 1;
    a /= len; b /= len; c /= len; d /= len; e /= len; f /= len; g /= len; h /= len;
    const x = rest[v * 3], y = rest[v * 3 + 1], z = rest[v * 3 + 2];
    // v' = v + 2r x (r x v + w v) + 2(w d - dw r + r x d), with r the real and d the dual vector part.
    const cx = b * z - c * y + d * x, cy = c * x - a * z + d * y, cz = a * y - b * x + d * z;
    const rx = x + 2 * (b * cz - c * cy), ry = y + 2 * (c * cx - a * cz), rz = z + 2 * (a * cy - b * cx);
    const tx = 2 * (d * e - h * a + b * g - c * f), ty = 2 * (d * f - h * b + c * e - a * g), tz = 2 * (d * g - h * c + a * f - b * e);
    out[v * 3] = rx + tx; out[v * 3 + 1] = ry + ty; out[v * 3 + 2] = rz + tz;
  }
  return out;
}

// One Catmull-Clark step over the quad cage, evaluated as fixed stencils so posing stays cheap.
export function subdivide(base) {
  const {faces, n, near} = base, edges = new Map(), index = [], corners = Array.from({length: n}, () => []);
  const F = faces.length / 4;
  for (let f = 0; f < F; f++) {
    const centre = n + f, ring = [];
    for (let i = 0; i < 4; i++) {
      const a = faces[f * 4 + i], b = faces[f * 4 + (i + 1) % 4], key = Math.min(a, b) * n + Math.max(a, b);
      if (!edges.has(key)) edges.set(key, {a, b, k: n + F + edges.size, faces: []});
      const e = edges.get(key);
      e.faces.push(centre); ring.push(e.k); corners[a].push(centre);
    }
    for (let i = 0; i < 4; i++) index.push(faces[f * 4 + i], ring[i], centre, faces[f * 4 + i], centre, ring[(i + 3) % 4]);
  }
  const count = n + F + edges.size, list = [...edges.values()];
  return {count, index: new Uint32Array(index), evaluate(src, dst = new Float32Array(count * 3)) {
    for (let f = 0; f < F; f++) for (let j = 0; j < 3; j++) {
      dst[(n + f) * 3 + j] = .25 * (src[faces[f * 4] * 3 + j] + src[faces[f * 4 + 1] * 3 + j] + src[faces[f * 4 + 2] * 3 + j] + src[faces[f * 4 + 3] * 3 + j]);
    }
    for (const {a, b, k, faces: fs} of list) for (let j = 0; j < 3; j++) {
      dst[k * 3 + j] = fs.length === 2 ? .25 * (src[a * 3 + j] + src[b * 3 + j] + dst[fs[0] * 3 + j] + dst[fs[1] * 3 + j]) : .5 * (src[a * 3 + j] + src[b * 3 + j]);
    }
    for (let i = 0; i < n; i++) {
      const deg = near[i].length, open = corners[i].length !== deg;
      for (let j = 0; j < 3; j++) {
        if (open) { dst[i * 3 + j] = src[i * 3 + j]; continue; }
        let s = 0;
        for (const a of near[i]) s += src[a * 3 + j];
        for (const c of corners[i]) s += dst[c * 3 + j];
        dst[i * 3 + j] = src[i * 3 + j] * (1 - 2 / deg) + s / (deg * deg);
      }
    }
    return dst;
  }};
}
