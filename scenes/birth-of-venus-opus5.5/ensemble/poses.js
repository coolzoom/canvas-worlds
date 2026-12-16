// Poses come from the painting. A camera is registered to the canvas: every traced keypoint in
// src/figures.json is unprojected along its sight line, at a depth chosen per figure and refined
// joint by joint so each limb keeps its true length. Inverse kinematics then fits the skeleton.
import * as T from 'three';

// The painter's eye: 1.13 m above the sea, 6.5 m in front of Venus, looking west. f in image units.
export const CAMERA = {x: .139, y: 1.134, z: 6.496, f: 2800, u0: 500, v0: 730};
export const unproject = (u, v, d) => new T.Vector3(CAMERA.x + d * (u - CAMERA.u0) / CAMERA.f, CAMERA.y - d * (v - CAMERA.v0) / CAMERA.f, CAMERA.z - d);
const NOMINAL = {V: 1.07, M: 1.06, A: 1.18};
const rad = Math.PI / 180;
const euler = ([x = 0, y = 0, z = 0] = []) => new T.Quaternion().setFromEuler(new T.Euler(x * rad, y * rad, z * rad, 'YXZ'));
const S = side => side === 'L' ? 1 : -1;

// Directions for limbs the painting hides, in the figure's own frame (+x left, +y up, +z forward).
const ARMS = {
  hang: [[.15, -1, .06], [.05, -.9, .42]], reach: [[.25, -.3, .9], [0, -.05, 1]], up: [[.4, .9, .12], [-.1, 1, .25]],
  out: [[1, -.12, .2], [.7, .3, .6]], hip: [[.55, -.8, -.15], [-.55, -.5, .35]], back: [[.2, -.9, -.4], [-.6, -.4, -.5]]
};
const LEGS = {
  stand: [[.02, -1, .05], [0, -1, -.06]], tread: [[.15, -.82, .55], [0, -.9, -.45]], kick: [[.1, -.55, .82], [0, -.92, -.38]],
  tuck: [[.12, -.25, .97], [0, -1, -.12]], trail: [[.08, -.95, -.32], [0, -.62, -.78]], recline: [[.12, -.97, .2], [.05, -1, .1]]
};
// Per figure: depth from the camera plane (m), optional scale, head turn [pitch, yaw, roll] relative to
// the chest, depth signs for segments (+1 toward the viewer, -1 away), presets for hidden limbs, curls.
export const SPECS = {
  venus: {depth: 6.5, head: [24, 30, -18], sign: {lua: -1, rua: -1, lth: 1}, curl: {L: 22, R: 30}, twist: {L: 40, R: -30}, hair: 'venus'},
  nymphL: {depth: 7.35, head: [-12, -62, 4], sign: {rua: -1, lfa: 1}, legs: {L: 'stand', R: 'tread'}, hair: 'bun', tone: .92},
  tritonL: {depth: 7.75, head: [-16, 22, 4], sign: {lfa: 1}, offset: {relb: .25, rwri: .45}, legs: {L: 'stand', R: 'tread'}, hair: 'beard'},
  tritonR: {depth: 7.1, head: [-8, -38, 8], sign: {rfa: 1, lua: 1, lfa: 1}, legs: {L: 'tread', R: 'stand'}, hair: 'curls', conch: 'R'},
  nymphW: {depth: 7.75, head: [-18, -28, 10], sign: {rua: 1, rfa: 1, lfa: 1}, legs: {L: 'stand', R: 'stand'}, hair: 'wreath'},
  nymphX: {depth: 6.9, head: [-28, -18, 14], sign: {rth: -1, rsh: -1, shoulders: -1}, legs: {L: 'recline'}, hair: 'flow', twist: {L: -20, R: 30}},
  tritonF: {depth: 4.6, head: [-26, 58, 0], arms: {L: 'reach'}, legs: {L: 'tread', R: 'stand'}, hair: 'curls', conch: 'F'},
  putto: {depth: 6.05, head: [-34, -24, 8], legs: {}, hair: 'curls', wings: .8},
  liePutto: {depth: 5.7, head: [24, -14, 0], sign: {shoulders: 1, hips: 1}, legs: {L: 'trail'}, hair: 'curls', wings: .6},
  A: {head: [-10, -20, 0], torch: true}, B: {depth: 9.2, head: [30, -40, 30], legs: {L: 'trail', R: 'tuck'}, arms: {R: 'up'}}, C: {head: [-10, 30, 0], legs: {L: 'kick', R: 'tuck'}},
  D: {head: [10, -35, 5], legs: {}}, E: {head: [-30, 10, 0], bow: true}, F: {head: [25, 20, 0], legs: {L: 'kick', R: 'trail'}, arms: {L: 'out'}},
  G: {depth: 9.4, head: [10, 0, 0], legs: {L: 'kick', R: 'tuck'}, arms: {L: 'out', R: 'hang'}, yaw: -10},
  H: {depth: 9.2, head: [35, 20, 20], arms: {L: 'up', R: 'hang'}}, I: {depth: 9.0, head: [0, 30, 0], legs: {L: 'kick', R: 'trail'}, arms: {R: 'out'}},
  J: {depth: 9.4, head: [15, 45, 0], arms: {L: 'out'}, legs: {R: 'tuck'}}, K: {depth: 9.0, head: [20, -50, 0], arms: {R: 'hang'}},
  L: {depth: 9.5, head: [-25, -30, 0], arms: {L: 'hang'}}, M: {depth: 9.9, head: [10, 0, 0], arms: {L: 'up', R: 'out'}, legs: {L: 'kick', R: 'tuck'}}
};

// Depth of a joint so the segment from a known joint keeps its real length (Taylor's method).
function deepen(from, to, length, sign) {
  if (!sign) return from.d;
  const l = Math.hypot(to[0] - from.uv[0], to[1] - from.uv[1]) * from.d / CAMERA.f;
  return from.d - sign * Math.sqrt(Math.max(0, length * length - l * l));
}
// The spine direction is kept exactly; the shoulder or hip line only sets the twist about it.
function frame(left, up, fallback) {
  if (!left || !up) return fallback.clone();
  const y = up.clone().normalize(), x = left.clone().projectOnPlane(y);
  if (x.lengthSq() < 1e-6) return fallback.clone();
  x.normalize();
  const z = x.clone().cross(y);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
}

export function stage(base, actor) {
  const spec = SPECS[actor.id] || {}, J = actor.joints, bone = k => base.bones[base.id[k]];
  const len = (a, b) => bone(a).head.distanceTo(bone(b).head);
  const torso = bone('neck01').head.length();
  // Fill in a missing neck or pelvis along the vertical, then pick depth and scale.
  const uv = {...J};
  if (!uv.pelvis && uv.lhip && uv.rhip) uv.pelvis = [(uv.lhip[0] + uv.rhip[0]) / 2, (uv.lhip[1] + uv.rhip[1]) / 2];
  const painted = uv.neck && uv.pelvis ? Math.hypot(uv.neck[0] - uv.pelvis[0], uv.neck[1] - uv.pelvis[1]) : null;
  const nominal = NOMINAL[actor.type];
  const depth = spec.depth ?? (painted ? torso * nominal * CAMERA.f / painted : 9);
  const scale = spec.scale ?? (painted ? Math.min(1.2, Math.max(.84, painted * depth / CAMERA.f / torso / nominal)) * nominal : nominal);
  const px = depth / CAMERA.f / scale; // model metres per image unit at the figure's depth
  if (!uv.neck && uv.head) uv.neck = [uv.head[0], uv.head[1] + (bone('head').head.y - bone('neck01').head.y) * 1.6 / px];
  if (!uv.pelvis) uv.pelvis = [uv.neck[0], uv.neck[1] + torso / px];
  if (!uv.neck) uv.neck = [uv.pelvis[0], uv.pelvis[1] - torso / px];
  const sign = spec.sign || {}, offset = spec.offset || {};
  const d = {pelvis: depth};
  const joint = (k, from, length, s) => {
    if (!uv[k]) return;
    d[k] = deepen({uv: uv[from], d: d[from]}, uv[k], length * scale, s) - (offset[k] || 0);
  };
  joint('neck', 'pelvis', torso, sign.torso);
  const across = (a, b, width, s) => {
    if (!uv[a] || !uv[b]) return;
    const mid = (d[a === 'lsho' ? 'neck' : 'pelvis']), w = Math.hypot(uv[a][0] - uv[b][0], uv[a][1] - uv[b][1]) * mid / CAMERA.f;
    const dz = s ? Math.sqrt(Math.max(0, (width * scale) ** 2 - w * w)) * s / 2 : 0;
    d[a] = mid - dz; d[b] = mid + dz;
  };
  across('lsho', 'rsho', len('upperarm01.L', 'upperarm01.R'), sign.shoulders);
  across('lhip', 'rhip', len('upperleg01.L', 'upperleg01.R'), sign.hips);
  for (const s of ['l', 'r']) {
    const S1 = s.toUpperCase();
    if (!d[s + 'sho']) d[s + 'sho'] = d.neck;
    if (!d[s + 'hip']) d[s + 'hip'] = d.pelvis;
    joint(s + 'elb', s + 'sho', len('upperarm01.' + S1, 'lowerarm01.' + S1), sign[s + 'ua']);
    if (uv[s + 'elb']) joint(s + 'wri', s + 'elb', len('lowerarm01.' + S1, 'wrist.' + S1), sign[s + 'fa']);
    else joint(s + 'wri', s + 'sho', len('upperarm01.' + S1, 'wrist.' + S1) * .8, 0);
    joint(s + 'hand', s + 'wri', .07, 0);
    joint(s + 'kne', s + 'hip', len('upperleg01.' + S1, 'lowerleg01.' + S1), sign[s + 'th']);
    if (uv[s + 'kne']) joint(s + 'ank', s + 'kne', len('lowerleg01.' + S1, 'foot.' + S1), sign[s + 'sh']);
    else joint(s + 'ank', s + 'hip', len('upperleg01.' + S1, 'foot.' + S1) * .8, 0);
    joint(s + 'toe', s + 'ank', .12, 0);
  }
  joint('head', 'neck', len('neck01', 'head'), 0);
  const world = {};
  for (const k of Object.keys(d)) if (uv[k]) world[k] = unproject(uv[k][0], uv[k][1], d[k]);
  const root = world.pelvis.clone(), local = k => world[k] && world[k].clone().sub(root).divideScalar(scale);
  // Frames from the hip and shoulder lines. Labels are the figure's own sides, so a figure seen
  // from behind comes out facing away without a special case.
  const up = local('neck').sub(new T.Vector3()).normalize();
  const turn = euler([spec.lean?.[0] || 0, spec.yaw || 0, spec.lean?.[1] || 0]);
  const yawOnly = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), up).multiply(turn);
  const hips = world.lhip && world.rhip ? world.lhip.clone().sub(world.rhip) : null;
  const shoulders = world.lsho && world.rsho ? world.lsho.clone().sub(world.rsho) : null;
  const pelvis = frame(hips || shoulders, up, yawOnly);
  const chest = frame(shoulders || hips, up, pelvis);
  let head = chest.clone().multiply(euler(spec.head));
  if (world.head) {
    const aim = local('head').sub(local('neck')).normalize(), now = new T.Vector3(0, 1, 0).applyQuaternion(head);
    head = new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(now, aim), .55).multiply(head);
  }
  const arms = {}, legs = {};
  for (const s of ['L', 'R']) {
    const k = s.toLowerCase(), tag = '.' + s, mirror = v => new T.Vector3(v[0] * S(s), v[1], v[2]);
    const shoulder = bone('upperarm01' + tag).head.clone().applyQuaternion(chest);
    const preset = ARMS[spec.arms?.[s] || 'hang'];
    const l1 = len('upperarm01' + tag, 'lowerarm01' + tag), l2 = len('lowerarm01' + tag, 'wrist' + tag);
    const elbow = local(k + 'elb') || shoulder.clone().add(mirror(preset[0]).normalize().applyQuaternion(chest).multiplyScalar(l1));
    const wrist = local(k + 'wri') || elbow.clone().add(mirror(preset[1]).normalize().applyQuaternion(chest).multiplyScalar(l2));
    arms[s] = {shoulderGuess: shoulder, elbow, wrist, hand: local(k + 'hand'), twist: spec.twist?.[s] || 0, curl: spec.curl?.[s] ?? 16};
    const hip = bone('upperleg01' + tag).head.clone().applyQuaternion(pelvis), leg = LEGS[spec.legs?.[s] || 'stand'];
    const m1 = len('upperleg01' + tag, 'lowerleg01' + tag), m2 = len('lowerleg01' + tag, 'foot' + tag);
    const knee = local(k + 'kne') || hip.clone().add(mirror(leg[0]).normalize().applyQuaternion(pelvis).multiplyScalar(m1));
    const ankle = local(k + 'ank') || knee.clone().add(mirror(leg[1]).normalize().applyQuaternion(pelvis).multiplyScalar(m2));
    legs[s] = {knee, ankle, toe: local(k + 'toe')};
  }
  return {root, scale, depth, goal: {frames: {pelvis, chest, head}, arms, legs}};
}
