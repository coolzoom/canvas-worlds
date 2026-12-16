// 360° 22-Actor Ensemble Main Controller:
// 9 curated viewpoints (keys 1–9), Orbit & Free-Roam (M), Pose Studio (P),
// Solo character cycling, Auto-Orbit (Space), Audio, Clean UI (H), VR Split / WebXR.
import * as T from 'three';
import { loadEmbeddedImage, clamp, PI } from '../immersion/art.js';
import { createSeaAudio } from '../immersion/air.js';
import { createEnsembleWorld } from './world.js';
import { createPoseStudio } from './editor.js';

const $ = s => document.querySelector(s);
const body = document.body;
const canvas = $('#viewport');

const camera = new T.PerspectiveCamera(54, 1, 0.045, 480);
const rig = new T.Group();
rig.add(camera);
const stereoCam = new T.StereoCamera();
stereoCam.aspect = 0.5;
stereoCam.eyeSep = 0.064;

const PLACES = [
  { name: '海上群像', yaw: 0, pitch: 0.10, r: 7.85, focusY: 2.18 },
  { name: '维纳斯', yaw: 0, pitch: 0.02, r: 5.10, focusY: 1.88 },
  { name: '女神侧影', yaw: -1.16, pitch: -0.02, r: 5.15, focusY: 1.88 },
  { name: '回望群像', yaw: 2.96, pitch: 0.04, r: 10.2, focusY: 2.42 },
  { name: '云中行列', at: [0, 4.1, 5.2], focus: [0, 4.05, -2.65] },
  { name: '海螺与花冠', at: [3.1, 1.65, 2.75], focus: [2.52, 1.38, -0.88] },
  { name: '远海风帆', at: [-9.2, 1.9, -9.4], focus: [-18.5, 3.4, -24.5] },
  { name: '神殿晨光', at: [10.6, 3.2, -10.4], focus: [22.0, 5.8, -29.0] },
  { name: '海上画廊', at: [0, 2.35, 11.8], focus: [0, 3.65, 19.8] }
];

const nav = { x: 0, y: 2.1, z: 7.8, yaw: 0, pitch: 0.10, radius: 7.85 };
const view = { ...nav };
let orbitCenter = new T.Vector3(0, 2.18, 0);
let orbitMode = true;
let autoOrbit = false;
let stereoMode = false;
let cleanMode = false;
let placeIdx = 0;
let soloName = '';
let elapsed = 0;
let lastTime = 0;
let xrSession = null;
let hintTimer = 0;

const keys = new Set();
const pointers = new Map();
let pinchDist = 0;
const audio = createSeaAudio();

let renderer, world, studio;

function showHint(msg) {
  const el = $('#hint');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => el.classList.remove('show'), 4800);
}

function syncUI() {
  const solo = world?.getSolo();
  $('#btn-orbit').setAttribute('aria-pressed', String(orbitMode));
  $('#btn-free').setAttribute('aria-pressed', String(!orbitMode));
  $('#btn-auto').setAttribute('aria-pressed', String(autoOrbit));
  $('#btn-auto span').textContent = autoOrbit ? '暂停环游' : '自动环游';
  $('#btn-audio').setAttribute('aria-pressed', String(audio.playing));
  $('#place-num').textContent = String((solo != null ? solo : placeIdx) + 1).padStart(2, '0');
  $('#place-total').textContent = solo != null ? '22' : String(PLACES.length).padStart(2, '0');
  $('#place-name').textContent = solo != null ? soloName : PLACES[placeIdx].name;
  body.classList.toggle('clean', cleanMode || stereoMode);
  $('#btn-exit-clean').hidden = !cleanMode && !stereoMode;
  $('#btn-exit-clean').textContent = stereoMode ? '退出 VR 分屏' : '显示界面';
}

function updateOrbitCoords(p) {
  const horiz = Math.cos(p.pitch) * p.radius;
  p.x = orbitCenter.x - Math.sin(p.yaw) * horiz;
  p.z = orbitCenter.z + Math.cos(p.yaw) * horiz;
  p.y = orbitCenter.y + Math.sin(p.pitch) * p.radius;
}

function constrain(p) {
  if (orbitMode) {
    const solo = world?.getSolo();
    p.radius = clamp(p.radius, solo == null ? 2.4 : solo === 0 ? 2.1 : 1.5, 16.5);
    const minPitch = -Math.asin(Math.min(0.95, Math.max(0.05, (orbitCenter.y - 0.38) / p.radius)));
    p.pitch = clamp(p.pitch, minPitch, 1.32);
    updateOrbitCoords(p);
  } else {
    p.pitch = clamp(p.pitch, -1.48, 1.48);
    p.x = clamp(p.x, -22, 22);
    p.z = clamp(p.z, -20, 22);
    p.y = clamp(p.y, 0.62, 12.2);
  }
}

function focusOnActor(idx, isolate = false) {
  const actor = world.actors[idx];
  if (!actor) return;
  actor.group.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(actor.bodyMesh);
  const center = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());
  orbitMode = true;
  autoOrbit = false;
  orbitCenter.copy(center);
  nav.yaw = -(actor.pose.yaw * PI) / 180;
  nav.pitch = 0.04;
  nav.radius = clamp(Math.max(size.y, size.x) * (idx === 0 ? 1.68 : 2.15), 1.9, 6.0);
  if (isolate) soloName = actor.name;
  constrain(nav);
  syncUI();
}

function goPlace(idx) {
  if (world.getSolo() != null) {
    world.setSolo(null);
    soloName = '';
  }
  placeIdx = (idx + PLACES.length) % PLACES.length;
  const pl = PLACES[placeIdx];
  autoOrbit = false;
  if ('yaw' in pl) {
    orbitMode = true;
    orbitCenter.set(0, pl.focusY ?? 2.18, 0);
    nav.yaw = pl.yaw;
    nav.pitch = pl.pitch;
    const aspectFit = Math.max(1, (pl.r > 7 ? 0.72 : 0.60) * window.innerHeight / Math.max(1, window.innerWidth));
    nav.radius = pl.r * aspectFit;
  } else {
    orbitMode = false;
    const [x, y, z] = pl.at;
    const [fx, fy, fz] = pl.focus;
    nav.x = x; nav.y = y; nav.z = z;
    nav.yaw = Math.atan2(fx - x, z - fz);
    nav.pitch = Math.atan2(fy - y, Math.hypot(fx - x, fz - z));
  }
  constrain(nav);
  Object.assign(view, nav);
  syncUI();
  showHint(orbitMode ? '拖动环绕 · 滚轮靠近 · 按 P 打开人物调姿' : '拖动环视 · WASD 移动 · Q / E 升降');
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = stereoMode ? (w * 0.5) / h : w / h;
  camera.updateProjectionMatrix();
}

function updateCompass() {
  const deg = ((Math.round(((-view.yaw * 180) / PI) % 360) + 360) % 360);
  $('#compass-deg').textContent = String(deg).padStart(3, '0') + '°';
  $('#compass-needle').style.transform = `rotate(${-deg}deg)`;
}

function renderOnce() {
  if (stereoMode && !xrSession) {
    const w = window.innerWidth, h = window.innerHeight;
    stereoCam.update(camera);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, w / 2, h);
    renderer.setViewport(0, 0, w / 2, h);
    renderer.render(world.scene, stereoCam.cameraL);
    renderer.setScissor(w / 2, 0, w / 2, h);
    renderer.setViewport(w / 2, 0, w / 2, h);
    renderer.render(world.scene, stereoCam.cameraR);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
  } else {
    renderer.render(world.scene, camera);
  }
}

function step(now) {
  const dt = clamp((now - (lastTime || now - 16)) * 0.001, 0.001, 0.05);
  lastTime = now;
  elapsed += dt;

  if (orbitMode && autoOrbit && pointers.size === 0) {
    nav.yaw += dt * 0.20;
    constrain(nav);
  }

  if (!orbitMode && keys.size > 0) {
    const spd = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6.5 : 3.2) * dt;
    const fwdX = Math.sin(nav.yaw), fwdZ = -Math.cos(nav.yaw);
    const rgtX = Math.cos(nav.yaw), rgtZ = Math.sin(nav.yaw);
    if (keys.has('KeyW') || keys.has('ArrowUp')) { nav.x += fwdX * spd; nav.z += fwdZ * spd; }
    if (keys.has('KeyS') || keys.has('ArrowDown')) { nav.x -= fwdX * spd; nav.z -= fwdZ * spd; }
    if (keys.has('KeyD') || keys.has('ArrowRight')) { nav.x += rgtX * spd; nav.z += rgtZ * spd; }
    if (keys.has('KeyA') || keys.has('ArrowLeft')) { nav.x -= rgtX * spd; nav.z -= rgtZ * spd; }
    if (keys.has('KeyE')) nav.y += spd * 0.8;
    if (keys.has('KeyQ')) nav.y -= spd * 0.8;
    constrain(nav);
  }

  const ease = 1 - Math.exp(-dt * 11);
  for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'radius']) {
    view[k] += (nav[k] - view[k]) * ease;
  }

  if (orbitMode) {
    updateOrbitCoords(view);
    rig.position.set(view.x, view.y, view.z);
    const m = new T.Matrix4().lookAt(rig.position, orbitCenter, new T.Vector3(0, 1, 0));
    rig.quaternion.setFromRotationMatrix(m);
  } else {
    rig.position.set(view.x, view.y, view.z);
    rig.rotation.order = 'YXZ';
    rig.rotation.set(view.pitch, -view.yaw, 0);
  }
  rig.updateMatrixWorld();

  world.update(elapsed, camera, !stereoMode && !xrSession);
  studio?.refreshSkeleton();
  renderOnce();
  updateCompass();
}

function bindEvents() {
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    autoOrbit = false;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(b.x - a.x, b.y - a.y);
    }
    syncUI();
  });

  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      if (orbitMode) {
        nav.yaw -= dx * 0.0055;
        nav.pitch += dy * 0.0045;
      } else {
        nav.yaw -= dx * 0.0042;
        nav.pitch -= dy * 0.0038;
      }
      constrain(nav);
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (pinchDist > 4 && orbitMode) {
        nav.radius *= pinchDist / d;
        constrain(nav);
      }
      pinchDist = d;
    }
  });

  const endPtr = e => { pointers.delete(e.pointerId); };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (orbitMode) {
      nav.radius *= Math.exp(e.deltaY * 0.0012);
      constrain(nav);
    } else {
      const stepDist = -e.deltaY * 0.004;
      nav.x += Math.sin(nav.yaw) * stepDist;
      nav.z -= Math.cos(nav.yaw) * stepDist;
      constrain(nav);
    }
  }, { passive: false });

  $('#btn-pose').addEventListener('click', () => studio.toggle());
  $('#btn-orbit').addEventListener('click', () => {
    if (orbitMode) return;
    orbitMode = true;
    const dx = view.x - orbitCenter.x, dz = view.z - orbitCenter.z;
    nav.radius = clamp(Math.hypot(dx, dz), 2.5, 15);
    nav.yaw = Math.atan2(-dx, dz);
    nav.pitch = Math.asin(clamp((view.y - orbitCenter.y) / nav.radius, -0.8, 0.8));
    constrain(nav);
    syncUI();
  });
  $('#btn-free').addEventListener('click', () => {
    if (!orbitMode) return;
    orbitMode = false;
    autoOrbit = false;
    Object.assign(nav, view);
    nav.yaw = Math.atan2(orbitCenter.x - view.x, view.z - orbitCenter.z);
    nav.pitch = Math.atan2(orbitCenter.y - view.y, Math.hypot(orbitCenter.x - view.x, orbitCenter.z - view.z));
    constrain(nav);
    syncUI();
    showHint('漫游模式 · WASD 移动 · Q / E 升降');
  });
  $('#btn-zoom-in').addEventListener('click', () => { nav.radius *= 0.82; constrain(nav); });
  $('#btn-zoom-out').addEventListener('click', () => { nav.radius *= 1.22; constrain(nav); });
  $('#btn-reset').addEventListener('click', () => goPlace(0));
  $('#btn-auto').addEventListener('click', () => {
    if (!orbitMode) $('#btn-orbit').click();
    autoOrbit = !autoOrbit;
    syncUI();
  });
  $('#btn-prev').addEventListener('click', () => {
    if (world.getSolo() != null) studio.selectActor(studio.getActorIndex() - 1);
    else goPlace(placeIdx - 1);
  });
  $('#btn-next').addEventListener('click', () => {
    if (world.getSolo() != null) studio.selectActor(studio.getActorIndex() + 1);
    else goPlace(placeIdx + 1);
  });
  $('#btn-audio').addEventListener('click', () => { audio.toggle(); syncUI(); });
  $('#btn-clean').addEventListener('click', () => { cleanMode = !cleanMode; syncUI(); });
  $('#btn-exit-clean').addEventListener('click', () => { cleanMode = false; stereoMode = false; resize(); syncUI(); });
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
      stereoMode = !stereoMode;
      resize();
      syncUI();
      showHint(stereoMode ? '双眼分屏预览（WebXR 头显需安全上下文启用）' : '已退出分屏预览');
    }
  });

  window.addEventListener('keydown', e => {
    if (e.target.closest('select, input')) return;
    keys.add(e.code);
    if (e.key === 'p' || e.key === 'P') studio.toggle();
    else if (e.key === 'm' || e.key === 'M') (orbitMode ? $('#btn-free') : $('#btn-orbit')).click();
    else if (e.key === 'r' || e.key === 'R') goPlace(0);
    else if (e.key === 'h' || e.key === 'H') $('#btn-clean').click();
    else if (e.key === 'f' || e.key === 'F') $('#btn-full').click();
    else if (e.key === ' ') { e.preventDefault(); $('#btn-auto').click(); }
    else if (e.key === 'Escape') {
      $('#modal-help').hidden = true;
      if (cleanMode || stereoMode) $('#btn-exit-clean').click();
    } else if (/^[1-9]$/.test(e.key)) {
      goPlace(Number(e.key) - 1);
    }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('resize', resize);
}

async function init() {
  const [dawnImg, westImg, photoImg] = await Promise.all([
    loadEmbeddedImage('dawn', 'image/png'),
    loadEmbeddedImage('west', 'image/png'),
    loadEmbeddedImage('photo', 'image/jpeg')
  ]);

  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  world = createEnsembleWorld(renderer, { dawnImg, westImg, photoImg });
  world.scene.add(rig);

  studio = createPoseStudio(world, {
    onFocusActor(idx) { focusOnActor(idx, false); },
    onSoloChanged(idx) {
      if (idx == null) {
        soloName = '';
        goPlace(0);
      } else {
        focusOnActor(idx, true);
      }
      syncUI();
    },
    onSnapshot() {
      renderOnce();
      return canvas.toDataURL('image/png');
    }
  });

  bindEvents();
  goPlace(0);
  resize();
  body.classList.remove('loading');
  renderer.setAnimationLoop(step);
}

init().catch(err => {
  console.error(err);
  $('#hint').textContent = 'WebGL 2 初始化失败：' + err.message;
  $('#hint').classList.add('show');
  body.classList.remove('loading');
});
