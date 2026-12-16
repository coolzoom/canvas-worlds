// Aegean Sea Shader: multi-swell Gerstner displacement, planar mirror reflection,
// jade-emerald wave-crest subsurface translucency, lace surf foam, and golden sun path.
import * as T from 'three';
import { vec } from './art.js';

export function createOcean(renderer) {
  const geo = new T.PlaneGeometry(430, 430, 164, 164);
  geo.rotateX(-Math.PI / 2);

  const reflTarget = new T.WebGLRenderTarget(640, 640, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    format: T.RGBAFormat
  });
  const reflCam = new T.PerspectiveCamera();
  const reflMat = new T.Matrix4();
  const texBias = new T.Matrix4().set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1
  );

  const uniforms = {
    uTime: { value: 0 },
    uSun: { value: vec(-0.44, 0.25, -0.86).normalize() },
    uRefl: { value: reflTarget.texture },
    uReflMat: { value: reflMat },
    uHasMirror: { value: 1.0 },
    uWake: {
      value: [
        new T.Vector4(0, 0, 1.88, 1.0),
        new T.Vector4(1.85, 2.25, 1.02, 0.84),
        new T.Vector4(-2.28, 2.08, 0.94, 0.80),
        new T.Vector4(2.45, -0.82, 1.32, 0.70)
      ]
    }
  };

  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      uniform mat4 uReflMat;
      varying vec3 vWPos;
      varying vec4 vProj;
      varying float vElev;

      float swell(vec2 p, float t) {
        float h = 0.0;
        h += sin(dot(p, vec2(0.52, 0.30)) + t * 1.12) * 0.054;
        h += sin(dot(p, vec2(-0.40, 0.60)) + t * 1.42) * 0.039;
        h += sin(dot(p, vec2(0.86, -0.72)) + t * 1.92) * 0.021;
        h += sin(dot(p, vec2(-1.12, -0.50)) + t * 2.32) * 0.013;
        float calmCenter = smoothstep(0.85, 3.3, length(p));
        float horizonFade = 1.0 - smoothstep(46.0, 170.0, length(p));
        return h * (0.26 + 0.74 * calmCenter) * horizonFade;
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float h = swell(wp.xz, uTime);
        wp.y += h;
        vWPos = wp.xyz;
        vElev = h;
        vProj = uReflMat * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSun;
      uniform sampler2D uRefl;
      uniform float uHasMirror;
      uniform vec4 uWake[4];
      varying vec3 vWPos;
      varying vec4 vProj;
      varying float vElev;

      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x),
                   mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = rot * p * 2.03; a *= 0.5; }
        return s;
      }

      vec3 rippleNormal(vec2 p, float t, float d) {
        float fade = 1.0 - smoothstep(24.0, 155.0, d);
        float e = 0.09;
        float c  = fbm(p * 0.44 + vec2(t * 0.15, -t * 0.11)) * 0.64 + fbm(p * 1.22 + vec2(-t * 0.23, t * 0.18)) * 0.36;
        float cx = fbm((p + vec2(e, 0.0)) * 0.44 + vec2(t * 0.15, -t * 0.11)) * 0.64 + fbm((p + vec2(e, 0.0)) * 1.22 + vec2(-t * 0.23, t * 0.18)) * 0.36;
        float cz = fbm((p + vec2(0.0, e)) * 0.44 + vec2(t * 0.15, -t * 0.11)) * 0.64 + fbm((p + vec2(0.0, e)) * 1.22 + vec2(-t * 0.23, t * 0.18)) * 0.36;
        float k = 0.46 * (0.34 + 0.66 * fade) / e;
        return normalize(vec3((c - cx) * k, 1.0, (c - cz) * k));
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWPos);
        float dist = length(cameraPosition - vWPos);
        vec3 N = rippleNormal(vWPos.xz, uTime, dist);
        vec3 L = normalize(uSun);

        float ndotv = max(0.0, dot(N, V));
        float fresnel = 0.04 + 0.96 * pow(1.0 - ndotv, 4.1);

        // Classical Aegean teal-jade water body + sunlit wave-crest subsurface glow
        vec3 trough = vec3(0.05, 0.195, 0.238);
        vec3 shallow = vec3(0.11, 0.34, 0.372);
        vec3 jadeSss = vec3(0.23, 0.57, 0.55);
        float crest = smoothstep(-0.04, 0.09, vElev);
        float trans = pow(max(0.0, dot(V, -L + N * 0.44)), 3.1);
        vec3 waterCol = mix(trough, shallow, 0.34 + 0.66 * crest) + jadeSss * trans * (0.28 + 0.42 * crest);

        vec3 R = reflect(-V, N);
        vec3 reflCol = mix(vec3(0.95, 0.86, 0.80), vec3(0.42, 0.55, 0.77), clamp(R.y * 1.8, 0.0, 1.0));
        if (uHasMirror > 0.5 && vProj.w > 0.001) {
          vec2 uv = clamp(vProj.xy / vProj.w + N.xz * (0.046 / (1.0 + dist * 0.035)), 0.004, 0.996);
          reflCol = texture2D(uRefl, uv).rgb;
        }

        vec3 H = normalize(L + V);
        float glint = pow(max(0.0, dot(N, H)), 44.0) * 0.52 + pow(max(0.0, dot(N, H)), 250.0) * 2.15;
        vec3 col = mix(waterCol, reflCol, clamp(fresnel * 0.88 + 0.10, 0.0, 0.94)) + vec3(1.0, 0.92, 0.75) * glint;

        // Animated lace sea-foam rings around shell & sea figures
        float fn = fbm(vWPos.xz * 2.15 + vec2(uTime * 0.13, -uTime * 0.11));
        float foam = 0.0;
        for (int i = 0; i < 4; i++) {
          vec4 wk = uWake[i];
          float r = length(vWPos.xz - wk.xy);
          float pulse = 0.5 + 0.5 * sin((r - uTime * 0.40) * 5.6);
          float band = exp(-pow((r - wk.z) / (0.82 + wk.z * 0.40), 2.0));
          float core = 1.0 - smoothstep(wk.z * 0.54, wk.z * 1.24, r);
          float f = (band * pulse * 0.74 + core * 0.64) * smoothstep(0.38, 0.72, fn + core * 0.28);
          foam = max(foam, f * wk.w);
        }
        float whitecap = smoothstep(0.062, 0.104, vElev + (fn - 0.5) * 0.048) * (1.0 - smoothstep(10.0, 38.0, dist));
        foam = clamp(foam + whitecap * 0.34, 0.0, 0.86);
        col = mix(col, mix(vec3(0.85, 0.91, 0.92), vec3(1.0, 0.96, 0.90), 0.5 + 0.5 * max(0.0, dot(N, L))), foam);

        float fog = smoothstep(42.0, 190.0, dist);
        vec3 horCol = mix(vec3(0.77, 0.78, 0.83), vec3(0.96, 0.87, 0.80), clamp(dot(normalize(vec3(-V.x, 0.0, -V.z)), normalize(vec3(L.x, 0.0, L.z))) * 0.5 + 0.5, 0.0, 1.0));
        gl_FragColor = vec4(mix(col, horCol, fog), 1.0);
      }
    `
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = -10;

  function captureMirror(scene, camera, active = true) {
    uniforms.uHasMirror.value = active ? 1.0 : 0.0;
    if (!active) return;

    const p = new T.Vector3(), d = new T.Vector3(), u = new T.Vector3(0, 1, 0);
    camera.getWorldPosition(p);
    camera.getWorldDirection(d);
    u.applyQuaternion(camera.getWorldQuaternion(new T.Quaternion()));

    reflCam.fov = camera.fov;
    reflCam.aspect = camera.aspect;
    reflCam.near = camera.near;
    reflCam.far = camera.far;
    reflCam.position.set(p.x, -p.y, p.z);
    const look = p.clone().add(d);
    look.y = -look.y;
    reflCam.up.set(u.x, -u.y, u.z);
    reflCam.lookAt(look);
    reflCam.updateMatrixWorld();
    reflCam.updateProjectionMatrix();

    reflMat.copy(texBias).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);

    mesh.visible = false;
    const prevRT = renderer.getRenderTarget();
    const prevXR = renderer.xr.enabled;
    renderer.xr.enabled = false;
    renderer.setRenderTarget(reflTarget);
    renderer.clear();
    renderer.render(scene, reflCam);
    renderer.setRenderTarget(prevRT);
    renderer.xr.enabled = prevXR;
    mesh.visible = true;
  }

  return { mesh, uniforms, captureMirror };
}
