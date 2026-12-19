// Atmospheric life: soaring articulated Aphrodite white doves, drifting rose petals,
// ethereal painted cloud-putti frieze (solo mode only), and procedural Web Audio Aegean surf.
import * as T from 'three';
import { PI, TAU, makeRng, textureFromImage } from './art.js';

export function makeAirLife(photoImg, { showSkyPutti = false } = {}) {
  const root = new T.Group();
  const rng = makeRng(187903);

  // 1. White Doves of Aphrodite
  const doveMat = new T.MeshStandardMaterial({ color: 0xfbf7f0, roughness: 0.48, side: T.DoubleSide });
  const wShape = new T.Shape();
  wShape.moveTo(0, 0);
  wShape.quadraticCurveTo(0.24, 0.12, 0.46, -0.02);
  wShape.quadraticCurveTo(0.22, -0.14, 0, -0.06);
  const wGeo = new T.ShapeGeometry(wShape, 8); wGeo.rotateX(-PI / 2);

  const tShape = new T.Shape();
  tShape.moveTo(0, 0); tShape.lineTo(-0.10, -0.19); tShape.lineTo(0.10, -0.19); tShape.closePath();
  const tGeo = new T.ShapeGeometry(tShape); tGeo.rotateX(-PI / 2);

  const doves = [];
  for (let i = 0; i < 8; i++) {
    const g = new T.Group();
    const body = new T.Mesh(new T.ConeGeometry(0.052, 0.34, 8), doveMat);
    body.rotation.x = PI / 2;
    const tail = new T.Mesh(tGeo, doveMat); tail.position.z = -0.15;
    const wingL = new T.Mesh(wGeo, doveMat);
    const wingR = new T.Mesh(wGeo, doveMat); wingR.scale.x = -1;
    g.add(body, tail, wingL, wingR);
    root.add(g);
    doves.push({
      g, wingL, wingR,
      r: 9.5 + rng() * 15.0,
      y: 5.6 + rng() * 6.0,
      spd: 0.085 + rng() * 0.075,
      ph: rng() * TAU,
      flap: 2.9 + rng() * 1.4,
      cx: (rng() - 0.5) * 14,
      cz: -8 + (rng() - 0.5) * 14
    });
  }

  // 2. Drifting Rose Petals
  const pShape = new T.Shape();
  pShape.moveTo(0, -0.036);
  pShape.bezierCurveTo(0.050, -0.018, 0.055, 0.040, 0, 0.058);
  pShape.bezierCurveTo(-0.055, 0.040, -0.050, -0.018, 0, -0.036);
  const pGeo = new T.ShapeGeometry(pShape, 6);
  const pMats = [0xf0b8bc, 0xe4929a, 0xf8d4d1, 0xd47684].map(c =>
    new T.MeshStandardMaterial({ color: c, roughness: 0.55, side: T.DoubleSide })
  );
  const petals = [];
  for (let i = 0; i < 36; i++) {
    const mesh = new T.Mesh(pGeo, pMats[i % pMats.length]);
    mesh.scale.setScalar(0.60 + rng() * 0.80);
    root.add(mesh);
    petals.push({
      mesh, r0: 1.8 + rng() * 8.2, a0: rng() * TAU, y0: 0.4 + rng() * 5.6,
      va: 0.045 + rng() * 0.08, vy: 0.13 + rng() * 0.16, ph: rng() * TAU,
      rx: 0.6 + rng() * 1.3, rz: 0.5 + rng() * 1.1
    });
  }

  // 3. Optional Soft Cloud-Putti Veil (solo 360° view only)
  let veil = null;
  if (showSkyPutti && photoImg) {
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { map: { value: textureFromImage(photoImg) } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D map;
        varying vec2 vUv;
        void main() {
          vec2 pUv = vec2(mix(0.45, 0.96, vUv.x), mix(0.55, 0.98, vUv.y));
          vec3 col = texture2D(map, pUv).rgb;
          float a = (1.0 - smoothstep(0.42, 0.94, length((vUv - 0.5) * 2.0))) * 0.58;
          gl_FragColor = vec4(mix(col, col * vec3(1.04, 0.99, 0.94), 0.30), a);
        }
      `
    });
    veil = new T.Mesh(new T.PlaneGeometry(8.2, 6.2), mat);
    veil.position.set(4.8, 5.7, -9.8);
    veil.rotation.y = -0.32;
    root.add(veil);
  }

  return {
    root,
    update(t) {
      for (const d of doves) {
        const a = d.ph + t * d.spd;
        d.g.position.set(d.cx + Math.cos(a) * d.r, d.y + Math.sin(t * 0.7 + d.ph) * 0.42, d.cz + Math.sin(a) * d.r);
        d.g.rotation.set(0, -a, 0.20);
        const f = Math.sin(t * d.flap + d.ph) * 0.42 + 0.08;
        d.wingL.rotation.z = f; d.wingR.rotation.z = -f;
      }
      for (const p of petals) {
        const a = p.a0 + t * p.va;
        const r = p.r0 + Math.sin(t * 0.5 + p.ph) * 0.42;
        p.mesh.position.set(Math.cos(a) * r, ((p.y0 - t * p.vy) % 6.2 + 6.2) % 6.2 + 0.12, Math.sin(a) * r);
        p.mesh.rotation.set(t * p.rx + p.ph, a, Math.sin(t * p.rz + p.ph) * 0.9);
      }
      if (veil) veil.position.y = 5.7 + Math.sin(t * 0.35) * 0.14;
    }
  };
}

export function createSeaAudio() {
  let ctx = null, master = null, playing = false;
  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2 + w * 0.012) * 0.44;
      }
    }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 410;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
    const depth = ctx.createGain(); depth.gain.value = 200;
    lfo.connect(depth); depth.connect(lp.frequency);
    src.connect(lp); lp.connect(master);
    src.start(); lfo.start();
    return true;
  }
  return {
    get playing() { return playing; },
    toggle() {
      if (!ctx && !init()) return false;
      if (ctx.state === 'suspended') ctx.resume();
      playing = !playing;
      master.gain.setTargetAtTime(playing ? 0.24 : 0, ctx.currentTime, 0.45);
      return playing;
    }
  };
}
