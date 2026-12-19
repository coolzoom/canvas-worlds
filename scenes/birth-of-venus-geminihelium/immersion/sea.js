// Aegean Sea GLSL Shader (Helium Edition)
// Exact sun-aligned specular path, planar mirror reflection of the real sky/temple/figures,
// classical Bouguereau mineral teal-emerald water & translucent wave crests, lace surf foam,
// and seamless horizon mist matched to immersion/sky-360.jpg.
import * as T from 'three';
import { SUN_DIR } from './art.js';

export function makeSea(renderer) {
  const geo = new T.PlaneGeometry(460, 460, 200, 200);
  geo.rotateX(-Math.PI / 2);

  const mirrorTarget = new T.WebGLRenderTarget(768, 768, {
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
    uSunDir: { value: SUN_DIR.clone() },
    uMirror: { value: mirrorTarget.texture },
    uMirrorMat: { value: mirrorMatrix },
    uUseMirror: { value: 1.0 },
    uFoamCenters: {
      value: [
        new T.Vector4(0, 0, 1.92, 1.0),       // Venus giant scallop shell
        new T.Vector4(1.75, 2.08, 1.05, 0.85), // Foreground dolphin & twin cupids
        new T.Vector4(-2.25, 2.15, 0.92, 0.82),// Foreground conch triton
        new T.Vector4(2.55, -0.82, 1.35, 0.72),// Right triton/nereid cluster
        new T.Vector4(-2.45, -0.58, 1.15, 0.72)// Left triton/nereid pair
      ]
    }
  };

  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      uniform mat4 uMirrorMat;
      varying vec3 vWorld;
      varying vec4 vRefl;
      varying float vWaveH;

      float wave(vec2 p, float t) {
        float w = 0.0;
        w += sin(dot(p, vec2(0.54, 0.28)) + t * 1.10) * 0.052;
        w += sin(dot(p, vec2(-0.38, 0.62)) + t * 1.40) * 0.038;
        w += sin(dot(p, vec2(0.86, -0.70)) + t * 1.88) * 0.020;
        w += sin(dot(p, vec2(-1.14, -0.48)) + t * 2.28) * 0.012;
        float calmShell = smoothstep(0.95, 3.2, length(p));
        float farFade = 1.0 - smoothstep(48.0, 178.0, length(p));
        return w * (0.24 + 0.76 * calmShell) * farFade;
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float h = wave(wp.xz, uTime);
        wp.y += h;
        vWorld = wp.xyz;
        vWaveH = h;
        vRefl = uMirrorMat * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform sampler2D uMirror;
      uniform float uUseMirror;
      uniform vec4 uFoamCenters[5];
      varying vec3 vWorld;
      varying vec4 vRefl;
      varying float vWaveH;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = m * p * 2.03; a *= 0.5; }
        return s;
      }

      vec3 waterNormal(vec2 p, float t, float d) {
        float fade = 1.0 - smoothstep(22.0, 160.0, d);
        float e = 0.085;
        float h0 = fbm(p * 0.44 + vec2(t * 0.14, -t * 0.10)) * 0.64 + fbm(p * 1.24 + vec2(-t * 0.22, t * 0.18)) * 0.36;
        float hx = fbm((p + vec2(e, 0.0)) * 0.44 + vec2(t * 0.14, -t * 0.10)) * 0.64 + fbm((p + vec2(e, 0.0)) * 1.24 + vec2(-t * 0.22, t * 0.18)) * 0.36;
        float hz = fbm((p + vec2(0.0, e)) * 0.44 + vec2(t * 0.14, -t * 0.10)) * 0.64 + fbm((p + vec2(0.0, e)) * 1.24 + vec2(-t * 0.22, t * 0.18)) * 0.36;
        float slope = 0.42 * (0.34 + 0.66 * fade) / e;
        return normalize(vec3((h0 - hx) * slope, 1.0, (h0 - hz) * slope));
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float dist = length(cameraPosition - vWorld);
        vec3 N = waterNormal(vWorld.xz, uTime, dist);
        vec3 L = normalize(uSunDir);

        float cosT = max(0.0, dot(N, V));
        float fresnel = 0.05 + 0.95 * pow(1.0 - cosT, 3.8);

        // Classical Bouguereau Aegean mineral blue-green troughs + translucent jade crests
        vec3 deepTrough = vec3(0.085, 0.205, 0.228);
        vec3 midJade    = vec3(0.165, 0.335, 0.340);
        vec3 sssGlow    = vec3(0.28, 0.50, 0.46);
        float crest = smoothstep(-0.04, 0.085, vWaveH);
        float backLit = pow(max(0.0, dot(V, -L + N * 0.42)), 3.0);
        vec3 body = mix(deepTrough, midJade, 0.36 + 0.64 * crest) + sssGlow * backLit * (0.22 + 0.38 * crest);

        // Planar mirror reflection (or analytical sunrise fallback in stereo/XR)
        vec3 R = reflect(-V, N);
        vec3 reflCol = mix(vec3(0.92, 0.85, 0.80), vec3(0.55, 0.65, 0.80), clamp(R.y * 1.9, 0.0, 1.0));
        if (uUseMirror > 0.5 && vRefl.w > 0.001) {
          vec2 uv = clamp(vRefl.xy / vRefl.w + N.xz * (0.042 / (1.0 + dist * 0.036)), 0.004, 0.996);
          reflCol = texture2D(uMirror, uv).rgb;
        }

        // Golden dawn sun path & delicate painterly glints (aligned strictly to sky-360 sun!)
        vec3 H = normalize(L + V);
        float broad = pow(max(0.0, dot(N, H)), 46.0) * 0.46;
        float crisp = pow(max(0.0, dot(N, H)), 240.0) * 1.55;
        vec3 sunTint = vec3(1.0, 0.92, 0.78);

        vec3 col = mix(body, reflCol, clamp(fresnel * 0.84 + 0.14, 0.0, 0.92)) + sunTint * (broad + crisp);

        // Delicate painterly lace foam rings around shell, dolphin, and sea figures
        float fn = fbm(vWorld.xz * 2.25 + vec2(uTime * 0.12, -uTime * 0.10));
        float foam = 0.0;
        for (int i = 0; i < 5; i++) {
          vec4 fc = uFoamCenters[i];
          float d = length(vWorld.xz - fc.xy);
          float ring = 0.5 + 0.5 * sin((d - uTime * 0.36) * 5.8);
          float band = exp(-pow((d - fc.z) / (0.68 + fc.z * 0.35), 2.0));
          float core = 1.0 - smoothstep(fc.z * 0.58, fc.z * 1.15, d);
          float f = (band * ring * 0.62 + core * 0.55) * smoothstep(0.42, 0.76, fn + core * 0.24);
          foam = max(foam, f * fc.w);
        }
        float whitecap = smoothstep(0.064, 0.106, vWaveH + (fn - 0.5) * 0.044) * (1.0 - smoothstep(10.0, 36.0, dist));
        foam = clamp(foam + whitecap * 0.28, 0.0, 0.78);
        vec3 foamTint = mix(vec3(0.84, 0.88, 0.88), vec3(0.99, 0.95, 0.89), 0.5 + 0.5 * max(0.0, dot(N, L)));
        col = mix(col, foamTint, foam);

        // Seamless distance mist matching sky-360 horizon pastel turquoise-lavender
        float fog = smoothstep(46.0, 210.0, dist);
        float toSun = clamp(dot(normalize(vec3(-V.x, 0.0, -V.z)), normalize(vec3(L.x, 0.0, L.z))) * 0.5 + 0.5, 0.0, 1.0);
        vec3 horCol = mix(vec3(0.68, 0.74, 0.78), vec3(0.89, 0.83, 0.78), toSun);
        gl_FragColor = vec4(mix(col, horCol, fog), 1.0);
      }
    `
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = -10;

  function renderMirror(scene, camera, enabled = true) {
    uniforms.uUseMirror.value = enabled ? 1.0 : 0.0;
    if (!enabled) return;

    const p = new T.Vector3(), d = new T.Vector3(), u = new T.Vector3(0, 1, 0);
    camera.getWorldPosition(p);
    camera.getWorldDirection(d);
    u.applyQuaternion(camera.getWorldQuaternion(new T.Quaternion()));

    mirrorCam.fov = camera.fov;
    mirrorCam.aspect = camera.aspect;
    mirrorCam.near = camera.near;
    mirrorCam.far = camera.far;
    mirrorCam.position.set(p.x, -p.y, p.z);
    const look = p.clone().add(d);
    look.y = -look.y;
    mirrorCam.up.set(u.x, -u.y, u.z);
    mirrorCam.lookAt(look);
    mirrorCam.updateMatrixWorld();
    mirrorCam.updateProjectionMatrix();

    mirrorMatrix.copy(bias).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);

    mesh.visible = false;
    const prevRT = renderer.getRenderTarget();
    const prevXR = renderer.xr.enabled;
    renderer.xr.enabled = false;
    renderer.setRenderTarget(mirrorTarget);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(prevRT);
    renderer.xr.enabled = prevXR;
    mesh.visible = true;
  }

  return { mesh, uniforms, renderMirror };
}
