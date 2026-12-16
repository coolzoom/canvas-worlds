// Builds the 7-stratum perspective-compensated 3D oil-painting relief mesh.
// Features multi-scale pyramidal occlusion inpainting for revealed side strips
// and responsive museum gallery raking light derived from the relief normals.
import * as T from 'three';
import { strata, PAINTING_W, PAINTING_H } from './contours.js';

export const W = 1000;
export const H = (PAINTING_H / PAINTING_W) * W;
export const D = 3550;
export const RIM = 29;

const NX = 501;
const NY = Math.round(H / 2) + 1;
const CELLS = NX * NY;
const DX = W / (NX - 1);
const DY = H / (NY - 1);

const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

function rasterizeStrata() {
  const c = document.createElement('canvas');
  c.width = NX;
  c.height = NY;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.translate(0.5, 0.5);
  ctx.scale(1 / DX, 1 / DY);

  const front = new Uint8Array(CELLS);
  const masks = strata.map(({ path }, idx) => {
    if (!path) return new Uint8Array(CELLS).fill(1);
    ctx.clearRect(-8, -8, W + 16, H + 16);
    ctx.fill(new Path2D(path), 'evenodd');
    const alpha = ctx.getImageData(0, 0, NX, NY).data;
    const mask = new Uint8Array(CELLS);
    for (let k = 0; k < CELLS; k++) {
      if (alpha[k * 4 + 3] >= 108) {
        mask[k] = 1;
        front[k] = idx;
      }
    }
    return mask;
  });
  return { front, masks };
}

// Fast 2-pass Chamfer distance transform in local units (2 px/step)
function chamferDistance(isSeed) {
  const d = new Float32Array(CELLS);
  for (let k = 0; k < CELLS; k++) d[k] = isSeed(k) ? 0 : 1e4;

  const relax = (k, j, w) => {
    const v = d[j] + w;
    if (v < d[k]) d[k] = v;
  };
  for (let pass = 0; pass < 2; pass++) {
    const step = pass ? -1 : 1;
    for (let n = 0; n < CELLS; n++) {
      const k = pass ? CELLS - 1 - n : n;
      if (!d[k]) continue;
      const prev = k - step * NX;
      const x = k % NX;
      if (x !== (pass ? NX - 1 : 0)) {
        relax(k, k - step, 2);
        relax(k, prev - step, 2.8284);
      }
      relax(k, prev, 2);
      if (x !== (pass ? 0 : NX - 1)) relax(k, prev + step, 2.8284);
    }
  }
  return d;
}

function buildHeightField(layer, idx, edgeDist) {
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
        if (idx === 5) z -= 26 * smooth(815, 1140, y); // Feet meet scallop shell cleanly
        if (idx === 6) z -= 15 * smooth(1200, 1370, y);
      }
      h[k] = z;
    }
  }

  // Smooth anatomical Gaussian capsules independent of luminance
  for (const [x0, y0, x1, y1, r, amp] of layer.ridges) {
    const vx = x1 - x0;
    const vy = y1 - y0;
    const lenSq = vx * vx + vy * vy || 1;
    const invR2 = 1 / (r * r);
    const top = Math.max(0, Math.floor((Math.min(y0, y1) - 2.6 * r) / DY));
    const bot = Math.min(NY, Math.ceil((Math.max(y0, y1) + 2.6 * r) / DY));
    const lft = Math.max(0, Math.floor((Math.min(x0, x1) - 2.6 * r) / DX));
    const rgt = Math.min(NX, Math.ceil((Math.max(x0, x1) + 2.6 * r) / DX));
    for (let j = top; j < bot; j++) {
      const py = j * DY - y0;
      for (let i = lft; i < rgt; i++) {
        const px = i * DX - x0;
        const t = Math.max(0, Math.min(1, (px * vx + py * vy) * (1 / lenSq)));
        const ex = px - t * vx;
        const ey = py - t * vy;
        h[j * NX + i] += amp * Math.exp(-(ex * ex + ey * ey) * invR2);
      }
    }
  }

  // Rebase against receding water datum and taper gracefully to the frame rabbet
  for (let k = 0; k < CELLS; k++) {
    const x = (k % NX) * DX;
    const y = Math.floor(k / NX) * DY;
    const datum = 6 + 26 * smooth(60, 540, y) + 86 * smooth(835, 1250, y);
    const offset = h[k] - datum;
    const inset = Math.min(x, W - x, y, H - y);
    h[k] = offset * smooth(0, Math.max(138, Math.abs(offset) * 2.1), inset);
  }
  return h;
}

// Pyramid pull-push inpainting for occluded strips behind foreground silhouettes
function buildOcclusionTexture(idx, front, pixels) {
  if (idx === strata.length - 1) return null;
  const clearance = chamferDistance(k => front[k] > idx);
  const buf = new Float32Array(CELLS * 4);
  for (let k = 0; k < CELLS; k++) {
    if (front[k] === idx && clearance[k] > 9) {
      const t = k * 4;
      buf[t] = pixels[t] / 255;
      buf[t + 1] = pixels[t + 1] / 255;
      buf[t + 2] = pixels[t + 2] / 255;
      buf[t + 3] = 1;
    }
  }

  function pullPush(arr, w, h) {
    if (w < 2 && h < 2) return;
    const cw = Math.ceil(w / 2);
    const ch = Math.ceil(h / 2);
    const coarse = new Float32Array(cw * ch * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const t = ((y >> 1) * cw + (x >> 1)) * 4;
        const a = arr[i + 3];
        coarse[t] += arr[i] * a;
        coarse[t + 1] += arr[i + 1] * a;
        coarse[t + 2] += arr[i + 2] * a;
        coarse[t + 3] += a;
      }
    }
    for (let t = 0; t < coarse.length; t += 4) {
      const a = coarse[t + 3];
      if (!a) continue;
      coarse[t] /= a;
      coarse[t + 1] /= a;
      coarse[t + 2] /= a;
      coarse[t + 3] = Math.min(1, a * 0.42);
    }
    pullPush(coarse, cw, ch);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (arr[i + 3] >= 1) continue;
        const gx = Math.max(0, Math.min(cw - 1.001, (x - 0.5) * 0.5));
        const gy = Math.max(0, Math.min(ch - 1.001, (y - 0.5) * 0.5));
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        const fx = gx - ix;
        const fy = gy - iy;
        const idx00 = (iy * cw + ix) * 4;
        const idx10 = idx00 + (ix + 1 < cw ? 4 : 0);
        const idx01 = idx00 + (iy + 1 < ch ? cw * 4 : 0);
        const idx11 = idx01 + (ix + 1 < cw ? 4 : 0);
        for (let c = 0; c < 3; c++) {
          const top = coarse[idx00 + c] * (1 - fx) + coarse[idx10 + c] * fx;
          const bot = coarse[idx01 + c] * (1 - fx) + coarse[idx11 + c] * fx;
          const v = top * (1 - fy) + bot * fy;
          arr[i + c] = arr[i + c] * arr[i + 3] + v * (1 - arr[i + 3]);
        }
        arr[i + 3] = 1;
      }
    }
  }
  pullPush(buf, NX, NY);

  const rgba = new Uint8Array(CELLS * 4);
  for (let k = 0; k < CELLS; k++) {
    const t = k * 4;
    const blend = front[k] > idx ? 1 : 1 - smooth(0, 14, clearance[k]);
    rgba[t] = Math.round(Math.max(0, Math.min(1, buf[t])) * 255);
    rgba[t + 1] = Math.round(Math.max(0, Math.min(1, buf[t + 1])) * 255);
    rgba[t + 2] = Math.round(Math.max(0, Math.min(1, buf[t + 2])) * 255);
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

const VERT_SHADER = `
  uniform float strength;
  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying float vRelief;
  void main() {
    vUv = uv;
    float z = position.z * strength;
    // Perspective compensation: keep frontal view 100% faithful to original painting
    float k = (float(${D}) - z) / float(${D});
    vec3 p = vec3(position.x * k, position.y * k, z);
    vec3 n = normalize(vec3(normal.x * strength, normal.y * strength, max(0.25, normal.z)));
    vNormalDir = normalize(normalMatrix * n);
    vRelief = z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAG_SHADER = `
  uniform sampler2D photo;
  uniform sampler2D fillMap;
  uniform float hasFill;
  uniform float galleryLight;
  uniform float strength;
  uniform vec2 tilt;
  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying float vRelief;
  void main() {
    vec4 col = texture2D(photo, vUv);
    if (hasFill > 0.5) {
      vec4 patchCol = texture2D(fillMap, vUv);
      col.rgb = mix(col.rgb, patchCol.rgb, patchCol.a);
    }
    // Subtle raking museum spotlight & warm oil varnish sheen responding to viewing angle
    vec3 N = normalize(vNormalDir);
    vec3 L = normalize(vec3(-0.36 + tilt.x * 0.85, 0.52 - tilt.y * 0.65, 0.88));
    vec3 V = normalize(vec3(tilt.x * 0.5, -tilt.y * 0.5, 1.0));
    vec3 H = normalize(L + V);
    float ndotl = dot(N, L);
    float raking = 1.0 + (ndotl - 0.78) * 0.16 * galleryLight * strength;
    float varnish = pow(max(0.0, dot(N, H)), 38.0) * 0.055 * galleryLight * strength;
    float lift = clamp(vRelief / 160.0, -0.4, 1.0) * 0.025 * galleryLight * strength;
    col.rgb = col.rgb * raking + vec3(1.0, 0.96, 0.88) * (varnish + max(0.0, lift));
    gl_FragColor = vec4(col.rgb, 1.0);
  }
`;

export function createRelief(photoTex, sharedUniforms) {
  const group = new T.Group();
  const { front, masks } = rasterizeStrata();

  // Downsample painting once for occlusion fill pyramid
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = NX;
  sampleCanvas.height = NY;
  const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  sCtx.drawImage(photoTex.image, 0, 0, NX, NY);
  const pixels = sCtx.getImageData(0, 0, NX, NY).data;

  strata.forEach((layer, idx) => {
    const mask = masks[idx];
    const edgeDist = idx === 0 ? null : chamferDistance(k => !mask[k]);
    const h = buildHeightField(layer, idx, edgeDist);

    // Grow mesh slightly under foreground edges to eliminate hairline cracks during parallax
    let active = mask;
    if (idx > 0 && idx < strata.length - 1) {
      const underFront = chamferDistance(k => mask[k] && front[k] > idx);
      active = new Uint8Array(CELLS);
      for (let k = 0; k < CELLS; k++) {
        if (mask[k] || (front[k] > idx && underFront[k] < 24)) active[k] = 1;
      }
    }

    // Build compact indexed triangle mesh for active cells + tapered bevel skirt
    const remap = new Int32Array(CELLS).fill(-1);
    const positions = [];
    const uvs = [];
    const normals = [];
    const indices = [];

    const sampleH = (i, j) => h[Math.max(0, Math.min(NY - 1, j)) * NX + Math.max(0, Math.min(NX - 1, i))];

    const vertexOf = (i, j) => {
      const k = j * NX + i;
      if (remap[k] >= 0) return remap[k];
      const id = positions.length / 3;
      remap[k] = id;
      const x = i * DX - W / 2;
      const y = H / 2 - j * DY;
      let z = h[k];
      // Soft feather right at contour perimeter so silhouettes have sculpted thickness
      if (idx > 0 && edgeDist[k] < 6) {
        const feather = smooth(0, 6, edgeDist[k]);
        z = z * (0.72 + 0.28 * feather);
      }
      positions.push(x, y, z);
      uvs.push(i / (NX - 1), 1 - j / (NY - 1));

      // Analytical relief normal from central differences
      const hx = (sampleH(i + 1, j) - sampleH(i - 1, j)) / (2 * DX);
      const hy = (sampleH(i, j - 1) - sampleH(i, j + 1)) / (2 * DY);
      const len = Math.hypot(-hx, -hy, 1) || 1;
      normals.push(-hx / len, -hy / len, 1 / len);
      return id;
    };

    for (let j = 0; j < NY - 1; j++) {
      for (let i = 0; i < NX - 1; i++) {
        const k = j * NX + i;
        if (idx === 0 || (active[k] && active[k + 1] && active[k + NX] && active[k + NX + 1])) {
          const a = vertexOf(i, j);
          const b = vertexOf(i + 1, j);
          const c = vertexOf(i, j + 1);
          const d = vertexOf(i + 1, j + 1);
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const fillTex = buildOcclusionTexture(idx, front, pixels);
    const mat = new T.ShaderMaterial({
      uniforms: {
        photo: { value: photoTex },
        fillMap: { value: fillTex },
        hasFill: { value: fillTex ? 1 : 0 },
        strength: sharedUniforms.strength,
        galleryLight: sharedUniforms.galleryLight,
        tilt: sharedUniforms.tilt
      },
      vertexShader: VERT_SHADER,
      fragmentShader: FRAG_SHADER,
      side: T.FrontSide
    });

    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = idx;
    group.add(mesh);
  });

  return group;
}
