// Interactive Pose Studio Controller (22 actors, 12 major joints, live skeleton overlay,
// solo orbit isolation, JSON save/load compatible with notes/pose-example.json, HUD-free PNG export).
const JOINTS = {
  head: ['头部', 30],
  spine02: ['上身', 16],
  'upperarm01.R': ['右肩', 32],
  'lowerarm01.R': ['右肘', 32],
  'wrist.R': ['右腕', 38],
  'upperarm01.L': ['左肩', 32],
  'lowerarm01.L': ['左肘', 32],
  'wrist.L': ['左腕', 38],
  'upperleg01.R': ['右髋', 14],
  'lowerleg01.R': ['右膝', 16],
  'upperleg01.L': ['左髋', 14],
  'lowerleg01.L': ['左膝', 16]
};

export function createEditor(actors, { focus, save, stop, isolate }) {
  const $ = s => document.querySelector(s);
  const panel = $('#atelier');
  const who = $('#actor');
  const bone = $('#bone');
  const sliders = ['#rx', '#ry', '#rz'].map($);
  const curActor = () => actors[Number(who.value)];

  actors.forEach(({ p }, i) => who.add(new Option(`${String(i + 1).padStart(2, '0')}　${p.name}`, i)));
  for (const [k, [label]] of Object.entries(JOINTS)) bone.add(new Option(label, k));

  function display() {
    const v = curActor().rig.edits[bone.value] || [0, 0, 0];
    const lim = JOINTS[bone.value][1];
    sliders.forEach((s, i) => {
      s.min = -lim; s.max = lim; s.value = v[i];
      s.nextElementSibling.value = `${v[i]}°`;
    });
  }

  let showBones = false;
  let raf = 0;
  const pending = new Set();
  function flush() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    pending.forEach(a => a.sync(true));
    pending.clear();
  }
  function updateGuide() {
    for (const a of actors) {
      const enabled = showBones && !panel.hidden && curActor() === a;
      if (enabled !== a.guide.visible) {
        a.guide.visible = enabled;
        if (enabled) a.sync();
      }
    }
    $('#bones').setAttribute('aria-pressed', String(showBones));
    $('#bones').textContent = showBones ? '隐藏骨架' : '显示骨架';
  }
  function toggle(on) {
    panel.hidden = !on;
    stop();
    document.body.classList.toggle('editing', on);
    $('#pose').setAttribute('aria-pressed', String(on));
    display();
    updateGuide();
  }

  $('#pose').addEventListener('click', () => toggle(panel.hidden));
  $('#closePanel').addEventListener('click', () => toggle(false));
  $('#bones').addEventListener('click', () => { showBones = !showBones; updateGuide(); });
  $('#focus').addEventListener('click', () => focus(Number(who.value)));
  $('#solo').addEventListener('click', () => isolate(Number(who.value)));
  $('#snapshot').addEventListener('click', () => { flush(); save(curActor().p.name); });

  const fileInput = $('#poseFile');
  const fileNote = $('#fileNote');
  $('#savePose').addEventListener('click', () => {
    const content = { version: 1, actors: actors.map(a => ({ name: a.p.name, angles: a.rig.edits })) };
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }));
    link.download = '维纳斯的诞生-群像姿势-helium.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
  $('#loadPose').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const item = fileInput.files?.[0];
    fileInput.value = '';
    if (!item) return;
    try {
      if (item.size > 120000) throw new Error('size');
      const data = JSON.parse(await item.text());
      if (data?.version !== 1 || !Array.isArray(data.actors) || data.actors.length !== actors.length) throw new Error('schema');
      const next = data.actors.map(({ name, angles }, i) => {
        if (name !== actors[i].p.name || !angles || typeof angles !== 'object' || Array.isArray(angles)) throw new Error('actor');
        const values = {};
        for (const [k, v] of Object.entries(angles)) {
          if (!Object.hasOwn(JOINTS, k) || !Array.isArray(v) || v.length !== 3 || !v.every(x => Number.isInteger(x) && Math.abs(x) <= JOINTS[k][1])) {
            throw new Error('joint');
          }
          values[k] = v;
        }
        return values;
      });
      actors.forEach((a, i) => {
        const edits = a.rig.edits;
        if (!Object.keys(edits).length && !Object.keys(next[i]).length) return;
        for (const k of Object.keys(edits)) delete edits[k];
        Object.assign(edits, next[i]);
        pending.add(a);
      });
      flush();
      display();
      fileNote.textContent = '已载入 22 人姿势';
    } catch {
      fileNote.textContent = '请选用兼容的 22 人姿势 JSON 文件';
    }
  });

  who.addEventListener('change', () => { display(); updateGuide(); focus(Number(who.value)); });
  bone.addEventListener('change', display);
  sliders.forEach((s, i) => s.addEventListener('input', () => {
    const a = curActor();
    (a.rig.edits[bone.value] ??= [0, 0, 0])[i] = Number(s.value);
    s.nextElementSibling.value = `${s.value}°`;
    pending.add(a);
    if (!raf) raf = requestAnimationFrame(flush);
  }));
  $('#resetActor').addEventListener('click', () => {
    const a = curActor();
    for (const k in a.rig.edits) delete a.rig.edits[k];
    a.sync(true);
    display();
  });

  window.addEventListener('keydown', e => {
    if (e.target.matches('input,select') && e.key !== 'Escape') return;
    if ($('#modal-help') && !$('#modal-help').hidden) return;
    if (e.key === 'Escape' && !panel.hidden) toggle(false);
    if (e.key.toLowerCase() === 'p' && !e.metaKey && !e.ctrlKey) toggle(panel.hidden);
  });

  display();
  return { close: () => toggle(false) };
}
