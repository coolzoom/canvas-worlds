import * as T from 'three';
import {layers} from '../src/contours.js';
import {add, group, material, rand, surface, pi, tau, OUT, H_IMG} from './art.js';
import {waterHeight} from './sea.js';

// Doves, the birds of Venus, circle the shell. Each has a body, a head and two jointed wings.
function doves(scene) {
  const white = material(0xf7f1e6, {roughness: .8, side: T.DoubleSide}), grey = material(0xb9b7b8, {roughness: .8, side: T.DoubleSide});
  const beak = material(0xd99a7a), flock = [];
  for (let i = 0; i < 12; i++) {
    const g = group(scene), wings = [];
    add(g, new T.SphereGeometry(1, 12, 8), white).scale.set(.07, .07, .19);
    add(g, new T.SphereGeometry(.055, 10, 8), white, 0, .05, -.17);
    add(g, new T.ConeGeometry(.012, .05, 6), beak, 0, .045, -.235).rotation.x = -pi / 2;
    add(g, surface(4, 3, (u, v) => [(u - .5) * (.07 + .12 * v), -.01, .14 + .17 * v]), white);
    for (const side of [-1, 1]) {
      const shoulder = group(g, side * .05, .03, -.02), tip = group(shoulder, side * .24, 0, .02);
      add(shoulder, surface(8, 5, (u, v) => [side * u * .25, .02 * Math.sin(pi * u), (v - .5) * (.17 - .05 * u)]), white);
      add(tip, surface(8, 5, (u, v) => [side * u * .26, -.02 * u * u, (v - .5) * .13 * (1 - u * .8) + .05 * u]), grey);
      wings.push({side, shoulder, tip});
    }
    g.scale.setScalar(.8 + rand() * .5);
    flock.push({g, wings, a: rand() * tau, r: 7 + rand() * 9, y: 3 + rand() * 4.5, speed: .12 + rand() * .07, beat: 7 + rand() * 2});
  }
  return t => flock.forEach(({g, wings, a, r, y, speed, beat}) => {
    const q = a + t * speed;
    g.position.set(r * Math.cos(q), y + .5 * Math.sin(q * 2.7), r * Math.sin(q));
    g.rotation.set(0, -q, .18 * Math.sin(q * 2));
    const glide = Math.max(0, Math.sin(t * .6 + a * 3)) ** 2;
    for (const {side, shoulder, tip} of wings) {
      const f = Math.sin(t * beat + a * 5) * (1 - glide);
      shoulder.rotation.z = side * (.15 + .7 * f);
      tip.rotation.z = side * (.1 + .45 * Math.sin(t * beat + a * 5 - 1.1) * (1 - glide));
    }
  });
}
// Rose petals drift on the water around the shell, and a few still fall through the air.
function petals(scene) {
  const geo = surface(5, 5, (u, v) => { const a = (u - .5) * 2.2; return [.045 * Math.sin(a) * v, .012 * v * v, .055 * Math.cos(a) * v]; });
  const mesh = new T.InstancedMesh(geo, material(0xffffff, {side: T.DoubleSide, roughness: .6}), 48);
  const dummy = new T.Object3D(), list = [], tones = [0xf6c1c0, 0xfbdcd2, 0xfff3ea, 0xf0a9a8].map(c => new T.Color(c));
  for (let i = 0; i < mesh.count; i++) {
    list.push({a: rand() * tau, r: .85 + rand() * 1.9, f: rand() * 6, s: .6 + rand() * .5, air: i < 10});
    mesh.setColorAt(i, tones[i % 4]);
  }
  mesh.frustumCulled = false;
  scene.add(mesh);
  return t => {
    list.forEach(({a, r, f, s, air}, i) => {
      const q = a + t * .03 * (air ? 2 : 1), x = r * Math.cos(q), z = r * Math.sin(q);
      const y = air ? 3.5 - ((t * .22 + f) % 3.5) : waterHeight(x, z, t) + .01;
      dummy.position.set(x, Math.max(y, waterHeight(x, z, t) + .01), z);
      dummy.rotation.set(air ? t + f : .1 * Math.sin(t + f), f + t * .2, air ? t * .7 + f : 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}
// The painted putti appear in the clouds behind Venus, cut out along the traced contours.
function vision(scene, photo) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round(1024 * 720 / 1000);
  const g = c.getContext('2d');
  g.scale(1024 / 1000, 1024 / 1000);
  g.filter = 'blur(3px)';
  g.fillStyle = '#fff';
  for (const l of layers.slice(0, 3)) g.fill(new Path2D(l.path), 'evenodd');
  const matte = new T.CanvasTexture(c);
  const patch = surface(40, 30, (u, v) => {
    const yaw = (u - .5) * .62 + .04, pitch = .26 + (1 - v) * .4;
    return [90 * Math.sin(yaw) * Math.cos(pitch), 90 * Math.sin(pitch) - 6, -90 * Math.cos(yaw) * Math.cos(pitch)];
  });
  const mesh = add(scene, patch, new T.ShaderMaterial({
    uniforms: {photo: {value: photo}, matte: {value: matte}},
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D photo,matte;varying vec2 vU;
      void main(){
        vec2 img=vec2(vU.x,1.-vU.y*720./${H_IMG.toFixed(2)});
        float m=texture2D(matte,vec2(vU.x,1.-vU.y)).a;
        m*=smoothstep(0.,.08,vU.x)*smoothstep(1.,.92,vU.x)*smoothstep(0.,.1,vU.y);
        vec3 c=texture2D(photo,img).rgb;
        c=mix(c,vec3(1.,.9,.8),.22)*1.08;
        gl_FragColor=vec4(c,m*.62);
        ${OUT}
      }`
  }));
  mesh.renderOrder = -4;
  mesh.name = '云中小爱神 · 原画剪影';
}
export function air(scene, photo) {
  const birds = doves(scene), flowers = petals(scene);
  if (photo) vision(scene, photo);
  return t => { birds(t); flowers(t); };
}
