import * as T from 'three';
import {add, group, merge, material, rand, surface, tube, vec, pi, tau, OUT} from './art.js';
import {waterHeight} from './sea.js';

// Compass: looking at Venus from the painter's place is looking west. +x is north, +z is east.
const marble = material(0xf1e6d6, {roughness: .5}), shade = material(0xd8c8b2, {roughness: .6}), gold = material(0xd9a24c, {metalness: .85, roughness: .32});
const tile = material(0xb4583a, {roughness: .7}), bronze = material(0x7d5a36, {metalness: .7, roughness: .45});
const wood = material(0x5a3522, {roughness: .8, side: T.DoubleSide}), pitch = material(0x2a1d18, {roughness: .6, side: T.DoubleSide});
const ochre = material(0xa4442c, {roughness: .7, side: T.DoubleSide}), azure = material(0x2c5d73, {roughness: .6, side: T.DoubleSide});
const cloth = material(0xf3e2c2, {roughness: .9, side: T.DoubleSide});
const rocks = [0xa48f7d, 0x8f857f, 0x9c7e68, 0xb9a48f, 0x77706c].map(c => material(c, {roughness: .95}));
const greens = [0x2f3f28, 0x3a4c2e, 0x243329, 0x46553a].map(c => material(c, {roughness: .9}));
const olive = material(0x7d8a6a, {roughness: .9});
// Stone and foliage get a painted grain from their object-space position.
function grain(mat, kind) {
  mat.customProgramCacheKey = () => kind;
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vObj;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = `varying vec3 vObj;
      float gh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+1.),f.x),f.y),f.z);}
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float g1=gn(vObj*1.3),g2=gn(vObj*5.1+g1),g3=gn(vObj*19.);
      ${kind === 'leaf' ? 'diffuseColor.rgb*=.55+.55*g1+.4*g2*g3;' : kind === 'rock' ? 'diffuseColor.rgb*=.62+.38*g1+.22*g2+.1*g3;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.37,.3),smoothstep(.15,-.3,vObj.y)*.6);' :
        'diffuseColor.rgb*=.9+.08*g1+.05*g2-.08*smoothstep(.96,1.,sin(g1*9.+vObj.y*3.));'}`);
  };
}
rocks.forEach(m => grain(m, 'rock'));
[...greens, olive].forEach(m => grain(m, 'leaf'));
[marble, shade].forEach(m => grain(m, 'marble'));

const box = (g, m, x, y, z, w, h, d) => add(g, new T.BoxGeometry(w, h, d), m, x, y, z);
const cyl = (g, m, x, y, z, r, h, b = r, n = 24) => add(g, new T.CylinderGeometry(r, b, h, n), m, x, y, z);
function boulder(g, x, y, z, r, h, m = rocks[Math.floor(rand() * rocks.length)]) {
  const geo = new T.IcosahedronGeometry(1, 3), p = geo.attributes.position, s = rand() * 9;
  for (let k = 0; k < p.count; k++) {
    const a = p.getX(k), b = p.getY(k), c = p.getZ(k);
    const f = 1 + .16 * Math.sin(a * 4.1 + s) * Math.sin(b * 3.7 + c * 2.3) + .07 * Math.sin(a * 11 + b * 9 + s);
    p.setXYZ(k, a * f, Math.max(-.35, b * f), c * f);
  }
  geo.computeVertexNormals();
  const o = add(g, geo, m, x, y, z);
  o.scale.set(r, h, r * (.7 + .5 * rand()));
  o.rotation.y = rand() * tau;
  return o;
}
function cypress(g, x, y, z, h) {
  cyl(g, wood, x, y + h * .1, z, .03 * h, h * .2, .045 * h, 6);
  const geo = new T.LatheGeometry(Array.from({length: 9}, (_, i) => {
    const t = i / 8;
    return new T.Vector2(h * .075 * Math.sin(Math.min(1, t * 1.12) * pi) ** .6 * (1 - t * .3), t * h);
  }), 9);
  const o = add(g, geo, greens[Math.floor(rand() * greens.length)], x, y + h * .12, z);
  o.rotation.y = rand() * tau;
}
function oliveTree(g, x, y, z, s) {
  add(g, tube([[0, 0, 0], [.1 * s, .5 * s, .05 * s], [-.05 * s, 1 * s, .1 * s]], t => .09 * s * (1 - t * .5), 8, 5), wood, x, y, z);
  for (let i = 0; i < 5; i++) {
    const o = add(g, new T.IcosahedronGeometry(1, 1), olive, x + (rand() - .5) * s, y + s * (1 + rand() * .4), z + (rand() - .5) * s);
    o.scale.set(s * .55, s * .32, s * .5);
  }
}
function column(g, x, y, z, h, r, broken = 0) {
  const flutes = 20, top = h - (broken ? 0 : r * 1.3);
  add(g, new T.LatheGeometry([[0, 0], [r * 1.25, 0], [r * 1.25, r * .3], [r * 1.05, r * .45]].map(p => new T.Vector2(...p)), 24), marble, x, y, z);
  const shaft = surface(flutes * 3, 6, (u, v) => {
    const a = u * tau, flute = 1 - .045 * Math.abs(Math.sin(a * flutes / 2)), R = r * (1 - .14 * v) * flute;
    const cut = broken ? broken * (.6 + .4 * Math.sin(a * 3 + x)) * v ** 8 : 0;
    return [R * Math.cos(a), r * .45 + (top - r * .45) * v - cut, -R * Math.sin(a)];
  });
  add(g, shaft, marble, x, y, z);
  if (!broken) {
    add(g, new T.LatheGeometry([[r * .86, 0], [r * 1.25, r * .5], [r * 1.25, r * .62], [0, r * .62]].map(p => new T.Vector2(...p)), 24), marble, x, y + top, z);
    box(g, marble, x, y + h - r * .34, z, r * 2.7, r * .68, r * 2.7);
  }
}

// South headland across the water on the left of the view: cliffs, cypresses and a Doric temple.
function headland(scene) {
  const g = group(scene, -44, 0, -40);
  g.rotation.y = .45;
  for (let i = 0; i < 70; i++) {
    const a = rand() * tau, r = rand() ** .6 * 15;
    boulder(g, Math.cos(a) * r, -.4, Math.sin(a) * r * .8, 2.2 + rand() * 3.4, Math.max(.8, 9.5 - r * .55 + rand() * 2));
  }
  for (let j = 0; j < 3; j++) box(g, j % 2 ? shade : marble, 0, 7.6 + j * .32, 0, 13.4 - j * .8, .32, 8.6 - j * .8);
  for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) if (k === 0 || k === 3 || i === 0 || i === 5) column(g, -5 + i * 2, 8.56, -2.7 + k * 1.8, 5.2, .36);
  box(g, marble, 0, 14.15, 0, 11.6, .55, 6.8);
  for (let i = 0; i < 16; i++) box(g, i % 2 ? shade : marble, -5.6 + i * .747, 14.75, 3.42, .5, .62, .1);
  box(g, marble, 0, 15.2, 0, 11.9, .3, 7);
  const pediment = new T.Shape();
  pediment.moveTo(-6, 0); pediment.lineTo(6, 0); pediment.lineTo(0, 1.6); pediment.closePath();
  for (const s of [-1, 1]) add(g, new T.ExtrudeGeometry(pediment, {depth: .3, bevelEnabled: false}), marble, 0, 15.35, s * 3.35 - .15);
  for (const s of [-1, 1]) { const roof = box(g, tile, s * 3.05, 16.05, 0, 6.4, .14, 7.2); roof.rotation.z = -s * .26; }
  for (let i = 0; i < 26; i++) {
    const a = rand() * tau, r = 6 + rand() * 7;
    cypress(g, Math.cos(a) * r, Math.max(0, 9 - r * .55), Math.sin(a) * r * .8, 3 + rand() * 4);
  }
  for (let i = 0; i < 8; i++) oliveTree(g, (rand() - .5) * 18, 5 + rand() * 2, (rand() - .5) * 10, 1.4 + rand());
  merge(g);
  return {x: -44, z: -40, r: 17, h: 18};
}
// North islet on the right: a round tholos among cypresses.
function islet(scene) {
  const g = group(scene, 30, 0, -24);
  for (let i = 0; i < 34; i++) {
    const a = rand() * tau, r = rand() ** .7 * 8;
    boulder(g, Math.cos(a) * r, -.3, Math.sin(a) * r, 1.6 + rand() * 2.4, Math.max(.6, 4.4 - r * .4 + rand()));
  }
  cyl(g, shade, 0, 4.3, 0, 3.6, .5, 3.8, 40);
  cyl(g, marble, 0, 4.7, 0, 3.3, .3, 3.4, 40);
  for (let i = 0; i < 12; i++) { const a = i / 12 * tau; column(g, Math.cos(a) * 2.8, 4.85, Math.sin(a) * 2.8, 3.6, .2); }
  cyl(g, marble, 0, 8.65, 0, 3.15, .5, 3.15, 40);
  cyl(g, gold, 0, 8.95, 0, 3.2, .1, 3.2, 40);
  add(g, new T.ConeGeometry(3.35, 1.8, 40), tile, 0, 9.9, 0);
  add(g, new T.SphereGeometry(.22, 12, 8), gold, 0, 10.9, 0);
  for (let i = 0; i < 12; i++) { const a = rand() * tau, r = 4.5 + rand() * 3; cypress(g, Math.cos(a) * r, 2.6, Math.sin(a) * r, 2.5 + rand() * 3); }
  merge(g);
  return {x: 30, z: -24, r: 9, h: 11};
}
// A trireme: two banks of oars, a square sail and the painted eye on the bow.
function ship(scene, x, z, yaw, size, oars = true) {
  const s = group(scene, x, 0, z);
  s.rotation.y = yaw;
  s.scale.setScalar(size);
  const g = group(s);
  const hull = (u, v) => {
    const a = 2 * u - 1, q = Math.abs(a) ** 3.2;
    return [a * 7.2, .2 + 1.2 * v + q * (.9 + .5 * v) + (a > .9 ? (a - .9) * 4 * v : 0), 1.25 * (1 - a * a) ** .8 * Math.sqrt(.15 + .85 * v)];
  };
  for (const side of [-1, 1]) {
    add(g, surface(60, 6, (u, v) => { const [px, py, pz] = hull(u, v); return [px, py - .45, pz * side]; }), wood);
    add(g, surface(60, 1, (u, v) => { const [px, py, pz] = hull(u, .78 + v * .12); return [px, py - .44, pz * side * 1.01]; }), ochre);
    add(g, surface(60, 1, (u, v) => { const [px, py, pz] = hull(u, .3 + v * .1); return [px, py - .44, pz * side * 1.01]; }), azure);
    const eye = add(g, new T.CircleGeometry(.22, 16), material(0xf3ecd8, {side: T.DoubleSide}), 6.1, .55, side * .62);
    eye.rotation.y = side > 0 ? .5 : pi - .5;
    add(g, new T.CircleGeometry(.1, 12), pitch, 6.1 + .01, .55, side * .64).rotation.y = side > 0 ? .5 : pi - .5;
    if (oars) for (let bank = 0; bank < 2; bank++) for (let i = 0; i < 14; i++) {
      const px = -4.6 + i * .7, py = .35 + bank * .38, pz = side * (1.05 + bank * .1);
      const o = add(g, new T.CylinderGeometry(.03, .03, 3.4, 5), wood, px, py - .5, pz + side * 1.4);
      o.rotation.x = side * (1.15 + bank * .08);
    }
    add(g, tube([[-6.4, 1.3, side * .45], [-7.3, .9, side * .9], [-7.6, -.3, side * 1.1]], .07, 12, 5), wood);
  }
  box(g, wood, 0, .95, 0, 12, .1, 1.9);
  add(g, tube([[-7, 1.4, 0], [-7.8, 2.3, 0], [-7.6, 3.1, 0], [-7.1, 3.3, 0]], t => .16 * (1 - t * .6), 16, 6), wood);
  add(g, tube([[7, 1.5, 0], [7.8, 1.2, 0], [8.4, .4, 0]], t => .12 * (1 - t * .4), 12, 6), bronze);
  cyl(g, wood, .6, 5, 0, .09, 8.2, .12, 10);
  const yard = cyl(g, wood, .6, 8.4, 0, .07, 8, .07, 8);
  yard.rotation.x = pi / 2;
  const sail = (u, v) => [.6 + .35 * Math.sin(v * pi) * (.6 + .4 * Math.sin(u * pi)), 8.3 - v * 4.6, (u - .5) * 7.6];
  add(g, surface(28, 14, sail), cloth);
  for (const u of [.18, .5, .82]) add(g, surface(2, 14, (a, v) => { const p = sail(u + (a - .5) * .05, v); p[0] += .02; return p; }), ochre);
  merge(g);
  return s;
}
// The seaside gallery: a marble terrace where the original painting hangs in a gilded aedicula.
function gallery(scene, photo) {
  const g = group(scene, 10.5, 0, 9);
  g.rotation.y = -2.3;
  const stone = group(g);
  for (let i = 0; i < 4; i++) cyl(stone, i % 2 ? shade : marble, 0, -.35 + i * .22, 0, 4.4 - i * .32, .22, 4.4 - i * .32, 48);
  box(stone, marble, 0, 2.15, -.3, 3.3, 3.6, .5);
  for (const s of [-1, 1]) {
    box(stone, marble, s * 1.85, 2.2, .05, .42, 3.7, .42);
    box(stone, gold, s * 1.85, 4.12, .05, .5, .14, .5);
  }
  box(stone, marble, 0, 4.35, .05, 4.3, .36, .6);
  const shape = new T.Shape();
  shape.moveTo(-2.25, 0); shape.lineTo(2.25, 0); shape.lineTo(0, .8); shape.closePath();
  add(stone, new T.ExtrudeGeometry(shape, {depth: .5, bevelEnabled: false}), marble, 0, 4.53, -.2);
  add(stone, new T.SphereGeometry(.14, 12, 8), gold, 0, 5.38, .05);
  for (const s of [-1, 1]) {
    cyl(stone, bronze, s * 3, .9, 1.2, .2, .7, .32, 16);
    add(stone, new T.IcosahedronGeometry(.55, 1), olive, s * 3, 1.6, 1.2).scale.set(1, 1.3, 1);
  }
  box(stone, gold, 0, 2.2, .02, 2.12, 2.94, .1);
  box(stone, bronze, 0, .55, .1, .8, .22, .04);
  merge(stone);
  const canvas = add(g, new T.PlaneGeometry(1.96, 2.77), new T.ShaderMaterial({
    uniforms: {photo: {value: photo}},
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D photo;varying vec2 vU;void main(){gl_FragColor=vec4(texture2D(photo,vU).rgb*.97,1.);${OUT}}`
  }), 0, 2.2, .08);
  canvas.name = '原画 · 海上画廊';
  return {x: 10.5, z: 9, r: 4.6, h: 6, group: g};
}
function ruins(scene) {
  const g = group(scene);
  for (const [x, z, h, b] of [[-14, -7, 2.4, .5], [-15.5, -5, 1.2, .4], [-13, -3.5, 3.6, .7], [16, 2, 2.8, .6], [17.2, 4, 1.4, .3], [14.8, 5.6, 3.2, 0]]) {
    column(g, x, -.6, z, h, .32, b);
    for (let k = 0; k < 4; k++) boulder(g, x + (rand() - .5) * 2.4, -.35, z + (rand() - .5) * 2.4, .4 + rand() * .6, .4 + rand() * .5);
  }
  merge(g);
}

export function coast(scene, photo) {
  const blocks = [headland(scene), islet(scene)];
  ruins(scene);
  const hall = gallery(scene, photo);
  blocks.push(hall);
  const ships = [ship(scene, -26, -30, .5, .9), ship(scene, 38, 6, -2.1, .75), ship(scene, -40, 12, 2.4, .55, false)];
  for (const [x, z] of [[-14, -7], [-15.5, -5], [-13, -3.5], [16, 2], [17.2, 4], [14.8, 5.6]]) blocks.push({x, z, r: 1.3, h: 4});
  function update(t) {
    ships.forEach((s, i) => {
      s.position.y = waterHeight(s.position.x, s.position.z, t) * .6;
      s.rotation.z = .025 * Math.sin(t * .7 + i * 2);
      s.rotation.x = .015 * Math.sin(t * .9 + i);
    });
  }
  update.blocks = blocks;
  update.gallery = hall;
  return update;
}
