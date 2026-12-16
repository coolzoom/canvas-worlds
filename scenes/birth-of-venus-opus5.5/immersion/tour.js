import * as T from 'three';

// Shared navigation for the 360° pages: orbit and walk modes, numbered views, compass, sound,
// split-screen stereo and WebXR. Pages pass their world and views; the ensemble extends it.
const $ = q => document.querySelector(q), clamp = T.MathUtils.clamp, tau = Math.PI * 2;
const FIELDS = ['x', 'y', 'z', 'yaw', 'pitch', 'radius'];

export function tour({renderer, world, places, center = [0, 1.7, 0], hooks = {}}) {
  const canvas = renderer.domElement, body = document.body;
  const camera = new T.PerspectiveCamera(54, 1, .04, 900), rig = new T.Group();
  rig.add(camera);
  world.scene.add(rig);
  const eyes = new T.StereoCamera();
  eyes.aspect = .5; eyes.eyeSep = .064;
  const nav = {x: 0, y: 1.6, z: 6, yaw: 0, pitch: .05, radius: 6}, view = {...nav};
  const focus = {x: center[0], y: center[1], z: center[2], name: ''};
  const keys = new Set(), touches = new Map(), stick = {x: 0, y: 0}, xr = {session: null, floor: false};
  const state = {orbit: true, auto: false, stereo: false, clean: false, index: 0, loaded: false, near: 2.1};
  let elapsed = 0, last, swapTimer, hintTimer;

  const icon = (q, id) => $(q + ' use')?.setAttribute('href', '#' + id);
  function hint(text) {
    const el = $('#hint');
    el.querySelector('span').textContent = text;
    el.classList.remove('off');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => el.classList.add('off'), 5200);
  }
  function ui() {
    $('#orbit').setAttribute('aria-pressed', String(state.orbit));
    $('#free').setAttribute('aria-pressed', String(!state.orbit));
    $('#auto').setAttribute('aria-pressed', String(state.auto));
    icon('#auto', state.auto ? 'pause' : 'play');
    $('#auto span').textContent = state.auto ? '暂停环游' : '自动环游';
    const [n, total, name] = hooks.label ? hooks.label(state) : [state.index + 1, places.length, places[state.index].name];
    $('#current').textContent = String(n).padStart(2, '0');
    $('#total').textContent = String(total).padStart(2, '0');
    $('#placeName').textContent = focus.name || name;
    $('#stick').hidden = state.orbit || (!matchMedia('(pointer:coarse)').matches && innerWidth > 780);
    body.classList.toggle('clean', state.clean || state.stereo);
    $('#returnUI').hidden = !state.clean && !state.stereo;
    $('#returnUI span').textContent = state.stereo ? '退出分屏' : '退出沉浸';
    hooks.ui?.(state);
    resize();
  }
  function orbitPoint(p) {
    const d = Math.cos(p.pitch) * p.radius;
    p.x = focus.x - Math.sin(p.yaw) * d; p.z = focus.z + Math.cos(p.yaw) * d; p.y = focus.y - p.radius * Math.sin(p.pitch);
  }
  function constrain(p) {
    if (state.orbit) {
      p.radius = clamp(p.radius, state.near, 15);
      p.pitch = clamp(p.pitch, -1.3, Math.asin(Math.min(.98, (focus.y - .4) / p.radius)));
      orbitPoint(p);
      return;
    }
    p.pitch = clamp(p.pitch, -1.5, 1.5);
    p.x = clamp(p.x, -26, 26); p.z = clamp(p.z, -24, 24); p.y = clamp(p.y, .55, 14);
    for (const b of [...world.blocks, ...(hooks.blocks?.() || [])]) {
      const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || .001;
      if (p.y < b.h && d < b.r) { p.x = b.x + dx * b.r / d; p.z = b.z + dz * b.r / d; }
    }
  }
  function apply(place) {
    focus.name = '';
    state.near = place.near ?? 2.1;
    if (place.orbit) {
      const [yaw, pitch, radius, c = center] = place.orbit;
      state.orbit = true;
      [focus.x, focus.y, focus.z] = c;
      Object.assign(nav, {yaw, pitch, radius});
    } else {
      state.orbit = false;
      const [x, y, z] = place.at, [a, b, c] = place.look;
      Object.assign(nav, {x, y, z, yaw: Math.atan2(a - x, z - c), pitch: Math.atan2(b - y, Math.hypot(a - x, c - z))});
    }
    constrain(nav);
    Object.assign(view, nav);
  }
  function select(i, fade = true) {
    clearTimeout(swapTimer);
    const go = () => {
      state.index = (i + places.length) % places.length;
      state.auto = false; keys.clear();
      hooks.leave?.();
      apply(places[state.index]);
      ui();
      $('#veil').classList.remove('on');
      if (state.loaded) hint(state.orbit ? '拖动环绕 · 滚轮靠近' : '拖动转头 · WASD 移动 · Q / E 升降');
      hooks.selected?.(state.index);
    };
    if (fade && !matchMedia('(prefers-reduced-motion: reduce)').matches && !xr.session) {
      $('#veil').classList.add('on');
      swapTimer = setTimeout(go, 280);
    } else go();
  }
  function walk() {
    if (!state.orbit) return;
    state.orbit = false; state.auto = false;
    Object.assign(nav, view);
    constrain(nav);
    ui();
    hint('拖动转头 · WASD 移动 · Q / E 升降');
  }
  function circle() {
    if (state.orbit) return;
    if (hooks.circle?.()) return;
    const d = Math.hypot(view.x - center[0], view.z - center[2]);
    if (d > 12 || Math.abs(view.y - center[1]) > 7) { select(0); return; }
    [focus.x, focus.y, focus.z] = center;
    state.orbit = true; state.auto = false;
    Object.assign(nav, {radius: Math.hypot(d, focus.y - view.y), pitch: Math.atan2(focus.y - view.y, d), yaw: Math.atan2(-(view.x - focus.x), view.z - focus.z)});
    nav.yaw += Math.round((view.yaw - nav.yaw) / tau) * tau;
    constrain(nav);
    ui();
    hint('拖动环绕 · 滚轮靠近');
  }
  function stop() { if (state.auto) { state.auto = false; ui(); } $('#hint').classList.add('off'); }
  function move(p, side, front, rise, yaw = p.yaw) {
    p.x += side * Math.cos(yaw) + front * Math.sin(yaw);
    p.z += side * Math.sin(yaw) - front * Math.cos(yaw);
    p.y += rise;
    constrain(p);
  }
  function zoom(delta) {
    stop();
    if (state.orbit) { nav.radius *= Math.exp(delta); constrain(nav); } else move(nav, 0, -delta * 4.5, 0);
  }
  function resize() {
    if (renderer.xr.isPresenting) return;
    const portrait = innerWidth < innerHeight;
    camera.aspect = innerWidth / innerHeight;
    camera.fov = state.stereo ? 72 : portrait ? clamp(58 / Math.sqrt(camera.aspect), 62, 84) : 54;
    if (!state.stereo && innerHeight < 480 && camera.aspect > 1.3) camera.fov = 60;
    hooks.lens?.(camera, state);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Math.sqrt(2600000 / (innerWidth * innerHeight)), 2));
    renderer.setSize(innerWidth, innerHeight, false);
  }
  function fullscreen() {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (document.documentElement.requestFullscreen) return document.documentElement.requestFullscreen().catch(() => { state.clean = true; ui(); });
    state.clean = true; ui();
  }

  $('#orbit').onclick = circle;
  $('#free').onclick = walk;
  $('#more').onclick = () => zoom(-.18);
  $('#less').onclick = () => zoom(.18);
  $('#resetPose').onclick = () => select(0);
  $('#auto').onclick = () => { if (!state.orbit) circle(); state.auto = !state.auto; ui(); $('#hint').classList.add('off'); };
  $('#prev').onclick = () => hooks.step ? hooks.step(-1) : select(state.index - 1);
  $('#next').onclick = () => hooks.step ? hooks.step(1) : select(state.index + 1);
  $('#fullButton').onclick = fullscreen;
  $('#clean').onclick = () => { state.clean = true; ui(); };
  $('#returnUI').onclick = () => { state.stereo = false; state.clean = false; ui(); };
  $('#help').onclick = () => $('#guide').showModal();
  document.addEventListener('fullscreenchange', () => { icon('#fullButton', document.fullscreenElement ? 'exit' : 'full'); resize(); });
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => {
    const r = d.getBoundingClientRect();
    if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close();
  });
  addEventListener('resize', () => { hooks.resized?.(nav); resize(); });
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if ((e.target.matches?.('input,select') && k !== 'escape') || e.altKey || e.ctrlKey || e.metaKey || $('dialog[open]') || xr.session) return;
    if (e.target.matches?.('button') && (k === ' ' || k === 'enter')) return;
    if (['w', 'a', 's', 'd', 'q', 'e', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'shift'].includes(k)) {
      if (k.length === 1) walk();
      keys.add(k); stop();
    } else if (!e.repeat) {
      if (k === 'm') state.orbit ? walk() : circle();
      else if (k === 'r') select(0);
      else if (k === 'h') { state.clean = !state.clean; ui(); }
      else if (k === 'escape') { if (state.clean || state.stereo) $('#returnUI').click(); else return; }
      else if (k === 'f') fullscreen();
      else if (k === ' ') $('#auto').click();
      else if (k === '+' || k === '=') zoom(-.14);
      else if (k === '-') zoom(.14);
      else if (/^[1-9]$/.test(k) && +k <= places.length) select(+k - 1);
      else if (hooks.key?.(k)) {}
      else return;
    }
    e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => { keys.clear(); touches.clear(); stick.x = stick.y = 0; });
  const span = () => { const [a, b] = [...touches.values()]; return Math.max(5, Math.hypot(a.x - b.x, a.y - b.y)); };
  canvas.addEventListener('pointerdown', e => { stop(); canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, {x: e.clientX, y: e.clientY}); });
  canvas.addEventListener('pointermove', e => {
    const a = touches.get(e.pointerId);
    if (!a) return;
    const d = touches.size === 2 ? span() : 0, dx = e.clientX - a.x, dy = e.clientY - a.y;
    a.x = e.clientX; a.y = e.clientY;
    if (d) zoom(Math.log(d / span()));
    else {
      nav.yaw -= dx * (state.orbit ? 4.6 : 2.5) / clamp(innerWidth, 480, 1150);
      nav.pitch += dy * (state.orbit ? -2 : 1.9) / innerHeight;
      constrain(nav);
    }
  });
  const lift = e => touches.delete(e.pointerId);
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('lostpointercapture', lift);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(clamp(e.deltaY * (e.deltaMode === 1 ? .018 : e.ctrlKey ? .009 : .0018), -.42, .42)); }, {passive: false});
  const pad = $('#stick');
  pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); pad.onpointermove(e); };
  pad.onpointermove = e => {
    if (!pad.hasPointerCapture(e.pointerId)) return;
    const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, l = Math.max(32, Math.hypot(x, y));
    stick.x = x / l; stick.y = -y / l;
    $('#stick i').style.transform = 'translate(' + stick.x * 30 + 'px,' + -stick.y * 30 + 'px)';
  };
  pad.onlostpointercapture = () => { stick.x = stick.y = 0; $('#stick i').style.transform = 'none'; };

  // The sea, synthesised: slow swells of brown noise, a hiss of foam on each crest, and wind.
  let audio, master, playing = false;
  $('#audio').onclick = async () => {
    if (!audio) {
      audio = new AudioContext();
      master = audio.createGain(); master.gain.value = 0; master.connect(audio.destination);
      const noise = (seconds, brown) => {
        const b = audio.createBuffer(2, audio.sampleRate * seconds, audio.sampleRate);
        for (let c = 0; c < 2; c++) {
          const d = b.getChannelData(c);
          let v = 0;
          for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; v = brown ? (v + .02 * w) / 1.02 : w; d[i] = brown ? v * 3.5 : w; }
        }
        const s = audio.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s;
      };
      const voice = (source, type, freq, level, rate, depth) => {
        const f = audio.createBiquadFilter(), g = audio.createGain(), lfo = audio.createOscillator(), amt = audio.createGain();
        f.type = type; f.frequency.value = freq; g.gain.value = level;
        lfo.frequency.value = rate; amt.gain.value = level * depth;
        lfo.connect(amt).connect(g.gain); lfo.start();
        source.connect(f).connect(g).connect(master);
      };
      voice(noise(9, true), 'lowpass', 420, .7, .09, .85);
      voice(noise(7, false), 'bandpass', 2400, .045, .09, .95);
      voice(noise(11, true), 'lowpass', 900, .18, .031, .6);
      voice(noise(5, false), 'highpass', 6000, .012, .21, .8);
    }
    await audio.resume();
    playing = !playing;
    master.gain.setTargetAtTime(playing ? .7 : 0, audio.currentTime, .3);
    icon('#audio', playing ? 'sound' : 'silent');
    $('#audio').title = playing ? '关闭海浪声' : '开启海浪声';
    $('#audio').setAttribute('aria-label', $('#audio').title);
    $('#audio').setAttribute('aria-pressed', String(playing));
  };

  $('#vr').onclick = async () => {
    hooks.beforeXR?.();
    $('#devices').showModal();
    let ok = false;
    try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { ok = false; }
    $('#startXR').disabled = !ok;
    $('#xrNote').textContent = ok ? '已检测到 WebXR。进入后转头环顾，扣动扳机前往下一处景观，左摇杆移动。'
      : '此浏览器没有检测到可用的 WebXR 头显。可以先试双眼分屏，或在头显浏览器中通过 HTTPS 打开本页。';
  };
  $('#stereo').onclick = () => { $('#devices').close(); state.stereo = true; ui(); };
  $('#startXR').onclick = async () => {
    try {
      const session = await navigator.xr.requestSession('immersive-vr', {optionalFeatures: ['local-floor', 'bounded-floor']});
      xr.floor = await session.requestReferenceSpace('local-floor').then(() => true, () => false);
      renderer.xr.setReferenceSpaceType(xr.floor ? 'local-floor' : 'local');
      renderer.xr.enabled = true;
      xr.session = session;
      await renderer.xr.setSession(session);
      $('#devices').close();
      Object.assign(state, {auto: false, stereo: false, clean: false});
      session.addEventListener('select', () => { select(state.index + 1, false); state.orbit = false; });
      session.addEventListener('end', () => {
        xr.session = null; renderer.xr.enabled = false;
        rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
        select(state.index, false);
      });
    } catch {
      if (xr.session) await xr.session.end().catch(() => {});
      xr.session = null; renderer.xr.enabled = false;
      $('#xrNote').textContent = '这次没有连上头显。请确认设备已就绪，并允许浏览器使用 VR 设备。';
    }
  };

  function steer(dt) {
    if (xr.session) {
      const pad = [...xr.session.inputSources].find(s => s.handedness === 'left' && s.gamepad);
      if (pad) {
        const a = pad.gamepad.axes, d = renderer.xr.getCamera().getWorldDirection(new T.Vector3()), dead = v => Math.abs(v) > .17 ? v : 0;
        move(nav, dead(a.at(-2)) * dt * 1.6, -dead(a.at(-1)) * dt * 1.6, 0, Math.atan2(d.x, -d.z));
      }
      if (state.orbit) orbitPoint(nav);
      rig.position.set(nav.x, xr.floor ? Math.max(0, nav.y - 1.6) : nav.y, nav.z);
      rig.rotation.y = -nav.yaw;
      camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
      rig.updateMatrixWorld(true);
      return;
    }
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
    if (!$('dialog[open]')) {
      nav.yaw += axis('arrowright', 'arrowleft') * dt * 1.1;
      nav.pitch += axis('arrowup', 'arrowdown') * dt * .7;
      if (state.auto) nav.yaw += dt * .17;
      if (!state.orbit) {
        const s = (keys.has('shift') ? 6.5 : 3.1) * dt;
        move(nav, s * (axis('d', 'a') + stick.x), s * (axis('w', 's') + stick.y), s * axis('e', 'q'));
      }
    }
    constrain(nav);
    const k = 1 - Math.exp(-dt * (touches.size ? 20 : 10));
    for (const f of FIELDS) view[f] += (nav[f] - view[f]) * k;
    if (state.orbit) orbitPoint(view);
    camera.position.set(view.x, view.y, view.z);
    camera.rotation.set(view.pitch, -view.yaw, 0, 'YXZ');
    camera.focus = state.orbit ? view.radius : 6;
    camera.updateMatrixWorld();
    // Heading 0 looks west, toward Venus from the painter's place.
    const heading = ((Math.round(view.yaw * 180 / Math.PI) + 270) % 360 + 360) % 360;
    $('#dial').setAttribute('transform', 'rotate(' + -heading + ')');
    $('#heading').textContent = String(heading).padStart(3, '0') + '°';
  }
  function frame(now) {
    const dt = clamp((now - (last ?? now - 16)) / 1000, 0, .1);
    last = now; elapsed += dt;
    steer(dt);
    world.update(elapsed, camera);
    hooks.frame?.(elapsed, dt);
    if (state.stereo && !xr.session) {
      const w = Math.floor(innerWidth / 2), h = innerHeight;
      eyes.update(camera);
      renderer.setScissorTest(true);
      for (let i = 0; i < 2; i++) { renderer.setScissor(i * w, 0, w, h); renderer.setViewport(i * w, 0, w, h); renderer.render(world.scene, i ? eyes.cameraR : eyes.cameraL); }
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, innerWidth, innerHeight);
    } else renderer.render(world.scene, camera);
    if (!state.loaded) { state.loaded = true; body.classList.remove('loading'); hint('拖动环绕 · 滚轮靠近'); }
  }
  select(0, false);
  renderer.setAnimationLoop(frame);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); body.classList.add('loading'); $('#notice').textContent = '正在恢复三维场景…'; state.loaded = false; });
  return {camera, nav, view, focus, state, select, ui, constrain, hint, stop, resize, orbitPoint, get elapsed() { return elapsed; }};
}
