// 360° Solo Seascape Interactive Controller (Orbit, Free-Roam, 5 Viewpoints, VR Split/WebXR, Audio)
import * as T from 'three';
import { decodeImageTag, clamp, PI } from './art.js';
import { buildSoloScene } from './world.js';
import { createWaveSynth } from './air.js';

const $ = q => document.querySelector(q);
const body = document.body;
const canvas = $('#viewport');

const camera = new T.PerspectiveCamera(52, 1, 0.05, 480);
const rig = new T.Group();
rig.add(camera);
const stereo = new T.StereoCamera();
stereo.aspect = 0.5;
stereo.eyeSep = 0.064;

const STOPS = [
  { name: '海上初诞', yaw: 0, pitch: 0.07, radius: 6.1, fy: 1.72 },
  { name: '女神侧影', yaw: -1.18, pitch: -0.02, radius: 5.1, fy: 1.78 },
  { name: '爱琴风帆', at: [-9.2, 1.9, -9.5], focus: [-18.2, 3.4, -24.2] },
  { name: '圆顶圣殿', at: [10.5, 3.1, -10.5], focus: [22.0, 5.8, -29.0] },
  { name: '海上画廊', at: [0, 2.35, 11.8], focus: [0, 3.65, 19.8] }
];

const nav = { x: 0, y: 1.9, z: 6.1, yaw: 0, pitch: 0.07, radius: 6.1 };
const cur = { ...nav };
let focusY = 1.72;
let isOrbit = true;
let autoSpin = false;
let isSplit = false;
let isClean = false;
let stopIdx = 0;
let elapsed = 0, prevMs = 0, xrSess = null, tipTimer = 0;

const keys = new Set();
const ptrs = new Map();
let pinch0 = 0;
const waveAudio = createWaveSynth();

let renderer, world;

function flashTip(txt) {
  const el = $('#hint');
  el.textContent = txt;
  el.classList.add('show');
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => el.classList.remove('show'), 4800);
}

function syncHUD() {
  $('#btn-orbit').setAttribute('aria-pressed', String(isOrbit));
  $('#btn-free').setAttribute('aria-pressed', String(!isOrbit));
  $('#btn-auto').setAttribute('aria-pressed', String(autoSpin));
  $('#btn-auto span').textContent = autoSpin ? '暂停环游' : '自动环游';
  $('#btn-audio').setAttribute('aria-pressed', String(waveAudio.active));
  $('#place-num').textContent = String(stopIdx + 1).padStart(2, '0');
  $('#place-total').textContent = String(STOPS.length).padStart(2, '0');
  $('#place-name').textContent = STOPS[stopIdx].name;
  body.classList.toggle('clean', isClean || isSplit);
  $('#btn-exit-clean').hidden = !isClean && !isSplit;
  $('#btn-exit-clean').textContent = isSplit ? '退出 VR 分屏' : '显示界面';
}

function applyOrbitPos(p) {
  const h = Math.cos(p.pitch) * p.radius;
  p.x = -Math.sin(p.yaw) * h;
  p.z = Math.cos(p.yaw) * h;
  p.y = focusY + Math.sin(p.pitch) * p.radius;
}

function boundNav(p) {
  if (isOrbit) {
    p.radius = clamp(p.radius, 2.25, 16.0);
    p.pitch = clamp(p.pitch, -Math.asin(Math.min(0.95, (focusY - 0.42) / p.radius)), 1.25);
    applyOrbitPos(p);
  } else {
    p.pitch = clamp(p.pitch, -1.45, 1.45);
    p.x = clamp(p.x, -22, 22);
    p.z = clamp(p.z, -20, 22);
    p.y = clamp(p.y, 0.65, 12.0);
    const d = Math.hypot(p.x, p.z);
    if (p.y < 3.6 && d < 2.05) {
      p.x = (p.x / (d || 0.001)) * 2.05;
      p.z = (p.z / (d || 0.001)) * 2.05;
    }
  }
}

function selectStop(i) {
  stopIdx = (i + STOPS.length) % STOPS.length;
  const st = STOPS[stopIdx];
  autoSpin = false;
  if ('yaw' in st) {
    isOrbit = true;
    focusY = st.fy ?? 1.72;
    nav.yaw = st.yaw;
    nav.pitch = st.pitch;
    nav.radius = st.radius * Math.max(1, (0.65 * window.innerHeight) / Math.max(1, window.innerWidth));
  } else {
    isOrbit = false;
    const [x, y, z] = st.at, [fx, fy, fz] = st.focus;
    nav.x = x; nav.y = y; nav.z = z;
    nav.yaw = Math.atan2(fx - x, z - fz);
    nav.pitch = Math.atan2(fy - y, Math.hypot(fx - x, fz - z));
  }
  boundNav(nav);
  Object.assign(cur, nav);
  syncHUD();
  flashTip(isOrbit ? '拖动环绕 · 滚轮靠近 · 1–5 切换机位' : '拖动环视 · WASD 移动 · Q / E 升降');
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = isSplit ? (w * 0.5) / h : w / h;
  camera.updateProjectionMatrix();
}

function frame(now) {
  const dt = clamp((now - (prevMs || now - 16)) * 0.001, 0.001, 0.05);
  prevMs = now;
  elapsed += dt;

  if (isOrbit && autoSpin && ptrs.size === 0) {
    nav.yaw += dt * 0.20;
    boundNav(nav);
  }
  if (!isOrbit && keys.size > 0) {
    const v = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6.5 : 3.2) * dt;
    const fx = Math.sin(nav.yaw), fz = -Math.cos(nav.yaw);
    const rx = Math.cos(nav.yaw), rz = Math.sin(nav.yaw);
    if (keys.has('KeyW') || keys.has('ArrowUp')) { nav.x += fx * v; nav.z += fz * v; }
    if (keys.has('KeyS') || keys.has('ArrowDown')) { nav.x -= fx * v; nav.z -= fz * v; }
    if (keys.has('KeyD') || keys.has('ArrowRight')) { nav.x += rx * v; nav.z += rz * v; }
    if (keys.has('KeyA') || keys.has('ArrowLeft')) { nav.x -= rx * v; nav.z -= rz * v; }
    if (keys.has('KeyE')) nav.y += v * 0.8;
    if (keys.has('KeyQ')) nav.y -= v * 0.8;
    boundNav(nav);
  }

  const k = 1 - Math.exp(-dt * 11);
  for (const f of ['x', 'y', 'z', 'yaw', 'pitch', 'radius']) cur[f] += (nav[f] - cur[f]) * k;

  if (isOrbit) {
    applyOrbitPos(cur);
    rig.position.set(cur.x, cur.y, cur.z);
    rig.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(rig.position, new T.Vector3(0, focusY, 0), new T.Vector3(0, 1, 0)));
  } else {
    rig.position.set(cur.x, cur.y, cur.z);
    rig.rotation.order = 'YXZ';
    rig.rotation.set(cur.pitch, -cur.yaw, 0);
  }
  rig.updateMatrixWorld();

  world.update(elapsed, camera, !isSplit && !xrSess);

  if (isSplit && !xrSess) {
    const w = window.innerWidth, h = window.innerHeight;
    stereo.update(camera);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, w / 2, h);
    renderer.setViewport(0, 0, w / 2, h);
    renderer.render(world.scene, stereo.cameraL);
    renderer.setScissor(w / 2, 0, w / 2, h);
    renderer.setViewport(w / 2, 0, w / 2, h);
    renderer.render(world.scene, stereo.cameraR);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
  } else {
    renderer.render(world.scene, camera);
  }

  const deg = ((Math.round(((-cur.yaw * 180) / PI) % 360) + 360) % 360);
  $('#compass-deg').textContent = String(deg).padStart(3, '0') + '°';
  $('#compass-needle').style.transform = `rotate(${-deg}deg)`;
}

function wireUI() {
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    autoSpin = false;
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch0 = Math.hypot(b.x - a.x, b.y - a.y);
    }
    syncHUD();
  });
  canvas.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (isOrbit) { nav.yaw -= dx * 0.0055; nav.pitch += dy * 0.0045; }
      else { nav.yaw -= dx * 0.0042; nav.pitch -= dy * 0.0038; }
      boundNav(nav);
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (pinch0 > 4 && isOrbit) { nav.radius *= pinch0 / d; boundNav(nav); }
      pinch0 = d;
    }
  });
  const drop = e => ptrs.delete(e.pointerId);
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (isOrbit) { nav.radius *= Math.exp(e.deltaY * 0.0012); boundNav(nav); }
    else {
      const s = -e.deltaY * 0.004;
      nav.x += Math.sin(nav.yaw) * s;
      nav.z -= Math.cos(nav.yaw) * s;
      boundNav(nav);
    }
  }, { passive: false });

  $('#btn-orbit').addEventListener('click', () => {
    if (isOrbit) return;
    isOrbit = true;
    nav.radius = clamp(Math.hypot(cur.x, cur.z), 2.5, 14);
    nav.yaw = Math.atan2(-cur.x, cur.z);
    nav.pitch = Math.asin(clamp((cur.y - focusY) / nav.radius, -0.8, 0.8));
    boundNav(nav); syncHUD();
  });
  $('#btn-free').addEventListener('click', () => {
    if (!isOrbit) return;
    isOrbit = false; autoSpin = false;
    Object.assign(nav, cur);
    nav.yaw = Math.atan2(-cur.x, cur.z);
    nav.pitch = Math.atan2(focusY - cur.y, Math.hypot(cur.x, cur.z));
    boundNav(nav); syncHUD();
    flashTip('漫游模式 · WASD 移动 · Q / E 升降');
  });
  $('#btn-zoom-in').addEventListener('click', () => { nav.radius *= 0.82; boundNav(nav); });
  $('#btn-zoom-out').addEventListener('click', () => { nav.radius *= 1.22; boundNav(nav); });
  $('#btn-reset').addEventListener('click', () => selectStop(0));
  $('#btn-auto').addEventListener('click', () => { if (!isOrbit) $('#btn-orbit').click(); autoSpin = !autoSpin; syncHUD(); });
  $('#btn-prev').addEventListener('click', () => selectStop(stopIdx - 1));
  $('#btn-next').addEventListener('click', () => selectStop(stopIdx + 1));
  $('#btn-audio').addEventListener('click', () => { waveAudio.toggle(); syncHUD(); });
  $('#btn-clean').addEventListener('click', () => { isClean = !isClean; syncHUD(); });
  $('#btn-exit-clean').addEventListener('click', () => { isClean = false; isSplit = false; onResize(); syncHUD(); });
  $('#btn-help').addEventListener('click', () => { $('#modal-help').hidden = false; });
  $('#close-help').addEventListener('click', () => { $('#modal-help').hidden = true; });
  $('#btn-full').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });
  $('#btn-vr').addEventListener('click', async () => {
    if (navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false)) {
      if (xrSess) { await xrSess.end(); return; }
      xrSess = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
      renderer.xr.enabled = true;
      await renderer.xr.setSession(xrSess);
      xrSess.addEventListener('end', () => { xrSess = null; renderer.xr.enabled = false; onResize(); });
    } else {
      isSplit = !isSplit; onResize(); syncHUD();
      flashTip(isSplit ? '双眼分屏预览（WebXR 头显需在安全上下文启用）' : '已退出分屏预览');
    }
  });

  window.addEventListener('keydown', e => {
    keys.add(e.code);
    if (e.key === 'm' || e.key === 'M') (isOrbit ? $('#btn-free') : $('#btn-orbit')).click();
    else if (e.key === 'r' || e.key === 'R') selectStop(0);
    else if (e.key === 'h' || e.key === 'H') $('#btn-clean').click();
    else if (e.key === 'f' || e.key === 'F') $('#btn-full').click();
    else if (e.key === ' ') { e.preventDefault(); $('#btn-auto').click(); }
    else if (e.key === 'Escape') { $('#modal-help').hidden = true; if (isClean || isSplit) $('#btn-exit-clean').click(); }
    else if (/^[1-5]$/.test(e.key)) selectStop(Number(e.key) - 1);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('resize', onResize);
}

async function boot() {
  const [dawnImg, westImg, photoImg] = await Promise.all([
    decodeImageTag('dawn', 'image/png'),
    decodeImageTag('west', 'image/png'),
    decodeImageTag('photo', 'image/jpeg')
  ]);

  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  world = buildSoloScene(renderer, { dawnImg, westImg, photoImg });
  world.scene.add(rig);

  wireUI();
  selectStop(0);
  onResize();
  body.classList.remove('loading');
  renderer.setAnimationLoop(frame);
}

boot().catch(err => {
  console.error(err);
  $('#hint').textContent = 'WebGL 2 初始化失败：' + err.message;
  $('#hint').classList.add('show');
  body.classList.remove('loading');
});
