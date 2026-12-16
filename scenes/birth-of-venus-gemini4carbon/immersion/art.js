// Shared math, procedural classical textures, and 360° dual-hemisphere oil-painting sky dome.
import * as T from 'three';

export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function unpackBytes(id) {
  const txt = document.getElementById(id)?.textContent.trim() || '';
  const bin = atob(txt);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function decodeImageTag(id, mime = 'image/png') {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:${mime};base64,${document.getElementById(id).textContent.trim()}`;
  });
}

export function makeTex(img, { srgb = true, wrapS = T.ClampToEdgeWrapping, wrapT = T.ClampToEdgeWrapping, aniso = 4 } = {}) {
  const tex = new T.Texture(img);
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

export function seeded(seed = 1879) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createParianMarble(seed = 91) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d');
  const rng = seeded(seed);
  const bg = g.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, '#f6f0e6');
  bg.addColorStop(0.55, '#ece2d2');
  bg.addColorStop(1, '#e1d4bf');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 50; i++) {
    g.fillStyle = rng() > 0.5 ? 'rgba(186,168,142,0.08)' : 'rgba(255,251,244,0.12)';
    g.beginPath();
    g.ellipse(rng() * 512, rng() * 512, 28 + rng() * 88, 12 + rng() * 38, rng() * PI, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 22; i++) {
    g.strokeStyle = `rgba(148, 134, 118, ${0.08 + rng() * 0.13})`;
    g.lineWidth = 0.7 + rng() * 1.6;
    g.beginPath();
    let x = rng() * 512;
    g.moveTo(x, 0);
    for (let y = 32; y <= 512; y += 32) {
      x += (rng() - 0.48) * 42;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

export function createAegeanSail() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d');
  g.fillStyle = '#f3e9d6';
  g.fillRect(0, 0, 512, 512);

  g.fillStyle = 'rgba(136, 114, 86, 0.08)';
  for (let i = 0; i < 512; i += 4) {
    g.fillRect(i, 0, 1, 512);
    g.fillRect(0, i, 512, 1);
  }
  // Warm saffron-gold & Tyrian rose-crimson classical sail bands
  g.fillStyle = '#9e403a';
  g.fillRect(28, 0, 24, 512);
  g.fillRect(460, 0, 24, 512);
  g.fillStyle = '#c58b43';
  g.fillRect(60, 0, 10, 512);
  g.fillRect(442, 0, 10, 512);
  // Central solar medallion motif
  g.strokeStyle = 'rgba(158, 64, 58, 0.34)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(256, 248, 54, 0, TAU);
  g.stroke();

  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function createMistSpriteTex(seed = 404) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const g = cv.getContext('2d');
  const rng = seeded(seed);
  for (let i = 0; i < 22; i++) {
    const a = rng() * TAU, d = rng() * 54;
    const cx = 128 + Math.cos(a) * d;
    const cy = 128 + Math.sin(a) * d * 0.76;
    const r = 44 + rng() * 48;
    const gr = g.createRadialGradient(cx, cy - r * 0.1, r * 0.06, cx, cy, r);
    gr.addColorStop(0, 'rgba(255, 248, 244, 0.28)');
    gr.addColorStop(0.56, 'rgba(234, 216, 226, 0.13)');
    gr.addColorStop(1, 'rgba(206, 196, 222, 0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.fill();
  }
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function createSkyDome(dawnImg, westImg) {
  const dawnTex = makeTex(dawnImg, { wrapS: T.RepeatWrapping, wrapT: T.ClampToEdgeWrapping });
  const westTex = makeTex(westImg, { wrapS: T.RepeatWrapping, wrapT: T.ClampToEdgeWrapping });

  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      uDawn: { value: dawnTex },
      uWest: { value: westTex }
    },
    vertexShader: `
      varying vec3 vRay;
      void main() {
        vRay = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uDawn;
      uniform sampler2D uWest;
      varying vec3 vRay;
      const float PI = 3.14159265359;
      void main() {
        vec3 d = normalize(vRay);
        float az = atan(d.x, -d.z);
        float u = fract(az / (2.0 * PI) + 0.5);
        float el = asin(clamp(d.y, -1.0, 1.0));
        float vImg = clamp(0.82 - (el / (PI * 0.46)) * 0.82, 0.002, 0.998);
        float v = 1.0 - vImg;

        vec3 dawn = texture2D(uDawn, vec2(u, v)).rgb;
        vec3 west = texture2D(uWest, vec2(fract(u + 0.5), v)).rgb;
        vec3 col = mix(west, dawn, smoothstep(-0.32, 0.42, -d.z));

        // Smooth zenith dome & horizon atmospheric veil
        col = mix(col, vec3(0.38, 0.51, 0.75), smoothstep(0.56, 0.92, d.y) * 0.72);
        col = mix(col, vec3(0.96, 0.87, 0.81), exp(-abs(d.y) * 18.0) * 0.20);
        col = mix(col, vec3(0.16, 0.34, 0.40), smoothstep(0.0, -0.14, d.y) * 0.85);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new T.Mesh(new T.SphereGeometry(235, 64, 40), mat);
  mesh.renderOrder = -100;
  return { mesh };
}
