// Interactive Museum Gallery Relief Viewer (Helium Edition)
// 5 curated detail stops, Color Relief / Plaster Clay / Original HD modes, raking spotlight,
// 900% pan-zoom, auto-orbit, depth control, and crisp non-WebGL fallback.
import * as T from 'three';
import { createRelief, W, H, D } from './relief.js';
import { createFrame } from './frame.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const RAD = Math.PI / 180;

const body = document.body;
const stage = $('#stage');
const flat = $('#flat-stage');
const img = $('#painting');
const still = matchMedia('(prefers-reduced-motion: reduce)');

const STOPS = [
  { label: '维纳斯 · 绾发凝眸', x: 468, y: 456, w: 192, zoom: 4.5 },
  { label: '天顶爱神 · 婚神火炬', x: 548, y: 168, w: 256, zoom: 3.35 },
  { label: '东云羽翼 · 金弓飞队列', x: 760, y: 342, w: 248, zoom: 3.45 },
  { label: '吹螺海神 · 花冠仙女', x: 710, y: 668, w: 270, zoom: 3.35 },
  { label: '海豚双童 · 碧浪金缰', x: 630, y: 1122, w: 278, zoom: 3.30 }
];

const HOME = { yaw: -7.5 * RAD, pitch: 1.7 * RAD, z: 1, x: 0, y: 0, depth: 0.78, raking: 0.9, clay: 0 };
const target = { ...HOME };
const cur = { ...HOME };

const shared = {
  depth: { value: HOME.depth },
  raking: { value: HOME.raking },
  clay: { value: 0 },
  tilt: { value: new T.Vector2() }
};

let renderer, scene, camera, group;
let glOk = false, mode = 'stereo', rakingOn = true, activeStop = -1, autoPlay = false, phase = 0;
let ready = false, raf = 0, lastMs = 0, toastT = 0;
let vw = 1, vh = 1, cx0 = 0, cy0 = 0, baseScale = 1;
const ptrs = new Map();
let drag = null;

function toast(msg) {
  clearTimeout(toastT);
  const el = $('#toast');
  el.textContent = msg;
  el.classList.toggle('show', Boolean(msg));
  if (msg) toastT = setTimeout(() => el.classList.remove('show'), 3000);
}

function buildAtmosphere() {
  const amb = $('#backdrop');
  amb.width = 1600; amb.height = 1000;
  const ag = amb.getContext('2d');
  for (let i = 0; i < 2; i++) {
    ag.save();
    if (i) { ag.translate(1600, 0); ag.scale(-1, 1); }
    ag.drawImage(img, 0, 0, 1200, 1720, 0, 0, 804, 1000);
    ag.restore();
  }
  const dust = $('#motes');
  dust.width = 1800; dust.height = 1100;
  const dg = dust.getContext('2d');
  let seed = 187912;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 320; i++) {
    dg.fillStyle = `rgba(248, 224, 174, ${0.06 + rnd() * 0.34})`;
    dg.beginPath();
    dg.arc(rnd() * 1800, rnd() * 1100, Math.pow(rnd(), 2.9) * 1.55 + 0.3, 0, Math.PI * 2);
    dg.fill();
  }
  $$('.medallion canvas').forEach((cv, i) => {
    const s = STOPS[i], f = img.naturalWidth / W;
    cv.getContext('2d').drawImage(img, (s.x - s.w / 2) * f, (s.y - s.w / 2) * f, s.w * f, s.w * f, 0, 0, cv.width, cv.height);
  });
}

function initGL() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return false;
  renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;

  camera = new T.PerspectiveCamera(26, 1, 100, 7200);
  camera.position.z = D;
  scene = new T.Scene();
  group = new T.Group();
  scene.add(group);

  const tex = new T.Texture(img);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  group.add(createRelief(tex, shared), createFrame(shared));
  $('#webgl-mount').appendChild(canvas);

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); glOk = false; setMode('flat');
    toast('WebGL 上下文暂停，已切回高清原画');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    glOk = true; setMode('stereo'); resize();
  });
  return true;
}

function centerFor(z) {
  const u = clamp((z - 1) * 1.55, 0, 1);
  return [cx0 + (vw * 0.5 - cx0) * u, cy0 + (vh * 0.5 - cy0) * u];
}

function constrain() {
  target.z = clamp(target.z, 1, 9);
  target.yaw = clamp(target.yaw, -24 * RAD, 24 * RAD);
  target.pitch = clamp(target.pitch, -13 * RAD, 13 * RAD);
  if (target.z <= 1.01) { target.x = 0; target.y = 0; return; }
  const s = target.z * baseScale;
  const mx = Math.max(0, (W * s - vw * 0.84) / (2 * s));
  const my = Math.max(0, (H * s - vh * 0.82) / (2 * s));
  target.x = clamp(target.x, -mx, mx);
  target.y = clamp(target.y, -my, my);
}

function syncUI() {
  const is3D = mode !== 'flat';
  $('#btn-stereo').setAttribute('aria-pressed', String(mode === 'stereo'));
  $('#btn-clay').setAttribute('aria-pressed', String(mode === 'clay'));
  $('#btn-flat').setAttribute('aria-pressed', String(mode === 'flat'));
  $('#btn-light').setAttribute('aria-pressed', String(rakingOn));
  $('#btn-light').disabled = mode !== 'stereo';
  $('#btn-play').setAttribute('aria-pressed', String(autoPlay));
  $('#btn-play .lbl').textContent = autoPlay ? '暂停环视' : '自动环视';
  $('#zoom-pct').textContent = Math.round(target.z * 100) + '%';
  $('#depth-val').textContent = Math.round(target.depth * 100) + '%';
  $('#depth-slider').value = String(Math.round(target.depth * 100));
  $('#depth-wrap').classList.toggle('muted', !is3D);
  body.classList.toggle('gl-on', is3D);
  body.classList.toggle('touring', activeStop >= 0);
  body.classList.toggle('zoomed', target.z > 1.02);
  $$('.medallion').forEach((el, i) => el.setAttribute('aria-pressed', String(i === activeStop)));
  if (activeStop >= 0) $('#tour-title').textContent = STOPS[activeStop].label;
}

function req() { if (!raf && ready) raf = requestAnimationFrame(draw); }

function setMode(next) {
  if (next !== 'flat' && !glOk) {
    toast('当前浏览器未启用 WebGL 2，保持原画模式');
    next = 'flat';
  }
  mode = next;
  target.clay = mode === 'clay' ? 1 : 0;
  if (mode === 'flat') { autoPlay = false; target.yaw = 0; target.pitch = 0; }
  syncUI(); req();
}

function goStop(idx) {
  autoPlay = false;
  activeStop = idx;
  if (idx < 0) {
    target.z = 1; target.x = 0; target.y = 0;
    target.yaw = mode !== 'flat' ? HOME.yaw : 0;
    target.pitch = mode !== 'flat' ? HOME.pitch : 0;
  } else {
    const s = STOPS[idx];
    target.z = s.zoom; target.x = s.x - W / 2; target.y = s.y - H / 2;
    target.yaw = 0; target.pitch = 0;
  }
  constrain(); syncUI(); req();
}

function zoomBy(k, px = vw / 2, py = vh / 2) {
  activeStop = -1;
  const z0 = target.z, z1 = clamp(z0 * k, 1, 9);
  if (Math.abs(z1 - z0) < 1e-4) return;
  const [ux0, uy0] = centerFor(z0), s0 = z0 * baseScale;
  const ix = (px - ux0) / s0 + target.x, iy = (py - uy0) / s0 + target.y;
  target.z = z1;
  const [ux1, uy1] = centerFor(z1), s1 = z1 * baseScale;
  target.x = ix - (px - ux1) / s1;
  target.y = iy - (py - uy1) / s1;
  constrain(); syncUI(); req();
}

function resize() {
  vw = stage.clientWidth || innerWidth;
  vh = stage.clientHeight || innerHeight;
  const r = flat.getBoundingClientRect();
  cx0 = r.left + r.width / 2; cy0 = r.top + r.height / 2;
  baseScale = (r.height || vh * 0.8) / H;
  if (renderer) renderer.setSize(vw, vh, false);
  constrain(); req();
}

function draw(now) {
  raf = 0;
  const dt = clamp((now - (lastMs || now - 16)) * 0.001, 0.001, 0.05);
  lastMs = now;
  const is3D = mode !== 'flat';
  if (autoPlay && is3D) {
    phase += dt * 0.34;
    target.yaw = 18.5 * RAD * Math.sin(phase);
    target.pitch = 5.6 * RAD * Math.sin(phase * 2 + 0.5);
  }
  let moving = autoPlay && is3D;
  const spd = activeStop >= 0 ? 8.5 : ptrs.size ? 22 : 12;
  const e = 1 - Math.exp(-dt * spd);
  for (const key of Object.keys(cur)) {
    const d = target[key] - cur[key];
    const tol = (key === 'x' || key === 'y') ? 0.025 : 0.00015;
    if (Math.abs(d) < tol || (still.matches && !autoPlay)) cur[key] = target[key];
    else { cur[key] += d * e; moving = true; }
  }
  const { yaw, pitch, z, x, y, depth, raking, clay } = cur;
  const [ux, uy] = centerFor(z);
  const pad = Math.max(0, Math.abs(yaw) * 0.14 + Math.abs(pitch) * 0.15 - 0.02);
  const sc = z * baseScale * (is3D ? 1 - pad * clamp(2 - z, 0, 1) : 1);

  if (is3D && renderer) {
    const camZ = (vh / sc) / (2 * Math.tan(13 * RAD));
    camera.aspect = vw / vh;
    camera.position.set(0, 0, camZ);
    camera.near = Math.max(40, camZ - 1400);
    camera.far = camZ + 2600;
    camera.updateProjectionMatrix();
    group.position.set((ux - vw / 2) / sc - x, (vh / 2 - uy) / sc + y, 0);
    group.rotation.set(pitch, yaw, 0, 'YXZ');
    shared.depth.value = depth;
    shared.raking.value = raking;
    shared.clay.value = clay;
    shared.tilt.value.set(yaw / (24 * RAD), pitch / (13 * RAD));
    renderer.render(scene, camera);
  } else {
    flat.style.transform = `translate3d(${(ux - cx0 - x * sc).toFixed(2)}px, ${(uy - cy0 - y * sc).toFixed(2)}px, 0) scale(${z.toFixed(4)})`;
  }
  if (moving) req();
}

function bind() {
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button, input, .modal')) return;
    stage.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    autoPlay = false;
    if (ptrs.size === 1) drag = { kind: target.z > 1.02 && !e.shiftKey ? 'pan' : 'tilt' };
    else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      drag = { kind: 'pinch', d: Math.hypot(b.x - a.x, b.y - a.y) };
    }
    syncUI();
  });
  stage.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1 && drag) {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (drag.kind === 'pan' || mode === 'flat') {
        const s = target.z * baseScale;
        target.x -= dx / s; target.y -= dy / s; activeStop = -1;
      } else {
        target.yaw += dx * 0.0024; target.pitch += dy * 0.0018;
      }
      constrain(); req();
    } else if (ptrs.size === 2 && drag?.kind === 'pinch') {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (drag.d > 6) zoomBy(d / drag.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      drag.d = d;
    }
  });
  const end = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) drag = null; };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('dblclick', e => {
    if (e.target.closest('button, input, .modal')) return;
    if (target.z > 1.2) goStop(-1); else zoomBy(2.6, e.clientX, e.clientY);
  });
  stage.addEventListener('wheel', e => {
    if (e.target.closest('.modal')) return;
    e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0018), e.clientX, e.clientY);
  }, { passive: false });

  $('#btn-stereo').addEventListener('click', () => setMode('stereo'));
  $('#btn-clay').addEventListener('click', () => setMode(mode === 'clay' ? 'stereo' : 'clay'));
  $('#btn-flat').addEventListener('click', () => setMode('flat'));
  $('#btn-light').addEventListener('click', () => {
    rakingOn = !rakingOn; target.raking = rakingOn ? 0.9 : 0; syncUI(); req();
  });
  $('#btn-zoom-in').addEventListener('click', () => zoomBy(1.4));
  $('#btn-zoom-out').addEventListener('click', () => zoomBy(1 / 1.4));
  $('#btn-reset').addEventListener('click', () => goStop(-1));
  $('#btn-play').addEventListener('click', () => {
    if (mode === 'flat') setMode('stereo');
    autoPlay = !autoPlay; syncUI(); req();
  });
  $('#depth-slider').addEventListener('input', e => {
    target.depth = Number(e.target.value) / 100; syncUI(); req();
  });
  $$('.medallion').forEach((b, i) => b.addEventListener('click', () => goStop(activeStop === i ? -1 : i)));
  $('#tour-prev').addEventListener('click', () => goStop((activeStop - 1 + STOPS.length) % STOPS.length));
  $('#tour-next').addEventListener('click', () => goStop((activeStop + 1) % STOPS.length));
  $('#tour-exit').addEventListener('click', () => goStop(-1));
  $('#btn-dossier').addEventListener('click', () => { $('#modal-dossier').hidden = false; });
  $('#btn-help').addEventListener('click', () => { $('#modal-help').hidden = false; });
  $$('[data-close]').forEach(b => b.addEventListener('click', () => { $('#' + b.dataset.close).hidden = true; }));
  $$('.modal-backdrop').forEach(el => el.addEventListener('click', e => { if (e.target === el) el.hidden = true; }));
  $('#btn-full').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      $('#modal-dossier').hidden = true; $('#modal-help').hidden = true;
      if (activeStop >= 0) goStop(-1);
    } else if (e.key === 'r' || e.key === 'R') goStop(-1);
    else if (e.key === 'f' || e.key === 'F') $('#btn-full').click();
    else if (e.key === ' ') { e.preventDefault(); $('#btn-play').click(); }
    else if (e.key === 'ArrowRight' && activeStop >= 0) goStop((activeStop + 1) % STOPS.length);
    else if (e.key === 'ArrowLeft' && activeStop >= 0) goStop((activeStop - 1 + STOPS.length) % STOPS.length);
    else if (/^[1-5]$/.test(e.key)) goStop(Number(e.key) - 1);
  });
  addEventListener('resize', resize);
}

function boot() {
  buildAtmosphere();
  glOk = initGL();
  mode = glOk ? 'stereo' : 'flat';
  ready = true;
  bind(); resize(); syncUI();
  body.classList.remove('loading');
  req();
}
if (img.complete && img.naturalWidth > 0) boot();
else img.addEventListener('load', boot, { once: true });
