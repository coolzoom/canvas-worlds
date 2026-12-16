// The figures: skinned MakeHuman bodies with painted skin, eyes, hair, wings and props.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SUN, OUT, rand, tube, surface} from '../immersion/art.js';
import {solve, skin, subdivide} from './rig.js';
import {stage, SPECS} from './poses.js';

const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tau = Math.PI * 2;
const lin = c => new T.Color(c);
const HAIR = {venus: 0xc07a46, nymphL: 0x7a4428, nymphW: 0x9a6a3c, nymphX: 0x80502e, tritonL: 0x2e2420, tritonR: 0x2a211d, tritonF: 0x1f1a18};
const PUTTI = [0xc99a5c, 0xb07a44, 0xd8b070, 0x9a6438, 0xe0bf80];
const IRIS = {V: 0x5a4632, M: 0x3e2e22, A: 0x5a6e88};

function skinMaterial(base, actor, colour) {
  const bone = k => base.bones[base.id[k]];
  const eye = bone('eye.L').head, mouth = bone('oris05').head.clone().lerp(bone('oris01').head, .45), nose = bone('special03').tail;
  const chest = bone('breast.L').tail, elbow = bone('lowerarm01.L').head, knee = bone('lowerleg01.L').head;
  const kind = actor.type === 'A' ? 2 : actor.type === 'M' ? 1 : 0;
  return new T.ShaderMaterial({
    uniforms: {sun: {value: SUN}, tone: {value: colour}, eye: {value: eye}, mouth: {value: mouth}, nose: {value: nose}, chest: {value: chest},
      elbow: {value: elbow}, knee: {value: knee}, brow: {value: lin(HAIR[actor.id] || PUTTI[0])}, kind: {value: kind}, lift: {value: 0}},
    vertexShader: `attribute vec3 rest;attribute float visibility;varying vec3 vP,vN,vR;varying float vAO;
      void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vR=rest;vAO=visibility;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 sun,tone,eye,mouth,nose,chest,elbow,knee,brow;uniform float kind,lift;varying vec3 vP,vN,vR;varying float vAO;
      float blob(vec3 p,vec3 c,vec3 r){vec3 d=(p-c)/r;return exp(-dot(d,d));}
      void main(){
        if(vP.y<-.03)discard;
        vec3 n=normalize(vN),v=normalize(cameraPosition-vP),a=vec3(abs(vR.x),vR.y,vR.z);
        vec3 col=tone;
        // Painted features in the rest pose: lips, cheeks, lids, brows and the rosy joints Bouguereau loved.
        float lips=blob(a,vec3(0.,mouth.y,mouth.z),vec3(.021,.0065,.012));
        float cheek=blob(a,vec3(eye.x+.008,eye.y-.03,eye.z+.006),vec3(.024,.02,.02));
        float lid=blob(a,vec3(eye.x,eye.y+.004,eye.z+.012),vec3(.016,.007,.012));
        float lash=blob(a,vec3(eye.x+.002,eye.y+.009,eye.z+.014),vec3(.015,.0022,.01));
        float browArc=blob(a,vec3(eye.x+.004,eye.y+.02-.12*(a.x-eye.x)*(a.x-eye.x)*40.,eye.z+.006),vec3(.019,.0032,.014));
        float tip=blob(a,vec3(0.,nose.y,nose.z),vec3(.01,.01,.012));
        float joints=blob(a,elbow,vec3(.04))+blob(a,knee,vec3(.05))+blob(a,vec3(a.x,a.y,a.z)*vec3(1.,0.,1.)+vec3(0.,min(a.y,-.75),0.),vec3(1.,.04,1.))*.6;
        col=mix(col,vec3(.72,.33,.29),lips*.75);
        col=mix(col,vec3(.93,.52,.47),cheek*(kind==2.?.42:.26)+tip*.18+joints*.16);
        if(kind==0.)col=mix(col,vec3(.80,.48,.44),blob(a,chest,vec3(.011,.011,.008))*.55);
        col*=1.-.22*lid;
        col=mix(col,brow*.6,browArc*(kind==1.?.85:.6)+lash*.5);
        float ndl=dot(n,sun),wrap=clamp((ndl+.4)/1.4,0.,1.);
        vec3 sky=mix(vec3(.30,.45,.47),vec3(.76,.78,.94),n.y*.5+.5);
        float ao=mix(1.,smoothstep(-.05,1.05,vAO),.85);
        vec3 light=sky*.52*ao+vec3(1.,.88,.74)*wrap*.95*mix(.75,1.,ao);
        vec3 sss=vec3(.30,.07,.03)*smoothstep(.05,.4,wrap)*(1.-smoothstep(.4,.8,wrap));
        vec3 c=col*light+col*sss;
        c+=vec3(1.,.86,.7)*pow(1.-max(dot(n,v),0.),3.2)*(.1+.25*max(-ndl,0.))*ao;
        c+=vec3(1.,.95,.88)*pow(max(dot(reflect(-v,n),sun),0.),26.)*.06;
        c=mix(c,vec3(.25,.45,.45),smoothstep(.04,-.03,vP.y)*.5);
        gl_FragColor=vec4(c,1.);
        ${OUT}
      }`
  });
}

function hairMaterial(colour, shine = .3) {
  return new T.ShaderMaterial({
    uniforms: {sun: {value: SUN}, tone: {value: lin(colour)}, shine: {value: shine}}, side: T.DoubleSide,
    vertexShader: `varying vec3 vP,vN,vT;varying vec2 vU;
      void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vU=uv;vT=normalize(mat3(modelMatrix)*vec3(0.,1.,0.));gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 sun,tone;uniform float shine;varying vec3 vP,vN,vT;varying vec2 vU;
      void main(){
        vec3 n=normalize(vN),v=normalize(cameraPosition-vP);
        if(dot(n,v)<0.)n=-n;
        float strand=.78+.22*sin(vU.x*220.+sin(vU.y*31.)*2.)*sin(vU.y*57.+vU.x*9.);
        float wrap=clamp((dot(n,sun)+.35)/1.35,0.,1.);
        vec3 h=normalize(sun+v);
        float spec=pow(max(0.,1.-pow(dot(normalize(vT+n*.25),h),2.)),60.);
        vec3 sky=mix(vec3(.28,.40,.42),vec3(.72,.74,.88),n.y*.5+.5);
        vec3 c=tone*strand*(sky*.62+vec3(1.,.88,.74)*wrap*.95)+vec3(1.,.86,.66)*spec*shine*wrap;
        gl_FragColor=vec4(c,1.);
        ${OUT}
      }`
  });
}
const eyeMaterial = iris => new T.ShaderMaterial({
  uniforms: {sun: {value: SUN}, iris: {value: lin(iris)}},
  vertexShader: `varying vec3 vP,vN,vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vL=position;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform vec3 sun,iris;varying vec3 vP,vN,vL;
    void main(){
      vec3 p=normalize(vL),n=normalize(vN),v=normalize(cameraPosition-vP);
      float r=length(p.xy)*step(0.,p.z);
      vec3 c=vec3(.93,.90,.86);
      c=mix(c,iris*(.75+.35*sin(atan(p.y,p.x)*24.)*r*2.),smoothstep(.47,.43,r)*step(0.,p.z));
      c=mix(c,vec3(.04),smoothstep(.2,.17,r)*step(0.,p.z));
      c*=.55+.45*clamp(dot(n,sun)*.5+.6,0.,1.);
      c+=pow(max(dot(reflect(-v,n),sun),0.),120.)*.8;
      gl_FragColor=vec4(c,1.);
      ${OUT}
    }`
});
const plainMaterial = (colour, opts = {}) => new T.MeshStandardMaterial({color: colour, roughness: .6, ...opts});
const gold = plainMaterial(0xd9a24c, {metalness: .85, roughness: .32});

// A scalp shell made from the head's own vertices above the hairline, pushed out along their normals.
function scalp(base, depth) {
  const {rest, faces, weights, bones, id} = base, n = base.n;
  const eye = bones[id['eye.L']].head, top = new Set(['head', 'jaw', 'eye.L', 'eye.R']);
  for (const b of bones) if (b.parent >= 0 && top.has(bones[b.parent].name)) top.add(b.name);
  const headIds = new Set([...top].map(k => id[k]));
  const keep = new Uint8Array(n);
  for (let v = 0; v < n; v++) {
    let w = 0;
    for (let s = 0; s < 4; s++) if (headIds.has(weights[v * 8 + s * 2])) w += weights[v * 8 + s * 2 + 1];
    const x = Math.abs(rest[v * 3]), y = rest[v * 3 + 1], z = rest[v * 3 + 2] - eye.z;
    const line = eye.y + (z > .01 ? .05 : -.075 + .125 * Math.max(0, Math.min(1, (z + .07) / .08))) + (x > .055 && z > -.05 && z < .03 ? .028 : 0);
    keep[v] = w > 160 && y > line ? 1 : 0;
  }
  const geo = new T.BufferGeometry(), idx = [];
  for (let f = 0; f < faces.length; f += 4) {
    const [a, b, c, d] = faces.subarray(f, f + 4);
    if (keep[a] && keep[b] && keep[c] && keep[d]) idx.push(a, b, c, a, c, d);
  }
  geo.setAttribute('position', new T.BufferAttribute(rest.slice(), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const p = geo.attributes.position, nrm = geo.attributes.normal, uv = new Float32Array(n * 2);
  for (let v = 0; v < n; v++) if (keep[v]) {
    p.setXYZ(v, p.getX(v) + nrm.getX(v) * depth, p.getY(v) + nrm.getY(v) * depth, p.getZ(v) + nrm.getZ(v) * depth);
    uv[v * 2] = Math.atan2(p.getX(v), p.getZ(v)) / tau + .5; uv[v * 2 + 1] = p.getY(v) * 8;
  }
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}
// Bumpy little spheres for curls and beards.
function curls(points, radius, colourMat) {
  const list = points.map(([x, y, z, r = 1]) => {
    const g = new T.IcosahedronGeometry(radius * r * (.75 + rand() * .5), 1), q = g.attributes.position, s = rand() * 9;
    for (let k = 0; k < q.count; k++) {
      const f = 1 + .18 * Math.sin(q.getX(k) * 400 + s) * Math.sin(q.getY(k) * 380 + q.getZ(k) * 300);
      q.setXYZ(k, q.getX(k) * f + x, q.getY(k) * f + y, q.getZ(k) * f + z);
    }
    g.deleteAttribute('uv');
    return g;
  });
  const merged = mergeGeometries(list);
  list.forEach(g => g.dispose());
  merged.computeVertexNormals();
  const uv = new Float32Array(merged.attributes.position.count * 2).map(() => rand());
  merged.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return new T.Mesh(merged, colourMat);
}
function strands(list, mat) {
  const geos = list.map(({points, width}) => tube(points, t => width * (1 - .65 * t * t) * (.85 + .15 * Math.sin(t * 20)), 26, 5));
  const merged = mergeGeometries(geos);
  geos.forEach(g => g.dispose());
  return new T.Mesh(merged, mat);
}

// Long hair is laid each time the pose changes, from the posed head, neck and torso.
function layHair(style, P) {
  const out = [], g = vec(0, -1, 0);
  const head = P.head, up = P.headUp, fwd = P.headFwd, left = up.clone().cross(fwd).normalize();
  const at = (a, b, c) => head.clone().addScaledVector(left, a).addScaledVector(up, b).addScaledVector(fwd, c);
  if (style === 'venus') {
    // Gathered on the crown under her hands, then one heavy fall down her right side to the thigh.
    for (let i = 0; i < 110; i++) {
      const s = rand(), t = rand() - .5, len = .5 + rand() * .38;
      const root = at(-.035 - .045 * s, .075 + .03 * t, -.045 - .03 * rand());
      const pts = [root, at(-.085 - .03 * s, .02, -.08 + .04 * t)];
      const shoulder = P.rsho.clone().addScaledVector(left, -.03 - .06 * s).addScaledVector(fwd, -.1 + .06 * t);
      pts.push(shoulder.clone().addScaledVector(up, .06));
      for (let k = 1; k <= 4; k++) pts.push(shoulder.clone().addScaledVector(g, len * k / 4).addScaledVector(left, -.03 * k * (s - .3) - .02 * Math.sin(k + s * 6)).addScaledVector(fwd, .02 * k * t + .025 * Math.sin(k * 1.7 + t * 9)));
      out.push({points: pts, width: .0026 + rand() * .0028});
    }
    for (let i = 0; i < 26; i++) {
      const a = rand() * tau;
      out.push({points: [at(.03 * Math.cos(a), .06, -.03 + .02 * Math.sin(a)), at(.01, .1, -.05), P.lhand.clone().addScaledVector(up, .02)], width: .006});
    }
  } else if (style === 'flow' || style === 'wreath' || style === 'bun') {
    const count = style === 'flow' ? 60 : style === 'wreath' ? 46 : 22, len = style === 'flow' ? .62 : style === 'wreath' ? .36 : .16;
    for (let i = 0; i < count; i++) {
      const a = (rand() - .5) * 2.6, s = rand();
      const root = at(.07 * Math.sin(a), .05 + .03 * Math.cos(a), -.04 - .045 * Math.cos(a) * .5);
      const pts = [root, at(.085 * Math.sin(a) * 1.15, -.02, -.085 + .03 * Math.cos(a))];
      const drift = style === 'flow' ? left.clone().multiplyScalar(-.45).add(g.clone().multiplyScalar(.9)).normalize() : g.clone();
      let p = pts[1].clone();
      for (let k = 1; k <= 4; k++) {
        p = p.clone().addScaledVector(drift, len / 4).addScaledVector(left, .015 * Math.sin(k * 1.9 + s * 7)).addScaledVector(fwd, -.012 * k);
        pts.push(p);
      }
      out.push({points: pts, width: .005 + rand() * .004});
    }
  }
  return out;
}

// Small rounded wings: three overlapping rows of feathers fanned from the shoulder blades.
function wings(anchor, size) {
  const white = new T.MeshStandardMaterial({color: 0xfdf8f1, roughness: .9, side: T.DoubleSide});
  const dove = new T.MeshStandardMaterial({color: 0xe6e2e2, roughness: .9, side: T.DoubleSide});
  const feather = (len, wid) => surface(4, 9, (u, v) => {
    const w = wid * Math.sin(Math.PI * Math.min(1, v * 1.1 + .04)) ** .5 * (1 - .3 * v);
    return [(u - .5) * w, v * len, -.32 * len * v * v + .006 * Math.sin(u * Math.PI)];
  });
  const group = new T.Group();
  for (const side of [-1, 1]) {
    const wing = new T.Group();
    wing.position.set(side * .032, anchor.y + .01, anchor.z - .055);
    wing.rotation.set(-.35, side * .75, side * -.55);
    for (const [count, len, wid, from, to, mat, lift] of [[8, .21, .042, .1, 1.45, dove, 0], [7, .15, .046, .05, 1.05, white, .006], [6, .085, .04, 0, .8, white, .012]]) {
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1), m = new T.Mesh(feather(len * size * (.78 + .3 * Math.sin(t * Math.PI)), wid * size), mat);
        m.rotation.set(0, 0, side * -(from + (to - from) * t));
        m.position.set(side * .012 * t * size, .008 * t * size, lift + .002 * i);
        wing.add(m);
      }
    }
    group.add(wing);
  }
  return group;
}
function conchShell(length) {
  const shape = (u, t) => {
    const a = u * tau, whorl = t * 6 + u, ridge = Math.max(0, Math.sin(a * 8 + t * 14)) ** 6;
    const r = (.01 + .06 * t ** 1.3) * (.9 + .12 * Math.sin(whorl * tau) + .12 * ridge + .18 * t ** 7);
    return [r * Math.cos(a), length * t + t ** 6 * .04 * Math.cos(a), r * Math.sin(a)];
  };
  const g = new T.Group();
  g.add(new T.Mesh(surface(48, 50, shape), new T.MeshStandardMaterial({color: 0xefe0c8, roughness: .45, side: T.DoubleSide})));
  g.add(new T.Mesh(surface(48, 10, (u, t) => { const [x, y, z] = shape(u, .6 + t * .4); return [x * t * .95, y, z * t * .95]; }), new T.MeshStandardMaterial({color: 0xd9a08a, roughness: .5, side: T.DoubleSide})));
  g.add(new T.Mesh(tube(Array.from({length: 49}, (_, i) => vec(...shape(i / 48, 1))), .004, 64, 5, true), gold));
  return g;
}

export function actor(base, a, colour) {
  const spec = SPECS[a.id] || {}, st = stage(base, a), group = new T.Group();
  group.name = a.name;
  group.position.copy(st.root);
  group.scale.setScalar(st.scale);
  const hi = a.id === 'venus' ? (base.sub ??= subdivide(base)) : null;
  const geo = new T.BufferGeometry(), raw = new Float32Array(base.n * 3);
  geo.setIndex(new T.BufferAttribute(hi ? hi.index : base.index, 1));
  geo.setAttribute('rest', new T.BufferAttribute(hi ? hi.evaluate(base.rest) : base.rest, 3));
  geo.setAttribute('visibility', new T.BufferAttribute(new Float32Array(hi ? hi.count : base.n).fill(1), 1));
  const body = new T.Mesh(geo, skinMaterial(base, a, colour));
  body.name = a.name + ' · 身体';
  group.add(body);
  const headPivot = new T.Group(), chestPivot = new T.Group();
  group.add(headPivot, chestPivot);
  const bone = k => base.bones[base.id[k]];
  // Eyes and scalp ride on the head bone, so they are built in rest space relative to its head.
  const h0 = bone('head').head;
  const eyeR = a.type === 'A' ? .0108 : .0118;
  for (const k of ['eye.L', 'eye.R']) {
    const e = new T.Mesh(new T.SphereGeometry(eyeR, 20, 14), eyeMaterial(IRIS[a.type]));
    e.position.copy(bone(k).head).sub(h0).add(vec(0, 0, -.002));
    headPivot.add(e);
  }
  const hairColour = HAIR[a.id] || PUTTI[(a.id.charCodeAt(0) + a.id.length) % PUTTI.length];
  const hm = hairMaterial(hairColour, a.type === 'M' ? .15 : .32);
  const cap = new T.Mesh(scalp(base, a.type === 'A' ? .006 : .005), hm);
  cap.position.copy(h0).negate();
  headPivot.add(cap);
  const style = spec.hair || 'curls', eye = bone('eye.L').head;
  if (style === 'curls' || style === 'beard') {
    const pts = [], R = a.type === 'A' ? .062 : .078, c = vec(0, eye.y + (a.type === 'A' ? .035 : .045), eye.z - .065);
    for (let i = 0; i < (a.type === 'A' ? 70 : 90); i++) {
      const phi = Math.acos(1 - 1.6 * rand()), th = rand() * tau;
      const p = vec(Math.sin(phi) * Math.cos(th) * R * .95, Math.cos(phi) * R * .92, Math.sin(phi) * Math.sin(th) * R * 1.08).add(c);
      if (p.z > eye.z - .01 && p.y < eye.y + .045) continue;
      pts.push([p.x - h0.x, p.y - h0.y, p.z - h0.z]);
    }
    if (style === 'beard') for (let i = 0; i < 46; i++) {
      const t = rand() * 2 - 1, y = eye.y - .07 - .045 * (1 - t * t) * rand();
      pts.push([t * .055, y - h0.y, eye.z + .02 - .05 * t * t - h0.z, 1.1]);
    }
    headPivot.add(curls(pts, a.type === 'A' ? .015 : .017, hm));
  }
  if (style === 'bun') headPivot.add(curls(Array.from({length: 26}, () => [(rand() - .5) * .05, eye.y + .02 - h0.y + (rand() - .5) * .05, eye.z - .14 - h0.z + rand() * .02, 1.5]), .016, hm));
  if (style === 'wreath') {
    const leaf = new T.MeshStandardMaterial({color: 0x5f6e3a, roughness: .7, side: T.DoubleSide}), berry = plainMaterial(0x7a3a2a);
    const ring = new T.Group();
    for (let i = 0; i < 30; i++) {
      const t = i / 30 * tau, l = new T.Mesh(new T.SphereGeometry(1, 8, 6), i % 5 ? leaf : berry);
      l.position.set(Math.sin(t) * .088, eye.y + .055 + .012 * Math.cos(t) - h0.y, eye.z - .055 + Math.cos(t) * .1 - h0.z);
      l.scale.set(.012, .026, .006); l.rotation.set(0, t, i % 2 ? .7 : -.7);
      ring.add(l);
    }
    headPivot.add(ring);
  }
  let feathers = null;
  if (a.type === 'A') { feathers = wings(bone('spine01').head, spec.wings ?? 1); chestPivot.add(feathers); }
  const props = new T.Group();
  group.add(props);
  const sash = a.type === 'A' ? new T.MeshStandardMaterial({color: [0xf2e4c8, 0xc8dcd6, 0xf0c4b4, 0xd6d0ea][a.id.charCodeAt(0) % 4], roughness: .85, side: T.DoubleSide}) : null;
  let hairMesh = null;
  const guide = new T.Group();
  guide.visible = false;
  group.add(guide);
  const edits = {}, rig = {edits, pose: null};
  const nodes = new T.MeshBasicMaterial({color: 0xffe4b0, depthTest: false, depthWrite: false, transparent: true});
  const links = new T.MeshBasicMaterial({color: 0x1d6a66, depthTest: false, depthWrite: false, transparent: true});
  const GUIDE = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head',
    ...['.L', '.R'].flatMap(s => ['clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', 'finger3-1', 'finger3-2', 'pelvis', 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot', 'toe3-1'].map(k => k + s))];
  function at(k) { return rig.pose.H[base.id[k]]; }
  function sync() {
    rig.pose = solve(base, st.goal, edits);
    const pos = skin(base, rig.pose, raw), out = hi ? hi.evaluate(pos) : pos;
    if (geo.attributes.position) { geo.attributes.position.array.set(out); geo.attributes.position.needsUpdate = true; }
    else geo.setAttribute('position', new T.BufferAttribute(out.slice(), 3));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    const qh = rig.pose.Q[base.id.head];
    headPivot.position.copy(at('head')); headPivot.quaternion.copy(qh);
    chestPivot.quaternion.copy(rig.pose.Q[base.id.spine01]);
    chestPivot.position.copy(at('spine01')).sub(bone('spine01').head.clone().applyQuaternion(rig.pose.Q[base.id.spine01]));
    if (hairMesh) { hairMesh.geometry.dispose(); props.remove(hairMesh); hairMesh = null; }
    const P = {head: at('head').clone().add(vec(0, .06, 0).applyQuaternion(qh)), headUp: vec(0, 1, 0).applyQuaternion(qh), headFwd: vec(0, 0, 1).applyQuaternion(qh),
      rsho: at('upperarm01.R'), lhand: at('finger3-1.L')};
    const list = layHair(style, P);
    if (list.length) { hairMesh = strands(list, hm); props.add(hairMesh); }
    for (const c of [...props.children]) if (c !== hairMesh) { c.traverse(o => o.geometry?.dispose()); props.remove(c); }
    if (spec.conch) {
      const mouth = at('head').clone().add(vec(0, -.03, .11).applyQuaternion(qh)), hand = at('finger3-1.R');
      // The trumpet runs from the lips past the hand; for the foreground triton the wide whorls sit at the mouth.
      const len = Math.max(.22, mouth.distanceTo(hand) + .14), shell = conchShell(len), wideAtMouth = spec.conch === 'F';
      shell.position.copy(wideAtMouth ? mouth.clone().addScaledVector(hand.clone().sub(mouth).normalize(), len) : mouth);
      shell.quaternion.setFromUnitVectors(vec(0, 1, 0), (wideAtMouth ? mouth.clone().sub(hand) : hand.clone().sub(mouth)).normalize());
      props.add(shell);
    }
    if (spec.torch) {
      const hand = at('finger3-1.R'), up = at('finger3-1.R').clone().sub(at('wrist.R')).normalize();
      const torch = new T.Group();
      torch.add(new T.Mesh(new T.CylinderGeometry(.008, .011, .32, 8), plainMaterial(0x6b4a2c)));
      const flame = new T.Mesh(new T.ConeGeometry(.035, .12, 12), new T.MeshBasicMaterial({color: 0xffc070, transparent: true, opacity: .85}));
      flame.position.y = .2; torch.add(flame);
      torch.position.copy(hand); torch.quaternion.setFromUnitVectors(vec(0, 1, 0), up.add(vec(0, .6, 0)).normalize());
      props.add(torch);
    }
    if (spec.bow) {
      // A recurved bow with its string, held upright in the right hand.
      const hand = at('finger3-1.R'), arc = Array.from({length: 17}, (_, i) => { const t = i / 16 - .5; return [-.07 * Math.cos(t * Math.PI) + .025 * Math.sin(t * Math.PI * 2) ** 3 * 0, t * .44, 0]; });
      arc[0][0] += .012; arc[16][0] += .012;
      const bow = new T.Group();
      bow.add(new T.Mesh(tube(arc, t => .006 * (1 - .5 * Math.abs(t - .5)), 40, 6), gold));
      bow.add(new T.Mesh(tube([arc[0], [0, 0, 0], arc[16]].map(p => p.slice()), .0012, 4, 3), plainMaterial(0xf0e6d0)));
      bow.position.copy(hand); bow.rotation.set(0, 0, .5);
      props.add(bow);
      const quiverHand = at('finger3-1.L'), arrows = new T.Group();
      for (let i = 0; i < 3; i++) {
        const arr = new T.Mesh(new T.CylinderGeometry(.003, .003, .34, 5), plainMaterial(0xc9a26a));
        arr.position.set((i - 1) * .012, .08, 0); arr.rotation.z = (i - 1) * .1; arrows.add(arr);
      }
      arrows.position.copy(quiverHand); props.add(arrows);
    }
    if (sash) {
      const s1 = at('upperarm01.R'), h1 = at('upperleg01.L'), mid = s1.clone().lerp(h1, .5).add(vec(0, 0, .06).applyQuaternion(rig.pose.Q[base.id.spine03]));
      const tail = h1.clone().add(vec(.08, -.12, -.06).applyQuaternion(rig.pose.Q[base.id.root]));
      const curve = new T.CatmullRomCurve3([s1.clone().add(vec(0, .03, 0)), mid, h1.clone().add(vec(0, 0, .05)), tail]);
      const ribbon = surface(40, 1, (u, v) => { const p = curve.getPointAt(u), w = (v - .5) * .045; return [p.x + w * .4, p.y + w, p.z + w * .3]; });
      props.add(new T.Mesh(ribbon, sash));
    }
    if (guide.visible) drawGuide();
  }
  function drawGuide() {
    guide.children.forEach(o => o.geometry.dispose());
    guide.clear();
    const r = a.type === 'A' ? .012 : .018, geos = [], lines = [];
    for (const k of GUIDE) {
      const b = bone(k), s = at(k), e = b.tail.clone().sub(b.head).applyQuaternion(rig.pose.Q[base.id[k]]).add(s);
      geos.push(new T.SphereGeometry(r, 8, 6).translate(s.x, s.y, s.z));
      const len = s.distanceTo(e);
      if (len > 1e-4) {
        const c = new T.CylinderGeometry(r * .35, r * .5, len, 6), m = new T.Matrix4().compose(s.clone().lerp(e, .5), new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), e.clone().sub(s).normalize()), vec(1, 1, 1));
        lines.push(c.applyMatrix4(m));
      }
    }
    const a1 = new T.Mesh(mergeGeometries(lines), links), a2 = new T.Mesh(mergeGeometries(geos), nodes);
    a1.renderOrder = 500; a2.renderOrder = 501;
    guide.add(a1, a2);
  }
  sync();
  return {p: a, spec, group, guide, body, rig, st, sync, drawGuide, feathers, get joints() { return rig.pose; }, at};
}
