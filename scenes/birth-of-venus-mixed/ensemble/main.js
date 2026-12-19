// 22-Actor Ensemble Interactive Controller (Helium Edition)
import * as T from 'three';
import { loadEmbeddedImage, clamp, PI } from '../immersion/art.js';
import { createSeaAudio } from '../immersion/air.js';
import { createEnsembleWorld } from './world.js';
import { createEditor } from './editor.js';

const $ = s => document.querySelector(s);
const body = document.body;
const canvas = $('#viewport');

const camera = new T.PerspectiveCamera(48, 1, 0.05, 520);
const rig = new T.Group();
rig.add(camera);
const stereoCam = new T.StereoCamera();
stereoCam.aspect = 0.5;
stereoCam.eyeSep = 0.064;

const PLACES = [
  { name: '海上群像', yaw: 0.02, pitch: 0.09, radius: 10.6, tx: 0, ty: 2.05, tz: -0.55 },
  { name: '维纳斯', yaw: -0.06, pitch: 0.05, radius: 4.85, tx: 0, ty: 1.98, tz: -0.05 },
  { name: '空中诸神', yaw: 0.05, pitch: -0.06, radius: 9.2, tx: 0, ty: 3.85, tz: -2.65 },
  { name: '海神与海螺', yaw: -0.56, pitch: 0.14, radius: 4.9, tx: -2.18, ty: 0.94, tz: 1.95 },
  { name: '海豚双童', yaw: 0.52, pitch: 0.10, radius: 4.6, tx: 1.56, ty: 0.80, tz: 2.08 },
  { name: '远海风帆', at: [-9.2, 2.0, -9.5], focus: [-18.5, 3.4, -24.5] },
  { name: '神殿晨光', at: [10.5, 3.1, -10.5], focus: [22.5, 5.8, -29.5] },
  { name: '海上背影', yaw: 3.04, pitch: 0.11, radius: 10.2, tx: 0, ty: 2.15, tz: -0.55 },
  { name: '海上画廊', at: [0, 2.35, 12.2], focus: [0, 3.65, 19.8] }
];

const target = new T.Vector3(0, 2.05, -0.55);
const viewTarget = target.clone();
const nav = { x: 0, y: 2.8, z: 10.5, yaw: 0.02, pitch: 0.09, radius: 10.6 };
const view = { ...nav };
let orbitMode = true, autoOrbit = false, stereoMode = false, cleanMode = false;
let placeIdx = 0, elapsed = 0, lastTime = 0, xrSession = null, hintTimer = 0;
const keys = new Set(), pointers = new Map();
let pinchDist = 0;
const audio = createSeaAudio();
let renderer, world;

function hint(msg) {
  const el = $('#hint');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => el.classList.remove('show'), 4800);
}

function ui() {
  const soloIdx = world ? world.getSolo() : -1;
  $('#btn-orbit').setAttribute('aria-pressed', String(orbitMode));
  $('#btn-free').setAttribute('aria-pressed', String(!orbitMode));
  $('#btn-auto').setAttribute('aria-pressed', String(autoOrbit));
  $('#btn-auto span').textContent = autoOrbit ? '暂停环游' : '自动环游';
  $('#btn-audio').setAttribute('aria-pressed', String(audio.playing));
  if (soloIdx >= 0) {
    $('#place-num').textContent = String(soloIdx + 1).padStart(2, '0');
    $('#place-total').textContent = String(world.actors.length).padStart(2, '0');
    $('#place-name').textContent = world.actors[soloIdx].p.name;
    $('#solo').textContent = '回到群像';
    $('#solo').setAttribute('aria-pressed', 'true');
  } else {
    $('#place-num').textContent = String(placeIdx + 1).padStart(2, '0');
    $('#place-total').textContent = String(PLACES.length).padStart(2, '0');
    $('#place-name').textContent = PLACES[placeIdx].name;
    $('#solo').textContent = '单人环绕';
    $('#solo').setAttribute('aria-pressed', 'false');
  }
  body.classList.toggle('clean', cleanMode || stereoMode);
  $('#btn-exit-clean').hidden = !cleanMode && !stereoMode;
  $('#btn-exit-clean').textContent = stereoMode ? '退出 VR 分屏' : '显示界面';
}

function setOrbitXYZ(p, tVec) {
  const h = Math.cos(p.pitch) * p.radius;
  p.x = tVec.x - Math.sin(p.yaw) * h;
  p.z = tVec.z + Math.cos(p.yaw) * h;
  p.y = tVec.y + Math.sin(p.pitch) * p.radius;
}

function clampNav(p) {
  if (orbitMode) {
    p.radius = clamp(p.radius, 1.85, 22.0);
    const minP = -Math.asin(clamp((target.y - 0.35) / p.radius, -0.95, 0.95));
    p.pitch = clamp(p.pitch, minP, 1.25);
    setOrbitXYZ(p, target);
  } else {
    p.pitch = clamp(p.pitch, -1.45, 1.45);
    p.x = clamp(p.x, -26, 26);
    p.z = clamp(p.z, -24, 24);
    p.y = clamp(p.y, 0.55, 14.0);
  }
}

function goPlace(idx) {
  placeIdx = (idx + PLACES.length) % PLACES.length;
  const pl = PLACES[placeIdx];
  autoOrbit = false;
  if ('yaw' in pl) {
    orbitMode = true;
    target.set(pl.tx ?? 0, pl.ty ?? 2.0, pl.tz ?? 0);
    viewTarget.copy(target);
    nav.yaw = pl.yaw;
    nav.pitch = pl.pitch;
    nav.radius = pl.radius * Math.max(1, (0.68 * innerHeight) / Math.max(1, innerWidth));
  } else {
    orbitMode = false;
    const [x, y, z] = pl.at, [fx, fy, fz] = pl.focus;
    nav.x = x; nav.y = y; nav.z = z;
    nav.yaw = Math.atan2(fx - x, z - fz);
    nav.pitch = Math.atan2(fy - y, Math.hypot(fx - x, fz - z));
  }
  clampNav(nav);
  Object.assign(view, nav);
  ui();
  hint(orbitMode ? '拖动环绕 · 滚轮缩放 · P 键打开人物调姿' : '拖动环视 · WASD 移动 · Q / E 升降');
}

function focusActor(idx) {
  const a = world.actors[idx];
  if (!a) return;
  a.group.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(a.group);
  box.getCenter(target);
  const sz = box.getSize(new T.Vector3());
  orbitMode = true;
  autoOrbit = false;
  nav.radius = clamp(Math.max(sz.y * 2.15, 2.55), 2.1, 6.2);
  nav.yaw = (a.p.yaw * PI) / 180 + (idx === 6 ? 0.35 : -0.15);
  nav.pitch = 0.08;
  clampNav(nav);
  ui();
}

function saveSnapshot(label) {
  const prevClean = cleanMode;
  cleanMode = true;
  body.classList.add('clean');
  renderer.render(world.scene, camera);
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `维纳斯的诞生-${label}.png`;
  link.click();
  cleanMode = prevClean;
  ui();
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = stereoMode ? (innerWidth * 0.5) / innerHeight : innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}

function step(now) {
  const dt = clamp((now - (lastTime || now - 16)) * 0.001, 0.001, 0.05);
  lastTime = now;
  elapsed += dt;

  if (orbitMode && autoOrbit && pointers.size === 0) {
    nav.yaw += dt * 0.16;
    clampNav(nav);
  }
  if (!orbitMode && keys.size > 0) {
    const s = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6.8 : 3.4) * dt;
    const fx = Math.sin(nav.yaw), fz = -Math.cos(nav.yaw), rx = Math.cos(nav.yaw), rz = Math.sin(nav.yaw);
    if (keys.has('KeyW') || keys.has('ArrowUp')) { nav.x += fx * s; nav.z += fz * s; }
    if (keys.has('KeyS') || keys.has('ArrowDown')) { nav.x -= fx * s; nav.z -= fz * s; }
    if (keys.has('KeyD') || keys.has('ArrowRight')) { nav.x += rx * s; nav.z += rz * s; }
    if (keys.has('KeyA') || keys.has('ArrowLeft')) { nav.x -= rx * s; nav.z -= rz * s; }
    if (keys.has('KeyE')) nav.y += s * 0.8;
    if (keys.has('KeyQ')) nav.y -= s * 0.8;
    clampNav(nav);
  }

  const e = 1 - Math.exp(-dt * 11);
  for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'radius']) view[k] += (nav[k] - view[k]) * e;
  viewTarget.lerp(target, e);

  if (orbitMode) {
    setOrbitXYZ(view, viewTarget);
    rig.position.set(view.x, view.y, view.z);
    rig.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(rig.position, viewTarget, new T.Vector3(0, 1, 0)));
  } else {
    rig.position.set(view.x, view.y, view.z);
    rig.rotation.order = 'YXZ';
    rig.rotation.set(view.pitch, -view.yaw, 0);
  }
  rig.updateMatrixWorld();

  world.update(elapsed, camera, !stereoMode && !xrSession);

  if (stereoMode && !xrSession) {
    const w = innerWidth, h = innerHeight;
    stereoCam.update(camera);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, w / 2, h); renderer.setViewport(0, 0, w / 2, h); renderer.render(world.scene, stereoCam.cameraL);
    renderer.setScissor(w / 2, 0, w / 2, h); renderer.setViewport(w / 2, 0, w / 2, h); renderer.render(world.scene, stereoCam.cameraR);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  } else {
    renderer.render(world.scene, camera);
  }

  const deg = ((Math.round(((-view.yaw * 180) / PI) % 360) + 360) % 360);
  $('#compass-deg').textContent = `${String(deg).padStart(3, '0')}°`;
  $('#compass-needle').style.transform = `rotate(${-deg}deg)`;
}

function bind() {
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    autoOrbit = false;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(b.x - a.x, b.y - a.y);
    }
    ui();
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (orbitMode) { nav.yaw -= dx * 0.0055; nav.pitch += dy * 0.0045; }
      else { nav.yaw -= dx * 0.0042; nav.pitch -= dy * 0.0038; }
      clampNav(nav);
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (pinchDist > 4 && orbitMode) { nav.radius *= pinchDist / d; clampNav(nav); }
      pinchDist = d;
    }
  });
  const end = e => pointers.delete(e.pointerId);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (orbitMode) { nav.radius *= Math.exp(e.deltaY * 0.0012); clampNav(nav); }
    else {
      const s = -e.deltaY * 0.004;
      nav.x += Math.sin(nav.yaw) * s;
      nav.z -= Math.cos(nav.yaw) * s;
      clampNav(nav);
    }
  }, { passive: false });

  $('#btn-orbit').addEventListener('click', () => {
    if (orbitMode) return;
    orbitMode = true;
    nav.radius = clamp(Math.hypot(view.x - target.x, view.z - target.z), 2.5, 18);
    nav.yaw = Math.atan2(-(view.x - target.x), view.z - target.z);
    nav.pitch = Math.asin(clamp((view.y - target.y) / nav.radius, -0.8, 0.8));
    clampNav(nav);
    ui();
  });
  $('#btn-free').addEventListener('click', () => {
    if (!orbitMode) return;
    orbitMode = false; autoOrbit = false;
    Object.assign(nav, view);
    nav.yaw = Math.atan2(target.x - view.x, view.z - target.z);
    nav.pitch = Math.atan2(target.y - view.y, Math.hypot(target.x - view.x, target.z - view.z));
    clampNav(nav);
    ui();
    hint('漫游模式 · WASD 移动 · Q / E 升降');
  });
  $('#btn-zoom-in').addEventListener('click', () => { nav.radius *= 0.82; clampNav(nav); });
  $('#btn-zoom-out').addEventListener('click', () => { nav.radius *= 1.22; clampNav(nav); });
  $('#btn-reset').addEventListener('click', () => { if (world.getSolo() >= 0) world.setSolo(-1); $('#solo').setAttribute('aria-pressed', 'false'); goPlace(0); });
  $('#btn-auto').addEventListener('click', () => { if (!orbitMode) $('#btn-orbit').click(); autoOrbit = !autoOrbit; ui(); });
  $('#btn-prev').addEventListener('click', () => goPlace(placeIdx - 1));
  $('#btn-next').addEventListener('click', () => goPlace(placeIdx + 1));
  $('#btn-audio').addEventListener('click', () => { audio.toggle(); ui(); });
  $('#btn-clean').addEventListener('click', () => { cleanMode = !cleanMode; ui(); });
  $('#btn-exit-clean').addEventListener('click', () => { cleanMode = false; stereoMode = false; resize(); ui(); });
  $('#btn-help').addEventListener('click', () => { $('#modal-help').hidden = false; });
  $('#close-help').addEventListener('click', () => { $('#modal-help').hidden = true; });
  $('#btn-full').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });
  $('#btn-vr').addEventListener('click', async () => {
    if (navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false)) {
      if (xrSession) { await xrSession.end(); return; }
      xrSession = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
      renderer.xr.enabled = true;
      await renderer.xr.setSession(xrSession);
      xrSession.addEventListener('end', () => { xrSession = null; renderer.xr.enabled = false; resize(); });
    } else {
      stereoMode = !stereoMode; resize(); ui();
      hint(stereoMode ? '双眼分屏预览（WebXR 头显需在安全上下文启用）' : '已退出分屏预览');
    }
  });

  addEventListener('keydown', e => {
    if (e.target.matches('input,select')) return;
    keys.add(e.code);
    if (e.key === 'm' || e.key === 'M') (orbitMode ? $('#btn-free') : $('#btn-orbit')).click();
    else if (e.key === 'r' || e.key === 'R') $('#btn-reset').click();
    else if (e.key === 'h' || e.key === 'H') $('#btn-clean').click();
    else if (e.key === 'f' || e.key === 'F') $('#btn-full').click();
    else if (e.key === ' ') { e.preventDefault(); $('#btn-auto').click(); }
    else if (e.key === 'Escape') { $('#modal-help').hidden = true; if (cleanMode || stereoMode) $('#btn-exit-clean').click(); }
    else if (/^[1-9]$/.test(e.key)) goPlace(Number(e.key) - 1);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('resize', resize);
}

async function boot() {
  const [dawnImg, westImg, photoImg] = await Promise.all([
    loadEmbeddedImage('dawn', 'image/jpeg'),
    loadEmbeddedImage('west', 'image/jpeg'),
    loadEmbeddedImage('photo', 'image/jpeg')
  ]);
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  world = createEnsembleWorld(renderer, { dawnImg, westImg, photoImg });
  world.scene.add(rig);

  createEditor(world.actors, {
    focus: focusActor,
    save: saveSnapshot,
    stop: () => { autoOrbit = false; ui(); },
    isolate: idx => {
      const s = world.setSolo(idx);
      if (s >= 0) { focusActor(idx); ui(); }
      else goPlace(0);
    }
  });

  bind();
  goPlace(0);
  resize();
  body.classList.remove('loading');
  renderer.setAnimationLoop(step);
}

boot().catch(err => {
  console.error(err);
  $('#hint').textContent = 'WebGL 2 初始化失败：' + err.message;
  $('#hint').classList.add('show');
  body.classList.remove('loading');
});
