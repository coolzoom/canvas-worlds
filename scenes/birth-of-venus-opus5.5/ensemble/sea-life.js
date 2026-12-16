// Dolphins placed from the painting: the one carrying the putti dives toward the viewer, a second
// shows its flukes beside the shell, a third rolls past the sea gods on the right.
import * as T from 'three';
import {surface, tube, OUT, SUN} from '../immersion/art.js';
import {unproject} from './poses.js';

const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tau = Math.PI * 2;
const hide = new T.ShaderMaterial({
  uniforms: {sun: {value: SUN}}, side: T.DoubleSide,
  vertexShader: 'varying vec3 vP,vN;varying float vY;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vY=normal.y;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `uniform vec3 sun;varying vec3 vP,vN;varying float vY;
    void main(){
      if(vP.y<-.04)discard;
      vec3 n=normalize(vN),v=normalize(cameraPosition-vP);if(dot(n,v)<0.)n=-n;
      vec3 back=vec3(.16,.21,.26),belly=vec3(.62,.62,.62);
      vec3 c=mix(belly,back,smoothstep(-.4,.3,vY));
      float wrap=clamp((dot(n,sun)+.3)/1.3,0.,1.);
      c=c*(.42+.7*wrap)+vec3(.9,.95,1.)*pow(max(dot(reflect(-v,n),sun),0.),50.)*.5;
      c+=vec3(.5,.7,.8)*pow(1.-max(dot(n,v),0.),3.)*.18;
      gl_FragColor=vec4(c,1.);
      ${OUT}
    }`
});
// A dolphin 2.2 m long along +z, made of lofted sections, fins and flukes.
function body() {
  const g = new T.Group();
  const spine = new T.CatmullRomCurve3([[0, 0, -1.1], [0, .04, -.75], [0, .1, -.2], [0, .1, .35], [0, .06, .75], [0, .03, .98], [0, .0, 1.12]].map(p => vec(...p)));
  const radius = [.04, .12, .24, .26, .19, .09, .05], R = t => { const k = t * 6, i = Math.min(5, Math.floor(k)); return radius[i] + (radius[i + 1] - radius[i]) * (k - i); };
  g.add(new T.Mesh(surface(28, 60, (u, t) => {
    const c = spine.getPoint(t), a = u * tau, r = R(t);
    return [r * Math.cos(a) * .85, c.y + r * Math.sin(a), c.z];
  }), hide));
  g.add(new T.Mesh(surface(10, 14, (u, t) => [.03 * (1 - t) * Math.cos(u * tau), .3 + .22 * t, .05 - .25 * t + .1 * (1 - t) * Math.sin(u * tau)]), hide));
  for (const s of [-1, 1]) {
    g.add(new T.Mesh(surface(8, 10, (u, t) => [s * (.2 + .32 * t), -.02 - .12 * t + .02 * Math.cos(u * tau) * (1 - t), .45 - .22 * t + .08 * (1 - t) * Math.sin(u * tau)]), hide));
    g.add(new T.Mesh(surface(8, 12, (u, t) => [s * .42 * t, .01 + .015 * Math.cos(u * tau) * (1 - t), -1.08 - .2 * t + .12 * Math.sin(u * tau) * Math.sin(t * Math.PI) ** .7]), hide));
    const eye = new T.Mesh(new T.SphereGeometry(.018, 10, 8), new T.MeshBasicMaterial({color: 0x111111}));
    eye.position.set(s * .15, .1, .78);
    g.add(eye);
  }
  return g;
}
function place(from, to, roll = 0) {
  const d = body(), a = unproject(...from), b = unproject(...to), mid = a.clone().lerp(b, .5), axis = b.clone().sub(a);
  const len = axis.length();
  d.position.copy(mid);
  d.quaternion.setFromUnitVectors(vec(0, 0, 1), axis.normalize()).multiply(new T.Quaternion().setFromAxisAngle(vec(0, 0, 1), roll));
  d.scale.setScalar(len / 2.2);
  return d;
}
export function dolphins(scene, rider) {
  const pod = new T.Group();
  scene.add(pod);
  const main = place([705, 1150, 6.25], [790, 1340, 5.7], .2), fluke = place([470, 1210, 6.15], [420, 1165, 6.6], 2.6), right = place([985, 1128, 7.9], [835, 1140, 7.6], -.4);
  pod.add(main, fluke, right);
  const bases = [main, fluke, right].map(d => d.position.y);
  const reins = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({color: 0xc49a5a, roughness: .5, metalness: .3}));
  pod.add(reins);
  let last = null;
  function update(t) {
    [main, fluke, right].forEach((d, i) => { d.position.y = bases[i] + .02 * Math.sin(t * 1.2 + i * 1.7); });
    const pose = rider.joints;
    if (pose !== last) {
      last = pose;
      rider.group.updateWorldMatrix(true, false);
      main.updateWorldMatrix(true, false);
      const hands = ['finger3-1.L', 'finger3-1.R'].map(k => rider.at(k).clone().applyMatrix4(rider.group.matrixWorld));
      const mouth = vec(0, .02, 1.1).applyMatrix4(main.matrixWorld);
      reins.geometry.dispose();
      reins.geometry = tube([hands[0], hands[0].clone().lerp(mouth, .5).add(vec(0, -.05, 0)), mouth, hands[1].clone().lerp(mouth, .5).add(vec(0, -.05, 0)), hands[1]], .0045, 60, 5);
    }
  }
  update.pod = pod;
  update.main = main;
  return update;
}
