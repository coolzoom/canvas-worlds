// Builds the 7-stratum perspective-compensated relief mesh with multi-scale pull-push
// occlusion inpainting, subtle depth-strata contact ambient occlusion, museum raking
// oil-varnish sheen, and optional Plaster Sculptural Relief ("素描浮雕") inspection view.
import * as T from 'three';
import { strata, PHOTO_WIDTH, PHOTO_HEIGHT } from './contours.js';

export const W = 1000;
export const H = (PHOTO_HEIGHT / PHOTO_WIDTH) * W;
export const D = 3550;
export const RIM = 32;

const NX = 501;
const NY = Math.round(H / 2) + 1;
const CELLS = NX * NY;
const DX = W / (NX - 1);
const DY = H / (NY - 1);

const smooth = (a, b, v) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

function rasterizeMasks() {
  const cv = document.createElement('canvas');
  cv.width = NX;
  cv.height = NY;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.translate(0.5, 0.5);
  g.scale(1 / DX, 1 / DY);

  const front = new Uint8Array(CELLS);
  const masks = strata.map(({ path }, idx) => {
    if (!path) return new Uint8Array(CELLS).fill(1);
    g.clearRect(-8, -8, W + 16, H + 16);
    g.fill(new Path2D(path), 'evenodd');
    const rgba = g.getImageData(0, 0, NX, NY).data;
    const mask = new Uint8Array(CELLS);
    for (let k = 0; k < CELLS; k++) {
      if (rgba[k * 4 + 3] >= 110) {
        mask[k] = 1;
        front[k] = idx;
      }
    }
    return mask;
  });
  return { front, masks };
}

function chamferDist(isSeed) {
  const d = new Float32Array(CELLS);
  for (let k = 0; k < CELLS; k++) d[k] = isSeed(k) ? 0 : 1e4;
  const relax = (k, j, w) => { const v = d[j] + w; if (v < d[k]) d[k] = v; };
  for (let pass = 0; pass < 2; pass++) {
    const step = pass ? -1 : 1;
    for (let n = 0; n < CELLS; n++) {
      const k = pass ? CELLS - 1 - n : n;
      if (!d[k]) continue;
      const prev = k - step * NX;
      const col = k % NX;
      if (col !== (pass ? NX - 1 : 0)) {
        relax(k, k - step, 2);
        relax(k, prev - step, 2.8284);
      }
      relax(k, prev, 2);
      if (col !== (pass ? 0 : NX - 1)) relax(k, prev + step, 2.8284);
    }
  }
  return d;
}

function buildElevation(layer, idx, edgeDist) {
  const h = new Float32Array(CELLS);
  for (let j = 0, k = 0; j < NY; j++) {
    const y = j * DY;
    const sea = smooth(846, 1450, y);
    for (let i = 0; i < NX; i++, k++) {
      const x = i * DX;
      let z = layer.base;
      if (idx === 0) {
        z += sea * (120 + 2.2 * Math.sin(0.074 * y + 0.011 * x) + 1.3 * Math.sin(0.21 * y + 0.004 * x));
      } else {
        z += Math.min(18, layer.base * 0.165) * smooth(0, 40, edgeDist[k]);
        if (idx === 5) z -= 26 * smooth(815, 1140, y);
        if (idx === 6) z -= 15 * smooth(1200, 1370, y);
      }
      h[k] = z;
    }
  }

  for (const [x0, y0, x1, y1, r, amp] of layer.ridges) {
    const vx = x1 - x0, vy = y1 - y0;
    const lenSq = vx * vx + vy * vy || 1;
    const invR2 = 1 / (r * r);
    const j0 = Math.max(0, Math.floor((Math.min(y0, y1) - 2.6 * r) / DY));
    const j1 = Math.min(NY, Math.ceil((Math.max(y0, y1) + 2.6 * r) / DY));
    const i0 = Math.max(0, Math.floor((Math.min(x0, x1) - 2.6 * r) / DX));
    const i1 = Math.min(NX, Math.ceil((Math.max(x0, x1) + 2.6 * r) / DX));
    for (let j = j0; j < j1; j++) {
      const py = j * DY - y0;
      for (let i = i0; i < i1; i++) {
        const px = i * DX - x0;
        const t = Math.max(0, Math.min(1, (px * vx + py * vy) / lenSq));
        const dx = px - t * vx, dy = py - t * vy;
        h[j * NX + i] += amp * Math.exp(-(dx * dx + dy * dy) * invR2);
      }
    }
  }

  for (let k = 0; k < CELLS; k++) {
    const x = (k % NX) * DX, y = Math.floor(k / NX) * DY;
    const datum = 6 + 26 * smooth(60, 540, y) + 86 * smooth(835, 1250, y);
    const rel = h[k] - datum;
    const margin = Math.min(x, W - x, y, H - y);
    h[k] = rel * smooth(0, Math.max(138, Math.abs(rel) * 2.1), margin);
  }
  return h;
}

// Multi-scale pull-push pyramid fill for revealed parallax strips (keeps original painting crisp)
function buildSupportMap(idx, front, pixels) {
  if (idx === strata.length - 1) return null;
  const clearance = chamferDist(k => front[k] > idx);
  const pyr = new Float32Array(CELLS * 4);
  for (let k = 0; k < CELLS; k++) {
    if (front[k] === idx && clearance[k] > 9) {
      const t = k * 4;
      pyr[t] = pixels[t] / 255;
      pyr[t + 1] = pixels[t + 1] / 255;
      pyr[t + 2] = pixels[t + 2] / 255;
      pyr[t + 3] = 1;
    }
  }

  function solve(buf, w, h) {
    if (w < 2 && h < 2) return;
    const cw = Math.ceil(w / 2), ch = Math.ceil(h / 2);
    const cBuf = new Float32Array(cw * ch * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = (y * w + x) * 4, d = ((y >> 1) * cw + (x >> 1)) * 4;
        const a = buf[s + 3];
        cBuf[d] += buf[s] * a; cBuf[d + 1] += buf[s + 1] * a; cBuf[d + 2] += buf[s + 2] * a; cBuf[d + 3] += a;
      }
    }
    for (let d = 0; d < cBuf.length; d += 4) {
      const a = cBuf[d + 3];
      if (!a) continue;
      cBuf[d] /= a; cBuf[d + 1] /= a; cBuf[d + 2] /= a;
      cBuf[d + 3] = Math.min(1, a * 0.42);
    }
    solve(cBuf, cw, ch);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = (y * w + x) * 4;
        if (buf[s + 3] >= 1) continue;
        const u = Math.max(0, Math.min(cw - 1.001, (x - 0.5) * 0.5));
        const v = Math.max(0, Math.min(ch - 1.001, (y - 0.5) * 0.5));
        const iu = Math.floor(u), iv = Math.floor(v);
        const fu = u - iu, fv = v - iv;
        const p00 = (iv * cw + iu) * 4;
        const p10 = p00 + (iu + 1 < cw ? 4 : 0);
        const p01 = p00 + (iv + 1 < ch ? cw * 4 : 0);
        const p11 = p01 + (iu + 1 < cw ? 4 : 0);
        for (let c = 0; c < 3; c++) {
          const t0 = cBuf[p00 + c] * (1 - fu) + cBuf[p10 + c] * fu;
          const t1 = cBuf[p01 + c] * (1 - fu) + cBuf[p11 + c] * fu;
          buf[s + c] = buf[s + c] * buf[s + 3] + (t0 * (1 - fv) + t1 * fv) * (1 - buf[s + 3]);
        }
        buf[s + 3] = 1;
      }
    }
  }
  solve(pyr, NX, NY);

  const rgba = new Uint8Array(CELLS * 4);
  for (let k = 0; k < CELLS; k++) {
    const t = k * 4;
    const blend = front[k] > idx ? 1 : 1 - smooth(0, 14, clearance[k]);
    rgba[t] = Math.round(Math.max(0, Math.min(1, pyr[t])) * 255);
    rgba[t + 1] = Math.round(Math.max(0, Math.min(1, pyr[t + 1])) * 255);
    rgba[t + 2] = Math.round(Math.max(0, Math.min(1, pyr[t + 2])) * 255);
    rgba[t + 3] = Math.round(blend * 255);
  }
  const tex = new T.DataTexture(rgba, NX, NY, T.RGBAFormat);
  tex.flipY = true;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRelief(photoTex, shared) {
  const group = new T.Group();
  const { front, masks } = rasterizeMasks();

  const cv = document.createElement('canvas');
  cv.width = NX; cv.height = NY;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(photoTex.image, 0, 0, NX, NY);
  const pixels = g.getImageData(0, 0, NX, NY).data;

  strata.forEach((layer, idx) => {
    const mask = masks[idx];
    const edgeDist = idx === 0 ? null : chamferDist(k => !mask[k]);
    const h = buildElevation(layer, idx, edgeDist);

    let active = mask;
    if (idx > 0 && idx < strata.length - 1) {
      const under = chamferDist(k => mask[k] && front[k] > idx);
      active = new Uint8Array(CELLS);
      for (let k = 0; k < CELLS; k++) {
        if (mask[k] || (front[k] > idx && under[k] < 24)) active[k] = 1;
      }
    }

    const vMap = new Int32Array(CELLS).fill(-1);
    const pos = [], norm = [], uv = [], indices = [], cavity = [];
    const hAt = (i, j) => h[Math.max(0, Math.min(NY - 1, j)) * NX + Math.max(0, Math.min(NX - 1, i))];

    const vertex = (i, j) => {
      const k = j * NX + i;
      if (vMap[k] >= 0) return vMap[k];
      const id = pos.length / 3;
      vMap[k] = id;
      let z = h[k];
      if (idx > 0 && edgeDist[k] < 7) z *= 0.72 + 0.28 * smooth(0, 7, edgeDist[k]);
      pos.push(i * DX - W / 2, H / 2 - j * DY, z);
      uv.push(i / (NX - 1), 1 - j / (NY - 1));
      const hx = (hAt(i + 1, j) - hAt(i - 1, j)) / (2 * DX);
      const hy = (hAt(i, j - 1) - hAt(i, j + 1)) / (2 * DY);
      const inv = 1 / (Math.hypot(-hx, -hy, 1) || 1);
      norm.push(-hx * inv, -hy * inv, inv);
      // Subtle local concavity AO for plaster relief inspection
      const lap = (hAt(i - 2, j) + hAt(i + 2, j) + hAt(i, j - 2) + hAt(i, j + 2)) * 0.25 - h[k];
      cavity.push(Math.max(0.55, Math.min(1.0, 1.0 - Math.max(0, lap) * 0.045)));
      return id;
    };

    for (let j = 0; j < NY - 1; j++) {
      for (let i = 0; i < NX - 1; i++) {
        const k = j * NX + i;
        if (idx === 0 || (active[k] && active[k + 1] && active[k + NX] && active[k + NX + 1])) {
          const a = vertex(i, j), b = vertex(i + 1, j), c = vertex(i, j + 1), d = vertex(i + 1, j + 1);
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute('aCav', new T.Float32BufferAttribute(cavity, 1));
    geo.setIndex(indices);

    const fillTex = buildSupportMap(idx, front, pixels);
    const mat = new T.ShaderMaterial({
      uniforms: {
        uPhoto: { value: photoTex },
        uFill: { value: fillTex },
        uHasFill: { value: fillTex ? 1 : 0 },
        uLayer: { value: idx / (strata.length - 1) },
        uDepth: shared.depth,
        uLight: shared.raking,
        uClay: shared.clay,
        uTilt: shared.tilt
      },
      vertexShader: `
        attribute float aCav;
        uniform float uDepth;
        varying vec2 vUv;
        varying vec3 vN;
        varying float vCav;
        void main() {
          vUv = uv;
          vCav = aCav;
          float z = position.z * uDepth;
          float k = (float(${D}) - z) / float(${D});
          vec3 p = vec3(position.x * k, position.y * k, z);
          vec3 n = normalize(vec3(normal.x * uDepth, normal.y * uDepth, max(0.24, normal.z)));
          vN = normalize(normalMatrix * n);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uPhoto;
        uniform sampler2D uFill;
        uniform float uHasFill;
        uniform float uLayer;
        uniform float uDepth;
        uniform float uLight;
        uniform float uClay;
        uniform vec2 uTilt;
        varying vec2 vUv;
        varying vec3 vN;
        varying float vCav;
        void main() {
          vec4 col = texture2D(uPhoto, vUv);
          if (uHasFill > 0.5) {
            vec4 sup = texture2D(uFill, vUv);
            col.rgb = mix(col.rgb, sup.rgb, sup.a);
          }
          vec3 N = normalize(vN);
          vec3 L = normalize(vec3(-0.36 + uTilt.x * 0.92, 0.54 - uTilt.y * 0.72, 0.86));
          vec3 V = normalize(vec3(uTilt.x * 0.44, -uTilt.y * 0.44, 1.0));
          vec3 H = normalize(L + V);

          // Plaster bas-relief mode ("素描浮雕") highlights pure sculptural geometry & strata
          if (uClay > 0.01) {
            vec3 tint = mix(vec3(0.67, 0.65, 0.68), vec3(0.97, 0.93, 0.86), uLayer * 0.62 + 0.38);
            float diff = (0.30 + 0.74 * max(0.0, dot(N, L))) * vCav;
            float spec = pow(max(0.0, dot(N, H)), 38.0) * 0.24;
            vec3 plaster = tint * diff + vec3(1.0, 0.96, 0.89) * spec;
            col.rgb = mix(col.rgb, plaster, uClay);
          }
          float rake = 1.0 + (dot(N, L) - 0.77) * 0.14 * uLight * uDepth * (1.0 - uClay);
          float varnish = pow(max(0.0, dot(N, H)), 42.0) * 0.048 * uLight * uDepth * (1.0 - uClay);
          // Subtle parallax contact shadow on background layers under extreme tilt
          float parallaxShade = 1.0 - (1.0 - vCav) * 0.12 * uDepth * (1.0 - uClay) * length(uTilt);
          gl_FragColor = vec4(col.rgb * rake * parallaxShade + vec3(1.0, 0.96, 0.88) * varnish, 1.0);
        }
      `
    });

    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = idx;
    group.add(mesh);
  });

  return group;
}
