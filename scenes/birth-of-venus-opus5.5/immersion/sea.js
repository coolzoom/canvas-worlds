import * as T from 'three';
import {SUN, OUT, vec} from './art.js';
import {LOOKUP} from './sky.js';

// Five Gerstner trains for a calm morning sea. Each: direction, wavelength (m), amplitude (m).
const WAVES = [[.8, .6, 9, .055], [-.32, .95, 5.6, .032], [.95, -.3, 3.3, .019], [-.7, -.7, 2.1, .011], [.2, .98, 1.35, .006]];
const SWELL = `
  uniform float time;
  vec3 swell(vec2 p, out vec3 n){
    vec3 o=vec3(p.x,0.,p.y);n=vec3(0.,1.,0.);
    ${WAVES.map(([x, z, l, a]) => {
      const k = 2 * Math.PI / l, c = Math.sqrt(9.8 / k), q = (.55 / (k * a * WAVES.length)).toFixed(4);
      const d = Math.hypot(x, z), dx = (x / d).toFixed(4), dz = (z / d).toFixed(4);
      return `{float f=${k.toFixed(4)}*(dot(vec2(${dx},${dz}),p)-${c.toFixed(4)}*time);float s=sin(f),c=cos(f);
      o+=vec3(${q}*${a}*${dx}*c,${a}*s,${q}*${a}*${dz}*c);
      n-=vec3(${dx}*${(k * a).toFixed(5)}*c,${q}*${(k * a).toFixed(5)}*s,${dz}*${(k * a).toFixed(5)}*c);}`;
    }).join('\n')}
    n=normalize(n);return o;
  }`;
// Height of the water at a point, for floating props.
export function waterHeight(x, z, t) {
  let y = 0;
  for (const [dx, dz, l, a] of WAVES) {
    const k = 2 * Math.PI / l, d = Math.hypot(dx, dz);
    y += a * Math.sin(k * ((dx * x + dz * z) / d - Math.sqrt(9.8 / k) * t));
  }
  return y;
}

export function sea(scene, sky, renderer) {
  const time = {value: 0}, project = new T.Matrix4(), foam = [];
  for (let i = 0; i < 16; i++) foam.push(new T.Vector4(0, 0, 0, 0));
  const target = new T.WebGLRenderTarget(512, 512, {type: T.HalfFloatType});
  const material = new T.ShaderMaterial({
    uniforms: {time, sky: {value: sky}, mirror: {value: target.texture}, project: {value: project}, useMirror: {value: 1},
      sun: {value: SUN}, foam: {value: foam}},
    vertexShader: SWELL + `
      varying vec3 vP,vN;varying vec4 vR;uniform mat4 project;
      void main(){
        vec3 w=(modelMatrix*vec4(position,1.)).xyz;
        float fade=1.-smoothstep(60.,160.,distance(w.xz,cameraPosition.xz));
        vec3 n;vec3 o=swell(w.xz,n);
        vP=vec3(w.x+(o.x-w.x)*fade,o.y*fade,w.z+(o.z-w.z)*fade);vN=normalize(mix(vec3(0,1,0),n,fade));
        vR=project*vec4(vP.x,0.,vP.z,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`,
    fragmentShader: `
      uniform float time,useMirror;uniform sampler2D sky,mirror;uniform vec3 sun;uniform vec4 foam[16];
      varying vec3 vP,vN;varying vec4 vR;${LOOKUP}
      float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
      float ripples(vec2 p){return noise(p*vec2(1.7,2.9)+time*vec2(.21,.37))+.5*noise(p*vec2(4.3,6.1)-time*.55)+.25*noise(p*11.+time*.8);}
      vec3 display(vec3 c){return pow(max(c,0.),vec3(1./2.2));}
      void main(){
        vec3 V=normalize(cameraPosition-vP);float dist=length(cameraPosition-vP);
        float near=1.-smoothstep(6.,45.,dist);
        vec2 p=vP.xz;float r=ripples(p),e=.035;
        vec2 grad=vec2(r-ripples(p+vec2(e,0.)),r-ripples(p+vec2(0.,e)))/e*(.07+.11*near);
        vec3 N=normalize(vN+vec3(grad.x,0.,grad.y));
        float fres=.04+.78*pow(1.-max(dot(N,V),0.),5.);
        vec3 R=reflect(-V,N);
        vec3 env=display(textureLod(sky,equirect(normalize(vec3(R.x,max(R.y,.02),R.z))),1.).rgb);
        vec2 uv=vR.xy/vR.w*.5+.5+N.xz*(.03+.04*near);
        vec2 edge=smoothstep(vec2(0.),vec2(.05),min(uv,1.-uv));
        env=mix(env,display(texture2D(mirror,clamp(uv,.002,.998)).rgb),useMirror*edge.x*edge.y*step(0.,vR.w)*.92);
        env*=.88;
        // Body colour: dark teal in the troughs, light passes green through the crests.
        float crest=clamp(vP.y*7.+.5,0.,1.);
        vec3 body=mix(vec3(.03,.17,.22),vec3(.08,.42,.42),crest*.8+.2*noise(p*.4+time*.05));
        body+=vec3(.05,.22,.16)*pow(max(dot(V,-sun),0.),3.)*crest;
        vec3 col=mix(body,env,fres);
        // Foam gathers in rings around anything standing in the water, and on the steepest crests.
        float froth=0.;
        for(int i=0;i<16;i++){
          vec4 f=foam[i];if(f.z<=0.)continue;
          float d=length((p-f.xy)/vec2(f.z,f.w*f.z))*f.z-f.z;
          float band=(1.-smoothstep(0.,.28+.25*r,abs(d+.05)))*(.6+.4*sin(d*22.-time*2.3+r*4.));
          froth=max(froth,band*smoothstep(.45,.95,r+.35*noise(p*9.-time*.4)));
        }
        froth=max(froth,smoothstep(.055,.09,vP.y)*smoothstep(.85,1.3,r)*.7);
        col=mix(col,vec3(.93,.96,.94),clamp(froth,0.,.85));
        float s=max(dot(R,sun),0.);
        col+=vec3(1.,.86,.62)*(pow(s,700.)*5.+pow(s,70.)*.18)*(1.-froth);
        vec3 haze=display(textureLod(sky,equirect(normalize(vec3(-V.x,.012,-V.z))),1.).rgb);
        col=mix(col,haze,smoothstep(25.,260.,dist)*.9);
        gl_FragColor=vec4(col,1.);
        ${OUT}
      }`
  });
  // Rings of quads, dense under the viewer and sparse toward the horizon.
  const rings = [], rays = 256;
  for (let j = 0; j <= 150; j++) rings.push(j < 2 ? j * .02 : .04 + 400 * ((j - 1) / 149) ** 3.2);
  const pos = [], ids = [];
  rings.forEach((r, j) => {
    for (let i = 0; i < rays; i++) {
      const a = i / rays * Math.PI * 2;
      pos.push(r * Math.cos(a), 0, r * Math.sin(a));
      if (j) { const k = j * rays + i, n = j * rays + (i + 1) % rays; ids.push(k - rays, n - rays, k, n - rays, n, k); }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(ids);
  const water = new T.Mesh(geo, material);
  water.frustumCulled = false;
  water.name = '海面';
  scene.add(water);

  const mirror = new T.PerspectiveCamera(), plane = new T.Plane(), clip = new T.Vector4(), q = new T.Vector4(), dir = vec(), at = vec();
  const size = new T.Vector2();
  function update(t, camera) {
    time.value = t;
    camera.getWorldPosition(at);
    water.position.set(at.x, 0, at.z);
    const xr = renderer.xr.isPresenting;
    material.uniforms.useMirror.value = xr ? 0 : 1;
    if (xr) return;
    renderer.getDrawingBufferSize(size);
    const w = Math.max(256, Math.round(size.x * .5)), h = Math.max(256, Math.round(size.y * .5));
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    camera.getWorldDirection(dir);
    mirror.position.set(at.x, -at.y, at.z);
    mirror.up.set(0, 1, 0);
    mirror.lookAt(at.x + dir.x, -at.y - dir.y, at.z + dir.z);
    mirror.fov = camera.fov; mirror.aspect = camera.aspect; mirror.near = camera.near; mirror.far = camera.far;
    mirror.updateMatrixWorld();
    mirror.updateProjectionMatrix();
    if (camera.view?.enabled) mirror.projectionMatrix.copy(camera.projectionMatrix);
    // Oblique near plane at the water line, so nothing below the surface leaks into the reflection.
    plane.set(vec(0, 1, 0), 0).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = mirror.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - .003; e[14] = clip.w;
    project.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    water.visible = false;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(before);
    water.visible = true;
  }
  update.foam = foam;
  update.mesh = water;
  return update;
}
