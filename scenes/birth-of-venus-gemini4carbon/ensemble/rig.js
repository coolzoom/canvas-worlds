// Dual-Quaternion 163-Bone Skinning, Analytical Limb Solver & Catmull-Clark Subdivision.
import * as T from 'three';
import { PI, vec } from '../immersion/art.js';

const RAD = PI / 180;
const qId = () => new T.Quaternion();
const qEuler = (a = [0, 0, 0]) => qId().setFromEuler(new T.Euler(a[0] * RAD, a[1] * RAD, a[2] * RAD, 'ZXY'));
const qAxis = (ax, deg) => qId().setFromAxisAngle(ax, deg * RAD);
const dir3 = a => vec(a[0], a[1], a[2]).normalize();

function fromB64(str, Ctor) {
  const bin = atob(str);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Ctor(u8.buffer);
}

function prepareCatmullClark(nV, quads) {
  const nF = quads.length / 4;
  const eLookup = new Map();
  const ePairs = [];
  const eAdjFaces = [];
  const vFaces = Array.from({ length: nV }, () => []);
  const vEdges = Array.from({ length: nV }, () => []);

  const regEdge = (u, v, fi) => {
    const a = u < v ? u : v, b = u < v ? v : u;
    const k = a * 65536 + b;
    let ei = eLookup.get(k);
    if (ei === undefined) {
      ei = ePairs.length / 2;
      eLookup.set(k, ei);
      ePairs.push(a, b);
      eAdjFaces.push([fi]);
      vEdges[a].push(ei);
      vEdges[b].push(ei);
    } else {
      eAdjFaces[ei].push(fi);
    }
    return ei;
  };

  const fEdges = new Uint32Array(nF * 4);
  for (let f = 0; f < nF; f++) {
    const a = quads[f * 4], b = quads[f * 4 + 1], c = quads[f * 4 + 2], d = quads[f * 4 + 3];
    vFaces[a].push(f); vFaces[b].push(f); vFaces[c].push(f); vFaces[d].push(f);
    fEdges[f * 4] = regEdge(a, b, f);
    fEdges[f * 4 + 1] = regEdge(b, c, f);
    fEdges[f * 4 + 2] = regEdge(c, d, f);
    fEdges[f * 4 + 3] = regEdge(d, a, f);
  }

  const nE = ePairs.length / 2;
  const totalV = nV + nF + nE;
  const tris = new Uint32Array(nF * 24);
  let p = 0;
  for (let f = 0; f < nF; f++) {
    const fc = nV + f;
    const q = [quads[f * 4], quads[f * 4 + 1], quads[f * 4 + 2], quads[f * 4 + 3]];
    const ep = [
      nV + nF + fEdges[f * 4],
      nV + nF + fEdges[f * 4 + 1],
      nV + nF + fEdges[f * 4 + 2],
      nV + nF + fEdges[f * 4 + 3]
    ];
    for (let k = 0; k < 4; k++) {
      tris[p++] = q[k]; tris[p++] = ep[k]; tris[p++] = fc;
      tris[p++] = q[k]; tris[p++] = fc; tris[p++] = ep[(k + 3) & 3];
    }
  }
  return { nV, nF, nE, totalV, quads, ePairs, eAdjFaces, vFaces, vEdges, tris };
}

function subdivideCC(topo, src, dst) {
  const { nV, nF, nE, quads, ePairs, eAdjFaces, vFaces, vEdges } = topo;
  for (let f = 0; f < nF; f++) {
    const a = quads[f * 4] * 3, b = quads[f * 4 + 1] * 3, c = quads[f * 4 + 2] * 3, d = quads[f * 4 + 3] * 3;
    const o = (nV + f) * 3;
    dst[o] = 0.25 * (src[a] + src[b] + src[c] + src[d]);
    dst[o + 1] = 0.25 * (src[a + 1] + src[b + 1] + src[c + 1] + src[d + 1]);
    dst[o + 2] = 0.25 * (src[a + 2] + src[b + 2] + src[c + 2] + src[d + 2]);
  }
  for (let e = 0; e < nE; e++) {
    const a = ePairs[e * 2] * 3, b = ePairs[e * 2 + 1] * 3;
    const af = eAdjFaces[e];
    const o = (nV + nF + e) * 3;
    if (af.length === 2) {
      const f0 = (nV + af[0]) * 3, f1 = (nV + af[1]) * 3;
      dst[o] = 0.25 * (src[a] + src[b] + dst[f0] + dst[f1]);
      dst[o + 1] = 0.25 * (src[a + 1] + src[b + 1] + dst[f0 + 1] + dst[f1 + 1]);
      dst[o + 2] = 0.25 * (src[a + 2] + src[b + 2] + dst[f0 + 2] + dst[f1 + 2]);
    } else {
      dst[o] = 0.5 * (src[a] + src[b]);
      dst[o + 1] = 0.5 * (src[a + 1] + src[b + 1]);
      dst[o + 2] = 0.5 * (src[a + 2] + src[b + 2]);
    }
  }
  for (let v = 0; v < nV; v++) {
    const vf = vFaces[v], ve = vEdges[v], o = v * 3, deg = vf.length;
    if (deg !== ve.length || deg < 3) {
      let sx = 0, sy = 0, sz = 0, c = 0;
      for (const ei of ve) {
        if (eAdjFaces[ei].length === 1) {
          const nb = (ePairs[ei * 2] === v ? ePairs[ei * 2 + 1] : ePairs[ei * 2]) * 3;
          sx += src[nb]; sy += src[nb + 1]; sz += src[nb + 2]; c++;
        }
      }
      if (c === 2) {
        dst[o] = 0.75 * src[o] + 0.125 * sx;
        dst[o + 1] = 0.75 * src[o + 1] + 0.125 * sy;
        dst[o + 2] = 0.75 * src[o + 2] + 0.125 * sz;
      } else {
        dst[o] = src[o]; dst[o + 1] = src[o + 1]; dst[o + 2] = src[o + 2];
      }
      continue;
    }
    const inv = 1 / deg;
    let fx = 0, fy = 0, fz = 0, ex = 0, ey = 0, ez = 0;
    for (let i = 0; i < deg; i++) {
      const fo = (nV + vf[i]) * 3;
      fx += dst[fo]; fy += dst[fo + 1]; fz += dst[fo + 2];
      const ei = ve[i], ea = ePairs[ei * 2] * 3, eb = ePairs[ei * 2 + 1] * 3;
      ex += 0.5 * (src[ea] + src[eb]);
      ey += 0.5 * (src[ea + 1] + src[eb + 1]);
      ez += 0.5 * (src[ea + 2] + src[eb + 2]);
    }
    dst[o] = (fx * inv + 2 * ex * inv + (deg - 3) * src[o]) * inv;
    dst[o + 1] = (fy * inv + 2 * ey * inv + (deg - 3) * src[o + 1]) * inv;
    dst[o + 2] = (fz * inv + 2 * ez * inv + (deg - 3) * src[o + 2]) * inv;
  }
}

export function unpack(jsonStr) {
  const { names, parents, bones, coords, n, skin, quads } = JSON.parse(jsonStr);
  const cArr = fromB64(coords, Int16Array);
  const sArr = fromB64(skin, Uint8Array);
  const qArr = fromB64(quads, Uint16Array);

  const tris = [];
  const adj = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < qArr.length; i += 4) {
    const a = qArr[i], b = qArr[i + 1], c = qArr[i + 2], d = qArr[i + 3];
    tris.push(a, b, c, a, c, d);
    adj[a].add(b); adj[b].add(a);
    adj[b].add(c); adj[c].add(b);
    adj[c].add(d); adj[d].add(c);
    adj[d].add(a); adj[a].add(d);
  }
  const near = adj.map(s => [...s]);
  const index = new T.Uint16BufferAttribute(tris, 1);
  const ccTopo = prepareCatmullClark(n, qArr);

  const out = {};
  Object.keys(bones).forEach((type, ti) => {
    const rest = new Float32Array(n * 3);
    const off = ti * n * 3;
    for (let i = 0; i < n * 3; i++) rest[i] = cArr[off + i] / 3000;

    const pts = {};
    names.forEach((bn, bi) => {
      const b = bones[type][bi];
      pts[bn] = {
        a: vec(b[0] / 3000, b[1] / 3000, b[2] / 3000),
        b: vec(b[3] / 3000, b[4] / 3000, b[5] / 3000),
        parent: parents[bi] >= 0 ? names[parents[bi]] : null
      };
    });

    const relaxW = new Float32Array(n);
    const pivots = ['upperarm01.L','upperarm01.R','lowerarm01.L','lowerarm01.R','upperleg01.L','upperleg01.R','lowerleg01.L','lowerleg01.R'].map(k => pts[k].a);
    const rad = type === 'A' ? 0.95 : 1.75;
    for (let i = 0; i < n; i++) {
      let m = 0;
      for (const pv of pivots) {
        const d = Math.hypot(rest[i * 3] - pv.x, rest[i * 3 + 1] - pv.y, rest[i * 3 + 2] - pv.z);
        if (d < rad) m = Math.max(m, 1 - d / rad);
      }
      relaxW[i] = m * 0.42;
    }

    out[type] = { type, n, names, pts, rest, index, near, skin: sArr, ccTopo, relaxW };
  });
  return out;
}

function orientPlane(restA, restB, dstA, dstB) {
  const q = qId().setFromUnitVectors(restA, dstA);
  const p0 = restB.clone().applyQuaternion(q).projectOnPlane(dstA);
  const p1 = dstB.clone().projectOnPlane(dstA);
  if (p0.lengthSq() < 1e-6 || p1.lengthSq() < 1e-6) return q;
  p0.normalize(); p1.normalize();
  const roll = Math.atan2(dstA.dot(p0.clone().cross(p1)), p0.dot(p1));
  return q.premultiply(qId().setFromAxisAngle(dstA, roll));
}

function solvePose(base, pose, edits) {
  const { pts, names } = base;
  const R = {};
  const hips = qEuler(pose.hips), chest = qEuler(pose.chest), head = qEuler(pose.head);
  R.root = hips;
  const spW = [0, 1.0, 0.94, 0.74, 0.44, 0.16];
  for (let i = 1; i <= 5; i++) R['spine0' + i] = hips.clone().slerp(chest, spW[i]);
  for (let i = 1; i <= 3; i++) R['neck0' + i] = chest.clone().slerp(head, i * 0.26);
  R.head = head;

  for (const side of ['L', 'R']) {
    const sgn = side === 'L' ? 1 : -1;
    const sfx = '.' + side;
    const [uA, fA, hA = fA, pron = 0, curl = 10] = pose[side];
    const uDir = dir3(uA), fDir = dir3(fA), hDir = dir3(hA);

    const shrug = qEuler([0, -sgn * 13 * Math.max(0, uDir.z), sgn * Math.max(0, uDir.y + 0.50) * 24]);
    R['clavicle' + sfx] = chest.clone().multiply(qId().slerp(shrug, 0.72));
    R['shoulder01' + sfx] = chest.clone().multiply(shrug);

    const pAt = k => pts[k + sfx].a;
    const seg = (a, b) => pAt(b).clone().sub(pAt(a)).normalize();
    const rArm = seg('upperarm01', 'lowerarm01');
    const rFore = seg('lowerarm01', 'wrist');
    const rHand = seg('wrist', 'finger3-1');

    const qArm = orientPlane(rArm, rFore, uDir, fDir);
    const qFore = orientPlane(rFore, rArm, fDir, uDir);
    const qHand = qFore.clone().premultiply(qId().setFromUnitVectors(fDir, hDir)).premultiply(qAxis(hDir, pron));

    const inChest = q => chest.clone().multiply(q);
    R['upperarm01' + sfx] = inChest(qId().setFromUnitVectors(rArm, uDir).slerp(qArm, 0.48));
    R['upperarm02' + sfx] = inChest(qArm);
    R['lowerarm01' + sfx] = inChest(qFore);
    R['lowerarm02' + sfx] = inChest(qFore.clone().premultiply(qAxis(fDir, pron * 0.58)));
    R['wrist' + sfx] = inChest(qHand.clone().multiply(qId().setFromUnitVectors(rHand, rFore)));

    for (let f = 2; f <= 5; f++) {
      const fk = `finger${f}-`;
      const axis = seg(fk + '1', fk + '2').cross(seg('finger2-1', 'finger5-1')).normalize().multiplyScalar(sgn);
      for (let j = 1; j <= 3; j++) {
        R[fk + j + sfx] = R['wrist' + sfx].clone().multiply(qAxis(axis, (curl + (f - 3) * 2.2) * [0, 0.62, 1.48, 1.92][j]));
      }
    }

    const [tA, sA, ftDeg] = pose['leg' + side] || [[sgn * 0.06, -1, 0.14], [sgn * 0.04, -1, -0.14], [6, sgn * 10, 0]];
    const rThigh = seg('upperleg01', 'lowerleg01'), rShin = seg('lowerleg01', 'foot');
    const tDir = dir3(tA), sDir = dir3(sA);
    const qT = qId().setFromUnitVectors(rThigh, tDir);
    const qS = qId().setFromUnitVectors(rShin, sDir);
    qT.rotateTowards(orientPlane(rThigh, rShin, tDir, sDir), Math.min(0.66, 2.0 * tDir.clone().cross(sDir).length()));
    qS.rotateTowards(qT.clone().premultiply(qId().setFromUnitVectors(rThigh.clone().applyQuaternion(qT), sDir)), 0.46);
    R['upperleg01' + sfx] = qT; R['upperleg02' + sfx] = qT;
    R['lowerleg01' + sfx] = qS; R['lowerleg02' + sfx] = qS;
    R['foot' + sfx] = qEuler(ftDeg);
  }

  const joints = {};
  const dq = new Float64Array(names.length * 8);
  function fk(bn) {
    if (joints[bn]) return joints[bn];
    const { a, b, parent } = pts[bn];
    const pJ = parent ? fk(parent) : null;
    const baseQ = R[bn] || pJ?.baseQ || qId();
    const delta = pJ ? pJ.delta.clone() : qId();
    if (edits[bn]) delta.multiply(qEuler(edits[bn]));
    const q = delta.clone().multiply(baseQ);
    const start = pJ ? a.clone().applyQuaternion(pJ.q).add(pJ.t) : a.clone().applyQuaternion(q);
    const t = start.clone().sub(a.clone().applyQuaternion(q));
    const end = b.clone().applyQuaternion(q).add(t);
    return (joints[bn] = { q, t, start, end, baseQ, delta });
  }
  names.forEach((bn, i) => {
    const { q, t } = fk(bn);
    const dual = new T.Quaternion(t.x * 0.5, t.y * 0.5, t.z * 0.5, 0).multiply(q);
    q.toArray(dq, i * 8);
    dual.toArray(dq, i * 8 + 4);
  });
  return { joints, dq };
}

function deformMesh(base, dq, out, tmp) {
  const { n, rest, skin, near, relaxW } = base;
  for (let i = 0; i < n; i++) {
    const b0 = skin[i * 12] * 8;
    const r0x = dq[b0], r0y = dq[b0 + 1], r0z = dq[b0 + 2], r0w = dq[b0 + 3];
    let ax = 0, ay = 0, az = 0, aw = 0, bx = 0, by = 0, bz = 0, bw = 0;
    for (let k = i * 12; k < i * 12 + 12; k += 2) {
      let w = skin[k + 1];
      if (!w) break;
      const bi = skin[k] * 8;
      if (r0x * dq[bi] + r0y * dq[bi + 1] + r0z * dq[bi + 2] + r0w * dq[bi + 3] < 0) w = -w;
      ax += w * dq[bi]; ay += w * dq[bi + 1]; az += w * dq[bi + 2]; aw += w * dq[bi + 3];
      bx += w * dq[bi + 4]; by += w * dq[bi + 5]; bz += w * dq[bi + 6]; bw += w * dq[bi + 7];
    }
    const s = 2 / (ax * ax + ay * ay + az * az + aw * aw);
    const o = i * 3;
    const x = rest[o], y = rest[o + 1], z = rest[o + 2];
    const cx = ay * z - az * y, cy = az * x - ax * z, cz = ax * y - ay * x;
    out[o] = x + s * (aw * (cx + bx) + ay * (cz + bz) - az * (cy + by) - ax * bw);
    out[o + 1] = y + s * (aw * (cy + by) + az * (cx + bx) - ax * (cz + bz) - ay * bw);
    out[o + 2] = z + s * (aw * (cz + bz) + ax * (cy + by) - ay * (cx + bx) - az * bw);
  }

  tmp.set(out);
  for (let i = 0; i < n; i++) {
    const w = relaxW[i];
    if (w <= 0.001) continue;
    const nb = near[i];
    if (!nb.length) continue;
    let sx = 0, sy = 0, sz = 0;
    for (let k = 0; k < nb.length; k++) {
      const m = nb[k] * 3;
      sx += tmp[m]; sy += tmp[m + 1]; sz += tmp[m + 2];
    }
    const inv = 1 / nb.length, o = i * 3;
    out[o] = tmp[o] * (1 - w) + sx * inv * w;
    out[o + 1] = tmp[o + 1] * (1 - w) + sy * inv * w;
    out[o + 2] = tmp[o + 2] * (1 - w) + sz * inv * w;
  }
}

export function armature(base, pose) {
  const edits = {};
  const subdiv = Boolean(pose.star);
  const coarse = new Float32Array(base.n * 3);
  const tmp = new Float32Array(base.n * 3);
  const geo = new T.BufferGeometry();

  let outPos, restPos;
  if (subdiv) {
    outPos = new Float32Array(base.ccTopo.totalV * 3);
    restPos = new Float32Array(base.ccTopo.totalV * 3);
    subdivideCC(base.ccTopo, base.rest, restPos);
    geo.setAttribute('position', new T.BufferAttribute(outPos, 3));
    geo.setIndex(new T.BufferAttribute(base.ccTopo.tris, 1));
  } else {
    outPos = coarse;
    restPos = base.rest;
    geo.setAttribute('position', new T.BufferAttribute(outPos, 3));
    geo.setIndex(base.index);
  }

  let curJoints = null;
  function update() {
    const { joints, dq } = solvePose(base, pose, edits);
    curJoints = joints;
    deformMesh(base, dq, coarse, tmp);
    if (subdiv) subdivideCC(base.ccTopo, coarse, outPos);
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    return joints;
  }

  return {
    geo,
    restPos,
    edits,
    get joints() { return curJoints; },
    update
  };
}
