// Shared math helpers, procedural painterly materials, and 360° dual-panorama sky dome.
import * as T from 'three';

export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function decodeBase64(id) {
  const el = document.getElementById(id);
  const raw = el ? el.textContent.trim() : '';
  const bin = atob(raw);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function loadEmbeddedImage(id, mime = 'image/png') {
  return new Promise((resolve, reject) => {
    const el = document.getElementById(id);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:${mime};base64,${el.textContent.trim()}`;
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

// Deterministic seeded PRNG for procedural painterly textures
export function makeRng(seed = 1879) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Procedural Pentelic cream-gold veined marble texture
export function marbleTexture(seed = 77) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  const rng = makeRng(seed);
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#f3ece0');
  grad.addColorStop(0.5, '#eae0cf');
  grad.addColorStop(1, '#dfd2bc');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  // Subtle warm mineral washes
  for (let i = 0; i < 60; i++) {
    g.fillStyle = rng() > 0.5 ? 'rgba(182,164,136,0.08)' : 'rgba(255,250,240,0.12)';
    g.beginPath();
    g.ellipse(rng() * 512, rng() * 512, 30 + rng() * 90, 12 + rng() * 40, rng() * PI, 0, TAU);
    g.fill();
  }
  // Delicate grey-gold marble veins
  for (let i = 0; i < 24; i++) {
    g.strokeStyle = `rgba(145, 132, 118, ${0.08 + rng() * 0.14})`;
    g.lineWidth = 0.7 + rng() * 1.8;
    g.beginPath();
    let x = rng() * 512;
    let y = 0;
    g.moveTo(x, y);
    for (let s = 0; s < 16; s++) {
      x += (rng() - 0.45) * 44;
      y += 34;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

// Procedural woven linen sail with Aegean terracotta stripes
export function sailTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#f2e8d7';
  g.fillRect(0, 0, 512, 512);

  // Fine linen weave
  g.fillStyle = 'rgba(140, 118, 92, 0.08)';
  for (let i = 0; i < 512; i += 4) {
    g.fillRect(i, 0, 1, 512);
    g.fillRect(0, i, 512, 1);
  }
  // Classical crimson-terracotta vertical border bands
  g.fillStyle = '#9c3e36';
  g.fillRect(34, 0, 26, 512);
  g.fillRect(452, 0, 26, 512);
  g.fillStyle = '#b97b42';
  g.fillRect(66, 0, 8, 512);
  g.fillRect(438, 0, 8, 512);

  // Subtle stitched horizontal panel seams
  g.strokeStyle = 'rgba(128, 102, 74, 0.25)';
  g.lineWidth = 2;
  for (let y = 86; y < 512; y += 86) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y);
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Soft radial painterly cloud puff sprite texture for 3D aerial clouds
export function cloudPuffTexture(seed = 303) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const rng = makeRng(seed);
  g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    const ang = rng() * TAU;
    const rad = rng() * 58;
    const cx = 128 + Math.cos(ang) * rad;
    const cy = 128 + Math.sin(ang) * rad * 0.78;
    const r = 46 + rng() * 48;
    const grd = g.createRadialGradient(cx, cy - r * 0.12, r * 0.08, cx, cy, r);
    grd.addColorStop(0, 'rgba(255, 248, 244, 0.30)');
    grd.addColorStop(0.55, 'rgba(232, 214, 224, 0.14)');
    grd.addColorStop(1, 'rgba(205, 194, 220, 0.0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// 360-degree dual-panorama oil-painting sky dome.
// Blends dawn.png (facing sun hemisphere) and west.png (facing away) seamlessly
// with zenith periwinkle dome and warm horizon haze.
export function makeSky(dawnImg, westImg) {
  const dawnTex = textureFromImage(dawnImg, { wrapS: T.RepeatWrapping, wrapT: T.ClampToEdgeWrapping });
  const westTex = textureFromImage(westImg, { wrapS: T.RepeatWrapping, wrapT: T.ClampToEdgeWrapping });

  const geo = new T.SphereGeometry(230, 64, 40);
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      dawnMap: { value: dawnTex },
      westMap: { value: westTex },
      sunDir: { value: vec(-0.48, 0.24, -0.84).normalize() }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D dawnMap;
      uniform sampler2D westMap;
      uniform vec3 sunDir;
      varying vec3 vDir;
      const float PI = 3.14159265359;
      void main() {
        vec3 d = normalize(vDir);
        // Azimuth u in [0, 1] wrapped continuously around horizon
        float az = atan(d.x, -d.z); // 0 along -Z (facing sunrise behind Venus)
        float u = fract(az / (2.0 * PI) + 0.5);
        // Elevation mapped so horizon sits cleanly at the panorama horizon (~0.82)
        float elev = asin(clamp(d.y, -1.0, 1.0)); // -PI/2 .. PI/2
        float vNorm = clamp(0.82 - (elev / (PI * 0.46)) * 0.82, 0.002, 0.998);
        // Flip for Canvas/GL texture v (0=bottom, 1=top)
        float v = 1.0 - vNorm;

        vec3 colDawn = texture2D(dawnMap, vec2(u, v)).rgb;
        vec3 colWest = texture2D(westMap, vec2(fract(u + 0.5), v)).rgb;

        // Smooth hemisphere blend so only one sun appears in the eastern dawn sky (-Z)
        float forwardness = smoothstep(-0.32, 0.42, -d.z);
        vec3 col = mix(colWest, colDawn, forwardness);

        // Smooth cerulean zenith cap above panorama top edge
        float zen = smoothstep(0.56, 0.92, d.y);
        vec3 zenithCol = vec3(0.36, 0.50, 0.74);
        col = mix(col, zenithCol, zen * 0.72);

        // Gentle atmospheric warmth right at the sea horizon
        float hor = exp(-abs(d.y) * 18.0);
        col = mix(col, vec3(0.95, 0.86, 0.80), hor * 0.22);

        // Subtle underwater deep turquoise below horizon for reflections
        float under = smoothstep(0.0, -0.14, d.y);
        col = mix(col, vec3(0.18, 0.36, 0.42), under * 0.85);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = -100;
  return { mesh, dawnTex, westTex };
}
