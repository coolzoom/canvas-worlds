// Core utilities, exact sky-dome sun alignment, PMREM environment baking,
// and painterly procedural textures (marble, limestone cliffs, Greek-key frieze,
// Aegean linen sail, feathery dove-wing plumage, cypress fronds, hair strands).
import * as T from 'three';

export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Exact sun vector aligned to GPT6.3a warm peach-gold sunrise sky (left-forward morning glow)
export const SKY_HORIZON_V = 640 / 756;
export const SUN_U = 0.41;
export const SUN_V = 0.64;
export const SUN_DIR = vec(-0.337, 0.225, -0.914).normalize();

export function decodeBase64(id) {
  const txt = document.getElementById(id)?.textContent.trim() || '';
  const bin = atob(txt);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function loadEmbeddedImage(id, mime = 'image/jpeg') {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:${mime};base64,${document.getElementById(id).textContent.trim()}`;
  });
}

export function textureFromImage(img, { srgb = true, wrapS = T.ClampToEdgeWrapping, wrapT = T.ClampToEdgeWrapping, aniso = 4 } = {}) {
  const tex = new T.Texture(img);
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

export function makeRng(seed = 1879) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Warm peach-gold sunrise dual sky dome (GPT6.3a atmosphere) wrapped seamlessly for 360° & PMREM
export function makeSky(dawnImg, westImg = dawnImg) {
  const dawnTex = textureFromImage(dawnImg, { wrapS: T.ClampToEdgeWrapping, wrapT: T.ClampToEdgeWrapping, aniso: 8 });
  const westTex = textureFromImage(westImg, { wrapS: T.ClampToEdgeWrapping, wrapT: T.ClampToEdgeWrapping, aniso: 8 });
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { uDawn: { value: dawnTex }, uWest: { value: westTex }, uSun: { value: SUN_DIR.clone() } },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uDawn, uWest;
      uniform vec3 uSun;
      varying vec3 vDir;
      void main() {
        vec3 ray = normalize(vDir);
        float longitude = atan(ray.x, -ray.z);
        float alt = asin(clamp(ray.y, -1.0, 1.0));
        float v = clamp(0.118 + alt * 0.816, 0.115, 0.992);
        float x = 0.492 + longitude * 0.325;
        float u = clamp(1.0 - abs(1.0 - abs(x)), 0.001, 0.999);
        vec3 sky = texture2D(uDawn, vec2(u, v)).rgb;
        float amt = smoothstep(1.32, 1.77, abs(longitude));
        vec3 rear = texture2D(uWest, vec2(clamp(0.5 + atan(-ray.x, ray.z) * 0.288, 0.001, 0.999), clamp(v - 0.021, 0.002, 0.998))).rgb;
        sky = mix(sky, rear, amt);
        // Gentle cerulean zenith & luminous warm peach horizon mist
        sky = mix(sky, vec3(0.32, 0.49, 0.72), smoothstep(0.76, 1.56, alt) * 0.86);
        sky = mix(sky, vec3(0.96, 0.81, 0.71), 0.38 * (1.0 - smoothstep(-0.02, 0.06, alt)));
        sky += vec3(0.16, 0.11, 0.06) * pow(max(0.0, dot(ray, normalize(uSun))), 24.0);
        // Deep Aegean teal under horizon for reflections
        sky = mix(sky, vec3(0.10, 0.36, 0.39), smoothstep(-0.01, -0.18, ray.y) * 0.88);
        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
  const mesh = new T.Mesh(new T.SphereGeometry(280, 72, 48), mat);
  mesh.renderOrder = -100;
  return { mesh, skyTex: dawnTex, mat };
}

// Bake real image-based lighting (PMREM) directly from the warm golden sunrise sky dome
export function bakeEnvironment(renderer, dawnImg, westImg = dawnImg) {
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new T.Scene();
  envScene.add(makeSky(dawnImg, westImg).mesh);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

// Veined warm Parian cream-ivory marble texture
export function marbleTexture(seed = 1879) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const rng = makeRng(seed);
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#f6efe4');
  grad.addColorStop(0.5, '#ebe1d0');
  grad.addColorStop(1, '#dfd2bc');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 65; i++) {
    g.fillStyle = rng() > 0.5 ? 'rgba(182,162,134,0.09)' : 'rgba(255,251,244,0.14)';
    g.beginPath();
    g.ellipse(rng() * 512, rng() * 512, 26 + rng() * 94, 12 + rng() * 44, rng() * PI, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 28; i++) {
    g.strokeStyle = `rgba(142, 128, 114, ${0.07 + rng() * 0.14})`;
    g.lineWidth = 0.6 + rng() * 1.9;
    g.beginPath();
    let x = rng() * 512;
    g.moveTo(x, 0);
    for (let y = 32; y <= 512; y += 32) {
      x += (rng() - 0.48) * 44;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

// Stratified Aegean limestone coastal cliff texture
export function limestoneTexture(seed = 505) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const rng = makeRng(seed);
  const bg = g.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#c8baa2');
  bg.addColorStop(0.55, '#a89680');
  bg.addColorStop(0.85, '#7e7164');
  bg.addColorStop(1, '#585852');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 512);
  // Horizontal geological strata bands
  for (let y = 0; y < 512; y += 6 + Math.floor(rng() * 14)) {
    const shade = rng() > 0.5 ? `rgba(242,228,206,${0.05 + rng() * 0.08})` : `rgba(68,56,46,${0.08 + rng() * 0.14})`;
    g.fillStyle = shade;
    g.fillRect(0, y, 512, 2 + rng() * 8);
  }
  // Vertical fissure cracks & mineral blotches
  for (let i = 0; i < 42; i++) {
    g.strokeStyle = `rgba(56,48,42,${0.08 + rng() * 0.14})`;
    g.lineWidth = 0.8 + rng() * 1.8;
    g.beginPath();
    let x = rng() * 512, y = rng() * 200;
    g.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += (rng() - 0.5) * 18;
      y += 28 + rng() * 20;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // Coastal lichen/moss dappling near top
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(92,110,78,${0.08 + rng() * 0.14})`;
    g.beginPath();
    g.ellipse(rng() * 512, rng() * 170, 8 + rng() * 28, 4 + rng() * 12, rng() * 0.6, 0, TAU);
    g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

// Terracotta Greek-key meander frieze band
export function greekFriezeTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#9e5347';
  g.fillRect(0, 0, 512, 64);
  g.fillStyle = '#e5c998';
  g.fillRect(0, 4, 512, 4);
  g.fillRect(0, 56, 512, 4);
  // Repeating classical key / triglyph rhythm
  g.strokeStyle = '#ebd4a8';
  g.lineWidth = 4;
  for (let x = 0; x < 512; x += 64) {
    g.beginPath();
    g.moveTo(x + 8, 46); g.lineTo(x + 8, 18); g.lineTo(x + 48, 18);
    g.lineTo(x + 48, 42); g.lineTo(x + 24, 42); g.lineTo(x + 24, 28);
    g.lineTo(x + 36, 28);
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.repeat.set(5, 1);
  return tex;
}

// Woven Aegean linen sail with terracotta borders & archaic solar emblem
export function sailTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const rng = makeRng(331);
  g.fillStyle = '#f2e8d4';
  g.fillRect(0, 0, 512, 512);
  // Subtle warm sun-bleached cloth gradient
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(255,248,232,0.22)');
  grad.addColorStop(1, 'rgba(176,148,116,0.20)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(136, 114, 86, 0.08)';
  for (let i = 0; i < 512; i += 4) { g.fillRect(i, 0, 1, 512); g.fillRect(0, i, 512, 1); }
  // Double crimson & ochre woven bands
  g.fillStyle = '#973c34';
  g.fillRect(30, 0, 26, 512); g.fillRect(456, 0, 26, 512);
  g.fillStyle = '#bd8540';
  g.fillRect(62, 0, 9, 512); g.fillRect(441, 0, 9, 512);
  // Archaic Aphrodite radiant star/sun medallion at sail center
  g.save();
  g.translate(256, 250);
  g.strokeStyle = 'rgba(151, 60, 52, 0.36)';
  g.lineWidth = 5;
  g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(189, 133, 64, 0.42)';
  g.lineWidth = 3;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    g.beginPath();
    g.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
    g.lineTo(Math.cos(a) * 56, Math.sin(a) * 56);
    g.stroke();
  }
  g.restore();
  // Stitched horizontal cloth panels
  g.strokeStyle = 'rgba(122, 98, 72, 0.24)';
  g.lineWidth = 2;
  for (let y = 85; y < 512; y += 85) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(140,120,90,${rng() * 0.04})`;
    g.fillRect(rng() * 512, rng() * 512, 3, 2);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Painterly alpha-feathered dove-wing canvas texture (for cherubs' soft wings!)
export function wingPlumageTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 384);

  // Soft arched wing covert glow
  const baseGrad = g.createLinearGradient(0, 60, 440, 260);
  baseGrad.addColorStop(0, 'rgba(255, 249, 242, 0.96)');
  baseGrad.addColorStop(0.6, 'rgba(242, 234, 228, 0.92)');
  baseGrad.addColorStop(1, 'rgba(218, 212, 216, 0.0)');

  // Primary flight feathers (curved sweeping plumes)
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const x0 = 18 + t * 140;
    const y0 = 60 + Math.pow(t, 1.3) * 145;
    const len = 340 - t * 155;
    const ang = -0.18 + t * 1.18;
    const w = 28 - t * 7;
    g.save();
    g.translate(x0, y0);
    g.rotate(ang);
    const fg = g.createLinearGradient(0, 0, len, 0);
    fg.addColorStop(0, 'rgba(255, 252, 247, 0.99)');
    fg.addColorStop(0.55, 'rgba(250, 243, 236, 0.96)');
    fg.addColorStop(0.88, 'rgba(238, 228, 220, 0.82)');
    fg.addColorStop(1, 'rgba(230, 220, 214, 0.0)');
    g.fillStyle = fg;
    g.beginPath();
    g.moveTo(0, -w * 0.45);
    g.quadraticCurveTo(len * 0.52, -w * 0.75, len, 0);
    g.quadraticCurveTo(len * 0.52, w * 0.75, 0, w * 0.45);
    g.closePath();
    g.fill();
    // Subtle central feather rachis shaft
    g.strokeStyle = 'rgba(255, 253, 249, 0.82)';
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.86, 0); g.stroke();
    // Delicate barb lines
    g.strokeStyle = 'rgba(196, 180, 172, 0.28)';
    g.lineWidth = 0.8;
    for (let bx = 24; bx < len * 0.9; bx += 14) {
      g.beginPath();
      g.moveTo(bx, 0); g.lineTo(bx + 12, -w * 0.52);
      g.moveTo(bx, 0); g.lineTo(bx + 12, w * 0.52);
      g.stroke();
    }
    g.restore();
  }

  // Secondary overlapping softer upper covert plumage
  for (let row = 0; row < 2; row++) {
    const cnt = row === 0 ? 10 : 8;
    for (let i = 0; i < cnt; i++) {
      const t = i / (cnt - 1);
      g.save();
      g.translate(16 + t * (165 - row * 35), 48 + row * 12 + t * (115 - row * 28));
      g.rotate(-0.12 + t * 0.92);
      const len = (175 - row * 55) - t * 48;
      const w = 26 - row * 4;
      const cg = g.createLinearGradient(0, 0, len, 0);
      cg.addColorStop(0, '#fff9f2');
      cg.addColorStop(0.7, 'rgba(244, 234, 228, 0.95)');
      cg.addColorStop(1, 'rgba(220, 212, 214, 0.0)');
      g.fillStyle = cg;
      g.beginPath();
      g.moveTo(0, -w * 0.5);
      g.quadraticCurveTo(len * 0.55, -w * 0.8, len, 0);
      g.quadraticCurveTo(len * 0.55, w * 0.8, 0, w * 0.5);
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Painterly alpha-cut cypress foliage sprig texture (for organic airy tree silhouettes)
export function foliageClusterTexture(baseHex = '#486049', litHex = '#6d8260', seed = 701) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const rng = makeRng(seed);
  g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 85; i++) {
    const a = rng() * TAU;
    const rad = Math.pow(rng(), 0.72) * 86;
    const x = 128 + Math.cos(a) * rad * 0.78;
    const y = 128 + Math.sin(a) * rad * 0.92;
    const rx = 10 + rng() * 16;
    const ry = 18 + rng() * 24;
    g.save();
    g.translate(x, y);
    g.rotate((rng() - 0.5) * 1.1);
    g.fillStyle = rng() > 0.42 ? baseHex : litHex;
    g.globalAlpha = 0.78 + rng() * 0.22;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Soft radial painterly cloud puff texture
export function cloudPuffTexture(seed = 808) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const rng = makeRng(seed);
  for (let i = 0; i < 24; i++) {
    const a = rng() * TAU, d = rng() * 56;
    const cx = 128 + Math.cos(a) * d, cy = 128 + Math.sin(a) * d * 0.76;
    const r = 46 + rng() * 48;
    const gr = g.createRadialGradient(cx, cy - r * 0.12, r * 0.08, cx, cy, r);
    gr.addColorStop(0, 'rgba(255, 248, 242, 0.28)');
    gr.addColorStop(0.55, 'rgba(232, 214, 224, 0.13)');
    gr.addColorStop(1, 'rgba(205, 194, 218, 0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
