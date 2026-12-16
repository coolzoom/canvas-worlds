// Dual-Quaternion Skeletal Skinning + Analytical Limb Alignment + Catmull-Clark Subdivision
// Operates on packed MakeHuman 163-bone archetypes (+Y up, +Z forward in rest space).
import * as T from 'three';
import { PI, vec } from '../immersion/art.js';

const DEG = PI / 180;
const mkQ = () => new T.Quaternion();
const eulerQ = (v = [0, 0, 0]) => mkQ().setFromEuler(new T.Euler(v[0] * DEG, v[1] * DEG, v[2] * DEG, 'ZXY'));
const axisQ = (dir, deg) => mkQ().setFromAxisAngle(dir, deg * DEG);
const unit = arr => vec(arr[0], arr[1], arr[2]).normalize();

function decodeArray(b64, TypedArray) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TypedArray(bytes.buffer);
}

// Compute smooth Catmull-Clark 1-level subdivision topology once from quad mesh
function buildSubdivPlan(nVerts, quads) {
  const nFaces = quads.length / 4;
  const edgeMap = new Map();
  const edgeVerts = [];
  const edgeFaces = [];
  const vertFaces = Array.from({ length: nVerts }, () => []);
  const vertEdges = Array.from({ length: nVerts }, () => []);

  const getEdge = (a, b, fi) => {
    const lo = a < b ? a : b;
    const hi = a < b ? b : a;
    const key = lo * 65536 + hi;
    let ei = edgeMap.get(key);
    if (ei === undefined) {
      ei = edgeVerts.length / 2;
      edgeMap.set(key, ei);
      edgeVerts.push(lo, hi);
      edgeFaces.push([fi]);
      vertEdges[lo].push(ei);
      vertEdges[hi].push(ei);
    } else {
      edgeFaces[ei].push(fi);
    }
    return ei;
  };

  const faceEdges = new Uint32Array(nFaces * 4);
  for (let f = 0; f < nFaces; f++) {
    const q0 = quads[f * 4], q1 = quads[f * 4 + 1], q2 = quads[f * 4 + 2], q3 = quads[f * 4 + 3];
    vertFaces[q0].push(f); vertFaces[q1].push(f); vertFaces[q2].push(f); vertFaces[q3].push(f);
    faceEdges[f * 4] = getEdge(q0, q1, f);
    faceEdges[f * 4 + 1] = getEdge(q1, q2, f);
    faceEdges[f * 4 + 2] = getEdge(q2, q3, f);
    faceEdges[f * 4 + 3] = getEdge(q3, q0, f);
  }

  const nEdges = edgeVerts.length / 2;
  const outCount = nVerts + nFaces + nEdges;
  const subTris = new Uint32Array(nFaces * 24);
  let tPtr = 0;
  for (let f = 0; f < nFaces; f++) {
    const fc = nVerts + f;
    const q = [quads[f * 4], quads[f * 4 + 1], quads[f * 4 + 2], quads[f * 4 + 3]];
    const e = [
      nVerts + nFaces + faceEdges[f * 4],
      nVerts + nFaces + faceEdges[f * 4 + 1],
      nVerts + nFaces + faceEdges[f * 4 + 2],
      nVerts + nFaces + faceEdges[f * 4 + 3]
    ];
    for (let k = 0; k < 4; k++) {
      const a = q[k], b = e[k], c = fc, d = e[(k + 3) & 3];
      subTris[tPtr++] = a; subTris[tPtr++] = b; subTris[tPtr++] = c;
      subTris[tPtr++] = a; subTris[tPtr++] = c; subTris[tPtr++] = d;
    }
  }

  return { nVerts, nFaces, nEdges, outCount, quads, edgeVerts, edgeFaces, vertFaces, vertEdges, subTris };
}

function applyCatmullClark(plan, src, dst, stride = 3) {
  const { nVerts, nFaces, nEdges, quads, edgeVerts, edgeFaces, vertFaces, vertEdges } = plan;

  // 1. Face centroids at [nVerts .. nVerts + nFaces)
  for (let f = 0; f < nFaces; f++) {
    const a = quads[f * 4] * stride, b = quads[f * 4 + 1] * stride;
    const c = quads[f * 4 + 2] * stride, d = quads[f * 4 + 3] * stride;
    const o = (nVerts + f) * stride;
    for (let k = 0; k < stride; k++) {
      dst[o + k] = 0.25 * (src[a + k] + src[b + k] + src[c + k] + src[d + k]);
    }
  }

  // 2. Edge points at [nVerts + nFaces .. outCount)
  for (let e = 0; e < nEdges; e++) {
    const a = edgeVerts[e * 2] * stride, b = edgeVerts[e * 2 + 1] * stride;
    const ef = edgeFaces[e];
    const o = (nVerts + nFaces + e) * stride;
    if (ef.length === 2) {
      const f0 = (nVerts + ef[0]) * stride, f1 = (nVerts + ef[1]) * stride;
      for (let k = 0; k < stride; k++) {
        dst[o + k] = 0.25 * (src[a + k] + src[b + k] + dst[f0 + k] + dst[f1 + k]);
      }
    } else {
      for (let k = 0; k < stride; k++) dst[o + k] = 0.5 * (src[a + k] + src[b + k]);
    }
  }

  // 3. Updated control vertices at [0 .. nVerts)
  for (let v = 0; v < nVerts; v++) {
    const vf = vertFaces[v];
    const ve = vertEdges[v];
    const o = v * stride;
    const n = vf.length;
    if (n !== ve.length || n < 3) {
      // Boundary vertex: keep smooth crease
      let bx = 0, by = 0, bz = 0, cnt = 0;
      for (const ei of ve) {
        if (edgeFaces[ei].length === 1) {
          const other = edgeVerts[ei * 2] === v ? edgeVerts[ei * 2 + 1] : edgeVerts[ei * 2];
          bx += src[other * stride];
          if (stride > 1) by += src[other * stride + 1];
          if (stride > 2) bz += src[other * stride + 2];
          cnt++;
        }
      }
      if (cnt === 2) {
        dst[o] = 0.75 * src[o] + 0.125 * bx;
        if (stride > 1) dst[o + 1] = 0.75 * src[o + 1] + 0.125 * by;
        if (stride > 2) dst[o + 2] = 0.75 * src[o + 2] + 0.125 * bz;
      } else {
        for (let k = 0; k < stride; k++) dst[o + k] = src[o + k];
      }
      continue;
    }
    const invN = 1 / n;
    for (let k = 0; k < stride; k++) {
      let fSum = 0;
      for (let i = 0; i < n; i++) fSum += dst[(nVerts + vf[i]) * stride + k];
      let eSum = 0;
      for (let i = 0; i < n; i++) {
        const ei = ve[i];
        eSum += 0.5 * (src[edgeVerts[ei * 2] * stride + k] + src[edgeVerts[ei * 2 + 1] * stride + k]);
      }
      dst[o + k] = (fSum * invN + 2 * (eSum * invN) + (n - 3) * src[o + k]) * invN;
    }
  }
}

export function unpack(rawJson) {
  const { names, parents, bones, coords, n, skin, quads } = JSON.parse(rawJson);
  const posRaw = decodeArray(coords, Int16Array);
  const skinRaw = decodeArray(skin, Uint8Array);
  const quadRaw = decodeArray(quads, Uint16Array);

  const tris = [];
  const adjSets = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < quadRaw.length; i += 4) {
    const a = quadRaw[i], b = quadRaw[i + 1], c = quadRaw[i + 2], d = quadRaw[i + 3];
    tris.push(a, b, c, a, c, d);
    adjSets[a].add(b); adjSets[b].add(a);
    adjSets[b].add(c); adjSets[c].add(b);
    adjSets[c].add(d); adjSets[d].add(c);
    adjSets[d].add(a); adjSets[a].add(d);
  }
  const neighbors = adjSets.map(s => [...s]);
  const indexAttr = new T.Uint16BufferAttribute(tris, 1);
  const subdivPlan = buildSubdivPlan(n, quadRaw);

  const result = {};
  Object.keys(bones).forEach((type, typeIdx) => {
    const rest = new Float32Array(n * 3);
    const baseOff = typeIdx * n * 3;
    for (let i = 0; i < n * 3; i++) rest[i] = posRaw[baseOff + i] / 3000;

    const pts = {};
    names.forEach((bn, bi) => {
      const b = bones[type][bi];
      pts[bn] = {
        a: vec(b[0] / 3000, b[1] / 3000, b[2] / 3000),
        b: vec(b[3] / 3000, b[4] / 3000, b[5] / 3000),
        parent: parents[bi] >= 0 ? names[parents[bi]] : null
      };
    });

    // Identify joint-region vertices (shoulders, elbows, hips, knees) for gentle crease smoothing
    const smoothMask = new Float32Array(n);
    const jointNames = [
      'upperarm01.L', 'upperarm01.R', 'lowerarm01.L', 'lowerarm01.R',
      'upperleg01.L', 'upperleg01.R', 'lowerleg01.L', 'lowerleg01.R'
    ];
    const jCenters = jointNames.map(jn => pts[jn].a);
    const jRad = type === 'A' ? 0.95 : 1.75;
    for (let i = 0; i < n; i++) {
      const vx = rest[i * 3], vy = rest[i * 3 + 1], vz = rest[i * 3 + 2];
      let m = 0;
      for (const jc of jCenters) {
        const d = Math.hypot(vx - jc.x, vy - jc.y, vz - jc.z);
        if (d < jRad) m = Math.max(m, 1 - d / jRad);
      }
      smoothMask[i] = m * 0.42;
    }

    result[type] = { type, n, names, pts, rest, index: indexAttr, neighbors, skin: skinRaw, quads: quadRaw, subdivPlan, smoothMask };
  });
  return result;
}

// Compute quaternion mapping limb axis a->u while aligning secondary bend plane b->v
function alignLimb(a, b, u, v) {
  const base = mkQ().setFromUnitVectors(a, u);
  const n = b.clone().applyQuaternion(base).projectOnPlane(u);
  const t = v.clone().projectOnPlane(u);
  if (n.lengthSq() < 1e-6 || t.lengthSq() < 1e-6) return base;
  n.normalize();
  t.normalize();
  const angle = Math.atan2(u.dot(n.clone().cross(t)), n.dot(t));
  return base.premultiply(mkQ().setFromAxisAngle(u, angle));
}

function solveSkeleton(base, pose, edits) {
  const { pts, names } = base;
  const Q = {};
  const set = (k, q) => { Q[k] = q; };

  const hipsQ = eulerQ(pose.hips);
  const chestQ = eulerQ(pose.chest);
  const headQ = eulerQ(pose.head);
  set('root', hipsQ);

  // Smooth S-curve spinal interpolation from pelvis to upper thorax
  const spineT = [0, 1.0, 0.94, 0.74, 0.44, 0.16];
  for (let i = 1; i <= 5; i++) set('spine0' + i, hipsQ.clone().slerp(chestQ, spineT[i]));
  for (let i = 1; i <= 3; i++) set('neck0' + i, chestQ.clone().slerp(headQ, i * 0.26));
  set('head', headQ);

  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const tag = '.' + side;
    const [uArr, fArr, hArr = fArr, twist = 0, curl = 10] = pose[side];
    const upDir = unit(uArr);
    const foreDir = unit(fArr);
    const handDir = unit(hArr);

    // Natural anatomical clavicle elevation & protraction when arm lifts
    const elevation = Math.max(0, upDir.y + 0.50);
    const clavLift = eulerQ([0, -sign * 13 * Math.max(0, upDir.z), sign * elevation * 24]);
    set('clavicle' + tag, chestQ.clone().multiply(mkQ().slerp(clavLift, 0.72)));
    set('shoulder01' + tag, chestQ.clone().multiply(clavLift));

    const pt = k => pts[k + tag].a;
    const boneDir = (k1, k2) => pt(k2).clone().sub(pt(k1)).normalize();
    const restArm = boneDir('upperarm01', 'lowerarm01');
    const restFore = boneDir('lowerarm01', 'wrist');
    const restPalm = boneDir('wrist', 'finger3-1');

    const armQ = alignLimb(restArm, restFore, upDir, foreDir);
    const foreQ = alignLimb(restFore, restArm, foreDir, upDir);
    const handQ = foreQ.clone()
      .premultiply(mkQ().setFromUnitVectors(foreDir, handDir))
      .premultiply(axisQ(handDir, twist));

    const toWorld = q => chestQ.clone().multiply(q);
    const gentleArm = mkQ().setFromUnitVectors(restArm, upDir);
    set('upperarm01' + tag, toWorld(gentleArm.slerp(armQ, 0.48)));
    set('upperarm02' + tag, toWorld(armQ));
    set('lowerarm01' + tag, toWorld(foreQ));
    set('lowerarm02' + tag, toWorld(foreQ.clone().premultiply(axisQ(foreDir, twist * 0.58))));
    set('wrist' + tag, toWorld(handQ.clone().multiply(mkQ().setFromUnitVectors(restPalm, restFore))));

    // Articulated gentle finger curl across phalanges 1..3
    for (let f = 2; f <= 5; f++) {
      const prefix = `finger${f}-`;
      const bendAxis = boneDir(prefix + '1', prefix + '2')
        .cross(boneDir('finger2-1', 'finger5-1'))
        .normalize()
        .multiplyScalar(sign);
      for (let j = 1; j <= 3; j++) {
        const ang = (curl + (f - 3) * 2.2) * [0, 0.62, 1.48, 1.92][j];
        set(prefix + j + tag, Q['wrist' + tag].clone().multiply(axisQ(bendAxis, ang)));
      }
    }

    // Legs with knee-plane twist stabilization
    const [thArr, shArr, footDeg] = pose['leg' + side] || [[sign * 0.06, -1, 0.14], [sign * 0.04, -1, -0.14], [6, sign * 10, 0]];
    const restThigh = boneDir('upperleg01', 'lowerleg01');
    const restShin = boneDir('lowerleg01', 'foot');
    const thDir = unit(thArr);
    const shDir = unit(shArr);

    const qThigh = mkQ().setFromUnitVectors(restThigh, thDir);
    const qShin = mkQ().setFromUnitVectors(restShin, shDir);
    const alignedThigh = alignLimb(restThigh, restShin, thDir, shDir);
    qThigh.rotateTowards(alignedThigh, Math.min(0.66, 2.0 * thDir.clone().cross(shDir).length()));
    const transportedShin = qThigh.clone().premultiply(mkQ().setFromUnitVectors(restThigh.clone().applyQuaternion(qThigh), shDir));
    qShin.rotateTowards(transportedShin, 0.46);

    set('upperleg01' + tag, qThigh);
    set('upperleg02' + tag, qThigh);
    set('lowerleg01' + tag, qShin);
    set('lowerleg02' + tag, qShin);
    set('foot' + tag, eulerQ(footDeg));
  }

  // Forward kinematics + interactive delta edits + dual-quaternion packing
  const joints = {};
  const dualQuats = new Float64Array(names.length * 8);

  function evaluate(name) {
    if (joints[name]) return joints[name];
    const { a, b, parent } = pts[name];
    const prev = parent ? evaluate(parent) : null;
    const baseQ = Q[name] || prev?.baseQ || mkQ();
    const delta = prev ? prev.delta.clone() : mkQ();
    if (edits[name]) delta.multiply(eulerQ(edits[name]));
    const worldQ = delta.clone().multiply(baseQ);
    const start = prev ? a.clone().applyQuaternion(prev.q).add(prev.t) : a.clone().applyQuaternion(worldQ);
    const t = start.clone().sub(a.clone().applyQuaternion(worldQ));
    const end = b.clone().applyQuaternion(worldQ).add(t);
    joints[name] = { q: worldQ, t, start, end, baseQ, delta };
    return joints[name];
  }

  names.forEach((bn, idx) => {
    const { q, t } = evaluate(bn);
    const dual = new T.Quaternion(t.x * 0.5, t.y * 0.5, t.z * 0.5, 0).multiply(q);
    q.toArray(dualQuats, idx * 8);
    dual.toArray(dualQuats, idx * 8 + 4);
  });

  return { joints, dualQuats };
}

function skinDualQuaternion(base, dq, out, scratch) {
  const { n, rest, skin, neighbors, smoothMask } = base;
  for (let i = 0; i < n; i++) {
    const first = skin[i * 12] * 8;
    const fx = dq[first], fy = dq[first + 1], fz = dq[first + 2], fw = dq[first + 3];
    let rx = 0, ry = 0, rz = 0, rw = 0;
    let dx = 0, dy = 0, dz = 0, dw = 0;

    for (let k = i * 12; k < i * 12 + 12; k += 2) {
      let weight = skin[k + 1];
      if (!weight) break;
      const j = skin[k] * 8;
      if (fx * dq[j] + fy * dq[j + 1] + fz * dq[j + 2] + fw * dq[j + 3] < 0) weight = -weight;
      rx += weight * dq[j]; ry += weight * dq[j + 1]; rz += weight * dq[j + 2]; rw += weight * dq[j + 3];
      dx += weight * dq[j + 4]; dy += weight * dq[j + 5]; dz += weight * dq[j + 6]; dw += weight * dq[j + 7];
    }

    const invNorm2 = 2 / (rx * rx + ry * ry + rz * rz + rw * rw);
    const o = i * 3;
    const x = rest[o], y = rest[o + 1], z = rest[o + 2];
    const cx = ry * z - rz * y;
    const cy = rz * x - rx * z;
    const cz = rx * y - ry * x;
    out[o]     = x + invNorm2 * (rw * (cx + dx) + ry * (cz + dz) - rz * (cy + dy) - rx * dw);
    out[o + 1] = y + invNorm2 * (rw * (cy + dy) + rz * (cx + dx) - rx * (cz + dz) - ry * dw);
    out[o + 2] = z + invNorm2 * (rw * (cz + dz) + rx * (cy + dy) - ry * (cx + dx) - rz * dw);
  }

  // Gentle local relaxation only around articulated limb joints (keeps face & fingers sharp)
  scratch.set(out);
  for (let i = 0; i < n; i++) {
    const w = smoothMask[i];
    if (w <= 0.001) continue;
    const nb = neighbors[i];
    if (!nb.length) continue;
    let ax = 0, ay = 0, az = 0;
    for (let k = 0; k < nb.length; k++) {
      const m = nb[k] * 3;
      ax += scratch[m]; ay += scratch[m + 1]; az += scratch[m + 2];
    }
    const inv = 1 / nb.length;
    const o = i * 3;
    out[o]     = scratch[o] * (1 - w) + ax * inv * w;
    out[o + 1] = scratch[o + 1] * (1 - w) + ay * inv * w;
    out[o + 2] = scratch[o + 2] * (1 - w) + az * inv * w;
  }
}

export function armature(base, pose) {
  const edits = {};
  const highRes = Boolean(pose.star);
  const coarseBuf = new Float32Array(base.n * 3);
  const scratch = new Float32Array(base.n * 3);

  const geo = new T.BufferGeometry();
  let finalPos;
  if (highRes) {
    finalPos = new Float32Array(base.subdivPlan.outCount * 3);
    geo.setAttribute('position', new T.BufferAttribute(finalPos, 3));
    geo.setIndex(new T.BufferAttribute(base.subdivPlan.subTris, 1));
  } else {
    finalPos = coarseBuf;
    geo.setAttribute('position', new T.BufferAttribute(finalPos, 3));
    geo.setIndex(base.index);
  }

  // Keep rest coordinates on subdivided/coarse mesh for anatomical vertex color painting
  let restPos;
  if (highRes) {
    restPos = new Float32Array(base.subdivPlan.outCount * 3);
    applyCatmullClark(base.subdivPlan, base.rest, restPos, 3);
  } else {
    restPos = base.rest;
  }

  let latestJoints = null;
  function update() {
    const { joints, dualQuats } = solveSkeleton(base, pose, edits);
    latestJoints = joints;
    skinDualQuaternion(base, dualQuats, coarseBuf, scratch);
    if (highRes) applyCatmullClark(base.subdivPlan, coarseBuf, finalPos, 3);
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    return joints;
  }

  return {
    geo,
    restPos,
    edits,
    highRes,
    get joints() { return latestJoints; },
    update
  };
}
