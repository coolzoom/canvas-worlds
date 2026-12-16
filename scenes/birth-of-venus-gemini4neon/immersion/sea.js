// Aegean Ocean GLSL Shader with multi-wave swells, emerald subsurface scattering,
// real-time planar mirror reflections, animated concentric shell foam, and sun path sparkle.
import * as T from 'three';
import { vec } from './art.js';

export function makeSea(renderer) {
  const geo = new T.PlaneGeometry(420, 420, 160, 160);
  geo.rotateX(-Math.PI / 2);

  const mirrorTarget = new T.WebGLRenderTarget(640, 640, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    format: T.RGBAFormat
  });
  const mirrorCam = new T.PerspectiveCamera();
  const mirrorMatrix = new T.Matrix4();
  const bias = new T.Matrix4().set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1
  );

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: vec(-0.48, 0.24, -0.84).normalize() },
    uMirror: { value: mirrorTarget.texture },
    uMirrorMat: { value: mirrorMatrix },
    uUseMirror: { value: 1.0 },
    uFoamCenters: {
      value: [
        new T.Vector4(0, 0, 1.85, 1.0),     // Venus scallop shell
        new T.Vector4(1.65, 2.0, 1.05, 0.85), // Foreground dolphin & cupids
        new T.Vector4(-2.2, 2.05, 0.95, 0.8), // Foreground conch triton
        new T.Vector4(2.4, -0.8, 1.35, 0.7)   // Right sea group
      ]
    }
  };

  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: false,
    vertexShader: `
      uniform float uTime;
      uniform mat4 uMirrorMat;
      varying vec3 vWorld;
      varying vec4 vRefl;
      varying float vWaveH;

      float waveHeight(vec2 p, float t) {
        float w = 0.0;
        w += sin(dot(p, vec2(0.55, 0.28)) + t * 1.15) * 0.055;
        w += sin(dot(p, vec2(-0.38, 0.62)) + t * 1.45) * 0.040;
        w += sin(dot(p, vec2(0.88, -0.74)) + t * 1.95) * 0.022;
        w += sin(dot(p, vec2(-1.15, -0.52)) + t * 2.35) * 0.014;
        // Gently calm swells right beneath Venus's shell and near the distant horizon
        float nearShell = smoothstep(0.9, 3.2, length(p));
        float farFade = 1.0 - smoothstep(45.0, 165.0, length(p));
        return w * (0.28 + 0.72 * nearShell) * farFade;
      }

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        float h = waveHeight(worldPos.xz, uTime);
        worldPos.y += h;
        vWorld = worldPos.xyz;
        vWaveH = h;
        vRefl = uMirrorMat * worldPos;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform sampler2D uMirror;
      uniform float uUseMirror;
      uniform vec4 uFoamCenters[4];
      varying vec3 vWorld;
      varying vec4 vRefl;
      varying float vWaveH;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = m * p * 2.04;
          a *= 0.5;
        }
        return v;
      }

      vec3 waterNormal(vec2 p, float t, float dist) {
        float atten = 1.0 - smoothstep(22.0, 150.0, dist);
        float eps = 0.09;
        float h0 = fbm(p * 0.42 + vec2(t * 0.16, -t * 0.11)) * 0.65
                 + fbm(p * 1.18 + vec2(-t * 0.24, t * 0.19)) * 0.35;
        float hx = fbm((p + vec2(eps, 0.0)) * 0.42 + vec2(t * 0.16, -t * 0.11)) * 0.65
                 + fbm((p + vec2(eps, 0.0)) * 1.18 + vec2(-t * 0.24, t * 0.19)) * 0.35;
        float hz = fbm((p + vec2(0.0, eps)) * 0.42 + vec2(t * 0.16, -t * 0.11)) * 0.65
                 + fbm((p + vec2(0.0, eps)) * 1.18 + vec2(-t * 0.24, t * 0.19)) * 0.35;
        float slope = 0.48 * (0.35 + 0.65 * atten);
        vec3 n = normalize(vec3((h0 - hx) * slope / eps, 1.0, (h0 - hz) * slope / eps));
        return n;
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float dist = length(cameraPosition - vWorld);
        vec3 N = waterNormal(vWorld.xz, uTime, dist);
        vec3 L = normalize(uSunDir);

        // Schlick Fresnel for realistic grazing sky reflection
        float cosTheta = max(0.0, dot(N, V));
        float fresnel = 0.04 + 0.96 * pow(1.0 - cosTheta, 4.2);

        // Bouguereau Aegean water colors: deep emerald-teal trough + translucent jade subsurface crest
        vec3 deepSea = vec3(0.055, 0.205, 0.245);
        vec3 midSea  = vec3(0.115, 0.345, 0.375);
        vec3 sssCol  = vec3(0.24, 0.58, 0.56);

        float backLit = pow(max(0.0, dot(V, -L + N * 0.45)), 3.2);
        float crest = smoothstep(-0.04, 0.09, vWaveH);
        vec3 bodyCol = mix(deepSea, midSea, 0.35 + 0.65 * crest);
        bodyCol += sssCol * backLit * (0.28 + 0.42 * crest);

        // Planar mirror reflection or analytical sky fallback in XR
        vec3 R = reflect(-V, N);
        vec3 fallbackSky = mix(vec3(0.95, 0.85, 0.78), vec3(0.42, 0.56, 0.78), clamp(R.y * 1.8, 0.0, 1.0));
        vec3 reflCol = fallbackSky;
        if (uUseMirror > 0.5 && vRefl.w > 0.001) {
          vec2 uv = vRefl.xy / vRefl.w;
          uv += N.xz * (0.048 / (1.0 + dist * 0.035));
          uv = clamp(uv, 0.004, 0.996);
          reflCol = texture2D(uMirror, uv).rgb;
        }

        // Golden dawn sun specular + crisp painterly water glints
        vec3 H = normalize(L + V);
        float specBroad = pow(max(0.0, dot(N, H)), 42.0) * 0.55;
        float specSharp = pow(max(0.0, dot(N, H)), 260.0) * 2.2;
        vec3 sunCol = vec3(1.0, 0.91, 0.74);

        vec3 col = mix(bodyCol, reflCol, clamp(fresnel * 0.88 + 0.10, 0.0, 0.94));
        col += sunCol * (specBroad + specSharp);

        // Animated painterly white sea-foam & ripple rings around shell & figures
        float foamNoise = fbm(vWorld.xz * 2.1 + vec2(uTime * 0.14, -uTime * 0.12));
        float foam = 0.0;
        for (int i = 0; i < 4; i++) {
          vec4 fc = uFoamCenters[i];
          float d = length(vWorld.xz - fc.xy);
          float ring = sin((d - uTime * 0.42) * 5.8) * 0.5 + 0.5;
          float env = exp(-pow((d - fc.z) / (0.85 + fc.z * 0.42), 2.0));
          float inner = 1.0 - smoothstep(fc.z * 0.55, fc.z * 1.25, d);
          float f = (env * ring * 0.75 + inner * 0.65) * smoothstep(0.38, 0.72, foamNoise + inner * 0.28);
          foam = max(foam, f * fc.w);
        }
        // Subtle foam caps on near swells
        float cap = smoothstep(0.062, 0.105, vWaveH + (foamNoise - 0.5) * 0.05) * (1.0 - smoothstep(10.0, 38.0, dist));
        foam = clamp(foam + cap * 0.35, 0.0, 0.86);
        vec3 foamTint = mix(vec3(0.84, 0.91, 0.92), vec3(1.0, 0.96, 0.90), 0.5 + 0.5 * max(0.0, dot(N, L)));
        col = mix(col, foamTint, foam);

        // Seamless atmospheric horizon fog blending water into distant sky
        float fog = smoothstep(42.0, 188.0, dist);
        vec3 horizonMist = mix(vec3(0.76, 0.77, 0.82), vec3(0.95, 0.86, 0.79), clamp(dot(normalize(vec3(-V.x, 0.0, -V.z)), normalize(vec3(L.x, 0.0, L.z))) * 0.5 + 0.5, 0.0, 1.0));
        col = mix(col, horizonMist, fog);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = -10;

  function renderMirror(scene, camera, enabled = true) {
    uniforms.uUseMirror.value = enabled ? 1.0 : 0.0;
    if (!enabled) return;

    // Reflect camera across water plane y = 0
    const worldPos = new T.Vector3();
    const worldDir = new T.Vector3();
    const worldUp = new T.Vector3(0, 1, 0);
    camera.getWorldPosition(worldPos);
    camera.getWorldDirection(worldDir);
    worldUp.applyQuaternion(camera.getWorldQuaternion(new T.Quaternion()));

    mirrorCam.fov = camera.fov;
    mirrorCam.aspect = camera.aspect;
    mirrorCam.near = camera.near;
    mirrorCam.far = camera.far;
    mirrorCam.position.set(worldPos.x, -worldPos.y, worldPos.z);
    const target = worldPos.clone().add(worldDir);
    target.y = -target.y;
    mirrorCam.up.set(worldUp.x, -worldUp.y, worldUp.z);
    mirrorCam.lookAt(target);
    mirrorCam.updateMatrixWorld();
    mirrorCam.updateProjectionMatrix();

    mirrorMatrix.copy(bias).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);

    mesh.visible = false;
    const prevTarget = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    renderer.xr.enabled = false;
    renderer.setRenderTarget(mirrorTarget);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(prevTarget);
    renderer.xr.enabled = prevXr;
    mesh.visible = true;
  }

  return { mesh, uniforms, renderMirror };
}
