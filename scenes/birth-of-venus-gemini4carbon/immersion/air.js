// Sacred White Doves of Aphrodite, drifting rose petals, optional solo sky-putti veil,
// and procedural Web Audio Aegean surf + soft coastal breeze synthesizer.
import * as T from 'three';
import { PI, TAU, seeded, makeTex } from './art.js';

export function buildAtmosphere(photoImg, { withPuttiFrieze = false } = {}) {
  const root = new T.Group();
  const rng = seeded(287901);

  // 1. Sacred White Doves of Aphrodite soaring over the bay
  const doveMat = new T.MeshStandardMaterial({ color: 0xfbf8f3, roughness: 0.5, side: T.DoubleSide });
  const wingShape = new T.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.24, 0.12, 0.44, -0.02);
  wingShape.quadraticCurveTo(0.22, -0.14, 0, -0.06);
  const wingGeo = new T.ShapeGeometry(wingShape, 6);
  wingGeo.rotateX(-PI / 2);

  const tailShape = new T.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(-0.10, -0.18);
  tailShape.lineTo(0.10, -0.18);
  tailShape.closePath();
  const tailGeo = new T.ShapeGeometry(tailShape);
  tailGeo.rotateX(-PI / 2);

  const doves = [];
  for (let i = 0; i < 9; i++) {
    const g = new T.Group();
    const body = new T.Mesh(new T.ConeGeometry(0.052, 0.34, 8), doveMat);
    body.rotation.x = PI / 2;
    const tail = new T.Mesh(tailGeo, doveMat);
    tail.position.z = -0.15;
    const wingL = new T.Mesh(wingGeo, doveMat);
    const wingR = new T.Mesh(wingGeo, doveMat);
    wingR.scale.x = -1;
    g.add(body, tail, wingL, wingR);
    root.add(g);
    doves.push({
      g, wingL, wingR,
      rad: 9.0 + rng() * 15.5,
      alt: 5.5 + rng() * 6.4,
      spd: 0.09 + rng() * 0.08,
      ph: rng() * TAU,
      flap: 3.1 + rng() * 1.5,
      cx: (rng() - 0.5) * 14,
      cz: -8 + (rng() - 0.5) * 14
    });
  }

  // 2. Rose Petals Drifting on Morning Sea Breeze
  const pShape = new T.Shape();
  pShape.moveTo(0, -0.04);
  pShape.bezierCurveTo(0.055, -0.02, 0.06, 0.045, 0, 0.065);
  pShape.bezierCurveTo(-0.06, 0.045, -0.055, -0.02, 0, -0.04);
  const pGeo = new T.ShapeGeometry(pShape, 6);
  const pMats = [0xf2b7ba, 0xe79199, 0xf9d5d2, 0xd97583].map(c =>
    new T.MeshStandardMaterial({ color: c, roughness: 0.55, side: T.DoubleSide })
  );

  const petals = [];
  for (let i = 0; i < 44; i++) {
    const m = new T.Mesh(pGeo, pMats[i % pMats.length]);
    m.scale.setScalar(0.65 + rng() * 0.88);
    root.add(m);
    petals.push({
      m,
      r0: 1.7 + rng() * 8.4,
      a0: rng() * TAU,
      y0: 0.4 + rng() * 5.6,
      va: 0.05 + rng() * 0.09,
      vy: 0.14 + rng() * 0.17,
      ph: rng() * TAU,
      rx: 0.6 + rng() * 1.4,
      rz: 0.5 + rng() * 1.2
    });
  }

  // 3. Ethereal Sky-Putti Veil (enabled only in solo 360° edition)
  let veil = null;
  if (withPuttiFrieze && photoImg) {
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uMap: { value: makeTex(photoImg) } },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec2 vUv;
        void main() {
          vec2 uv = vec2(mix(0.45, 0.96, vUv.x), mix(0.55, 0.98, vUv.y));
          vec3 col = texture2D(uMap, uv).rgb;
          float a = (1.0 - smoothstep(0.44, 0.96, length((vUv - 0.5) * 2.0))) * 0.60;
          gl_FragColor = vec4(mix(col, col * vec3(1.04, 0.99, 0.94), 0.32), a);
        }
      `
    });
    veil = new T.Mesh(new T.PlaneGeometry(8.2, 6.2), mat);
    veil.position.set(4.8, 5.6, -9.8);
    veil.rotation.y = -0.32;
    root.add(veil);
  }

  return {
    root,
    update(t) {
      for (const d of doves) {
        const a = d.ph + t * d.spd;
        d.g.position.set(d.cx + Math.cos(a) * d.rad, d.alt + Math.sin(t * 0.7 + d.ph) * 0.42, d.cz + Math.sin(a) * d.rad);
        d.g.rotation.set(0, -a, 0.20);
        const f = Math.sin(t * d.flap + d.ph) * 0.44 + 0.08;
        d.wingL.rotation.z = f;
        d.wingR.rotation.z = -f;
      }
      for (const p of petals) {
        const a = p.a0 + t * p.va;
        const r = p.r0 + Math.sin(t * 0.5 + p.ph) * 0.44;
        const y = ((p.y0 - t * p.vy) % 6.2 + 6.2) % 6.2 + 0.12;
        p.m.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        p.m.rotation.set(t * p.rx + p.ph, a, Math.sin(t * p.rz + p.ph) * 0.9);
      }
      if (veil) veil.position.y = 5.6 + Math.sin(t * 0.35) * 0.15;
    }
  };
}

export function createWaveSynth() {
  let ctx = null, gain = null, on = false;

  function boot() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);

    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        d[i] = (b0 + b1 + b2 + w * 0.012) * 0.44;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 410;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const mod = ctx.createGain();
    mod.gain.value = 200;
    lfo.connect(mod);
    mod.connect(filter.frequency);

    src.connect(filter);
    filter.connect(gain);
    src.start();
    lfo.start();
    return true;
  }

  return {
    get active() { return on; },
    toggle() {
      if (!ctx && !boot()) return false;
      if (ctx.state === 'suspended') ctx.resume();
      on = !on;
      gain.gain.setTargetAtTime(on ? 0.24 : 0, ctx.currentTime, 0.45);
      return on;
    }
  };
}
