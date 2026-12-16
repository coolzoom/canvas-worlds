import * as T from 'three';
import {relief, plan, TINTS, W, H, D} from './relief.js';
import {frame, rim} from './frame.js';

const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const body = document.body, stage = $('#stage'), photo = $('#photo'), plate = $('.plate');
const rad = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const still = matchMedia('(prefers-reduced-motion: reduce)');
const REST = {yaw: -9 * rad, pitch: 2.2 * rad};
const spots = [
  {x: 484, y: 446, w: 190, name: '女神'}, {x: 678, y: 160, w: 270, name: '拥吻'},
  {x: 640, y: 652, w: 300, name: '海螺'}, {x: 612, y: 1140, w: 330, name: '海豚'}
];
const goal = {yaw: REST.yaw, pitch: REST.pitch, zoom: 1, x: 0, y: 0, power: .8}, now = {...goal};
const light = new T.Vector3(-.56, .6, .58).normalize();
const uniforms = {strength: {value: 1}, depth: {value: D}, light: {value: new T.Vector3()}, eye: {value: new T.Vector3()},
  turn: {value: 0}, layered: {value: 0}};
let renderer, scene, camera, model, spatial = false, gl = false, ready = false, spot = -1, swaying = false, phase = 0, layered = false;
let width = 0, height = 0, cx = 0, cy = 0, unit = 1, pending = 0, last = 0, toast = 0;
const zoomed = () => goal.zoom > 1.015;

function say(text) {
  clearTimeout(toast);
  $('#status').textContent = text;
  toast = setTimeout(() => $('#status').textContent = '', 3200);
}
function icon(button, id) { $(button + ' use').setAttribute('href', '#' + id); }

function decorate() {
  const c = $('#motes'), g = c.getContext('2d');
  c.width = 1600; c.height = 1000;
  let seed = 1879;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) {
    // Dust drifts in the cone of the picture light.
    const y = rnd() ** 1.4 * 1000, spread = 120 + y * .55, x = 800 + (rnd() - .5) * 2 * spread, r = rnd() ** 3 * 1.6 + .25;
    g.fillStyle = 'rgba(255,226,170,' + (.05 + rnd() * .35) * (1 - y / 1100) + ')';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  const f = photo.naturalWidth / W;
  $$('.spots canvas').forEach((el, i) => {
    const {x, y, w} = spots[i], ctx = el.getContext('2d');
    ctx.drawImage(photo, (x - w / 2) * f, (y - w / 2) * f, w * f, w * f, 0, 0, el.width, el.height);
  });
  $('.legend ol').innerHTML = plan.map((p, i) => '<li><i style="background:#' + TINTS[i].toString(16).padStart(6, '0') + '"></i>' +
    String(i + 1).padStart(2, '0') + '　' + p.name + '</li>').join('');
}

function setup() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', {alpha: true, antialias: true, powerPreference: 'low-power'});
  if (!context) return false;
  renderer = new T.WebGLRenderer({canvas, context, alpha: true, antialias: true});
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  camera = new T.PerspectiveCamera(25, 1, 200, 8000);
  camera.position.z = D;
  scene = new T.Scene();
  model = new T.Group();
  scene.add(model);
  const texture = new T.Texture(photo);
  texture.colorSpace = T.NoColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  model.add(relief(texture, uniforms), frame(uniforms));
  // A soft shadow under the panel, drawn as a blurred quad behind everything.
  const shadow = new T.Mesh(new T.PlaneGeometry(W + rim * 2 + 160, H + rim * 2 + 160), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;void main(){vec2 d=max(abs(v-.5)-vec2(${(.5 - 80 / (W + rim * 2 + 160)).toFixed(4)},${(.5 - 80 / (H + rim * 2 + 160)).toFixed(4)}),0.);
      float a=exp(-dot(d,d)*900.);gl_FragColor=vec4(0.,0.,0.,a*.55);}`
  }));
  shadow.position.set(14, -26, -40);
  shadow.renderOrder = -1;
  model.add(shadow);
  $('#mount').append(canvas);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = false; mode(false); say('显卡暂时不可用，已切换到原画'); });
  canvas.addEventListener('webglcontextrestored', () => { gl = true; mode(true); layout(); });
  return true;
}

function layout() {
  width = stage.clientWidth; height = stage.clientHeight;
  cx = plate.offsetLeft; cy = plate.offsetTop; unit = plate.offsetHeight / H;
  if (renderer) renderer.setSize(width, height);
  if (spot >= 0) visit(spot); else limit();
  refresh();
}
function anchor(z) {
  const t = clamp((z - 1) * 1.6, 0, 1);
  return [cx + (width / 2 - cx) * t, cy + (height / 2 - cy) * t];
}
function refresh() { if (!pending && ready) pending = requestAnimationFrame(draw); }
function draw(time) {
  pending = 0;
  const dt = clamp((time - (last || time - 16)) / 1000, .001, .05);
  last = time;
  if (swaying) {
    phase += dt * .34;
    goal.yaw = 18 * rad * Math.sin(phase);
    goal.pitch = 6 * rad * Math.sin(phase * 2 + .5);
  }
  let moving = false;
  for (const k in now) {
    const d = goal[k] - now[k], fast = spot >= 0 ? 7 : grips.size ? 22 : 11;
    if (Math.abs(d) < (k === 'x' || k === 'y' ? .02 : .0002) || (still.matches && !swaying)) now[k] = goal[k];
    else { now[k] += d * (1 - Math.exp(-dt * fast)); moving = true; }
  }
  const {yaw, pitch, zoom, x, y, power} = now, [ax, ay] = anchor(zoom);
  // Shrink a little while tilted so the nearest corner stays clear of the toolbars.
  const fit = spatial ? 1 - Math.max(0, Math.abs(yaw) * .14 + Math.abs(pitch) * .16 - .02) * clamp(2 - zoom, 0, 1) : 1;
  const s = zoom * unit * fit, left = ax - x * s, top = ay - y * s;
  if (spatial) {
    camera.fov = 2 * Math.atan(height / (2 * D * s)) / rad;
    camera.setViewOffset(width, height, width / 2 - left, height / 2 - top, width, height);
    model.rotation.set(pitch, yaw, 0, 'YXZ');
    model.updateMatrixWorld();
    const inverse = model.quaternion.clone().invert();
    uniforms.light.value.copy(light).applyQuaternion(inverse);
    uniforms.eye.value.set(0, 0, 1).applyQuaternion(inverse);
    uniforms.turn.value = Math.min(1, (Math.abs(yaw) + Math.abs(pitch)) / (6 * rad));
    uniforms.strength.value = 1.2 * power;
    uniforms.layered.value += ((layered ? 1 : 0) - uniforms.layered.value) * Math.min(1, dt * 8);
    if (Math.abs(uniforms.layered.value - (layered ? 1 : 0)) > .01) moving = true;
    renderer.render(scene, camera);
  } else {
    plate.style.transform = 'translate(-50%,-50%) translate(' + (left - cx) + 'px,' + (top - cy) + 'px) scale(' + zoom + ')';
  }
  $('#zoom').textContent = Math.round(zoom * 100) + '%';
  if (moving || swaying) refresh();
}
function limit() {
  goal.zoom = clamp(goal.zoom, 1, 9);
  const t = clamp((goal.zoom - 1) * 2.5, 0, 1), s = goal.zoom * unit;
  const mx = t * Math.max(0, W / 2 - Math.min(width * .3 / s, W * .36)), my = t * Math.max(0, H / 2 - height * .3 / s);
  goal.x = clamp(goal.x, -mx, mx); goal.y = clamp(goal.y, -my, my);
  goal.yaw = clamp(goal.yaw, -24 * rad, 24 * rad); goal.pitch = clamp(goal.pitch, -13 * rad, 13 * rad);
}
function sync() {
  body.classList.toggle('zoomed', zoomed());
  body.classList.toggle('flat', !spatial);
  body.classList.toggle('layered', layered && spatial);
  $('#relief').disabled = !gl;
  $('#relief').setAttribute('aria-pressed', String(spatial));
  $('#flat').setAttribute('aria-pressed', String(!spatial));
  $('#less').disabled = !zoomed();
  $('#more').disabled = goal.zoom >= 9;
  $('#auto').disabled = $('#amount').disabled = $('#layers').disabled = !spatial;
  $('#auto').setAttribute('aria-pressed', String(swaying));
  $('#auto span').textContent = swaying ? '暂停' : '摆动';
  icon('#auto', swaying ? 'i-pause' : 'i-play');
  $('#layers').setAttribute('aria-pressed', String(layered && spatial));
  $('.legend').hidden = !(layered && spatial);
  $('.tour').hidden = spot < 0;
  if (spot >= 0) $('.tour span').textContent = spots[spot].name;
  $('#tip').textContent = zoomed() ? '拖动平移 · Shift 拖动转动' : spatial ? '拖动转动 · 滚轮放大' : '双击放大 · 滚轮缩放';
  refresh();
}
function home() {
  swaying = false; spot = -1;
  Object.assign(goal, {yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0});
  sync();
}
function mode(on) {
  if (on && !gl) return;
  spatial = on; swaying = false;
  goal.yaw = now.yaw = on && !zoomed() ? REST.yaw : 0;
  goal.pitch = now.pitch = on && !zoomed() ? REST.pitch : 0;
  sync();
}
function zoomTo(z, px, py) {
  z = clamp(z, 1, 9);
  if (z < 1.015) z = 1;
  if (px !== undefined && z !== goal.zoom) {
    const [bx, by] = anchor(goal.zoom), [ax, ay] = anchor(z);
    goal.x += ((px - bx) / goal.zoom - (px - ax) / z) / unit;
    goal.y += ((py - by) / goal.zoom - (py - ay) / z) / unit;
  }
  goal.zoom = z;
  if (z === 1) { spot = -1; goal.x = goal.y = 0; }
  limit(); sync();
}
function visit(i) {
  spot = (i + spots.length) % spots.length;
  const s = spots[spot];
  swaying = false;
  Object.assign(goal, {x: s.x - W / 2, y: s.y - H / 2, zoom: Math.min(5, width / (s.w * 1.15 * unit), height * .78 / (s.w * unit)), yaw: 0, pitch: 0});
  limit(); sync();
}
function sway() {
  if (!spatial) return;
  swaying = !swaying;
  if (swaying) phase = Math.asin(clamp(now.yaw / (18 * rad), -1, 1));
  sync();
}
function layers() {
  if (!spatial) return;
  layered = !layered;
  if (layered && Math.abs(goal.yaw) < 10 * rad && !zoomed()) { goal.yaw = -17 * rad; goal.pitch = 4 * rad; }
  sync();
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => say('浏览器未允许全屏'));
  else say('请从浏览器菜单进入全屏');
}
document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement;
  icon('#full', on ? 'i-exit' : 'i-full');
  $('#full span').textContent = on ? '退出全屏' : '全屏';
  layout();
});

const grips = new Map();
let tap = null, press = null;
const pair = () => {
  const [a, b] = [...grips.values()];
  return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))};
};
stage.addEventListener('pointerdown', e => {
  if (!ready || e.button > 0) return;
  stage.setPointerCapture(e.pointerId);
  if (swaying) { swaying = false; sync(); }
  grips.set(e.pointerId, {x: e.clientX, y: e.clientY});
  press = grips.size === 1 ? {x: e.clientX, y: e.clientY, t: performance.now()} : null;
});
stage.addEventListener('pointermove', e => {
  const p = grips.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y, before = grips.size === 2 ? pair() : null;
  p.x = e.clientX; p.y = e.clientY;
  if (press && Math.hypot(press.x - p.x, press.y - p.y) > 6) press = null;
  if (before) {
    const after = pair();
    zoomTo(goal.zoom * after.d / before.d, before.x, before.y);
    goal.x -= (after.x - before.x) / (goal.zoom * unit); goal.y -= (after.y - before.y) / (goal.zoom * unit);
  } else if (zoomed() && !(spatial && e.shiftKey)) {
    goal.x -= dx / (goal.zoom * unit); goal.y -= dy / (goal.zoom * unit);
  } else if (spatial) {
    goal.yaw += dx / (W * unit) * 1.2; goal.pitch += dy / (H * unit) * 1.1;
  }
  limit(); refresh();
});
const release = e => { grips.delete(e.pointerId); press = null; };
stage.addEventListener('pointercancel', release);
stage.addEventListener('lostpointercapture', release);
stage.addEventListener('pointerup', e => {
  grips.delete(e.pointerId);
  if (press && performance.now() - press.t < 350) {
    if (tap && press.t - tap.t < 380 && Math.hypot(press.x - tap.x, press.y - tap.y) < 36) {
      zoomed() ? home() : zoomTo(2.6, e.clientX, e.clientY);
      tap = null;
    } else tap = press;
  }
  press = null;
});
stage.addEventListener('wheel', e => {
  e.preventDefault();
  if (!ready) return;
  const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
  zoomTo(goal.zoom * Math.exp(-clamp(d * (e.ctrlKey ? .009 : .0016), -.5, .5)), e.clientX, e.clientY);
}, {passive: false});

$('#amount').addEventListener('input', e => {
  const v = +e.target.value;
  goal.power = v / 100;
  $('output').textContent = v + '%';
  e.target.style.setProperty('--fill', v + '%');
  if (Math.abs(goal.yaw) + Math.abs(goal.pitch) < .01) goal.yaw = -.17;
  refresh();
});
$('#more').onclick = () => zoomTo(goal.zoom * 1.35);
$('#less').onclick = () => zoomTo(goal.zoom / 1.35);
$('#zoom').onclick = $('#home').onclick = $('#back').onclick = home;
$('#relief').onclick = () => mode(true);
$('#flat').onclick = () => mode(false);
$('#auto').onclick = sway;
$('#layers').onclick = layers;
$('#full').onclick = fullscreen;
$('#prev').onclick = () => visit(spot - 1);
$('#next').onclick = () => visit(spot + 1);
$$('[data-spot]').forEach((el, i) => el.onclick = () => visit(i));
$('#card').onclick = $('#cardMobile').onclick = () => $('#dossier').showModal();
$('#help').onclick = () => $('#guide').showModal();
$$('dialog').forEach(d => d.addEventListener('click', e => {
  const r = d.getBoundingClientRect();
  if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close();
}));
addEventListener('keydown', e => {
  if (!ready || $('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.target.matches?.('input') && e.key.startsWith('Arrow')) return;
  if (e.target.matches?.('button') && (e.key === ' ' || e.key === 'Enter')) return;
  const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'r') home();
  else if (k === 'f') fullscreen();
  else if (k === ' ') sway();
  else if (k === 'l') layers();
  else if (k === '+' || k === '=' || k === '-') zoomTo(goal.zoom * (k === '-' ? 1 / 1.35 : 1.35));
  else if (e.key.startsWith('Arrow')) {
    const dx = (e.key === 'ArrowRight') - (e.key === 'ArrowLeft'), dy = (e.key === 'ArrowDown') - (e.key === 'ArrowUp');
    if (spot >= 0 && dx && !e.shiftKey) visit(spot + dx);
    else {
      swaying = false;
      if (zoomed() && !e.shiftKey) { goal.x += dx * 90 / goal.zoom; goal.y += dy * 90 / goal.zoom; }
      else if (spatial) { goal.yaw += dx * 3 * rad; goal.pitch += dy * 3 * rad; }
      limit(); sync();
    }
  } else return;
  e.preventDefault();
});

async function start() {
  const data = $('#data');
  photo.src = 'data:image/jpeg;base64,' + data.textContent.trim();
  data.remove();
  await photo.decode();
  decorate();
  try { gl = setup(); } catch (error) { console.error(error); gl = false; }
  ready = true;
  body.classList.remove('loading');
  mode(gl);
  layout();
  if (!gl) say('此浏览器无法启用 WebGL 2，已显示高清原画');
  addEventListener('resize', layout);
  document.fonts?.ready.then(layout);
}
start().catch(error => { console.error(error); say('高清图像载入失败，请重新打开本地文件'); });
