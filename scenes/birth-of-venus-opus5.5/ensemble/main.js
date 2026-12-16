import * as T from 'three';
import {makeWorld} from './world.js';
import {tour} from '../immersion/tour.js';
import {editor} from './editor.js';
import {bake} from './light.js';
import {CAMERA, unproject} from './poses.js';
import {OUT} from '../immersion/art.js';

const $ = q => document.querySelector(q), tau = Math.PI * 2;
// View 1 is the painter's eye: the camera registered to the canvas, from which the poses were fitted.
const places = [
  {name: '画家视角', orbit: [0, 0, CAMERA.z, [CAMERA.x, CAMERA.y, 0]], painter: true},
  {name: '维纳斯', orbit: [.15, .03, 2.5, [0, 1.15, 0]], near: 1.4},
  {name: '女神侧影', orbit: [-1.3, -.03, 2.7, [0, 1.15, 0]], near: 1.4},
  {name: '回望群像', orbit: [2.95, -.08, 9.8, [.35, 1.45, -1.2]]},
  {name: '云中行列', at: [.4, 1.45, 3.6], look: [.6, 2.75, -2.4]},
  {name: '海螺与花冠', at: [3.3, 1.35, 3.1], look: [1.2, 1.15, -.9]},
  {name: '远海三列桨', at: [-14, 1.8, -12], look: [-26, 3, -30]},
  {name: '圆殿晨光', at: [18, 2.6, -13], look: [30, 7, -24]},
  {name: '海上画廊', at: [6.6, 1.75, 5.5], look: [10.44, 2.25, 8.95]}
];

async function start() {
  const canvas = $('#ocean');
  const renderer = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  if (!renderer.capabilities.isWebGL2) throw Error('WebGL 2 required');
  const world = await makeWorld(renderer);
  const {actors} = world;
  let solo = null, studio = null, overlay = 0, overlayGoal = 0;
  // The photograph hung in space exactly where the canvas would be at Venus's depth.
  const unit = CAMERA.z / CAMERA.f, ghost = new T.Mesh(new T.PlaneGeometry(1000 * unit, 1412.56 * unit), new T.ShaderMaterial({
    uniforms: {photo: {value: world.photo}, alpha: {value: 0}}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D photo;uniform float alpha;varying vec2 vU;void main(){gl_FragColor=vec4(texture2D(photo,vU).rgb,alpha);${OUT}}`
  }));
  ghost.position.copy(unproject(500, 1412.56 / 2, CAMERA.z));
  ghost.renderOrder = 900;
  ghost.visible = false;
  world.scene.add(ghost);

  const nav = tour({renderer, world, places, center: [0, 1.05, 0], hooks: {
    label: s => solo != null ? [solo + 1, actors.length, actors[solo].p.name] : [s.index + 1, places.length, places[s.index].name],
    step: d => solo != null ? studio.step(d) : nav.select(nav.state.index + d),
    blocks: () => actors.filter((a, i) => i && (solo == null || solo === i)).map(a => ({x: a.group.position.x, z: a.group.position.z, r: a.p.type === 'A' ? .32 : .48, h: a.group.position.y + (a.p.type === 'A' ? .5 : 1.1)})),
    circle: () => { if (solo != null) { isolate(solo); return true; } return false; },
    leave: () => { if (solo != null) { solo = null; world.solo(null); $('#solo').textContent = '单人环绕'; $('#solo').setAttribute('aria-pressed', 'false'); } },
    selected: i => { if (i !== 0 && overlayGoal) toggleOverlay(false); },
    beforeXR: () => { studio.close(); toggleOverlay(false); },
    key: k => { if (k === 'o') { toggleOverlay(); return true; } return false; },
    lens: (camera, state) => {
      camera.clearViewOffset();
      if (solo == null && state.index === 0 && state.orbit && !state.stereo) {
        const fit = Math.atan(CAMERA.v0 / CAMERA.f * 1.07), wide = Math.atan(500 / CAMERA.f * 1.08);
        camera.fov = 2 * Math.max(fit, Math.atan(Math.tan(wide) / camera.aspect)) * 180 / Math.PI;
      }
      if (studio?.isOpen() && !state.clean && !state.stereo && innerWidth <= 780 && innerHeight > innerWidth) {
        const top = $('#atelier').getBoundingClientRect().top;
        camera.setViewOffset(innerWidth, innerHeight, 0, (innerHeight - top - 60) * .5, innerWidth, innerHeight);
      }
    },
    frame: (t, dt) => {
      overlay += (overlayGoal - overlay) * Math.min(1, dt * 5);
      ghost.material.uniforms.alpha.value = overlay;
      ghost.visible = overlay > .01;
    }
  }});
  function toggleOverlay(on = !overlayGoal) {
    overlayGoal = on ? .62 : 0;
    $('#compare').setAttribute('aria-pressed', String(on));
    if (on && (nav.state.index !== 0 || solo != null || !nav.state.orbit)) nav.select(0);
    if (on) nav.hint('原画叠在画家视角上，按 O 收起');
  }
  function isolate(i) {
    if (i == null) { nav.select(0, false); return; }
    solo = i;
    world.solo(i);
    toggleOverlay(false);
    const a = actors[i], c = a.group.position, s = nav.state;
    Object.assign(nav.focus, {x: c.x, y: c.y + (a.p.type === 'A' ? .05 : a.p.id === 'venus' ? -.15 : .45), z: c.z, name: a.p.name});
    s.orbit = true; s.auto = false;
    Object.assign(nav.nav, {yaw: 0, pitch: -.05, radius: a.p.type === 'A' ? 1.9 : a.p.id === 'venus' ? 3.4 : 2.9});
    s.near = a.p.type === 'A' ? 1.1 : 1.6;
    nav.constrain(nav.nav);
    Object.assign(nav.view, nav.nav);
    $('#solo').textContent = '回到群像';
    $('#solo').setAttribute('aria-pressed', 'true');
    nav.ui();
  }
  function focus(i) {
    if (solo != null) { isolate(i); return; }
    if (i === 0) { nav.select(1, false); return; }
    const a = actors[i], c = a.group.position.clone(), toward = new T.Vector3(CAMERA.x, CAMERA.y, CAMERA.z).sub(c).setY(0).normalize();
    const reach = a.p.type === 'A' ? 1.9 : 3, eye = c.clone().addScaledVector(toward, reach).setY(Math.max(.9, c.y + (a.p.type === 'A' ? .1 : .7)));
    const s = nav.state;
    s.orbit = false; s.auto = false;
    nav.focus.name = a.p.name;
    const look = c.clone().setY(c.y + (a.p.type === 'A' ? 0 : .5));
    Object.assign(nav.nav, {x: eye.x, y: eye.y, z: eye.z, yaw: Math.atan2(look.x - eye.x, eye.z - look.z), pitch: Math.atan2(look.y - eye.y, Math.hypot(look.x - eye.x, look.z - eye.z))});
    nav.constrain(nav.nav);
    Object.assign(nav.view, nav.nav);
    nav.ui();
  }
  function snapshot(name) {
    const shown = actors.filter(a => a.guide.visible);
    shown.forEach(a => a.guide.visible = false);
    try {
      nav.camera.clearViewOffset();
      nav.camera.updateProjectionMatrix();
      world.update(nav.elapsed, nav.camera);
      renderer.render(world.scene, nav.camera);
      canvas.toBlob(blob => {
        if (!blob) { nav.hint('画面保存失败，请再试一次'); return; }
        const link = document.createElement('a');
        link.download = '维纳斯的诞生 · ' + name + '.png';
        link.href = URL.createObjectURL(blob);
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }, 'image/png');
    } finally { shown.forEach(a => a.guide.visible = true); nav.resize(); }
  }
  studio = editor(actors, {focus, snapshot, stop: nav.stop, isolate: i => isolate(solo == null ? i : null), relight: () => bake(renderer, actors)});
  $('#compare').onclick = () => toggleOverlay();
  new ResizeObserver(() => nav.resize()).observe($('#atelier'));
}
start().catch(error => {
  console.error(error);
  $('#notice').textContent = '无法载入场景，请用支持 WebGL 2 的浏览器重新打开。';
  $('#fallback').hidden = false;
});
