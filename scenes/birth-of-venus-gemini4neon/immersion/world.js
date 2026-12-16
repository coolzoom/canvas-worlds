// Assembles the 360° solo immersion world: dual-sky dome, Aegean sea with mirror
// reflections, classical temple & galley, giant nacre scallop shell, sea-gallery
// pavilion, air life, and the frontal-projected sculpted Venus (venus.bin).
import * as T from 'three';
import { decodeBase64, makeSky, textureFromImage, vec } from './art.js';
import { makeSea } from './sea.js';
import { makeScallopShell, makeCoastWorld } from './coast.js';
import { makeAirLife } from './air.js';

const PAINT_W = 1000;
const PAINT_H = (5670 / 4014) * PAINT_W;

function buildSculptedVenus(photoImg) {
  const raw = decodeBase64('figure');
  const header = new Uint32Array(raw.buffer, raw.byteOffset, 2);
  const vCount = header[0];
  const tCount = header[1];
  const qPos = new Int16Array(raw.buffer, raw.byteOffset + 8, vCount * 3);
  const idxRaw = new Uint32Array(raw.buffer, raw.byteOffset + 8 + vCount * 6, tCount * 3);
  // Flipping Y (painting downward -> Three.js upward) reverses triangle orientation;
  // swap winding so every vertex normal points cleanly outward (+Z on Venus's front).
  const idx = new Uint32Array(idxRaw.length);
  for (let i = 0; i < idxRaw.length; i += 3) {
    idx[i] = idxRaw[i];
    idx[i + 1] = idxRaw[i + 2];
    idx[i + 2] = idxRaw[i + 1];
  }

  // Convert 1000-unit painting coordinates into 3D world meters standing on the shell
  // Feet sit near y = 1132, crown at y = 350 -> total height ~ 2.95 m (monumental Venus scale)
  const scale = 2.96 / (1132 - 350);
  const pos = new Float32Array(vCount * 3);
  const paintUv = new Float32Array(vCount * 2);

  for (let i = 0; i < vCount; i++) {
    const px = qPos[i * 3] / 32 + 445;
    const py = qPos[i * 3 + 1] / 32 + 740;
    const pz = qPos[i * 3 + 2] / 32;

    // Center X near 446, feet at y ≈ 0.24 on shell floor, +Z forward
    pos[i * 3] = (px - 446) * scale;
    pos[i * 3 + 1] = (1132 - py) * scale + 0.24;
    pos[i * 3 + 2] = pz * scale;

    paintUv[i * 2] = px / PAINT_W;
    paintUv[i * 2 + 1] = 1 - py / PAINT_H;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.BufferAttribute(paintUv, 2));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  geo.computeVertexNormals();

  const photoTex = textureFromImage(photoImg, { aniso: 8 });
  // Frontal oil-painting projection blending smoothly into warm Bouguereau alabaster-flesh & auburn hair on side/back
  const mat = new T.ShaderMaterial({
    uniforms: {
      photo: { value: photoTex },
      uSunDir: { value: vec(-0.48, 0.24, -0.84).normalize() }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec3 vObjPos;
      void main() {
        vUv = uv;
        vObjPos = position;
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
      varying vec3 vObjPos;

      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        vec3 painted = texture2D(photo, clamp(vUv, 0.002, 0.998)).rgb;

        // Estimate hair region smoothly on back/right cascade & crown
        float inHair = smoothstep(-0.18, -0.34, vObjPos.x) * smoothstep(1.38, 2.55, vObjPos.y) * smoothstep(0.0, -0.10, vObjPos.z);
        inHair = max(inHair, smoothstep(2.74, 2.90, vObjPos.y) * smoothstep(0.06, -0.06, vObjPos.z));
        inHair = max(inHair, smoothstep(-0.04, -0.16, vObjPos.z) * smoothstep(1.90, 2.78, vObjPos.y) * (1.0 - smoothstep(0.14, 0.30, vObjPos.x)));

        // Warm academic flesh & luminous Titian auburn tones for occluded side/rear geometry
        vec3 fleshBase = vec3(0.97, 0.87, 0.81);
        vec3 hairBase = vec3(0.46, 0.26, 0.15);
        vec3 sculptBase = mix(fleshBase, hairBase, clamp(inHair, 0.0, 1.0));

        // Soft subsurface-wrapped shading for the 3D rear/side sculpture
        float ndotl = dot(N, L);
        float wrap = clamp((ndotl + 0.56) / 1.56, 0.0, 1.0);
        float sss = pow(clamp(1.0 - abs(ndotl), 0.0, 1.0), 2.0) * 0.18 * (1.0 - inHair);
        float skyBounce = (N.y * 0.5 + 0.5) * 0.28;
        float seaBounce = max(0.0, -N.y) * 0.16;
        float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2) * 0.26;
        float spec = pow(max(0.0, dot(N, H)), mix(28.0, 18.0, inHair)) * mix(0.12, 0.20, inHair);

        vec3 litSculpt = sculptBase * (0.42 + wrap * 0.58 + skyBounce)
                       + vec3(0.97, 0.55, 0.44) * sss
                       + vec3(0.32, 0.56, 0.58) * seaBounce
                       + vec3(1.0, 0.93, 0.82) * (rim + spec);

        // Smooth front-facing weight: frontal view keeps crisp Bouguereau brushwork
        float frontWeight = smoothstep(0.18, 0.65, N.z) * smoothstep(-0.14, 0.14, vObjPos.z + 0.12);
        vec3 col = mix(litSculpt, painted * (1.02 + 0.10 * wrap) + vec3(1.0, 0.94, 0.86) * rim * 0.35, frontWeight);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

export function createSoloWorld(renderer, { dawnImg, westImg, photoImg }) {
  const scene = new T.Scene();

  // Warm morning key light + lavender-blue sky hemisphere + turquoise Aegean water bounce
  const hemi = new T.HemisphereLight(0xc9d7f0, 0x3b6a72, 0.92);
  scene.add(hemi);

  const sun = new T.DirectionalLight(0xfff0d8, 1.45);
  sun.position.set(-24, 15, -42);
  scene.add(sun);

  const fill = new T.DirectionalLight(0xe2d4e8, 0.55);
  fill.position.set(18, 10, 26);
  scene.add(fill);

  const sky = makeSky(dawnImg, westImg);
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
      // Gentle living buoyancy on the shell & Venus together
      const bob = Math.sin(t * 1.1) * 0.032;
      const sway = Math.sin(t * 0.72) * 0.012;
      shell.position.y = 0.04 + bob;
      shell.rotation.z = sway;
      venus.position.y = bob;
      venus.rotation.z = sway * 0.6;
      sea.renderMirror(scene, camera, mirrorEnabled);
    }
  };
}
