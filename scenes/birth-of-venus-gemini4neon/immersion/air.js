// Atmospheric life: soaring articulated Aegean sea gulls, drifting rose petals,
// ethereal painted cloud-putti frieze (for solo 360° view), and procedural Web Audio surf.
import * as T from 'three';
import { PI, TAU, makeRng, textureFromImage } from './art.js';

export function makeAirLife(photoImg, { showSkyPutti = false } = {}) {
  const root = new T.Group();
  const rng = makeRng(187902);

  // --- 1. Soaring Articulated Aegean Sea Gulls ---
  const gullBodyMat = new T.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.6 });
  const gullTipMat = new T.MeshStandardMaterial({ color: 0x565d68, roughness: 0.7 });
  const wingGeo = new T.BoxGeometry(0.46, 0.025, 0.14);
  wingGeo.translate(0.23, 0, 0);

  const gulls = [];
  for (let i = 0; i < 9; i++) {
    const g = new T.Group();
    const body = new T.Mesh(new T.ConeGeometry(0.055, 0.36, 7), gullBodyMat);
    body.rotation.x = PI / 2;
    g.add(body);

    const wingL = new T.Group();
    const wMeshL = new T.Mesh(wingGeo, gullBodyMat);
    const tipL = new T.Mesh(new T.BoxGeometry(0.16, 0.022, 0.10), gullTipMat);
    tipL.position.x = 0.48;
    wingL.add(wMeshL, tipL);

    const wingR = new T.Group();
    const wMeshR = new T.Mesh(wingGeo, gullBodyMat);
    wMeshR.scale.x = -1;
    const tipR = new T.Mesh(new T.BoxGeometry(0.16, 0.022, 0.10), gullTipMat);
    tipR.position.x = -0.48;
    wingR.add(wMeshR, tipR);

    g.add(wingL, wingR);
    root.add(g);
    gulls.push({
      group: g,
      wingL,
      wingR,
      radius: 9.5 + rng() * 16.0,
      height: 5.8 + rng() * 6.5,
      speed: 0.09 + rng() * 0.08,
      phase: rng() * TAU,
      flapFreq: 2.8 + rng() * 1.6,
      centerX: (rng() - 0.5) * 14,
      centerZ: -8 + (rng() - 0.5) * 14
    });
  }

  // --- 2. Drifting Rose Petals (Myth of Aphrodite) ---
  const petalShape = new T.Shape();
  petalShape.moveTo(0, -0.04);
  petalShape.bezierCurveTo(0.055, -0.02, 0.06, 0.045, 0, 0.065);
  petalShape.bezierCurveTo(-0.06, 0.045, -0.055, -0.02, 0, -0.04);
  const petalGeo = new T.ShapeGeometry(petalShape, 6);
  const petalColors = [0xf1b5b8, 0xe89098, 0xf8d2cf, 0xd87482];
  const petalMats = petalColors.map(c => new T.MeshStandardMaterial({
    color: c,
    roughness: 0.55,
    side: T.DoubleSide
  }));

  const petals = [];
  for (let i = 0; i < 42; i++) {
    const mesh = new T.Mesh(petalGeo, petalMats[i % petalMats.length]);
    const scale = 0.65 + rng() * 0.9;
    mesh.scale.setScalar(scale);
    root.add(mesh);
    petals.push({
      mesh,
      baseR: 1.8 + rng() * 8.2,
      ang: rng() * TAU,
      y0: 0.4 + rng() * 5.6,
      angSpeed: 0.05 + rng() * 0.09,
      fallSpeed: 0.14 + rng() * 0.18,
      phase: rng() * TAU,
      spinX: 0.6 + rng() * 1.4,
      spinZ: 0.5 + rng() * 1.2
    });
  }

  // --- 3. Optional Soft Cloud-Putti Celestial Veil (only for solo venus-360.html) ---
  let puttiVeil = null;
  if (showSkyPutti && photoImg) {
    const photoTex = textureFromImage(photoImg);
    const veilGeo = new T.PlaneGeometry(8.2, 6.2);
    const veilMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { map: { value: photoTex } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D map;
        varying vec2 vUv;
        void main() {
          // Crop upper-right putti cluster from the painting and feather softly into clouds
          vec2 pUv = vec2(mix(0.45, 0.96, vUv.x), mix(0.55, 0.98, vUv.y));
          vec3 col = texture2D(map, pUv).rgb;
          float r = length((vUv - 0.5) * vec2(2.0, 2.0));
          float alpha = (1.0 - smoothstep(0.45, 0.96, r)) * 0.62;
          // Lift warmth slightly to harmonize with morning dawn clouds
          col = mix(col, col * vec3(1.05, 0.99, 0.93), 0.35);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    puttiVeil = new T.Mesh(veilGeo, veilMat);
    puttiVeil.position.set(4.8, 5.6, -9.8);
    puttiVeil.rotation.y = -0.32;
    root.add(puttiVeil);
  }

  return {
    root,
    update(t) {
      for (const g of gulls) {
        const a = g.phase + t * g.speed;
        const x = g.centerX + Math.cos(a) * g.radius;
        const z = g.centerZ + Math.sin(a) * g.radius;
        const y = g.height + Math.sin(t * 0.7 + g.phase) * 0.45;
        g.group.position.set(x, y, z);
        g.group.rotation.y = -a;
        g.group.rotation.z = 0.22;
        const flap = Math.sin(t * g.flapFreq + g.phase) * 0.42 + 0.08;
        g.wingL.rotation.z = flap;
        g.wingR.rotation.z = -flap;
      }
      for (const p of petals) {
        const a = p.ang + t * p.angSpeed;
        const r = p.baseR + Math.sin(t * 0.5 + p.phase) * 0.45;
        const y = ((p.y0 - t * p.fallSpeed) % 6.2 + 6.2) % 6.2 + 0.12;
        p.mesh.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        p.mesh.rotation.set(t * p.spinX + p.phase, a, Math.sin(t * p.spinZ + p.phase) * 0.9);
      }
      if (puttiVeil) {
        puttiVeil.position.y = 5.6 + Math.sin(t * 0.35) * 0.16;
      }
    }
  };
}

// Procedural Web Audio Aegean ocean surf & gentle coastal breeze (zero audio files needed)
export function createSeaAudio() {
  let ctx = null;
  let master = null;
  let playing = false;

  function setup() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);

    // 4-second looping pink-filtered noise buffer for surf swells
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
        data[i] = (b0 + b1 + b2 + w * 0.012) * 0.45;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    lp.Q.value = 0.7;

    // Slow LFO modulating surf wash cutoff & amplitude
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 210;
    lfo.connect(lfoDepth);
    lfoDepth.connect(lp.frequency);

    src.connect(lp);
    lp.connect(master);
    src.start();
    lfo.start();
    return true;
  }

  return {
    get playing() { return playing; },
    toggle() {
      if (!ctx && !setup()) return false;
      if (ctx.state === 'suspended') ctx.resume();
      playing = !playing;
      master.gain.setTargetAtTime(playing ? 0.24 : 0.0, ctx.currentTime, 0.45);
      return playing;
    }
  };
}
