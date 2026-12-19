// Solo 360° Seascape Assembler (Helium Edition)
// Uses real PMREM environment map baked from sky-360.jpg, solid double-walled scallop shell,
// stratified cliffs & painterly cypresses, clean frontal-projected Venus + true 3D wavy auburn hair!
import * as T from 'three';
import { decodeBase64, makeSky, bakeEnvironment, textureFromImage, SUN_DIR, PI, TAU, vec, makeRng } from './art.js';
import { makeSea } from './sea.js';
import { makeScallopShell, makeCoastWorld } from './coast.js';
import { makeAirLife } from './air.js';

const PAINT_W = 1000;
const PAINT_H = (5670 / 4014) * PAINT_W;

// Sculpted flowing wavy Titian-chestnut 3D hair veil for solo Venus (keeps back & profile silky!)
function buildSoloHair() {
  const rng = makeRng(18799);
  const g = new T.Group();
  const matColors = [0x522a16, 0x6e3a1e, 0x874c28, 0x9b5d33].map(c =>
    new T.MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.14, side: T.DoubleSide })
  );
  // Cranial cap snugly framing actual venus.bin head center (0.11, 2.94, 0.03)
  const cap = new T.Mesh(new T.SphereGeometry(0.168, 22, 16, 0, TAU, 0, PI * 0.60), matColors[1]);
  cap.scale.set(0.95, 1.05, 1.12);
  cap.position.set(0.11, 2.95, 0.02);
  cap.rotation.set(-0.26, 0.36, -0.22);
  g.add(cap);

  // Sweeping parted front locks framing forehead & temples so front view is lush, never bald
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const fPts = [
        vec(0.11 + s * 0.015, 3.09 - k * 0.012, 0.14 - k * 0.01),
        vec(0.11 + s * (0.09 + k * 0.018), 3.00 - k * 0.02, 0.15 - k * 0.025),
        vec(0.11 + s * (0.14 + k * 0.014), 2.86 - k * 0.02, 0.04 - k * 0.035),
        vec(0.08 + s * (0.11 + k * 0.01), 2.70, -0.07 - k * 0.02)
      ];
      const fc = new T.CatmullRomCurve3(fPts);
      g.add(new T.Mesh(new T.TubeGeometry(fc, 12, 0.024, 5, false), matColors[(k + 1) % matColors.length]));
    }
  }

  // 32 lush cascading wavy locks flowing down Venus's left/back side to mid-thigh
  for (let i = 0; i < 32; i++) {
    const t = i / 31;
    const ox = 0.02 + (t - 0.5) * 0.25 - Math.pow(t, 1.2) * 0.06;
    const oz = -0.05 - Math.sin(t * PI) * 0.08;
    const len = 1.08 + rng() * 0.58;
    const amp = 0.028 + rng() * 0.032;
    const ph = rng() * TAU;
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12;
      const spreadX = -0.26 * Math.pow(u, 1.15) * (0.4 + 0.6 * (1 - t));
      const swingZ = -0.17 * Math.sin(u * PI * 0.85) + 0.04 * Math.cos(u * 9 + ph);
      pts.push(vec(
        0.10 + ox + spreadX + Math.sin(u * 11 + ph) * amp,
        2.91 - u * len,
        oz + swingZ
      ));
    }
    const curve = new T.CatmullRomCurve3(pts);
    const geo = new T.TubeGeometry(curve, 20, 0.026 + rng() * 0.015, 6, false);
    const gp = geo.attributes.position;
    for (let vi = 0; vi < gp.count; vi++) {
      const u = Math.floor(vi / 7) / 20;
      const c = curve.getPoint(Math.min(1, u));
      const tap = 1.0 - Math.pow(u, 1.65) * 0.78;
      gp.setXYZ(vi, c.x + (gp.getX(vi) - c.x) * tap, c.y + (gp.getY(vi) - c.y) * tap, c.z + (gp.getZ(vi) - c.z) * tap);
    }
    geo.computeVertexNormals();
    g.add(new T.Mesh(geo, matColors[i % matColors.length]));
  }
  return g;
}

function buildSculptedVenus(photoImg) {
  const raw = decodeBase64('figure');
  const hdr = new Uint32Array(raw.buffer, raw.byteOffset, 2);
  const vCount = hdr[0], tCount = hdr[1];
  const qPos = new Int16Array(raw.buffer, raw.byteOffset + 8, vCount * 3);
  const idx = new Uint32Array(raw.buffer, raw.byteOffset + 8 + vCount * 6, tCount * 3);

  const scale = 2.96 / (1132 - 350);
  const pos = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  for (let i = 0; i < vCount; i++) {
    const px = qPos[i * 3] / 32 + 445;
    const py = qPos[i * 3 + 1] / 32 + 740;
    const pz = qPos[i * 3 + 2] / 32;
    pos[i * 3] = (px - 446) * scale;
    pos[i * 3 + 1] = (1132 - py) * scale + 0.24;
    pos[i * 3 + 2] = pz * scale;
    uvs[i * 2] = px / PAINT_W;
    uvs[i * 2 + 1] = 1 - py / PAINT_H;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  geo.computeVertexNormals();

  // Smooth alabaster-peach sculptural back/side tone matched cleanly to Bouguereau's luminous torso
  const mat = new T.ShaderMaterial({
    uniforms: {
      photo: { value: textureFromImage(photoImg, { aniso: 8 }) },
      uSunDir: { value: SUN_DIR.clone() }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec3 vLocal;
      void main() {
        vUv = uv;
        vLocal = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        vWNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D photo;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec3 vLocal;
      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 L = normalize(uSunDir);
        vec3 F = normalize(vec3(0.45, 0.55, 0.72));

        vec3 rawPaint = texture2D(photo, clamp(vUv, 0.002, 0.998)).rgb;
        // Clamp very dark background bleed along contour edges toward warm alabaster flesh
        float luma = dot(rawPaint, vec3(0.299, 0.587, 0.114));
        vec3 fleshBase = vec3(0.95, 0.85, 0.78);
        vec3 shadowTint = vec3(0.76, 0.57, 0.53);

        // Smooth classical subsurface lighting on sides & back (zero harsh blotches!)
        float ndl = dot(N, L);
        float ndf = dot(N, F);
        float wrapL = clamp((ndl + 0.58) / 1.58, 0.0, 1.0);
        float wrapF = clamp((ndf + 0.50) / 1.50, 0.0, 1.0);
        float sss = pow(clamp(1.0 - abs(ndl), 0.0, 1.0), 2.2) * 0.15;
        float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2) * 0.24;
        float spec = pow(max(0.0, dot(N, normalize(L + V))), 32.0) * 0.12;

        vec3 sculpt = mix(shadowTint, fleshBase, clamp(0.35 + wrapL * 0.45 + wrapF * 0.34, 0.0, 1.0));
        sculpt = sculpt * (0.48 + wrapL * 0.40 + wrapF * 0.28 + (N.y * 0.5 + 0.5) * 0.16)
               + vec3(0.98, 0.56, 0.44) * sss
               + vec3(0.28, 0.50, 0.50) * max(0.0, -N.y) * 0.12
               + vec3(1.0, 0.93, 0.84) * (rim + spec);

        // Smooth classical alabaster-peach front & back blend (eliminates UV speckle noise!)
        float frontW = smoothstep(0.32, 0.82, N.z) * smoothstep(-0.04, 0.12, vLocal.z + 0.05);
        float cleanPaint = smoothstep(0.32, 0.58, luma) * smoothstep(0.0, 0.3, frontW);
        // Gently soften painting value toward luminous warm alabaster marble
        vec3 paintSoft = mix(sculpt, rawPaint * (0.98 + 0.08 * wrapL), 0.62);
        paintSoft += vec3(1.0, 0.94, 0.86) * rim * 0.32;
        gl_FragColor = vec4(mix(sculpt, paintSoft, frontW * cleanPaint * 0.88), 1.0);
      }
    `
  });

  const grp = new T.Group();
  const body = new T.Mesh(geo, mat);
  body.renderOrder = 2;
  grp.add(body, buildSoloHair());
  return grp;
}

export function createSoloWorld(renderer, { skyImg, photoImg }) {
  const scene = new T.Scene();
  scene.environment = bakeEnvironment(renderer, skyImg);

  scene.add(new T.HemisphereLight(0xd4dff2, 0x43686c, 0.85));
  const sun = new T.DirectionalLight(0xfff0d4, 1.55);
  sun.position.copy(SUN_DIR).multiplyScalar(55);
  scene.add(sun);
  const fill = new T.DirectionalLight(0xe5d6ea, 0.52);
  fill.position.set(20, 12, 26);
  scene.add(fill);

  const sky = makeSky(skyImg);
  scene.add(sky.mesh);

  const sea = makeSea(renderer);
  scene.add(sea.mesh);

  const shell = makeScallopShell();
  scene.add(shell);

  const coast = makeCoastWorld(photoImg);
  scene.add(coast.root);

  const air = makeAirLife(photoImg, { showSkyPutti: true });
  scene.add(air.root);

  const venus = buildSculptedVenus(photoImg);
  scene.add(venus);

  return {
    scene,
    sea,
    update(t, camera, mirrorEnabled) {
      sea.uniforms.uTime.value = t;
      coast.update(t);
      air.update(t);
      const bob = Math.sin(t * 1.08) * 0.028;
      const sway = Math.sin(t * 0.72) * 0.011;
      shell.position.y = 0.03 + bob;
      shell.rotation.z = sway;
      venus.position.y = bob;
      venus.rotation.z = sway * 0.55;
      sea.renderMirror(scene, camera, mirrorEnabled);
    }
  };
}
