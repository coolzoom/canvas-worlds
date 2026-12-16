// 360° 22-Actor Ensemble Interactive Controller (9 Viewpoints, Pose Studio, Orbit/Walk, VR, Audio)
import * as T from 'three';
import { decodeImageTag, clamp, PI } from '../immersion/art.js';
import { createWaveSynth } from '../immersion/air.js';
import { buildEnsembleScene } from './world.js';
import { initPoseEditor } from './editor.js';

const $ = q => document.querySelector(q);
const body = document.body;
const canvas = $('#viewport');

const camera = new T.PerspectiveCamera(54, 1, 0.045, 480);
const rig = new T.Group();
rig.add(camera);
const stereo = new T.StereoCamera();
stereo.aspect = 0.5;
stereo.eyeSep = 0.064;

const VIEWS = [
  { name: '海上群像', yaw: 0, pitch: 0.10, r: 7.85, fy: 2.18 },
  { name: '维纳斯', yaw: 0, pitch: 0.02, r: 5.10, fy: 1.88 },
  { name: '女神侧影', yaw: -1.16, pitch: -0.02, r: 5.15, fy: 1.88 },
  { name: '回望群像', yaw: 2.96, pitch: 0.04, r: 10.2, fy: 2.42 },
  { name: '云中行列', at: [0, 4.1, 5.2], focus: [0, 4.05, -2.65] },
  { name: '海螺与花冠', at: [3.1, 1.65, 2.75], focus: [2.52, 1.38, -0.88] },
  { name: '爱琴风帆', at: [-9.2, 1.9, -9.4], focus: [-18.2, 3.4, -24.2] },
  { name: '圆顶圣殿', at: [10.6, 3.2, -10.4], focus: [22.0, 5.8, -29.0] },
  { name: '海上画廊', at: [0, 2.35, 11.8], focus: [0, 3.65, 19.8] }
];

const nav = { x: 0, y: 2.1, z: 7.8, yaw: 0, pitch: 0.10, radius: 7.85 };
const cur = { ...nav };
const pivot = new T.Vector3(0, 2.18, 0);
let isOrbit = true;
let autoSpin = false;
let isSplit = false;
let isClean = false;
let viewIdx = 0;
let soloLabel = '';
let elapsed = 0, prevMs = 0, xrSess = null, tipTimer = 0;

const keys = new Set();
const ptrs = new Map();
let pinch0 = 0;
const waveAudio = createWaveSynth();

let renderer, world, editor;

function flashTip(txt) {
  const el = $('#hint');
  el.textContent = txt;
  el.classList.add('show');
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => el.classList.remove('show'), 4800);
}

function syncHUD() {
  const solo = world?.getSolo();
  $('#btn-orbit').setAttribute('aria-pressed', String(isOrbit));
  $('#btn-free').setAttribute('aria-pressed', String(!isOrbit));
  $('#btn-auto').setAttribute('aria-pressed', String(autoSpin));
  $('#btn-auto span').textContent = autoSpin ? '暂停环游' : '自动环游';
  $('#btn-audio').setAttribute('aria-pressed', String(waveAudio.active));
  $('#place-num').textContent = String((solo != null ? solo : viewIdx) + 1).padStart(2, '0');
  $('#place-total').textContent = solo != null ? '22' : String(VIEWS.length).padStart(2, '0');
  $('#place-name').textContent = solo != null ? soloLabel : VIEWS[viewIdx].name;
  body.classList.toggle('clean', isClean || isSplit);
  $('#btn-exit-clean').hidden = !isClean && !isSplit;
  $('#btn-exit-clean').textContent = isSplit ? '退出 VR 分屏' : '显示界面';
}

function calcOrbitXYZ(p) {
  const h = Math.cos(p.pitch) * p.radius;
  p.x = pivot.x - Math.sin(p.yaw) * h;
  p.z = pivot.z + Math.cos(p.yaw) * h;
  p.y = pivot.y + Math.sin(p.pitch) * p.radius;
}

function boundNav(p) {
  if (isOrbit) {
    const solo = world?.getSolo();
    p.radius = clamp(p.radius, solo == null ? 2.4 : solo === 0 ? 2.1 : 1.5, 16.5);
    const lo = -Math.asin(Math.min(0.95, Math.max(0.05, (pivot.y - 0.38) / p.radius)));
    p.pitch = clamp(p.pitch, lo, 1.32);
    calcOrbitXYZ(p);
  } else {
    p.pitch = clamp(p.pitch, -1.48, 1.48);
    p.x = clamp(p.x, -22, 22);
    p.z = clamp(p.z, -20, 22);
    p.y = clamp(p.y, 0.62, 12.2);
  }
}

function focusActor(idx, isolate = false) {
  const a = world.actors[idx];
  if (!a) return;
  a.group.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(a.bodyMesh);
  const c = box.getCenter(new T.Vector3());
  const sz = box.getSize(new T.Vector3());
  isOrbit = true;
  autoSpin = false;
  pivot.copy(c);
  nav.yaw = -(a.pose.yaw * PI) / 180;
  nav.pitch = 0.04;
  nav.radius = clamp(Math.max(sz.y, sz.x) * (idx === 0 ? 1.68 : 2.15), 1.9, 6.0);
  if (isolate) soloLabel = a.name;
  boundNav(nav);
  syncHUD();
}

function selectView(idx) {
  if (world.getSolo() != null) {
    world.setSolo(null);
    soloLabel = '';
  }
  viewIdx = (idx + VIEWS.length) % VIEWS.length;
  const vw = VIEWS[viewIdx];
  autoSpin = false;
  if ('yaw' in vw) {
    isOrbit = true;
    pivot.set(0, vw.fy ?? 2.18, 0);
    nav.yaw = vw.yaw;
    nav.pitch = vw.pitch;
    const fit = Math.max(1, (vw.r > 7 ? 0.72 : 0.60) * window.innerHeight / Math.max(1, window.innerWidth));
    nav.radius = vw.r * fit;
  } else {
    isOrbit = false;
    const [x, y, z] = vw.at, [fx, fy, fz] = vw.focus;
    nav.x = x; nav.y = y; nav.z = z;
    nav.yaw = Math.atan2(fx - x, z - fz);
    nav.pitch = Math.atan2(fy - y, Math.hypot(fx - x, fz - z));
  }
  boundNav(nav);
  Object.assign(cur, nav);
  syncHUD();
  flashTip(isOrbit ? '拖动环绕 · 滚轮靠近 · 按 P 打开人物调姿' : '拖动环视 · WASD 移动 · Q / E 升降');
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = isSplit ? (w * 0.5) / h : w / h;
  camera.updateProjectionMatrix();
}

function drawScene() {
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
    calcOrbitXYZ(cur);
    rig.position.set(cur.x, cur.y, cur.z);
    rig.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(rig.position, pivot, new T.Vector3(0, 1, 0)));
  } else {
    rig.position.set(cur.x, cur.y, cur.z);
    rig.rotation.order = 'YXZ';
    rig.rotation.set(cur.pitch, -cur.yaw, 0);
  }
  rig.updateMatrixWorld();

  world.update(elapsed, camera, !isSplit && !xrSess);
  editor?.tickSkeleton();
  drawScene();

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

  $('#btn-pose').addEventListener('click', () => editor.toggle());
  $('#btn-orbit').addEventListener('click', () => {
    if (isOrbit) return;
    isOrbit = true;
    const dx = cur.x - pivot.x, dz = cur.z - pivot.z;
    nav.radius = clamp(Math.hypot(dx, dz), 2.5, 15);
    nav.yaw = Math.atan2(-dx, dz);
    nav.pitch = Math.asin(clamp((cur.y - pivot.y) / nav.radius, -0.8, 0.8));
    boundNav(nav); syncHUD();
  });
  $('#btn-free').addEventListener('click', () => {
    if (!isOrbit) return;
    isOrbit = false; autoSpin = false;
    Object.assign(nav, cur);
    nav.yaw = Math.atan2(pivot.x - cur.x, cur.z - pivot.z);
    nav.pitch = Math.atan2(pivot.y - cur.y, Math.hypot(pivot.x - cur.x, pivot.z - cur.z));
    boundNav(nav); syncHUD();
    flashTip('漫游模式 · WASD 移动 · Q / E 升降');
  });
  $('#btn-zoom-in').addEventListener('click', () => { nav.radius *= 0.82; boundNav(nav); });
  $('#btn-zoom-out').addEventListener('click', () => { nav.radius *= 1.22; boundNav(nav); });
  $('#btn-reset').addEventListener('click', () => selectView(0));
  $('#btn-auto').addEventListener('click', () => { if (!isOrbit) $('#btn-orbit').click(); autoSpin = !autoSpin; syncHUD(); });
  $('#btn-prev').addEventListener('click', () => {
    if (world.getSolo() != null) editor.chooseActor(editor.currentActor() - 1);
    else selectView(viewIdx - 1);
  });
  $('#btn-next').addEventListener('click', () => {
    if (world.getSolo() != null) editor.chooseActor(editor.currentActor() + 1);
    else selectView(viewIdx + 1);
  });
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
    if (e.target.closest('select, input')) return;
    keys.add(e.code);
    if (e.key === 'p' || e.key === 'P') editor.toggle();
    else if (e.key === 'm' || e.key === 'M') (isOrbit ? $('#btn-free') : $('#btn-orbit')).click();
    else if (e.key === 'r' || e.key === 'R') selectView(0);
    else if (e.key === 'h' || e.key === 'H') $('#btn-clean').click();
    else if (e.key === 'f' || e.key === 'F') $('#btn-full').click();
    else if (e.key === ' ') { e.preventDefault(); $('#btn-auto').click(); }
    else if (e.key === 'Escape') { $('#modal-help').hidden = true; if (isClean || isSplit) $('#btn-exit-clean').click(); }
    else if (/^[1-9]$/.test(e.key)) selectView(Number(e.key) - 1);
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
  renderer.toneMappingExposure = 1.04;

  world = buildEnsembleScene(renderer, { dawnImg, westImg, photoImg });
  world.scene.add(rig);

  editor = initPoseEditor(world, {
    onFocus(i) { focusActor(i, false); },
    onSolo(i) {
      if (i == null) { soloLabel = ''; selectView(0); }
      else focusActor(i, true);
      syncHUD();
    },
    onCapture() {
      drawScene();
      return canvas.toDataURL('image/png');
    }
  });

  wireUI();
  selectView(0);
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
