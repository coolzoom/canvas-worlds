// Ambient occlusion baked on the GPU when the page opens and again after each pose edit.
// For 40 directions the figures are drawn into a depth map; every body vertex then checks whether
// something sits between it and that patch of sky. Results land in a vertex attribute.
import * as T from 'three';

const DIRS = Array.from({length: 40}, (_, i) => {
  const y = 1 - (i + .5) / 40 * 1.6, r = Math.sqrt(1 - y * y), a = i * 2.39996323;
  return new T.Vector3(r * Math.cos(a), y, r * Math.sin(a));
});
const SIZE = 1024, WIDTH = 1024;

export async function bake(renderer, actors) {
  const float = renderer.extensions.has('EXT_color_buffer_float');
  const type = float ? T.FloatType : T.HalfFloatType;
  const bodies = actors.map(a => a.body), counts = bodies.map(b => b.geometry.attributes.position.count);
  const total = counts.reduce((s, n) => s + n, 0), rows = Math.ceil(total / WIDTH);
  const pos = new Float32Array(WIDTH * rows * 4), nrm = new Float32Array(WIDTH * rows * 4);
  const box = new T.Box3(), v = new T.Vector3(), n = new T.Vector3(), normalMatrix = new T.Matrix3();
  let k = 0;
  bodies.forEach(b => {
    b.updateWorldMatrix(true, false);
    normalMatrix.getNormalMatrix(b.matrixWorld);
    const p = b.geometry.attributes.position, q = b.geometry.attributes.normal;
    for (let i = 0; i < p.count; i++, k++) {
      v.fromBufferAttribute(p, i).applyMatrix4(b.matrixWorld);
      n.fromBufferAttribute(q, i).applyMatrix3(normalMatrix).normalize();
      pos.set([v.x, v.y, v.z, 1], k * 4); nrm.set([n.x, n.y, n.z, 0], k * 4);
      box.expandByPoint(v);
    }
  });
  const centre = box.getCenter(new T.Vector3()), extent = box.getSize(new T.Vector3()).length() / 2 + .2;
  const posTex = new T.DataTexture(pos, WIDTH, rows, T.RGBAFormat, T.FloatType), nrmTex = new T.DataTexture(nrm, WIDTH, rows, T.RGBAFormat, T.FloatType);
  posTex.needsUpdate = nrmTex.needsUpdate = true;
  const depth = new T.WebGLRenderTarget(SIZE, SIZE, {type, minFilter: T.NearestFilter, magFilter: T.NearestFilter});
  const sum = new T.WebGLRenderTarget(WIDTH, rows, {type, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false});
  const towardLight = {value: new T.Vector3()}, origin = {value: centre};
  const depthMat = new T.ShaderMaterial({
    uniforms: {dir: towardLight, centre: origin}, side: T.DoubleSide,
    vertexShader: 'uniform vec3 dir,centre;varying float vD;void main(){vec4 w=modelMatrix*vec4(position,1.);vD=dot(w.xyz-centre,dir);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'varying float vD;void main(){gl_FragColor=vec4(vD,0.,0.,1.);}'
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: {pos: {value: posTex}, nrm: {value: nrmTex}, depth: {value: depth.texture}, dir: towardLight, centre: origin,
      right: {value: new T.Vector3()}, up: {value: new T.Vector3()}, extent: {value: extent}},
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor,
    depthTest: false, depthWrite: false, transparent: true,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D pos,nrm,depth;uniform vec3 dir,centre,right,up;uniform float extent;
      void main(){
        ivec2 t=ivec2(gl_FragCoord.xy);
        vec4 p=texelFetch(pos,t,0);vec3 n=texelFetch(nrm,t,0).xyz;
        if(p.w<.5){gl_FragColor=vec4(0.);return;}
        float w=max(0.,dot(n,dir))*(dir.y>0.?1.:.35);
        vec3 q=p.xyz+n*.012-centre;
        vec2 uv=vec2(dot(q,right),dot(q,up))/extent*.5+.5;
        float d=dot(q,dir),near=texture2D(depth,uv).r;
        float seen=d>=near-.015?1.:exp(-(near-d)*3.5);
        gl_FragColor=vec4(seen*w,w,0.,0.);
      }`
  }));
  const quadScene = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quadScene.add(quad);
  const occluders = new T.Scene(), cam = new T.OrthographicCamera(-extent, extent, extent, -extent, .01, extent * 4);
  const before = renderer.getRenderTarget(), clear = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha();
  const parents = bodies.map(b => b.parent), matrices = bodies.map(b => b.matrixWorld.clone());
  bodies.forEach((b, i) => { occluders.add(b); b.matrixAutoUpdate = false; b.matrix.copy(matrices[i]); b.updateMatrixWorld(true); });
  occluders.overrideMaterial = depthMat;
  renderer.setRenderTarget(sum);
  renderer.setClearColor(0, 0); renderer.clear();
  for (const d of DIRS) {
    towardLight.value.copy(d);
    cam.position.copy(centre).addScaledVector(d, extent * 2);
    cam.up.set(Math.abs(d.y) > .95 ? 1 : 0, Math.abs(d.y) > .95 ? 0 : 1, 0);
    cam.lookAt(centre);
    cam.updateMatrixWorld();
    quad.material.uniforms.right.value.setFromMatrixColumn(cam.matrixWorld, 0);
    quad.material.uniforms.up.value.setFromMatrixColumn(cam.matrixWorld, 1);
    renderer.setRenderTarget(depth);
    renderer.setClearColor(new T.Color(-1e4, 0, 0), 1);
    renderer.clear();
    renderer.render(occluders, cam);
    renderer.setRenderTarget(sum);
    renderer.autoClear = false;
    renderer.render(quadScene, flat);
    renderer.autoClear = true;
  }
  const out = float ? new Float32Array(WIDTH * rows * 4) : new Uint16Array(WIDTH * rows * 4);
  renderer.readRenderTargetPixels(sum, 0, 0, WIDTH, rows, out);
  const value = float ? i => out[i] : i => T.DataUtils.fromHalfFloat(out[i]);
  k = 0;
  bodies.forEach((b, i) => {
    parents[i].add(b);
    b.matrixAutoUpdate = true;
    const attr = b.geometry.attributes.visibility;
    for (let j = 0; j < counts[i]; j++, k++) { const w = value(k * 4 + 1); attr.array[j] = w > 0 ? value(k * 4) / w : 1; }
    attr.needsUpdate = true;
  });
  renderer.setRenderTarget(before);
  renderer.setClearColor(clear, alpha);
  for (const t of [depth, sum]) t.dispose();
  posTex.dispose(); nrmTex.dispose(); depthMat.dispose(); quad.geometry.dispose(); quad.material.dispose();
}
