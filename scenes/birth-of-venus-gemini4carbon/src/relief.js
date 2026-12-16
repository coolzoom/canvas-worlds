// 7-Layer Perspective-Corrected Salon Relief Mesh Engine with Multi-Scale Pull-Push
// Occlusion Inpainting & Switchable Salon Raking Light / Depth-Strata Relief View.
import * as T from 'three';
import { layers, IMG_W, IMG_H } from './contours.js';

export const W = 1000;
export const H = (IMG_H / IMG_W) * W;
export const CAM_DIST = 3550;
export const FRAME_RIM = 32;

const GX = 501;
const GY = Math.round(H / 2) + 1;
const TOTAL = GX * GY;
const SX = W / (GX - 1);
const SY = H / (GY - 1);

const hermite = (e0, e1, v) => {
  const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function buildLayerMasks() {
  const cv = document.createElement('canvas');
  cv.width = GX;
  cv.height = GY;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.translate(0.5, 0.5);
  g.scale(1 / SX, 1 / SY);

  const frontOwner = new Uint8Array(TOTAL);
  const masks = layers.map((layer, idx) => {
    if (!layer.svgPath) return new Uint8Array(TOTAL).fill(1);
    g.clearRect(-8, -8, W + 16, H + 16);
    g.fill(new Path2D(layer.svgPath), 'evenodd');
    const rgba = g.getImageData(0, 0, GX, GY).data;
    const m = new Uint8Array(TOTAL);
    for (let k = 0; k < TOTAL; k++) {
      if (rgba[k * 4 + 3] >= 110) {
        m[k] = 1;
        frontOwner[k] = idx;
      }
    }
    return m;
  });
  return { frontOwner, masks };
}

function distanceField(predicate) {
  const dist = new Float32Array(TOTAL);
  for (let k = 0; k < TOTAL; k++) dist[k] = predicate(k) ? 0 : 1e4;
  const stepMin = (k, nb, cost) => {
    const cand = dist[nb] + cost;
    if (cand < dist[k]) dist[k] = cand;
  };
  for (let pass = 0; pass < 2; pass++) {
    const dir = pass ? -1 : 1;
    for (let n = 0; n < TOTAL; n++) {
      const k = pass ? TOTAL - 1 - n : n;
      if (!dist[k]) continue;
      const rowPrev = k - dir * GX;
      const col = k % GX;
      if (col !== (pass ? GX - 1 : 0)) {
        stepMin(k, k - dir, 2);
        stepMin(k, rowPrev - dir, 2.8284);
      }
      stepMin(k, rowPrev, 2);
      if (col !== (pass ? 0 : GX - 1)) stepMin(k, rowPrev + dir, 2.8284);
    }
  }
  return dist;
}

function sculptLayerElevation(layer, idx, borderDist) {
  const zArr = new Float32Array(TOTAL);
  for (let j = 0, k = 0; j < GY; j++) {
    const y = j * SY;
    const seaRamp = hermite(848, 1450, y);
    for (let i = 0; i < GX; i++, k++) {
      const x = i * SX;
      let z = layer.zBase;
      if (idx === 0) {
        z += seaRamp * (119 + 2.1 * Math.sin(0.073 * y + 0.01 * x) + 1.25 * Math.sin(0.212 * y + 0.003 * x));
      } else {
        z += Math.min(17, layer.zBase * 0.16) * hermite(0, 38, borderDist[k]);
        if (idx === 5) z -= 26.5 * hermite(812, 1140, y);
        if (idx === 6) z -= 14.5 * hermite(1200, 1370, y);
      }
      zArr[k] = z;
    }
  }

  for (const [x0, y0, x1, y1, rad, amp] of layer.volumes) {
    const dx = x1 - x0, dy = y1 - y0;
    const l2 = dx * dx + dy * dy || 1;
    const invR2 = 1 / (rad * rad);
    const j0 = Math.max(0, Math.floor((Math.min(y0, y1) - 2.55 * rad) / SY));
    const j1 = Math.min(GY, Math.ceil((Math.max(y0, y1) + 2.55 * rad) / SY));
    const i0 = Math.max(0, Math.floor((Math.min(x0, x1) - 2.55 * rad) / SX));
    const i1 = Math.min(GX, Math.ceil((Math.max(x0, x1) + 2.55 * rad) / SX));
    for (let j = j0; j < j1; j++) {
      const py = j * SY - y0;
      for (let i = i0; i < i1; i++) {
        const px = i * SX - x0;
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / l2));
        const ox = px - t * dx, oy = py - t * dy;
        zArr[j * GX + i] += amp * Math.exp(-(ox * ox + oy * oy) * invR2);
      }
    }
  }

  for (let k = 0; k < TOTAL; k++) {
    const x = (k % GX) * SX;
    const y = Math.floor(k / GX) * SY;
    const datum = 6 + 26 * hermite(60, 540, y) + 85 * hermite(835, 1250, y);
    const rel = zArr[k] - datum;
    const edgeMargin = Math.min(x, W - x, y, H - y);
    zArr[k] = rel * hermite(0, Math.max(136, Math.abs(rel) * 2.1), edgeMargin);
  }
  return zArr;
}

function buildInpaintTexture(idx, frontOwner, srcPixels) {
  if (idx === layers.length - 1) return null;
  const distToOccluder = distanceField(k => frontOwner[k] > idx);
  const pyr = new Float32Array(TOTAL * 4);
  for (let k = 0; k < TOTAL; k++) {
    if (frontOwner[k] === idx && distToOccluder[k] > 9) {
      const o = k * 4;
      pyr[o] = srcPixels[o] / 255;
      pyr[o + 1] = srcPixels[o + 1] / 255;
      pyr[o + 2] = srcPixels[o + 2] / 255;
      pyr[o + 3] = 1;
    }
  }

  function solvePyramid(buf, w, h) {
    if (w < 2 && h < 2) return;
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    const down = new Float32Array(hw * hh * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = (y * w + x) * 4;
        const d = ((y >> 1) * hw + (x >> 1)) * 4;
        const wt = buf[s + 3];
        down[d] += buf[s] * wt;
        down[d + 1] += buf[s + 1] * wt;
        down[d + 2] += buf[s + 2] * wt;
        down[d + 3] += wt;
      }
    }
    for (let d = 0; d < down.length; d += 4) {
      const wt = down[d + 3];
      if (!wt) continue;
      down[d] /= wt; down[d + 1] /= wt; down[d + 2] /= wt;
      down[d + 3] = Math.min(1, wt * 0.42);
    }
    solvePyramid(down, hw, hh);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = (y * w + x) * 4;
        if (buf[s + 3] >= 1) continue;
        const u = Math.max(0, Math.min(hw - 1.001, (x - 0.5) * 0.5));
        const v = Math.max(0, Math.min(hh - 1.001, (y - 0.5) * 0.5));
        const iu = Math.floor(u), iv = Math.floor(v);
        const fu = u - iu, fv = v - iv;
        const p00 = (iv * hw + iu) * 4;
        const p10 = p00 + (iu + 1 < hw ? 4 : 0);
        const p01 = p00 + (iv + 1 < hh ? hw * 4 : 0);
        const p11 = p01 + (iu + 1 < hw ? 4 : 0);
        for (let c = 0; c < 3; c++) {
          const r0 = down[p00 + c] * (1 - fu) + down[p10 + c] * fu;
          const r1 = down[p01 + c] * (1 - fu) + down[p11 + c] * fu;
          const interp = r0 * (1 - fv) + r1 * fv;
          buf[s + c] = buf[s + c] * buf[s + 3] + interp * (1 - buf[s + 3]);
        }
        buf[s + 3] = 1;
      }
    }
  }
  solvePyramid(pyr, GX, GY);

  const out = new Uint8Array(TOTAL * 4);
  for (let k = 0; k < TOTAL; k++) {
    const o = k * 4;
    const alpha = frontOwner[k] > idx ? 1 : 1 - hermite(0, 14, distToOccluder[k]);
    out[o] = Math.round(Math.max(0, Math.min(1, pyr[o])) * 255);
    out[o + 1] = Math.round(Math.max(0, Math.min(1, pyr[o + 1])) * 255);
    out[o + 2] = Math.round(Math.max(0, Math.min(1, pyr[o + 2])) * 255);
    out[o + 3] = Math.round(alpha * 255);
  }
  const tex = new T.DataTexture(out, GX, GY, T.RGBAFormat);
  tex.flipY = true;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildReliefGroup(paintingTex, uniforms) {
  const group = new T.Group();
  const { frontOwner, masks } = buildLayerMasks();

  const cv = document.createElement('canvas');
  cv.width = GX; cv.height = GY;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(paintingTex.image, 0, 0, GX, GY);
  const srcPixels = g.getImageData(0, 0, GX, GY).data;

  layers.forEach((layer, idx) => {
    const mask = masks[idx];
    const borderDist = idx === 0 ? null : distanceField(k => !mask[k]);
    const zField = sculptLayerElevation(layer, idx, borderDist);

    let cellVis = mask;
    if (idx > 0 && idx < layers.length - 1) {
      const overlapDist = distanceField(k => mask[k] && frontOwner[k] > idx);
      cellVis = new Uint8Array(TOTAL);
      for (let k = 0; k < TOTAL; k++) {
        if (mask[k] || (frontOwner[k] > idx && overlapDist[k] < 24)) cellVis[k] = 1;
      }
    }

    const vMap = new Int32Array(TOTAL).fill(-1);
    const pos = [];
    const nrm = [];
    const uvs = [];
    const tris = [];
    const zAt = (i, j) => zField[Math.max(0, Math.min(GY - 1, j)) * GX + Math.max(0, Math.min(GX - 1, i))];

    const emitVert = (i, j) => {
      const k = j * GX + i;
      if (vMap[k] >= 0) return vMap[k];
      const id = pos.length / 3;
      vMap[k] = id;
      let z = zField[k];
      if (idx > 0 && borderDist[k] < 6) z *= 0.72 + 0.28 * hermite(0, 6, borderDist[k]);
      pos.push(i * SX - W / 2, H / 2 - j * SY, z);
      uvs.push(i / (GX - 1), 1 - j / (GY - 1));
      const dzx = (zAt(i + 1, j) - zAt(i - 1, j)) / (2 * SX);
      const dzy = (zAt(i, j - 1) - zAt(i, j + 1)) / (2 * SY);
      const inv = 1 / (Math.hypot(-dzx, -dzy, 1) || 1);
      nrm.push(-dzx * inv, -dzy * inv, inv);
      return id;
    };

    for (let j = 0; j < GY - 1; j++) {
      for (let i = 0; i < GX - 1; i++) {
        const k = j * GX + i;
        if (idx === 0 || (cellVis[k] && cellVis[k + 1] && cellVis[k + GX] && cellVis[k + GX + 1])) {
          const a = emitVert(i, j), b = emitVert(i + 1, j);
          const c = emitVert(i, j + 1), d = emitVert(i + 1, j + 1);
          tris.push(a, c, b, b, c, d);
        }
      }
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(tris);

    const fillTex = buildInpaintTexture(idx, frontOwner, srcPixels);
    const mat = new T.ShaderMaterial({
      uniforms: {
        uPhoto: { value: paintingTex },
        uFill: { value: fillTex },
        uHasFill: { value: fillTex ? 1 : 0 },
        uLayerNorm: { value: idx / (layers.length - 1) },
        uDepth: uniforms.uDepth,
        uClayMode: uniforms.uClayMode,
        uTilt: uniforms.uTilt
      },
      vertexShader: `
        uniform float uDepth;
        varying vec2 vUv;
        varying vec3 vN;
        varying float vZ;
        void main() {
          vUv = uv;
          float z = position.z * uDepth;
          float persp = (float(${CAM_DIST}) - z) / float(${CAM_DIST});
          vec3 p = vec3(position.x * persp, position.y * persp, z);
          vec3 n = normalize(vec3(normal.x * uDepth, normal.y * uDepth, max(0.24, normal.z)));
          vN = normalize(normalMatrix * n);
          vZ = z;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uPhoto;
        uniform sampler2D uFill;
        uniform float uHasFill;
        uniform float uLayerNorm;
        uniform float uDepth;
        uniform float uClayMode;
        uniform vec2 uTilt;
        varying vec2 vUv;
        varying vec3 vN;
        varying float vZ;
        void main() {
          vec4 base = texture2D(uPhoto, vUv);
          if (uHasFill > 0.5) {
            vec4 fillCol = texture2D(uFill, vUv);
            base.rgb = mix(base.rgb, fillCol.rgb, fillCol.a);
          }
          vec3 N = normalize(vN);
          vec3 L = normalize(vec3(-0.38 + uTilt.x * 0.9, 0.55 - uTilt.y * 0.7, 0.86));
          vec3 V = normalize(vec3(uTilt.x * 0.45, -uTilt.y * 0.45, 1.0));
          vec3 H = normalize(L + V);

          // Optional sculptural plaster-relief inspection mode ("素描浮雕") or subtle oil varnish raking light
          if (uClayMode > 0.5) {
            vec3 plaster = mix(vec3(0.68, 0.65, 0.62), vec3(0.95, 0.92, 0.87), uLayerNorm * 0.65 + 0.35);
            float diff = 0.32 + 0.72 * max(0.0, dot(N, L));
            float spec = pow(max(0.0, dot(N, H)), 36.0) * 0.22;
            vec3 clay = plaster * diff + vec3(1.0, 0.96, 0.88) * spec;
            gl_FragColor = vec4(mix(base.rgb, clay, 0.88), 1.0);
            return;
          }

          float rake = 1.0 + (dot(N, L) - 0.76) * 0.13 * uDepth;
          float sheen = pow(max(0.0, dot(N, H)), 40.0) * 0.048 * uDepth;
          gl_FragColor = vec4(base.rgb * rake + vec3(1.0, 0.96, 0.88) * sheen, 1.0);
        }
      `
    });

    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = idx;
    group.add(mesh);
  });

  return group;
}
