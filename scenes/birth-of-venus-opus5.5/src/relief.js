import * as T from 'three';
import {layers} from './contours.js';
import figures from './figures.json';
import {edt} from './raster.js';

// Image space: 1000 units across, y down. The camera sits D units in front of the picture plane.
export const W = 1000, H = 5670 / 4014 * W, D = 3600;
const NX = 501, NY = Math.round(H / 2) + 1, N = NX * NY, DX = W / (NX - 1), DY = H / (NY - 1);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Depth plan in image units toward the viewer. swell rounds each silhouette, limb sets bone thickness,
// reach is how far a layer continues behind nearer ones, so tilting never opens a hole.
export const plan = [
  {name: '海天', base: 0},
  {name: '天顶小爱神', base: 14, swell: 6, limb: 7, reach: 12},
  {name: '西云小爱神', base: 24, swell: 7, limb: 8, reach: 14},
  {name: '东云小爱神', base: 36, swell: 8, limb: 9, reach: 16},
  {name: '海神与仙女', base: 56, swell: 10, limb: 12, reach: 24},
  {name: '仰望仙女', base: 74, swell: 10, limb: 12, reach: 22},
  {name: '维纳斯与贝壳', base: 96, swell: 13, limb: 15, reach: 28},
  {name: '海豚与小爱神', base: 118, swell: 11, limb: 11, reach: 24},
  {name: '前景号角手', base: 142, swell: 15, limb: 20, reach: 36}
];
const BONES = [['head', 'neck', 1.25], ['neck', 'pelvis', 1.5], ['lsho', 'rsho', .9], ['lhip', 'rhip', 1.1],
  ['lsho', 'lelb', .62], ['lelb', 'lwri', .5], ['rsho', 'relb', .62], ['relb', 'rwri', .5],
  ['lhip', 'lkne', .82], ['lkne', 'lank', .6], ['rhip', 'rkne', .82], ['rkne', 'rank', .6]];

function rasterize() {
  const c = document.createElement('canvas');
  c.width = NX; c.height = NY;
  const g = c.getContext('2d', {willReadFrequently: true});
  g.setTransform(1 / DX, 0, 0, 1 / DY, .5, .5);
  const cover = [], front = new Uint8Array(N);
  layers.forEach(({path}, i) => {
    g.clearRect(-10, -10, W + 20, H + 20);
    g.fill(new Path2D(path), 'evenodd');
    const px = g.getImageData(0, 0, NX, NY).data, a = new Float32Array(N);
    for (let k = 0; k < N; k++) { a[k] = px[k * 4 + 3] / 255; if (a[k] > .5) front[k] = i + 1; }
    cover.push(a);
  });
  return {cover, front};
}

const distance = seed => edt(seed, NX, NY, DX, DY);

function heights(index, inside) {
  const {base, swell, limb} = plan[index], h = new Float32Array(N);
  for (let j = 0, k = 0; j < NY; j++) {
    const y = j * DY;
    // The sea comes forward from the horizon to the lower rail; the sky leans back a little.
    const ground = index ? 0 : 66 * smooth(700, 1412, y) ** 1.35 - 8 * smooth(700, 0, y);
    for (let i = 0; i < NX; i++, k++) h[k] = base + ground + (index ? swell * smooth(0, 3.2 * swell, inside[k]) ** .7 : 0);
  }
  if (!index) return h;
  // Volumes follow the traced skeletons, not the light and dark of the paint.
  const bump = new Float32Array(N);
  for (const a of figures.actors) {
    if (a.layer !== index) continue;
    const s = a.type === 'A' ? .62 : a.id === 'tritonF' ? 1.5 : 1;
    for (const [p, q, w] of BONES) {
      const A = a.joints[p], B = a.joints[q];
      if (!A || !B || a.hidden.includes(p) || a.hidden.includes(q)) continue;
      capsule(bump, A, B, limb * w * s * 1.7, limb * w * s * .55);
    }
    if (a.joints.head) capsule(bump, a.joints.head, a.joints.head, limb * s * 1.9, limb * s * .75);
  }
  for (let k = 0; k < N; k++) h[k] += bump[k];
  if (index === 6) for (let k = 0; k < N; k++) { // the shell is a shallow dish below the feet
    const x = (k % NX) * DX, y = Math.floor(k / NX) * DY;
    h[k] -= 10 * smooth(1040, 1160, y) * Math.exp(-(((x - 450) / 170) ** 2));
  }
  return h;
}
function capsule(h, [x0, y0], [x1, y1], r, amp) {
  const vx = x1 - x0, vy = y1 - y0, L = vx * vx + vy * vy || 1;
  const i0 = Math.max(0, Math.floor((Math.min(x0, x1) - 2.4 * r) / DX)), i1 = Math.min(NX - 1, Math.ceil((Math.max(x0, x1) + 2.4 * r) / DX));
  const j0 = Math.max(0, Math.floor((Math.min(y0, y1) - 2.4 * r) / DY)), j1 = Math.min(NY - 1, Math.ceil((Math.max(y0, y1) + 2.4 * r) / DY));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = i * DX - x0, y = j * DY - y0, t = Math.min(1, Math.max(0, (x * vx + y * vy) / L));
    const d2 = (x - t * vx) ** 2 + (y - t * vy) ** 2, k = j * NX + i;
    h[k] = Math.max(h[k], amp * (2 * Math.exp(-d2 / (r * r)) - 1));
  }
}

// Colour for strips that tilting reveals: push trusted pixels up a pyramid, pull back down.
function backing(index, front, pixels) {
  const keep = new Float32Array(N * 4);
  const clear = distance(k => front[k] !== index);
  for (let k = 0; k < N; k++) if (front[k] === index && clear[k] > 5) {
    for (let c = 0; c < 3; c++) keep[k * 4 + c] = pixels[k * 4 + c] / 255;
    keep[k * 4 + 3] = 1;
  }
  pushPull(keep, NX, NY);
  if (index === 0) carrySea(keep, clear, pixels);
  return keep;
}
function pushPull(a, w, h) {
  if (w < 2 && h < 2) return;
  const u = Math.ceil(w / 2), v = Math.ceil(h / 2), b = new Float32Array(u * v * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, t = ((y >> 1) * u + (x >> 1)) * 4, m = a[i + 3];
    b[t] += a[i] * m; b[t + 1] += a[i + 1] * m; b[t + 2] += a[i + 2] * m; b[t + 3] += m;
  }
  for (let t = 0; t < b.length; t += 4) if (b[t + 3]) {
    b[t] /= b[t + 3]; b[t + 1] /= b[t + 3]; b[t + 2] /= b[t + 3]; b[t + 3] = Math.min(1, b[t + 3] * .5);
  }
  pushPull(b, u, v);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, m = a[i + 3];
    if (m >= 1) continue;
    const X = Math.max(0, Math.min(u - 1.001, x / 2 - .25)), Y = Math.max(0, Math.min(v - 1.001, y / 2 - .25));
    const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, k = (y0 * u + x0) * 4;
    const r = x0 + 1 < u ? 4 : 0, d = y0 + 1 < v ? 4 * u : 0;
    for (let c = 0; c < 3; c++) {
      const top = b[k + c] * (1 - fx) + b[k + r + c] * fx, low = b[k + d + c] * (1 - fx) + b[k + r + d + c] * fx;
      a[i + c] = a[i + c] * m + (top * (1 - fy) + low * fy) * (1 - m);
    }
  }
}
// Below the horizon the water is banded. An exponential filter along each row carries the
// surrounding swell across a hidden gap without copying single flecks of foam.
function carrySea(keep, clear, pixels) {
  const decay = Math.exp(-DX / 70), row = new Float32Array(NX * 4), tmp = new Float32Array(4);
  for (let j = Math.round(690 / DY); j < NY; j++) {
    const at = j * NX, m = Math.min(1, (j * DY - 690) / 60) * .9;
    for (const dir of [1, -1]) {
      tmp.fill(0);
      for (let n = 0; n < NX; n++) {
        const i = dir > 0 ? n : NX - 1 - n, k = at + i, w = clear[k] > 5 ? 1 : 0;
        for (let c = 0; c < 3; c++) tmp[c] = tmp[c] * decay + w * pixels[k * 4 + c] / 255;
        tmp[3] = tmp[3] * decay + w;
        for (let c = 0; c < 4; c++) row[i * 4 + c] = dir > 0 ? tmp[c] : row[i * 4 + c] + tmp[c];
      }
    }
    for (let i = 0; i < NX; i++) {
      const k = at + i, w = row[i * 4 + 3];
      if (clear[k] > 5 || w < 1e-4) continue;
      for (let c = 0; c < 3; c++) keep[k * 4 + c] += (row[i * 4 + c] / w - keep[k * 4 + c]) * m;
    }
  }
}

function layerGeometry(index, front, masks, nearer, owner, near, pixels) {
  const mask = index ? masks[index - 1] : null;
  const inside = index ? distance(k => mask[k] < .5) : null;
  const outside = index ? distance(k => mask[k] >= .5) : null;
  const h = heights(index, inside), support = backing(index, front, pixels), reach = plan[index].reach;
  const map = new Int32Array(N).fill(-1);
  let n = 0;
  for (let k = 0; k < N; k++) {
    // A layer continues behind nearer ones only where it is the closest visible layer, so a putto never
    // grows a pale rim behind a head that is framed by open sky.
    if (!index || outside[k] <= 3 || (owner[k] === index && near[k] <= reach)) map[k] = n++;
  }
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), cover = new Float32Array(n), slope = new Float32Array(n * 2), ids = [];
  const edgeFade = k => { const x = (k % NX) * DX, y = Math.floor(k / NX) * DY; return smooth(0, 90, Math.min(x, W - x, y, H - y)); };
  for (let k = 0; k < N; k++) {
    const m = map[k];
    if (m < 0) continue;
    const i = k % NX, j = Math.floor(k / NX), z = h[k] * edgeFade(k);
    pos.set([i * DX - W / 2, H / 2 - j * DY, z], m * 3);
    col.set([support[k * 4], support[k * 4 + 1], support[k * 4 + 2], front[k] > index ? 1 : 0], m * 4);
    // Fade only true silhouettes. Where a nearer layer overlaps the edge, stay opaque so no gap shows through.
    cover[m] = index ? smooth(.15, .85, Math.min(1, mask[k] + nearer[k])) : 1;
    const l = k - (i > 1 ? 2 : 0), r = k + (i < NX - 2 ? 2 : 0), u = k - (j > 1 ? 2 * NX : 0), d = k + (j < NY - 2 ? 2 * NX : 0);
    slope.set([(h[l] * edgeFade(l) - h[r] * edgeFade(r)) / ((r - l) || 1) / DX, (h[d] * edgeFade(d) - h[u] * edgeFade(u)) / (((d - u) / NX) || 1) / DY], m * 2);
    if (i < NX - 1 && j < NY - 1) {
      const b = map[k + 1], c = map[k + NX], e = map[k + NX + 1];
      if (b >= 0 && c >= 0 && e >= 0) ids.push(m, c, b, b, c, e);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('support', new T.BufferAttribute(col, 4));
  g.setAttribute('slope', new T.BufferAttribute(slope, 2));
  g.setAttribute('cover', new T.BufferAttribute(cover, 1));
  g.setIndex(n > 65535 ? new T.Uint32BufferAttribute(ids, 1) : new T.Uint16BufferAttribute(ids, 1));
  return g;
}

export const TINTS = [0x4a6fa5, 0x9ec5e8, 0x86c8a8, 0xc8d88a, 0xe6b86a, 0xe89a8a, 0xf2e2c4, 0xc49ae0, 0xe0708a];
export function relief(texture, uniforms) {
  const group = new T.Group(), {cover: masks, front} = rasterize();
  const c = document.createElement('canvas');
  c.width = NX; c.height = NY;
  const g = c.getContext('2d', {willReadFrequently: true});
  g.drawImage(texture.image, 0, 0, NX, NY);
  const pixels = g.getImageData(0, 0, NX, NY).data;
  // Hidden cells belong to whichever farther layer is visible closest to them.
  const near = plan.map((p, i) => distance(k => front[k] === i)), owner = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    // Open sky and sea must be clearly closer before they claim a cell inside a crowd of figures.
    let best = 0, score = near[0][k] + 8;
    for (let j = 1; j < front[k]; j++) if (near[j][k] < score) { best = j; score = near[j][k]; }
    owner[k] = best;
  }
  const nearer = [], sum = new Float32Array(N);
  for (let i = plan.length - 1; i >= 0; i--) {
    nearer[i] = sum.slice();
    if (i) for (let k = 0; k < N; k++) sum[k] += masks[i - 1][k];
  }
  plan.forEach((p, index) => {
    const material = new T.ShaderMaterial({
      uniforms: {...uniforms, painting: {value: texture}, tint: {value: new T.Color(TINTS[index])}},
      transparent: true, depthTest: true, depthWrite: true, side: T.DoubleSide,
      vertexShader: `
        attribute vec4 support; attribute vec2 slope; attribute float cover;
        uniform float strength, depth;
        varying vec2 vUV; varying vec4 vSupport; varying vec3 vNormal; varying float vCover;
        void main(){
          vUV=vec2(position.x/${W.toFixed(1)}+.5,position.y/${H.toFixed(3)}+.5);
          vSupport=support;
          float z=position.z*strength;
          vCover=cover;
          vNormal=normalize(vec3(slope*strength,1.));
          // Slide each point along its sight line so that every layer registers exactly when seen head-on.
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy*(1.-z/depth),z,1.);
        }`,
      fragmentShader: `
        uniform sampler2D painting; uniform float strength, layered, turn; uniform vec3 tint, light, eye;
        varying vec2 vUV; varying vec4 vSupport; varying vec3 vNormal; varying float vCover;
        void main(){
          if(vCover<.02)discard;
          vec3 rgb=mix(texture2D(painting,vUV).rgb,vSupport.rgb,smoothstep(.2,.8,vSupport.a));
          // A gallery light fixed in the room rakes across the turning panel. Head-on, the paint is untouched.
          vec3 n=normalize(vNormal);
          float shade=dot(n,light)-light.z, k=turn*min(strength,1.2);
          float gloss=pow(max(dot(n,normalize(light+eye)),0.),70.);
          rgb*=1.+shade*.45*k;
          rgb+=vec3(1.,.93,.8)*gloss*.045*k;
          rgb=mix(rgb,tint*(.4+.8*dot(rgb,vec3(.3,.5,.2))),layered*.6);
          gl_FragColor=vec4(rgb,vCover);
        }`
    });
    const mesh = new T.Mesh(layerGeometry(index, front, masks, nearer[index], owner, near[index], pixels), material);
    mesh.name = p.name; mesh.renderOrder = index;
    group.add(mesh);
  });
  return group;
}
