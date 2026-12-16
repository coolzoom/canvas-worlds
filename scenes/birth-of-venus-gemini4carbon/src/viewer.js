// Beaux-Arts Salon Interactive 3D Relief & High-Resolution Painting Viewer.
import * as T from 'three';
import { buildReliefGroup, W, H, CAM_DIST } from './relief.js';
import { buildSalonFrame } from './frame.js';

const $ = q => document.querySelector(q);
const $$ = q => [...document.querySelectorAll(q)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const DEG = Math.PI / 180;

const body = document.body;
const stage = $('#stage');
const flatWrap = $('#flat-frame');
const img = $('#painting');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const DETAILS = [
  { title: '维纳斯 · 凝神绾发', x: 468, y: 456, w: 192, zoom: 4.5 },
  { title: '天顶爱神 · 婚神火炬', x: 560, y: 175, w: 255, zoom: 3.35 },
  { title: '吹螺海神 · 花冠仙女', x: 710, y: 668, w: 270, zoom: 3.35 },
  { title: '海豚双童 · 碧浪金缰', x: 630, y: 1122, w: 278, zoom: 3.30 }
];

const INIT = { yaw: -8 * DEG, pitch: 1.7 * DEG, z: 1, x: 0, y: 0, depth: 0.76, clay: 0 };
const goal = { ...INIT };
const state = { ...INIT };

const uniforms = {
  uDepth: { value: INIT.depth },
  uClayMode: { value: 0 },
  uTilt: { value: new T.Vector2() }
};

let renderer, scene, camera, reliefRig;
let hasGL = false;
let mode = 'stereo'; // 'stereo' | 'clay' | 'flat'
let tourIdx = -1;
let orbiting = false;
let phase = 0;
let ready = false;
let raf = 0;
let prevT = 0;
let toastTimer = 0;
let vw = 1, vh = 1, cx0 = 0, cy0 = 0, fitScale = 1;

const ptrs = new Map();
let dragInfo = null;

function notify(text) {
  clearTimeout(toastTimer);
  const el = $('#notice');
  el.textContent = text;
  el.classList.toggle('on', Boolean(text));
  if (text) toastTimer = setTimeout(() => el.classList.remove('on'), 3000);
}

function initBackdrop() {
  const bg = $('#wall-glow');
  bg.width = 1600; bg.height = 1000;
  const g = bg.getContext('2d');
  for (let i = 0; i < 2; i++) {
    g.save();
    if (i) { g.translate(1600, 0); g.scale(-1, 1); }
    g.drawImage(img, 0, 0, 1220, 1750, 0, 0, 804, 1000);
    g.restore();
  }

  const dust = $('#salon-dust');
  dust.width = 1800; dust.height = 1100;
  const dg = dust.getContext('2d');
  let s = 187904;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 340; i++) {
    dg.fillStyle = `rgba(248, 220, 168, ${0.06 + rnd() * 0.36})`;
    dg.beginPath();
    dg.arc(rnd() * 1800, rnd() * 1100, Math.pow(rnd(), 2.9) * 1.5 + 0.3, 0, Math.PI * 2);
    dg.fill();
  }

  $$('.spot-btn canvas').forEach((cv, idx) => {
    const d = DETAILS[idx];
    const k = img.naturalWidth / W;
    cv.getContext('2d').drawImage(img, (d.x - d.w / 2) * k, (d.y - d.w / 2) * k, d.w * k, d.w * k, 0, 0, cv.width, cv.height);
  });
}

function initGL() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return false;

  renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;

  camera = new T.PerspectiveCamera(26, 1, 100, 7200);
  camera.position.z = CAM_DIST;

  scene = new T.Scene();
  reliefRig = new T.Group();
  scene.add(reliefRig);

  const tex = new T.Texture(img);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;

  reliefRig.add(buildReliefGroup(tex, uniforms), buildSalonFrame(uniforms));
  $('#gl-stage').appendChild(canvas);

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    hasGL = false;
    setMode('flat');
    notify('显卡上下文暂停，已切至原画模式');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    hasGL = true;
    setMode('stereo');
    handleResize();
  });
  return true;
}

function zoomPivot(z) {
  const t = clamp((z - 1) * 1.55, 0, 1);
  return [cx0 + (vw * 0.5 - cx0) * t, cy0 + (vh * 0.5 - cy0) * t];
}

function clampGoal() {
  goal.z = clamp(goal.z, 1, 9);
  goal.yaw = clamp(goal.yaw, -24 * DEG, 24 * DEG);
  goal.pitch = clamp(goal.pitch, -13 * DEG, 13 * DEG);
  if (goal.z <= 1.01) {
    goal.x = 0; goal.y = 0;
    return;
  }
  const sc = goal.z * fitScale;
  const mx = Math.max(0, (W * sc - vw * 0.84) / (2 * sc));
  const my = Math.max(0, (H * sc - vh * 0.82) / (2 * sc));
  goal.x = clamp(goal.x, -mx, mx);
  goal.y = clamp(goal.y, -my, my);
}

function updateUI() {
  const is3D = mode !== 'flat';
  $('#m-stereo').setAttribute('aria-pressed', String(mode === 'stereo'));
  $('#m-clay').setAttribute('aria-pressed', String(mode === 'clay'));
  $('#m-flat').setAttribute('aria-pressed', String(mode === 'flat'));
  $('#btn-orbit').setAttribute('aria-pressed', String(orbiting));
  $('#btn-orbit .lbl').textContent = orbiting ? '暂停环视' : '自动环视';
  $('#zoom-readout').textContent = Math.round(goal.z * 100) + '%';
  $('#depth-readout').textContent = Math.round(goal.depth * 100) + '%';
  $('#depth-range').value = String(Math.round(goal.depth * 100));
  $('#depth-box').classList.toggle('off', !is3D);
  body.classList.toggle('gl-active', is3D);
  body.classList.toggle('in-tour', tourIdx >= 0);
  body.classList.toggle('is-zoomed', goal.z > 1.02);

  $$('.spot-btn').forEach((b, i) => b.setAttribute('aria-pressed', String(i === tourIdx)));
  if (tourIdx >= 0) $('#tour-label').textContent = DETAILS[tourIdx].title;
}

function scheduleDraw() {
  if (!raf && ready) raf = requestAnimationFrame(tick);
}

function setMode(next) {
  if (next !== 'flat' && !hasGL) {
    notify('当前设备未启用 WebGL 2，保留高清原画模式');
    next = 'flat';
  }
  mode = next;
  goal.clay = mode === 'clay' ? 1 : 0;
  if (mode === 'flat') {
    orbiting = false;
    goal.yaw = 0;
    goal.pitch = 0;
  }
  updateUI();
  scheduleDraw();
}

function goDetail(idx) {
  orbiting = false;
  tourIdx = idx;
  if (idx < 0) {
    goal.z = 1; goal.x = 0; goal.y = 0;
    goal.yaw = mode !== 'flat' ? INIT.yaw : 0;
    goal.pitch = mode !== 'flat' ? INIT.pitch : 0;
  } else {
    const d = DETAILS[idx];
    goal.z = d.zoom;
    goal.x = d.x - W / 2;
    goal.y = d.y - H / 2;
    goal.yaw = 0; goal.pitch = 0;
  }
  clampGoal();
  updateUI();
  scheduleDraw();
}

function resetHome() {
  goDetail(-1);
}

function zoomAround(mult, px = vw / 2, py = vh / 2) {
  tourIdx = -1;
  const z0 = goal.z;
  const z1 = clamp(z0 * mult, 1, 9);
  if (Math.abs(z1 - z0) < 1e-4) return;
  const [ux0, uy0] = zoomPivot(z0);
  const s0 = z0 * fitScale;
  const ix = (px - ux0) / s0 + goal.x;
  const iy = (py - uy0) / s0 + goal.y;
  goal.z = z1;
  const [ux1, uy1] = zoomPivot(z1);
  const s1 = z1 * fitScale;
  goal.x = ix - (px - ux1) / s1;
  goal.y = iy - (py - uy1) / s1;
  clampGoal();
  updateUI();
  scheduleDraw();
}

function handleResize() {
  vw = stage.clientWidth || window.innerWidth;
  vh = stage.clientHeight || window.innerHeight;
  const r = flatWrap.getBoundingClientRect();
  cx0 = r.left + r.width / 2;
  cy0 = r.top + r.height / 2;
  fitScale = (r.height || vh * 0.8) / H;
  if (renderer) renderer.setSize(vw, vh, false);
  clampGoal();
  scheduleDraw();
}

function tick(now) {
  raf = 0;
  const dt = clamp((now - (prevT || now - 16)) * 0.001, 0.001, 0.05);
  prevT = now;

  const is3D = mode !== 'flat';
  if (orbiting && is3D) {
    phase += dt * 0.33;
    goal.yaw = 18.2 * DEG * Math.sin(phase);
    goal.pitch = 5.7 * DEG * Math.sin(phase * 2 + 0.48);
  }

  let active = orbiting && is3D;
  const rate = tourIdx >= 0 ? 8.5 : ptrs.size ? 22 : 12;
  const k = 1 - Math.exp(-dt * rate);

  for (const prop of Object.keys(state)) {
    const d = goal[prop] - state[prop];
    const tol = (prop === 'x' || prop === 'y') ? 0.025 : 0.00015;
    if (Math.abs(d) < tol || (reducedMotion.matches && !orbiting)) {
      state[prop] = goal[prop];
    } else {
      state[prop] += d * k;
      active = true;
    }
  }

  const { yaw, pitch, z, x, y, depth, clay } = state;
  const [ux, uy] = zoomPivot(z);
  const pad = Math.max(0, Math.abs(yaw) * 0.14 + Math.abs(pitch) * 0.15 - 0.02);
  const shrink = is3D ? 1 - pad * clamp(2 - z, 0, 1) : 1;
  const sc = z * fitScale * shrink;

  if (is3D && renderer) {
    const fov = 26 * DEG;
    const worldH = vh / sc;
    const camZ = worldH / (2 * Math.tan(fov / 2));
    camera.aspect = vw / vh;
    camera.position.set(0, 0, camZ);
    camera.near = Math.max(40, camZ - 1400);
    camera.far = camZ + 2600;
    camera.updateProjectionMatrix();

    reliefRig.position.set((ux - vw / 2) / sc - x, (vh / 2 - uy) / sc + y, 0);
    reliefRig.rotation.set(pitch, yaw, 0, 'YXZ');

    uniforms.uDepth.value = depth;
    uniforms.uClayMode.value = clay;
    uniforms.uTilt.value.set(yaw / (24 * DEG), pitch / (13 * DEG));
    renderer.render(scene, camera);
  } else {
    const dx = (ux - cx0) - x * sc;
    const dy = (uy - cy0) - y * sc;
    flatWrap.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${z.toFixed(4)})`;
  }

  if (active) scheduleDraw();
}

function wireControls() {
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button, input, .modal')) return;
    stage.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    orbiting = false;
    if (ptrs.size === 1) {
      dragInfo = { kind: goal.z > 1.02 && !e.shiftKey ? 'pan' : 'tilt' };
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      dragInfo = { kind: 'pinch', dist: Math.hypot(b.x - a.x, b.y - a.y) };
    }
    updateUI();
  });

  stage.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1 && dragInfo) {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (dragInfo.kind === 'pan' || mode === 'flat') {
        const sc = goal.z * fitScale;
        goal.x -= dx / sc;
        goal.y -= dy / sc;
        tourIdx = -1;
      } else {
        goal.yaw += dx * 0.0024;
        goal.pitch += dy * 0.0018;
      }
      clampGoal();
      scheduleDraw();
    } else if (ptrs.size === 2 && dragInfo?.kind === 'pinch') {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (dragInfo.dist > 6) zoomAround(d / dragInfo.dist, (a.x + b.x) / 2, (a.y + b.y) / 2);
      dragInfo.dist = d;
    }
  });

  const clearPtr = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) dragInfo = null; };
  stage.addEventListener('pointerup', clearPtr);
  stage.addEventListener('pointercancel', clearPtr);

  stage.addEventListener('dblclick', e => {
    if (e.target.closest('button, input, .modal')) return;
    if (goal.z > 1.2) resetHome();
    else zoomAround(2.6, e.clientX, e.clientY);
  });

  stage.addEventListener('wheel', e => {
    if (e.target.closest('.modal')) return;
    e.preventDefault();
    zoomAround(Math.exp(-e.deltaY * 0.0018), e.clientX, e.clientY);
  }, { passive: false });

  $('#m-stereo').addEventListener('click', () => setMode('stereo'));
  $('#m-clay').addEventListener('click', () => setMode(mode === 'clay' ? 'stereo' : 'clay'));
  $('#m-flat').addEventListener('click', () => setMode('flat'));
  $('#z-in').addEventListener('click', () => zoomAround(1.4));
  $('#z-out').addEventListener('click', () => zoomAround(1 / 1.4));
  $('#btn-home').addEventListener('click', resetHome);
  $('#btn-orbit').addEventListener('click', () => {
    if (mode === 'flat') setMode('stereo');
    orbiting = !orbiting;
    updateUI();
    scheduleDraw();
  });
  $('#depth-range').addEventListener('input', e => {
    goal.depth = Number(e.target.value) / 100;
    updateUI();
    scheduleDraw();
  });

  $$('.spot-btn').forEach((btn, i) => btn.addEventListener('click', () => goDetail(tourIdx === i ? -1 : i)));
  $('#t-prev').addEventListener('click', () => goDetail((tourIdx - 1 + DETAILS.length) % DETAILS.length));
  $('#t-next').addEventListener('click', () => goDetail((tourIdx + 1) % DETAILS.length));
  $('#t-back').addEventListener('click', () => goDetail(-1));

  $('#open-info').addEventListener('click', () => { $('#dlg-info').hidden = false; });
  $('#open-keys').addEventListener('click', () => { $('#dlg-keys').hidden = false; });
  $$('[data-dismiss]').forEach(b => b.addEventListener('click', () => { $('#' + b.dataset.dismiss).hidden = true; }));
  $$('.overlay').forEach(ov => ov.addEventListener('click', e => { if (e.target === ov) ov.hidden = true; }));

  $('#btn-fs').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      $('#dlg-info').hidden = true;
      $('#dlg-keys').hidden = true;
      if (tourIdx >= 0) goDetail(-1);
    } else if (e.key === 'r' || e.key === 'R') resetHome();
    else if (e.key === 'f' || e.key === 'F') $('#btn-fs').click();
    else if (e.key === ' ') { e.preventDefault(); $('#btn-orbit').click(); }
    else if (e.key === 'ArrowRight' && tourIdx >= 0) goDetail((tourIdx + 1) % DETAILS.length);
    else if (e.key === 'ArrowLeft' && tourIdx >= 0) goDetail((tourIdx - 1 + DETAILS.length) % DETAILS.length);
    else if (['1', '2', '3', '4'].includes(e.key)) goDetail(Number(e.key) - 1);
  });
  window.addEventListener('resize', handleResize);
}

function start() {
  initBackdrop();
  hasGL = initGL();
  mode = hasGL ? 'stereo' : 'flat';
  ready = true;
  wireControls();
  handleResize();
  updateUI();
  body.classList.remove('loading');
  scheduleDraw();
}

if (img.complete && img.naturalWidth > 0) start();
else img.addEventListener('load', start, { once: true });
