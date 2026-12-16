import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const vec = (...a) => new T.Vector3(...a), pi = Math.PI, tau = 2 * Math.PI;
// One painting unit at the depth of Venus, in metres. Her feet rest on the shell at SHELL_TOP.
export const UNIT = .00232, SHELL_TOP = .19, H_IMG = 5670 / 4014 * 1000;
export const SUN = vec(-.40, .22, .89).normalize();
// Custom shaders shade in display space, then hand linear light to three.js so render targets and the
// screen receive the same colours.
export const OUT = 'gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));\n#include <colorspace_fragment>\n';
export const toWorld = (x, y, z = 0) => vec((x - 440) * UNIT, SHELL_TOP + (1137 - y) * UNIT, z * UNIT);

let seed = 1879;
export const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
export const material = (color, more = {}) => new T.MeshStandardMaterial({color, roughness: .75, ...more});
export function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
// A parametric sheet: get(u, v) returns [x, y, z] for u, v in [0, 1].
export function surface(nu, nv, get) {
  const p = [], uv = [], ids = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    p.push(...get(i / nu, j / nv));
    uv.push(i / nu, j / nv);
    if (i && j) { const k = j * (nu + 1) + i; ids.push(k - nu - 2, k - 1, k - nu - 1, k - 1, k, k - nu - 1); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ids);
  g.computeVertexNormals();
  return g;
}
// A tube whose radius follows width(t); points are world vectors or arrays.
export function tube(points, width, segments = 24, radial = 7, closed = false) {
  const path = new T.CatmullRomCurve3(points.map(p => p.isVector3 ? p : vec(...p)), closed);
  const g = new T.TubeGeometry(path, segments, 1, radial, closed), pos = g.attributes.position, q = vec();
  for (let i = 0; i <= segments; i++) {
    const c = path.getPointAt(i / segments), w = typeof width === 'number' ? width : width(i / segments);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      q.fromBufferAttribute(pos, k).sub(c).multiplyScalar(w).add(c);
      pos.setXYZ(k, q.x, q.y, q.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
// Merge every mesh under a group into one mesh per material.
export function merge(root, keepUV = false) {
  const batches = new Map();
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  root.traverse(m => {
    if (!m.isMesh) return;
    const g = m.geometry.index ? m.geometry.clone() : m.geometry.clone().setIndex([...Array(m.geometry.attributes.position.count).keys()]);
    g.applyMatrix4(inverse.clone().multiply(m.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(keepUV && k === 'uv')) g.deleteAttribute(k);
    if (!batches.has(m.material)) batches.set(m.material, []);
    batches.get(m.material).push(g);
  });
  root.clear();
  batches.forEach((list, mat) => { add(root, mergeGeometries(list), mat); list.forEach(g => g.dispose()); });
}
export function decode(id) {
  const el = document.getElementById(id), text = el.textContent;
  el.remove();
  return Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer;
}
export async function image(id, mime) {
  const url = URL.createObjectURL(new Blob([decode(id)], {type: mime}));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally { URL.revokeObjectURL(url); }
}

// Scallop: a fluted lower valve. u runs across the fan, v from the hinge to the rim.
const FAN = 1.25;
function valve(u, v, lift = 0) {
  const a = (u - .5) * 2 * FAN, rib = Math.cos(a * 15), r = v * (1.04 + .018 * rib);
  const flute = (.032 * rib + .006 * Math.cos(a * 45)) * v ** 1.2;
  return [.78 * r * Math.sin(a), .03 + .23 * v ** 2.4 + flute + .05 * Math.abs(Math.sin(a)) ** 3 * v + lift, .5 - .98 * r * Math.cos(a)];
}
export function shell(parent) {
  const g = group(parent, 0, .1, 0); // raised so the dish meets the feet traced on the painting
  const nacre = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {sun: {value: SUN}},
    vertexShader: `varying vec3 vN,vP;varying vec2 vU;
      void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vU=uv;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 sun;varying vec3 vN,vP;varying vec2 vU;
      void main(){
        vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
        if(dot(n,v)<0.)n=-n;
        float a=(vU.x-.5)*2.5,r=vU.y,rib=cos(a*15.);
        float key=.55+.45*max(dot(n,sun),0.),wrap=.5+.5*n.y;
        vec3 base=mix(vec3(.86,.70,.62),vec3(1.,.95,.88),.5+.5*rib*smoothstep(.1,.9,r));
        base*=.82+.18*smoothstep(0.,.25,r);
        // Thin-film colours slide across the pearl as the viewing angle changes.
        float film=dot(n,v);
        vec3 pearl=.5+.5*cos(6.2831*(vec3(0.,.33,.67)+film*1.6+r*1.2+a*.4));
        vec3 col=base*(key*.75+wrap*.35)+pearl*.07*smoothstep(.2,.9,r);
        col+=vec3(1.,.9,.75)*pow(max(dot(reflect(-v,n),sun),0.),40.)*.35;
        col=mix(col,vec3(.55,.36,.33),.35*(1.-smoothstep(.02,.22,r)));
        gl_FragColor=vec4(col,1.);
        ${OUT}
      }`
  });
  add(g, surface(240, 40, (u, v) => valve(u, v)), nacre);
  add(g, surface(180, 24, (u, v) => { const [x, y, z] = valve(u, v); return [x, y - .045 - .2 * (1 - v ** 2.5) * v, z]; }), nacre);
  for (const u of [0, 1]) add(g, surface(40, 1, (v, w) => { const [x, y, z] = valve(u, v); return [x, y - w * (.045 + .2 * (1 - v ** 2.5) * v), z]; }), nacre);
  const rim = [];
  for (let i = 0; i <= 240; i++) rim.push(vec(...valve(i / 240, 1, .004)));
  add(g, tube(rim, .014, 360, 6), material(0xf2dcc4, {roughness: .35, metalness: .1}));
  // Ears at the hinge, as on a real Pecten.
  for (const s of [-1, 1]) add(g, surface(10, 6, (u, v) => [s * (.03 + .2 * u), .02 + .02 * v + .015 * Math.sin(u * pi), .5 + .02 - .13 * v + .03 * u]), nacre);
  return g;
}

// The sculpture from sculpt.mjs: the painting is projected onto its front, the turned-away sides become warm stone.
export function sculpture(parent, buffer, photo) {
  const [nv, nt] = new Uint32Array(buffer, 0, 2), raw = new Int16Array(buffer, 8, nv * 3);
  const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  for (let i = 0; i < nv; i++) {
    const x = raw[i * 3] / 16, y = raw[i * 3 + 1] / 16, z = raw[i * 3 + 2] / 16, w = toWorld(x, y, z);
    pos.set([w.x, w.y, w.z], i * 3);
    uv.set([x / 1000, 1 - y / H_IMG], i * 2);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.setIndex(new T.BufferAttribute(new Uint32Array(buffer, 8 + nv * 6, nt * 3), 1));
  g.computeVertexNormals();
  const mat = new T.ShaderMaterial({
    uniforms: {photo: {value: photo}, sun: {value: SUN}},
    vertexShader: `varying vec3 vN,vP,vL;varying vec2 vU;
      void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vL=normal;vU=uv;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D photo;uniform vec3 sun;varying vec3 vN,vP,vL;varying vec2 vU;
      void main(){
        vec3 n=normalize(vN),v=normalize(cameraPosition-vP),l=normalize(vL);
        float key=max(dot(n,sun),0.),wrap=dot(n,sun)*.5+.5,sky=.5+.5*n.y;
        vec3 skin=vec3(.95,.80,.72);
        vec3 stone=skin*(.42+.5*wrap+.18*sky);
        stone+=vec3(.25,.07,.03)*smoothstep(.0,.35,wrap)*(1.-smoothstep(.35,.75,wrap))*.6;
        stone+=vec3(1.,.82,.6)*pow(1.-max(dot(n,v),0.),3.)*(.12+.3*key);
        vec3 paint=texture2D(photo,vU).rgb;
        // The photograph covers the surfaces that face the painter; it fades as they turn away.
        float front=smoothstep(.18,.62,l.z);
        vec3 col=mix(stone,paint*(.92+.16*wrap),front);
        col+=vec3(1.,.9,.8)*pow(max(dot(reflect(-v,n),sun),0.),24.)*.05;
        gl_FragColor=vec4(col,1.);
        ${OUT}
      }`
  });
  const mesh = add(parent, g, mat);
  mesh.name = '维纳斯 · 投影雕塑';
  return mesh;
}

// Hair: the painted locks fall down her right side, so strands follow that band and pick up the
// photograph where they face front, auburn shading where they turn away.
export function tresses(parent, photo) {
  const mat = new T.ShaderMaterial({
    uniforms: {photo: {value: photo}, sun: {value: SUN}},
    vertexShader: `attribute vec2 image;varying vec3 vN,vP;varying vec2 vI,vU;
      void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vI=image;vU=uv;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D photo;uniform vec3 sun;varying vec3 vN,vP;varying vec2 vI,vU;
      void main(){
        vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
        float strand=.75+.25*sin(vU.y*90.+vU.x*13.)*sin(vU.y*37.);
        vec3 t=normalize(vec3(0.,1.,0.));
        float aniso=pow(max(0.,1.-abs(dot(t,normalize(sun+v)))),40.);
        vec3 hair=vec3(.50,.25,.12)*(.5+.6*max(dot(n,sun)*.5+.5,0.))*strand+vec3(.95,.6,.35)*aniso*.3;
        vec3 paint=texture2D(photo,vI).rgb;
        gl_FragColor=vec4(mix(hair,paint,smoothstep(.15,.6,n.z)*.92),1.);
        ${OUT}
      }`
  });
  const g = new T.Group(), image = [];
  const locks = [];
  // Main fall: from the crown, behind the raised right arm, down beside the body to the knee.
  const fall = [[436, 398, -30], [404, 430, -38], [372, 478, -30], [352, 560, -18], [346, 650, -14], [354, 760, -12], [364, 880, -12], [370, 975, -14]];
  for (let i = 0; i < 46; i++) {
    const s = (rand() - .5), depth = (rand() - .5) * 7, length = .78 + rand() * .22, phase = rand() * tau;
    const pts = fall.slice(0, Math.max(4, Math.round(fall.length * length))).map(([x, y, z], k) => {
      const spread = (14 + k * 2.2) * s, wave = 5 * Math.sin(k * 1.3 + phase);
      return [x + spread + wave, y, z + depth];
    });
    locks.push({pts, w: 2.2 + rand() * 3.4});
  }
  // Hair gathered on the crown under her left hand, and a strand behind her left shoulder.
  for (let i = 0; i < 18; i++) {
    const a = rand() * tau, r = rand();
    locks.push({pts: [[468 + 18 * Math.cos(a) * r, 398 + 10 * Math.sin(a) * r, -26], [450 + 10 * r, 372, -18], [446, 356, -10 + 8 * r]], w: 3 + rand() * 3});
  }
  for (let i = 0; i < 10; i++) {
    const o = (rand() - .5) * 10;
    locks.push({pts: [[506 + o, 462, -32], [514 + o, 500, -40], [518 + o, 545, -42]], w: 3 + rand() * 2});
  }
  for (const {pts, w} of locks) {
    const world = pts.map(([x, y, z]) => toWorld(x, y, z));
    const geo = tube(world, t => w * UNIT * (1 - t * t * .7), 40, 6);
    const count = geo.attributes.position.count, im = new Float32Array(count * 2), p = geo.attributes.position;
    for (let k = 0; k < count; k++) {
      const x = p.getX(k) / UNIT + 440, y = 1137 - (p.getY(k) - SHELL_TOP) / UNIT;
      im[k * 2] = x / 1000; im[k * 2 + 1] = 1 - y / H_IMG;
    }
    geo.setAttribute('image', new T.BufferAttribute(im, 2));
    image.push(geo);
  }
  const merged = mergeGeometries(image);
  image.forEach(gg => gg.dispose());
  const mesh = add(parent, merged, mat);
  mesh.name = '维纳斯 · 发束';
  return mesh;
}
