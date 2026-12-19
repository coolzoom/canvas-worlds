// Bespoke per-painting 3D scenes built to Birth-of-Venus museum fidelity!
// Currently covers Batch 1 flagship works:
//   01: Dürer — Adam and Eve (1507)
//   10: Botticelli — The Birth of Venus (c.1485)
//   12: Ingres — The Source (1856)
//   14: Michelangelo — The Creation of Adam (c.1511)
//   20: Ingres — The Turkish Bath (1862)
import * as T from 'three';

const PI = Math.PI, TAU = PI * 2;
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const mat = (color, opts = {}) => new T.MeshStandardMaterial({ color, roughness: 0.72, ...opts });
const addM = (parent, geo, m, x = 0, y = 0, z = 0) => {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
};

function makeRng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296);
}

// Painterly foliage sprig card for realistic Renaissance laurel/ivy/apple leaves
function leafCardTex(c1, c2, seed = 101) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const rng = makeRng(seed);
  g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    const a = rng() * TAU, rad = Math.pow(rng(), 0.75) * 88;
    const x = 128 + Math.cos(a) * rad, y = 128 + Math.sin(a) * rad;
    g.save();
    g.translate(x, y); g.rotate(rng() * TAU);
    g.fillStyle = rng() > 0.42 ? c1 : c2;
    g.beginPath();
    g.moveTo(0, -18); g.quadraticCurveTo(14, 0, 0, 20); g.quadraticCurveTo(-14, 0, 0, -18);
    g.fill();
    g.strokeStyle = 'rgba(220, 220, 175, 0.22)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -15); g.lineTo(0, 16); g.stroke();
    g.restore();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Hand-painted sandy pebble soil texture for Dürer's Adam and Eve
function pebbleSoilTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const rng = makeRng(1507);
  g.fillStyle = '#735c45';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = rng() > 0.5 ? `rgba(148,122,92,${0.18 + rng() * 0.25})` : `rgba(48,36,24,${0.18 + rng() * 0.26})`;
    g.beginPath(); g.ellipse(rng() * 512, rng() * 512, 10 + rng() * 34, 6 + rng() * 18, rng() * PI, 0, TAU); g.fill();
  }
  for (let i = 0; i < 160; i++) {
    g.fillStyle = rng() > 0.45 ? '#9d8974' : '#504237';
    g.beginPath(); g.ellipse(rng() * 512, rng() * 512, 3 + rng() * 9, 2 + rng() * 6, rng() * PI, 0, TAU); g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

// Painted Latin cartellino plaque hanging from Eve's apple branch (Dürer 1507)
function durerPlaqueTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = '#cbb38a'; g.fillRect(0, 0, 256, 192);
  g.strokeStyle = '#5a432a'; g.lineWidth = 8; g.strokeRect(8, 8, 240, 176);
  g.fillStyle = '#332418'; g.font = 'italic 21px Georgia, serif';
  g.fillText('Albertus Durer', 48, 66);
  g.fillText('almanus faciebat', 38, 102);
  g.fillText('post virginis partum', 26, 136);
  g.font = 'bold 20px Georgia, serif'; g.fillText('1507', 102, 168);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Ottoman blue-and-red kilim rug canvas texture (Ingres 1862 Turkish Bath)
function ottomanRugTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#7e2b27'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#c8a363'; g.lineWidth = 14; g.strokeRect(20, 20, 472, 472);
  g.strokeStyle = '#29485e'; g.lineWidth = 10; g.strokeRect(42, 42, 428, 428);
  for (let y = 84; y < 440; y += 72) {
    for (let x = 84; x < 440; x += 72) {
      g.fillStyle = '#29485e';
      g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 24, y); g.lineTo(x, y + 24); g.lineTo(x - 24, y); g.closePath(); g.fill();
      g.fillStyle = '#d3b270';
      g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill();
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Seamless cylindrical/spherical backdrop dome helper using AI painted texture
// ---------------------------------------------------------------------------
function makeBackdropDome(backdropImg, { tint = 0xffffff, mirrorWrap = true, yScale = 0.85, floorHex = '#38342e', isSphere = false } = {}) {
  const tex = new T.Texture(backdropImg);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = mirrorWrap ? T.MirroredRepeatWrapping : T.RepeatWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const matDome = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { uMap: { value: tex }, uTint: { value: new T.Color(tint) }, uFloor: { value: new T.Color(floorHex) }, uYScale: { value: yScale } },
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uTint, uFloor;
      uniform float uYScale;
      varying vec3 vDir;
      const float PI = 3.14159265359;
      void main() {
        vec3 d = normalize(vDir);
        float az = atan(d.x, -d.z);
        float u = (az / (2.0 * PI)) * 2.0 + 0.5;
        float v = clamp(0.24 + (d.y / uYScale) * 0.72, 0.02, 0.98);
        vec3 col = texture2D(uMap, vec2(u, v)).rgb * uTint;
        col = mix(uFloor, col, smoothstep(-0.08, 0.04, d.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new T.Mesh(isSphere ? new T.SphereGeometry(90, 56, 36) : new T.SphereGeometry(75, 56, 32), matDome);
  mesh.renderOrder = -100;
  return mesh;
}

// ---------------------------------------------------------------------------
// 01: Dürer — Adam and Eve (1507, Prado Diptych)
// Matte velvety black void backdrop, warm rocky pebble soil floor (NO white disc!),
// gnarled apple tree trunk on right, coiled golden-brown serpent, hanging Latin plaque,
// lush crisp green apple sprigs, museum spotlighting!
// ---------------------------------------------------------------------------
export function buildDurer01(scene, stage, actors) {
  scene.background = new T.Color(0x0b0908);
  scene.fog = new T.Fog(0x0b0908, 12, 42);
  scene.children.filter(c => c.isLight).forEach(l => scene.remove(l));

  // Velvety dark diptych museum backdrop & crisp Northern Renaissance warm key light
  scene.add(new T.HemisphereLight(0xc2aa90, 0x261d15, 0.58));
  const key = new T.DirectionalLight(0xffebd0, 2.35);
  key.position.set(-4.5, 6.2, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.018;
  scene.add(key);
  const rim = new T.DirectionalLight(0x9a836d, 0.62);
  rim.position.set(3.5, 3.0, -5.0);
  scene.add(rim);

  // Subtle dark matte museum backdrop curtain far behind
  const voidMat = new T.MeshBasicMaterial({ color: 0x0b0908, side: T.BackSide });
  addM(scene, new T.SphereGeometry(32, 32, 20), voidMat);

  // Natural sandy-pebble soil floor (matches Prado diptych base!)
  const soilMat = mat(0xffffff, { map: pebbleSoilTex(), roughness: 0.94 });
  const ground = addM(stage, new T.CircleGeometry(14, 48), soilMat, 0, 0.25, 0);
  ground.rotation.x = -PI / 2;
  ground.receiveShadow = true;

  // Scattered rounded river pebbles matching Dürer's foreground stones
  const rng = makeRng(15071);
  const pebMatA = mat(0x9a8268, { roughness: 0.88 });
  const pebMatB = mat(0x4a3b2f, { roughness: 0.92 });
  for (let i = 0; i < 42; i++) {
    const p = addM(stage, new T.SphereGeometry(0.05 + rng() * 0.09, 10, 7), i % 2 ? pebMatA : pebMatB, (rng() - 0.5) * 4.4, 0.26, (rng() - 0.5) * 2.8);
    p.scale.set(1.2 + rng() * 0.5, 0.42, 0.9 + rng() * 0.5);
    p.rotation.y = rng() * TAU;
  }

  // Gnarled oak/apple tree trunk standing RIGHT of Eve (matching actual painting!)
  const barkMat = mat(0x523420, { roughness: 0.92 });
  const trunkCurve = new T.CatmullRomCurve3([vec(1.85, 0.20, -0.25), vec(1.78, 1.35, -0.18), vec(1.94, 2.55, -0.32), vec(2.12, 3.65, -0.24)]);
  addM(stage, new T.TubeGeometry(trunkCurve, 22, 0.19, 10, false), barkMat);
  // Exposed gnarled roots gripping sandy soil
  for (const [dx, dz] of [[-0.65, 0.35], [0.55, 0.42], [-0.42, -0.45]]) {
    const rc = new T.CatmullRomCurve3([vec(1.85, 0.55, -0.22), vec(1.85 + dx * 0.55, 0.34, -0.22 + dz * 0.5), vec(1.85 + dx, 0.24, -0.22 + dz)]);
    addM(stage, new T.TubeGeometry(rc, 10, 0.068, 7, false), barkMat);
  }
  // Sweeping left apple branch extending behind/across Eve's waist & holding plaque + apple
  const bCurve = new T.CatmullRomCurve3([vec(1.82, 1.48, -0.18), vec(1.15, 1.42, -0.02), vec(0.32, 1.62, 0.12), vec(-0.08, 1.45, 0.22)]);
  addM(stage, new T.TubeGeometry(bCurve, 18, 0.036, 7, false), barkMat);
  const topBranch = new T.CatmullRomCurve3([vec(1.92, 2.48, -0.28), vec(1.38, 2.86, -0.05), vec(0.88, 3.10, 0.08)]);
  addM(stage, new T.TubeGeometry(topBranch, 12, 0.048, 7, false), barkMat);

  // Coiled golden-olive speckled serpent wrapping down around the upper trunk toward Eve's apple!
  const serpMat = mat(0x9a8244, { roughness: 0.46, metalness: 0.08 });
  const serpPts = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const a = t * TAU * 1.65;
    serpPts.push(vec(1.82 + Math.cos(a) * 0.24, 2.68 - t * 0.96, -0.20 + Math.sin(a) * 0.24));
  }
  addM(stage, new T.TubeGeometry(new T.CatmullRomCurve3(serpPts), 42, 0.048, 8, false), serpMat);

  // Hanging Latin Cartellino plaque suspended from Eve's left branch
  const plaque = addM(stage, new T.PlaneGeometry(0.42, 0.31), mat(0xffffff, { map: durerPlaqueTex(), roughness: 0.80, side: T.DoubleSide }), 0.22, 1.38, 0.22);
  plaque.rotation.y = 0.08;
  addM(stage, new T.CylinderGeometry(0.008, 0.008, 0.14, 5), mat(0x8a704c), 0.22, 1.56, 0.22);

  // Crisp botanical apple sprigs & shiny red-gold apples
  const leafTex = leafCardTex('#3e6430', '#638840', 1507);
  const leafMat = mat(0xffffff, { map: leafTex, alphaTest: 0.28, side: T.DoubleSide, roughness: 0.72 });
  const appleMat = mat(0xc44834, { roughness: 0.34 });
  for (const [lx, ly, lz, sc] of [[1.38, 2.86, 0.02, 0.72], [0.95, 3.04, 0.14, 0.65], [1.62, 2.15, 0.08, 0.56], [0.46, 1.60, 0.18, 0.44]]) {
    const lf = addM(stage, new T.PlaneGeometry(sc, sc), leafMat, lx, ly, lz);
    lf.rotation.z = rng() * 0.8 - 0.4;
  }
  addM(stage, new T.SphereGeometry(0.075, 16, 12), appleMat, 1.44, 1.98, 0.12);
  addM(stage, new T.SphereGeometry(0.070, 16, 12), appleMat, -0.34, 1.46, 0.20);
  // Subtle warm vertical center seam echo of the Prado diptych
  return { floorY: 0.25, suppressPedestal: true, suppressGenericGarden: true, suppressBackdrop: true, suppressEmblem: true, centerZ: -0.1 };
}

// ---------------------------------------------------------------------------
// 10: Botticelli — The Birth of Venus (c.1485, Uffizi)
// Cool pale powder-blue tempera morning sky, tranquil pale mint-aqua sea,
// golden-cream scalloped shell, right-shore dark green orange-laurel grove,
// drifting pale pink roses, soft even diffused Florentine daylight!
// ---------------------------------------------------------------------------
export function buildBotticelli10(scene, stage, actors, backdropImg, makeScallopFn) {
  scene.fog = new T.Fog(0xdce6df, 18, 72);
  scene.children.filter(c => c.isLight).forEach(l => scene.remove(l));

  // Cool pale Florentine morning light (NO blazing orange sunset!)
  scene.add(new T.HemisphereLight(0xdce8ee, 0x7e9e92, 1.15));
  const key = new T.DirectionalLight(0xfff8ea, 1.72);
  key.position.set(-6, 9, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.017;
  scene.add(key);

  if (backdropImg) {
    // Flip Y=0 bottom sea -> Y=1 powder blue sky smoothly right at horizon d.y = 0
    const bTex = new T.Texture(backdropImg);
    bTex.colorSpace = T.SRGBColorSpace;
    bTex.wrapS = T.MirroredRepeatWrapping;
    bTex.wrapT = T.ClampToEdgeWrapping;
    bTex.needsUpdate = true;
    const skyDome = addM(scene, new T.SphereGeometry(90, 56, 36), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      uniforms: { uMap: { value: bTex } },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D uMap; varying vec3 vDir; const float PI = 3.14159265359;
        void main() {
          vec3 d = normalize(vDir);
          float u = (atan(d.x, -d.z) / (2.0 * PI)) * 2.0 + 0.5;
          float v = clamp(0.22 + d.y * 1.15, 0.22, 0.98);
          vec3 col = texture2D(uMap, vec2(u, v)).rgb;
          col = mix(vec3(0.74, 0.85, 0.80), col, smoothstep(-0.04, 0.06, d.y));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    }));
    skyDome.renderOrder = -100;
  } else {
    scene.background = new T.Color(0xb8cbd4);
  }

  // Calm Botticelli pale mint-aqua sea with stylized golden-white V ripple chevrons
  const seaMat = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vW; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vW;
      void main() {
        float d = length(vW.xz);
        vec3 nearCol = vec3(0.46, 0.62, 0.56);
        vec3 farCol  = vec3(0.76, 0.85, 0.80);
        vec3 col = mix(nearCol, farCol, smoothstep(2.0, 26.0, d));
        float wave = sin(vW.x * 2.4 + sin(vW.z * 3.1 + uTime * 1.1) * 1.2) * cos(vW.z * 4.5 - uTime * 0.8);
        float chev = smoothstep(0.68, 0.92, wave) * (1.0 - smoothstep(4.0, 30.0, d));
        col = mix(col, vec3(0.95, 0.94, 0.86), chev * 0.42);
        col = mix(col, vec3(0.84, 0.88, 0.84), smoothstep(32.0, 68.0, d));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const seaPlane = addM(scene, new T.PlaneGeometry(180, 180, 1, 1), seaMat, 0, 0.0, 0);
  seaPlane.rotation.x = -PI / 2;

  // Classic warm golden-cream scalloped shell centered under Venus
  const shell = makeScallopFn();
  shell.scale.set(1.24, 1.05, 1.22);
  scene.add(shell);

  // Dark olive-green Florentine shoreline promontory shifted right so Venus's shell floats cleanly off the water!
  const shoreMat = mat(0x3a492e, { roughness: 0.92 });
  const shore = addM(stage, new T.CylinderGeometry(2.8, 3.8, 0.38, 24), shoreMat, 5.1, 0.04, -0.85);
  shore.scale.set(1.0, 1.0, 2.0);
  const trunkMat = mat(0x4b3b28, { roughness: 0.92 });
  const laurelTex = leafCardTex('#2d3e24', '#4d6034', 1485);
  const laurelMat = mat(0xffffff, { map: laurelTex, alphaTest: 0.25, side: T.DoubleSide, roughness: 0.82 });
  const rng = makeRng(14850);
  for (let i = 0; i < 8; i++) {
    const tx = 2.6 + (i % 4) * 0.72 + (rng() - 0.5) * 0.35;
    const tz = -1.6 + Math.floor(i / 4) * 1.4 + (rng() - 0.5) * 0.4;
    const th = 3.6 + rng() * 1.6;
    addM(stage, new T.CylinderGeometry(0.055, 0.09, th, 8), trunkMat, tx, th * 0.5, tz);
    for (let k = 0; k < 4; k++) {
      const card = addM(stage, new T.PlaneGeometry(1.9, 1.6), laurelMat, tx + (rng() - 0.5) * 0.5, th * 0.85 + k * 0.25, tz + (rng() - 0.5) * 0.5);
      card.rotation.y = (k * PI) / 4;
    }
  }
  // Drifting pale pink Botticelli roses
  const roseMat = mat(0xebb8bc, { side: T.DoubleSide, roughness: 0.55 });
  const roses = [];
  for (let i = 0; i < 24; i++) {
    const r = addM(stage, new T.CircleGeometry(0.065, 8), roseMat, -2.8 + rng() * 3.8, 0.8 + rng() * 2.6, -0.5 + (rng() - 0.5) * 1.8);
    r.rotation.set(rng() * PI, rng() * PI, 0);
    roses.push({ r, y0: r.position.y, ph: rng() * TAU });
  }

  return {
    floorY: 0.22, suppressPedestal: true, suppressGenericSea: true, suppressBackdrop: true,
    update(t) {
      seaMat.uniforms.uTime.value = t;
      for (const ro of roses) ro.r.position.y = ro.y0 + Math.sin(t * 0.8 + ro.ph) * 0.12;
    }
  };
}

// ---------------------------------------------------------------------------
// 12: Ingres — The Source (1856, Musée d'Orsay)
// Intimate mossy olive-ochre limestone rock cleft/grotto, arching dark green ivy overhead,
// shallow glassy spring pool at her feet with river stones & tiny yellow iris!
// ---------------------------------------------------------------------------
export function buildIngres12(scene, stage, actors, backdropImg) {
  scene.background = new T.Color(0x473f31);
  scene.fog = new T.Fog(0x524938, 8, 28);
  scene.children.filter(c => c.isLight).forEach(l => scene.remove(l));

  // Soft diffused museum studio light filtering down into mossy limestone niche
  scene.add(new T.HemisphereLight(0xebe3cc, 0x4b4232, 0.92));
  const key = new T.DirectionalLight(0xfff1d6, 2.05);
  key.position.set(-2.5, 5.2, 5.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.015;
  scene.add(key);

  if (backdropImg) {
    scene.add(makeBackdropDome(backdropImg, { tint: 0xeae4d6, floorHex: '#3f382b', yScale: 0.9 }));
  }

  // Sculpted curved mossy limestone grotto niche hugging close behind her
  const rockTex = backdropImg ? (() => { const t = new T.Texture(backdropImg); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; })() : null;
  const rockMat = mat(rockTex ? 0xe6decb : 0x5d523e, { map: rockTex, roughness: 0.92, side: T.DoubleSide });
  const nicheGeo = new T.CylinderGeometry(3.1, 3.3, 5.2, 32, 10, true, PI * 0.15, PI * 1.70);
  const np = nicheGeo.attributes.position;
  for (let i = 0; i < np.count; i++) {
    const x = np.getX(i), y = np.getY(i), z = np.getZ(i);
    const n = 1 + 0.09 * Math.sin(x * 2.1 + y * 1.6) * Math.cos(z * 1.9);
    np.setXYZ(i, x * n, y, z * n);
  }
  nicheGeo.computeVertexNormals();
  addM(stage, nicheGeo, rockMat, 0, 2.45, -0.35);

  // Arching lush dark-green ivy vines framing her shoulders & head (signature detail of La Source!)
  const ivyTex = leafCardTex('#2a3b20', '#486030', 1856);
  const ivyMat = mat(0xffffff, { map: ivyTex, alphaTest: 0.25, side: T.DoubleSide, roughness: 0.80 });
  const rng = makeRng(18562);
  for (let i = 0; i < 16; i++) {
    const a = -1.25 + (i / 15) * 2.50;
    const x = Math.sin(a) * 1.45;
    const y = 2.68 + Math.cos(a) * 0.42 + (rng() - 0.5) * 0.35;
    const z = -0.82 - (1 - Math.abs(Math.sin(a))) * 0.4;
    const card = addM(stage, new T.PlaneGeometry(0.95, 0.95), ivyMat, x, y, z);
    card.rotation.z = rng() * PI;
  }

  // Shallow clear spring pool with dark pebbles & white splash ring at her feet
  const poolMat = mat(0x283630, { roughness: 0.12, metalness: 0.22 });
  const pool = addM(stage, new T.CircleGeometry(5.5, 42), poolMat, 0, 0.23, 0);
  pool.rotation.x = -PI / 2;
  pool.receiveShadow = true;

  // River rocks & delicate yellow iris clump on bottom-left (exact painting motif!)
  const stMat = mat(0x524838, { roughness: 0.90 });
  for (let i = 0; i < 12; i++) {
    const s = addM(stage, new T.SphereGeometry(0.11 + rng() * 0.14, 10, 7), stMat, -1.15 + rng() * 2.4, 0.24, -0.55 + rng() * 1.4);
    s.scale.set(1.2, 0.45, 0.9);
  }
  const bladeMat = mat(0x3a6452, { side: T.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const b = addM(stage, new T.PlaneGeometry(0.055, 0.62), bladeMat, -0.88 + i * 0.06, 0.52, -0.18);
    b.rotation.z = (i - 2) * 0.14;
  }
  addM(stage, new T.SphereGeometry(0.045, 8, 6), mat(0xdcc268), -0.82, 0.84, -0.16);

  return { floorY: 0.25, suppressPedestal: true, suppressGenericGarden: true, suppressBackdrop: true };
}

// ---------------------------------------------------------------------------
// 14: Michelangelo — The Creation of Adam (c.1511, Sistine Chapel Fresco)
// Aged cream plaster fresco sky, sweeping mossy green-ochre hillside meeting blue-grey ridge,
// massive billowing crimson-terracotta mantle enveloping God & angels, trailing sage-green ribbon!
// ---------------------------------------------------------------------------
export function buildMichelangelo14(scene, stage, actors, backdropImg) {
  scene.background = new T.Color(0xcbc4b0);
  scene.fog = new T.Fog(0xd5ceb9, 14, 58);
  scene.children.filter(c => c.isLight).forEach(l => scene.remove(l));

  scene.add(new T.HemisphereLight(0xf2ebd8, 0x8e7c64, 1.15));
  const key = new T.DirectionalLight(0xfff1dc, 1.85);
  key.position.set(-4, 7, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.017;
  scene.add(key);

  if (backdropImg) {
    scene.add(makeBackdropDome(backdropImg, { tint: 0xf4eee0, floorHex: '#a39972', yScale: 0.85 }));
  }

  // Sweeping left emerald-ochre rocky hillside supporting Adam + blue-grey mountain ridge
  const hillMat = mat(0x5d6e44, { roughness: 0.90 });
  const earthMat = mat(0x6d563c, { roughness: 0.92 });
  const ridgeMat = mat(0x6a8094, { roughness: 0.95 });
  const hillGeo = new T.SphereGeometry(2.6, 32, 18);
  const hp = hillGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    hp.setXYZ(i, x * 1.15 - 1.75, Math.min(0.68, y * 0.44 - x * 0.14) - 0.18, z * 0.65 - 0.35);
  }
  hillGeo.computeVertexNormals();
  addM(stage, hillGeo, hillMat);
  const crag = addM(stage, new T.SphereGeometry(1.5, 22, 14), earthMat, -2.0, -0.18, -0.25);
  crag.scale.set(1.4, 0.55, 0.8);
  const ridge = addM(stage, new T.SphereGeometry(2.4, 24, 14), ridgeMat, -2.6, 0.25, -2.8);
  ridge.scale.set(1.8, 0.65, 0.45);

  // Smooth billowing crimson-terracotta fresco mantle tucked cleanly BEHIND God & angels!
  const mantleMat = mat(0x8c3b36, { roughness: 0.82, side: T.DoubleSide });
  const mantleGeo = new T.SphereGeometry(2.05, 42, 28, 0, PI * 1.15, 0.38, PI * 0.65);
  const mp = mantleGeo.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i);
    const fold = 1 + 0.045 * Math.sin(x * 2.6 + y * 2.1);
    mp.setXYZ(i, x * 1.48 * fold, y * 0.92 * fold, z * 0.56 * fold);
  }
  mantleGeo.computeVertexNormals();
  const mantle = addM(stage, mantleGeo, mantleMat, 1.55, 1.38, -1.18);
  mantle.rotation.set(0.12, PI * 0.56, -0.08);

  // Soft tapering sage-green fresco silk scarf trailing beneath God's angels
  const scarfCurve = new T.CatmullRomCurve3([vec(0.75, 0.48, -0.55), vec(1.75, 0.20, -0.45), vec(2.68, 0.08, -0.60), vec(3.45, -0.08, -0.70)]);
  const scarfGeo = new T.TubeGeometry(scarfCurve, 28, 0.14, 8, false);
  const sp = scarfGeo.attributes.position;
  for (let i = 0; i <= 28; i++) {
    const t = i / 28, c = scarfCurve.getPointAt(t), tap = Math.sin(t * PI) * 0.85 + 0.22;
    for (let j = 0; j <= 8; j++) {
      const k = i * 9 + j;
      sp.setXYZ(k, c.x + (sp.getX(k) - c.x) * tap, c.y + (sp.getY(k) - c.y) * tap * 0.48, c.z + (sp.getZ(k) - c.z) * tap);
    }
  }
  scarfGeo.computeVertexNormals();
  addM(stage, scarfGeo, mat(0x4c7e6a, { roughness: 0.74 }));

  return { floorY: 0.26, suppressPedestal: true, suppressGenericGarden: true, suppressBackdrop: true };
}

// ---------------------------------------------------------------------------
// 20: Ingres — The Turkish Bath (1862, Louvre Tondo)
// Intimate enclosed circular domed Ottoman hammam interior with aged plaster walls,
// blue-vase niche & warm backlit arched doorway, crimson velvet divans, Persian kilim rugs,
// blue patterned cushions, low mother-of-pearl tea table with porcelain cups & incense!
// ---------------------------------------------------------------------------
export function buildHammam20(scene, stage, actors, backdropImg) {
  scene.background = new T.Color(0x3a3b39);
  scene.fog = new T.Fog(0x4c4842, 9, 28);
  scene.children.filter(c => c.isLight).forEach(l => scene.remove(l));

  // Warm steam-diffused Ottoman interior lighting
  scene.add(new T.HemisphereLight(0xeadfce, 0x624d3d, 0.88));
  const key = new T.DirectionalLight(0xffe7c6, 1.85);
  key.position.set(-4.2, 6.4, 4.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.017;
  scene.add(key);

  // Rotate cylinder seam straight behind viewer (+Z) so mural niche & doorway frame bathers seamlessly!
  const wallTex = backdropImg ? (() => { const t = new T.Texture(backdropImg); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.MirroredRepeatWrapping; t.repeat.set(1, 1); t.needsUpdate = true; return t; })() : null;
  const wallMat = mat(wallTex ? 0xece5da : 0x5c5b55, { map: wallTex, roughness: 0.90, side: T.BackSide });
  const roomWall = addM(scene, new T.CylinderGeometry(8.8, 8.8, 6.2, 48, 1, true), wallMat, 0, 3.0, -0.5);
  roomWall.rotation.y = 0; // seam sits at +Z (behind viewer), smooth vase niche + glowing doorway centered at -Z!
  const dome = addM(scene, new T.SphereGeometry(8.9, 40, 20, 0, TAU, 0, PI * 0.5), mat(0x454642, { roughness: 0.94, side: T.BackSide }), 0, 5.8, -0.5);
  dome.scale.y = 0.45;
  // Soft glowing skylight oculus overhead
  addM(scene, new T.CircleGeometry(1.15, 24), new T.MeshBasicMaterial({ color: 0xf4e4c8 }), 0, 9.7, -0.5).rotation.x = PI / 2;

  // Cool pale marble floor + rich crimson/indigo Ottoman kilim carpets
  const floorMat = mat(0x9a958b, { roughness: 0.35, metalness: 0.08 });
  const floor = addM(stage, new T.CircleGeometry(9.2, 48), floorMat, 0, 0.24, -0.5);
  floor.rotation.x = -PI / 2;
  floor.receiveShadow = true;

  const rugMat = mat(0xffffff, { map: ottomanRugTex(), roughness: 0.92 });
  const mainRug = addM(stage, new T.PlaneGeometry(7.2, 4.6), rugMat, 0.2, 0.255, -0.2);
  mainRug.rotation.x = -PI / 2;

  // Recessed foreground crimson divan cushions + low inlaid tea table with porcelain cups
  const crimsonMat = mat(0x7e2824, { roughness: 0.85 });
  const cushBlue = mat(0x284e6e, { roughness: 0.82 });
  const brassMat = mat(0xd8b062, { roughness: 0.28, metalness: 0.65 });
  addM(stage, new T.BoxGeometry(3.8, 0.24, 1.8), crimsonMat, 1.4, 0.36, 0.8);
  const bol = addM(stage, new T.CylinderGeometry(0.22, 0.22, 1.1, 14), cushBlue, 2.9, 0.56, 0.7);
  bol.rotation.z = PI / 2;

  // Low mother-of-pearl coffee table & delicate Ottoman porcelain ewer/cups
  addM(stage, new T.BoxGeometry(0.75, 0.26, 0.55), mat(0x6e4e37, { roughness: 0.5 }), 0.2, 0.37, 1.85);
  addM(stage, new T.CylinderGeometry(0.06, 0.08, 0.22, 12), brassMat, 0.05, 0.61, 1.85);
  addM(stage, new T.CylinderGeometry(0.04, 0.03, 0.08, 10), mat(0x3a6486), 0.28, 0.54, 1.82);

  // Sunken marble bath pool edge on far left
  addM(stage, new T.BoxGeometry(2.2, 0.08, 2.4), mat(0x2b4548, { roughness: 0.16, metalness: 0.28 }), -3.2, 0.25, 0.6);

  return { floorY: 0.26, suppressPedestal: true, suppressGenericInside: true, suppressBackdrop: true };
}
