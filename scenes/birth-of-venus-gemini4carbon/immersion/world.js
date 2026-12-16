// 360° Solo Seascape World: Paphos Tholos Sanctuary, Aegean mirror sea, giant nacre scallop,
// sacred white doves, and frontal-projected sculpted Venus smoothly blending to warm oil-flesh.
import * as T from 'three';
import { unpackBytes, createSkyDome, makeTex, vec } from './art.js';
import { createOcean } from './sea.js';
import { buildGiantScallop, buildClassicalCoast } from './coast.js';
import { buildAtmosphere } from './air.js';

const PW = 1000;
const PH = (5670 / 4014) * PW;

function createSoloVenusMesh(photoImg) {
  const bytes = unpackBytes('figure');
  const hdr = new Uint32Array(bytes.buffer, bytes.byteOffset, 2);
  const nV = hdr[0], nT = hdr[1];
  const qPos = new Int16Array(bytes.buffer, bytes.byteOffset + 8, nV * 3);
  const idx = new Uint32Array(bytes.buffer, bytes.byteOffset + 8 + nV * 6, nT * 3);

  const scale = 2.96 / (1132 - 350);
  const pos = new Float32Array(nV * 3);
  const uvs = new Float32Array(nV * 2);
  for (let i = 0; i < nV; i++) {
    const px = qPos[i * 3] / 32 + 445;
    const py = qPos[i * 3 + 1] / 32 + 740;
    const pz = qPos[i * 3 + 2] / 32;
    pos[i * 3] = (px - 446) * scale;
    pos[i * 3 + 1] = (1132 - py) * scale + 0.24;
    pos[i * 3 + 2] = pz * scale;
    uvs[i * 2] = px / PW;
    uvs[i * 2 + 1] = 1 - py / PH;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  geo.computeVertexNormals();

  const mat = new T.ShaderMaterial({
    uniforms: {
      uPhoto: { value: makeTex(photoImg, { aniso: 8 }) },
      uSun: { value: vec(-0.44, 0.25, -0.86).normalize() }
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
      uniform sampler2D uPhoto;
      uniform vec3 uSun;
      varying vec2 vUv;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec3 vLocal;
      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 L = normalize(uSun);
        vec3 H = normalize(L + V);

        vec3 paintCol = texture2D(uPhoto, clamp(vUv, 0.002, 0.998)).rgb;

        float hairZone = smoothstep(-0.18, -0.34, vLocal.x) * smoothstep(1.38, 2.55, vLocal.y) * smoothstep(0.0, -0.10, vLocal.z);
        hairZone = max(hairZone, smoothstep(2.74, 2.90, vLocal.y) * smoothstep(0.06, -0.06, vLocal.z));
        hairZone = max(hairZone, smoothstep(-0.04, -0.16, vLocal.z) * smoothstep(1.90, 2.78, vLocal.y) * (1.0 - smoothstep(0.14, 0.30, vLocal.x)));

        vec3 alabaster = vec3(0.97, 0.87, 0.81);
        vec3 auburn = vec3(0.46, 0.26, 0.15);
        vec3 baseCol = mix(alabaster, auburn, clamp(hairZone, 0.0, 1.0));

        float ndl = dot(N, L);
        float wrap = clamp((ndl + 0.56) / 1.56, 0.0, 1.0);
        float sss = pow(clamp(1.0 - abs(ndl), 0.0, 1.0), 2.0) * 0.18 * (1.0 - hairZone);
        float skyUp = (N.y * 0.5 + 0.5) * 0.28;
        float seaBounce = max(0.0, -N.y) * 0.16;
        float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2) * 0.25;
        float spec = pow(max(0.0, dot(N, H)), mix(28.0, 18.0, hairZone)) * mix(0.12, 0.20, hairZone);

        vec3 sideCol = baseCol * (0.42 + wrap * 0.58 + skyUp)
                     + vec3(0.97, 0.55, 0.44) * sss
                     + vec3(0.32, 0.56, 0.58) * seaBounce
                     + vec3(1.0, 0.93, 0.82) * (rim + spec);

        float frontBlend = smoothstep(0.18, 0.65, N.z) * smoothstep(-0.14, 0.14, vLocal.z + 0.12);
        vec3 col = mix(sideCol, paintCol * (1.02 + 0.10 * wrap) + vec3(1.0, 0.94, 0.86) * rim * 0.35, frontBlend);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function buildSoloScene(renderer, { dawnImg, westImg, photoImg }) {
  const scene = new T.Scene();

  scene.add(new T.HemisphereLight(0xcbd8f2, 0x3b6b72, 0.94));
  const sun = new T.DirectionalLight(0xfff1da, 1.46);
  sun.position.set(-22, 15, -42);
  scene.add(sun);
  const fill = new T.DirectionalLight(0xe6d6ec, 0.56);
  fill.position.set(18, 10, 26);
  scene.add(fill);

  const sky = createSkyDome(dawnImg, westImg);
  scene.add(sky.mesh);

  const sea = createOcean(renderer);
  scene.add(sea.mesh);

  const scallop = buildGiantScallop();
  scene.add(scallop);

  const coast = buildClassicalCoast(photoImg);
  scene.add(coast.root);

  const air = buildAtmosphere(photoImg, { withPuttiFrieze: true });
  scene.add(air.root);

  const venus = createSoloVenusMesh(photoImg);
  scene.add(venus);

  return {
    scene,
    sea,
    update(t, camera, mirrorOn) {
      sea.uniforms.uTime.value = t;
      coast.update(t);
      air.update(t);
      const bob = Math.sin(t * 1.08) * 0.030;
      const roll = Math.sin(t * 0.72) * 0.011;
      scallop.position.y = 0.04 + bob;
      scallop.rotation.z = roll;
      venus.position.y = bob;
      venus.rotation.z = roll * 0.6;
      sea.captureMirror(scene, camera, mirrorOn);
    }
  };
}
