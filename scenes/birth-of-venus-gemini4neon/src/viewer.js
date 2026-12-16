// Interactive 3D relief & high-resolution painting gallery viewer.
// Supports smooth 3D parallax tilting, raking museum spotlight, 4 curated detail stops,
// pinch/wheel zoom to 900%, auto-orbit, depth control, and graceful flat-image fallback.
import * as T from 'three';
import { createRelief, W, H, D } from './relief.js';
import { createFrame } from './frame.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const RAD = Math.PI / 180;

const body = document.body;
const stage = $('#stage');
const img = $('#painting');
const fallback = $('#flat-stage');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// 4 curated museum detail stops in 1000-unit painting coordinates
const STOPS = [
  { label: '维纳斯 · 面容与举臂', x: 468, y: 458, w: 196, zoom: 4.45, yaw: 0, pitch: 0 },
  { label: '云中爱神 · 羽翼队列', x: 735, y: 342, w: 242, zoom: 3.45, yaw: 0, pitch: 0 },
  { label: '海螺号角 · 吹螺海神', x: 688, y: 652, w: 268, zoom: 3.40, yaw: 0, pitch: 0 },
  { label: '海豚双童 · 前景浪花', x: 632, y: 1125, w: 280, zoom: 3.35, yaw: 0, pitch: 0 }
];

const HOME = { yaw: -7.5 * RAD, pitch: 1.8 * RAD, z: 1, x: 0, y: 0, depth: 0.78, light: 0.85 };
const target = { ...HOME };
const cur = { ...HOME };

const sharedUniforms = {
  strength: { value: HOME.depth },
  galleryLight: { value: HOME.light },
  tilt: { value: new T.Vector2() }
};

let renderer, scene, camera, artworkGroup;
let glAvailable = false;
let isStereo = false;
let lightOn = true;
let activeStop = -1;
let autoPlay = false;
let orbitPhase = 0;
let ready = false;
let rafId = 0;
let lastMs = 0;
let statusTimer = 0;

let stageW = 1, stageH = 1, baseX = 0, baseY = 0, baseScale = 1;
const pointers = new Map();
let gesture = null;

function toast(msg) {
  clearTimeout(statusTimer);
  $('#toast').textContent = msg;
  $('#toast').classList.toggle('show', Boolean(msg));
  if (msg) statusTimer = setTimeout(() => {
    $('#toast').classList.remove('show');
  }, 3000);
}

function setIcon(sel, name) {
  const u = $(sel + ' use');
  if (u) u.setAttribute('href', '#' + name);
}

function paintGalleryBackdrop() {
  // Soft atmospheric cloud vignette sampled directly from upper-left sky of the painting
  const amb = $('#backdrop');
  amb.width = 1600;
  amb.height = 1000;
  const g = amb.getContext('2d');
  for (let side = 0; side < 2; side++) {
    g.save();
    if (side) {
      g.translate(1600, 0);
      g.scale(-1, 1);
    }
    g.drawImage(img, 0, 0, 1200, 1700, 0, 0, 804, 1000);
    g.restore();
  }

  // Subtle floating dust motes in museum gallery light
  const dust = $('#motes');
  dust.width = 1800;
  dust.height = 1100;
  const dg = dust.getContext('2d');
  let seed = 18792026;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 320; i++) {
    const x = rnd() * 1800;
    const y = rnd() * 1100;
    const r = Math.pow(rnd(), 2.8) * 1.6 + 0.35;
    dg.fillStyle = `rgba(246, 222, 174, ${0.06 + rnd() * 0.34})`;
    dg.beginPath();
    dg.arc(x, y, r, 0, Math.PI * 2);
    dg.fill();
  }

  // Populate 4 circular detail medallion thumbnails
  $$('.medallion canvas').forEach((canvas, i) => {
    const { x, y, w } = STOPS[i];
    const f = img.naturalWidth / W;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, (x - w / 2) * f, (y - w / 2) * f, w * f, w * f, 0, 0, canvas.width, canvas.height);
  });
}

function initWebGL() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return false;

  renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;

  camera = new T.PerspectiveCamera(26, 1, 100, 7200);
  camera.position.z = D;

  scene = new T.Scene();
  artworkGroup = new T.Group();
  scene.add(artworkGroup);

  const tex = new T.Texture(img);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;

  artworkGroup.add(createRelief(tex, sharedUniforms), createFrame(sharedUniforms));
  $('#webgl-mount').appendChild(canvas);

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    glAvailable = false;
    setStereoMode(false);
    toast('WebGL 上下文暂停，已自动切换至高清原画');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    glAvailable = true;
    setStereoMode(true);
    onResize();
  });
  return true;
}

function centerForZoom(z) {
  const t = clamp((z - 1) * 1.55, 0, 1);
  return [baseX + (stageW * 0.5 - baseX) * t, baseY + (stageH * 0.5 - baseY) * t];
}

function constrain() {
  target.z = clamp(target.z, 1, 9);
  target.yaw = clamp(target.yaw, -24 * RAD, 24 * RAD);
  target.pitch = clamp(target.pitch, -13 * RAD, 13 * RAD);
  if (target.z <= 1.01) {
    target.x = 0;
    target.y = 0;
    return;
  }
  const s = target.z * baseScale;
  const maxX = Math.max(0, (W * s - stageW * 0.84) / (2 * s));
  const maxY = Math.max(0, (H * s - stageH * 0.82) / (2 * s));
  target.x = clamp(target.x, -maxX, maxX);
  target.y = clamp(target.y, -maxY, maxY);
}

function syncUI() {
  $('#btn-stereo').setAttribute('aria-pressed', String(isStereo));
  $('#btn-flat').setAttribute('aria-pressed', String(!isStereo));
  $('#btn-light').setAttribute('aria-pressed', String(lightOn));
  $('#btn-play').setAttribute('aria-pressed', String(autoPlay));
  setIcon('#btn-play', autoPlay ? 'ic-pause' : 'ic-play');
  $('#btn-play .lbl').textContent = autoPlay ? '暂停环视' : '自动环视';
  $('#zoom-pct').textContent = Math.round(target.z * 100) + '%';
  $('#depth-val').textContent = Math.round(target.depth * 100) + '%';
  $('#depth-slider').value = String(Math.round(target.depth * 100));
  $('#depth-wrap').classList.toggle('muted', !isStereo);
  $('#btn-light').disabled = !isStereo;
  body.classList.toggle('stereo-on', isStereo);
  body.classList.toggle('touring', activeStop >= 0);
  body.classList.toggle('zoomed', target.z > 1.02);

  $$('.medallion').forEach((el, i) => {
    el.setAttribute('aria-pressed', String(i === activeStop));
  });
  if (activeStop >= 0) {
    $('#tour-title').textContent = STOPS[activeStop].label;
  }
}

function requestFrame() {
  if (!rafId && ready) rafId = requestAnimationFrame(render);
}

function setStereoMode(flag) {
  isStereo = Boolean(flag && glAvailable);
  if (!isStereo) {
    autoPlay = false;
    target.yaw = 0;
    target.pitch = 0;
  }
  syncUI();
  requestFrame();
}

function selectStop(idx) {
  autoPlay = false;
  activeStop = idx;
  if (idx < 0) {
    target.z = 1;
    target.x = 0;
    target.y = 0;
    target.yaw = isStereo ? HOME.yaw : 0;
    target.pitch = isStereo ? HOME.pitch : 0;
  } else {
    const s = STOPS[idx];
    target.z = s.zoom;
    target.x = s.x - W / 2;
    target.y = s.y - H / 2;
    target.yaw = s.yaw;
    target.pitch = s.pitch;
  }
  constrain();
  syncUI();
  requestFrame();
}

function resetView() {
  activeStop = -1;
  autoPlay = false;
  target.z = 1;
  target.x = 0;
  target.y = 0;
  target.yaw = isStereo ? HOME.yaw : 0;
  target.pitch = isStereo ? HOME.pitch : 0;
  syncUI();
  requestFrame();
}

function zoomBy(factor, clientX = stageW / 2, clientY = stageH / 2) {
  activeStop = -1;
  const oldZ = target.z;
  const nextZ = clamp(oldZ * factor, 1, 9);
  if (Math.abs(nextZ - oldZ) < 1e-4) return;
  const [cx0, cy0] = centerForZoom(oldZ);
  const s0 = oldZ * baseScale;
  const imgX = (clientX - cx0) / s0 + target.x;
  const imgY = (clientY - cy0) / s0 + target.y;
  target.z = nextZ;
  const [cx1, cy1] = centerForZoom(nextZ);
  const s1 = nextZ * baseScale;
  target.x = imgX - (clientX - cx1) / s1;
  target.y = imgY - (clientY - cy1) / s1;
  constrain();
  syncUI();
  requestFrame();
}

function onResize() {
  stageW = stage.clientWidth || window.innerWidth;
  stageH = stage.clientHeight || window.innerHeight;
  const rect = fallback.getBoundingClientRect();
  baseX = rect.left + rect.width / 2;
  baseY = rect.top + rect.height / 2;
  baseScale = (rect.height || stageH * 0.8) / H;
  if (renderer) renderer.setSize(stageW, stageH, false);
  constrain();
  requestFrame();
}

function render(now) {
  rafId = 0;
  const dt = clamp((now - (lastMs || now - 16)) * 0.001, 0.001, 0.05);
  lastMs = now;

  if (autoPlay && isStereo) {
    orbitPhase += dt * 0.34;
    target.yaw = 18.5 * RAD * Math.sin(orbitPhase);
    target.pitch = 5.6 * RAD * Math.sin(orbitPhase * 2 + 0.5);
  }

  let moving = autoPlay && isStereo;
  const speed = activeStop >= 0 ? 8.5 : pointers.size ? 22 : 12;
  const blend = 1 - Math.exp(-dt * speed);

  for (const key of Object.keys(cur)) {
    const diff = target[key] - cur[key];
    const eps = (key === 'x' || key === 'y') ? 0.025 : 0.00015;
    if (Math.abs(diff) < eps || (reducedMotion.matches && !autoPlay)) {
      cur[key] = target[key];
    } else {
      cur[key] += diff * blend;
      moving = true;
    }
  }

  const { yaw, pitch, z, x, y, depth, light } = cur;
  const [cx, cy] = centerForZoom(z);
  const tiltMargin = Math.max(0, Math.abs(yaw) * 0.14 + Math.abs(pitch) * 0.15 - 0.02);
  const fit = isStereo ? 1 - tiltMargin * clamp(2 - z, 0, 1) : 1;
  const s = z * baseScale * fit;

  if (isStereo && renderer) {
    const fovRad = 26 * RAD;
    const worldH = stageH / s;
    const camZ = worldH / (2 * Math.tan(fovRad / 2));
    camera.aspect = stageW / stageH;
    camera.position.set(0, 0, camZ);
    camera.near = Math.max(40, camZ - 1400);
    camera.far = camZ + 2600;
    camera.updateProjectionMatrix();

    artworkGroup.position.set(
      (cx - stageW / 2) / s - x,
      (stageH / 2 - cy) / s + y,
      0
    );
    artworkGroup.rotation.set(pitch, yaw, 0, 'YXZ');

    sharedUniforms.strength.value = depth;
    sharedUniforms.galleryLight.value = light;
    sharedUniforms.tilt.value.set(yaw / (24 * RAD), pitch / (13 * RAD));
    renderer.render(scene, camera);
  } else {
    const tx = (cx - baseX) - x * s;
    const ty = (cy - baseY) - y * s;
    fallback.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${z.toFixed(4)})`;
  }

  if (moving) requestFrame();
}

function bindEvents() {
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button, input, a, .panel, .modal')) return;
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    autoPlay = false;
    if (pointers.size === 1) {
      gesture = { mode: target.z > 1.02 && !e.shiftKey ? 'pan' : 'tilt', x: e.clientX, y: e.clientY };
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      gesture = {
        mode: 'pinch',
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2
      };
    }
    syncUI();
  });

  stage.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1 && gesture) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      if (gesture.mode === 'pan' || !isStereo) {
        const s = target.z * baseScale;
        target.x -= dx / s;
        target.y -= dy / s;
        activeStop = -1;
      } else {
        target.yaw += dx * 0.0024;
        target.pitch += dy * 0.0018;
      }
      constrain();
      requestFrame();
    } else if (pointers.size === 2 && gesture?.mode === 'pinch') {
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      if (gesture.dist > 6) zoomBy(d / gesture.dist, midX, midY);
      gesture.dist = d;
    }
  });

  const endPtr = e => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) gesture = null;
  };
  stage.addEventListener('pointerup', endPtr);
  stage.addEventListener('pointercancel', endPtr);

  stage.addEventListener('dblclick', e => {
    if (e.target.closest('button, input, a, .panel, .modal')) return;
    if (target.z > 1.2) resetView();
    else zoomBy(2.6, e.clientX, e.clientY);
  });

  stage.addEventListener('wheel', e => {
    if (e.target.closest('.modal')) return;
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * 0.0018);
    zoomBy(factor, e.clientX, e.clientY);
  }, { passive: false });

  $('#btn-stereo').addEventListener('click', () => {
    if (!glAvailable) {
      toast('当前浏览器未启用 WebGL 2，保持原画浏览');
      return;
    }
    setStereoMode(true);
  });
  $('#btn-flat').addEventListener('click', () => setStereoMode(false));
  $('#btn-zoom-in').addEventListener('click', () => zoomBy(1.4));
  $('#btn-zoom-out').addEventListener('click', () => zoomBy(1 / 1.4));
  $('#btn-reset').addEventListener('click', resetView);
  $('#btn-play').addEventListener('click', () => {
    if (!isStereo) setStereoMode(true);
    autoPlay = !autoPlay;
    syncUI();
    requestFrame();
  });
  $('#btn-light').addEventListener('click', () => {
    lightOn = !lightOn;
    target.light = lightOn ? 0.85 : 0;
    syncUI();
    requestFrame();
  });
  $('#depth-slider').addEventListener('input', e => {
    target.depth = Number(e.target.value) / 100;
    syncUI();
    requestFrame();
  });

  $$('.medallion').forEach((btn, i) => {
    btn.addEventListener('click', () => selectStop(activeStop === i ? -1 : i));
  });
  $('#tour-prev').addEventListener('click', () => selectStop((activeStop - 1 + STOPS.length) % STOPS.length));
  $('#tour-next').addEventListener('click', () => selectStop((activeStop + 1) % STOPS.length));
  $('#tour-exit').addEventListener('click', () => selectStop(-1));

  // Dossier & Help modals
  const toggleModal = (id, open) => {
    const m = $(id);
    m.hidden = !open;
    if (open) m.querySelector('button')?.focus();
  };
  $('#btn-dossier').addEventListener('click', () => toggleModal('#modal-dossier', true));
  $('#btn-help').addEventListener('click', () => toggleModal('#modal-help', true));
  $$('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => toggleModal('#' + btn.dataset.close, false));
  });
  $$('.modal-backdrop').forEach(el => {
    el.addEventListener('click', e => {
      if (e.target === el) el.hidden = true;
    });
  });

  $('#btn-full').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!$('#modal-dossier').hidden) { $('#modal-dossier').hidden = true; return; }
      if (!$('#modal-help').hidden) { $('#modal-help').hidden = true; return; }
      if (activeStop >= 0) selectStop(-1);
    } else if (e.key === 'r' || e.key === 'R') {
      resetView();
    } else if (e.key === 'f' || e.key === 'F') {
      $('#btn-full').click();
    } else if (e.key === ' ') {
      e.preventDefault();
      $('#btn-play').click();
    } else if (e.key === 'ArrowRight' && activeStop >= 0) {
      selectStop((activeStop + 1) % STOPS.length);
    } else if (e.key === 'ArrowLeft' && activeStop >= 0) {
      selectStop((activeStop - 1 + STOPS.length) % STOPS.length);
    } else if (['1', '2', '3', '4'].includes(e.key)) {
      selectStop(Number(e.key) - 1);
    }
  });

  window.addEventListener('resize', onResize);
}

function boot() {
  paintGalleryBackdrop();
  glAvailable = initWebGL();
  isStereo = glAvailable;
  ready = true;
  bindEvents();
  onResize();
  syncUI();
  body.classList.remove('loading');
  requestFrame();
}

if (img.complete && img.naturalWidth > 0) boot();
else img.addEventListener('load', boot, { once: true });
