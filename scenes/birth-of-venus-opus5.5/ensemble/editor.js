// The posing panel: pick a figure and one of twelve joints, turn it with three sliders,
// save the frame as a PNG or the whole group's offsets as JSON.
export const JOINTS = {
  head: ['头部', 30], spine02: ['上身', 18],
  'upperarm01.R': ['右肩', 40], 'lowerarm01.R': ['右肘', 40], 'wrist.R': ['右腕', 45],
  'upperarm01.L': ['左肩', 40], 'lowerarm01.L': ['左肘', 40], 'wrist.L': ['左腕', 45],
  'upperleg01.R': ['右髋', 25], 'lowerleg01.R': ['右膝', 30], 'upperleg01.L': ['左髋', 25], 'lowerleg01.L': ['左膝', 30]
};
export function editor(actors, {focus, isolate, snapshot, stop, relight}) {
  const $ = q => document.querySelector(q), panel = $('#atelier'), who = $('#actor'), joint = $('#bone'), note = $('#fileNote');
  const sliders = ['#rx', '#ry', '#rz'].map($);
  const current = () => actors[+who.value];
  actors.forEach(({p}, i) => who.add(new Option(String(i + 1).padStart(2, '0') + '　' + p.name, i)));
  for (const [k, [label]] of Object.entries(JOINTS)) joint.add(new Option(label, k));
  let skeleton = false, frame = 0, light = 0;
  const dirty = new Set();
  function show() {
    const v = current().rig.edits[joint.value] || [0, 0, 0], limit = JOINTS[joint.value][1];
    sliders.forEach((s, i) => { s.min = -limit; s.max = limit; s.value = v[i]; s.nextElementSibling.value = v[i] + '°'; });
  }
  function flush() {
    cancelAnimationFrame(frame); frame = 0;
    dirty.forEach(a => a.sync());
    dirty.clear();
    clearTimeout(light);
    light = setTimeout(relight, 450);
  }
  function guides() {
    actors.forEach(a => {
      const on = skeleton && !panel.hidden && a === current();
      if (on !== a.guide.visible) { a.guide.visible = on; if (on) a.drawGuide(); }
    });
    $('#bones').setAttribute('aria-pressed', String(skeleton));
    $('#bones').textContent = skeleton ? '隐藏骨架' : '显示骨架';
  }
  function open(on) {
    panel.hidden = !on;
    stop();
    document.body.classList.toggle('editing', on);
    $('#pose').setAttribute('aria-pressed', String(on));
    show(); guides();
    dispatchEvent(new Event('resize'));
  }
  $('#pose').onclick = () => open(panel.hidden);
  $('#closePanel').onclick = () => open(false);
  $('#bones').onclick = () => { skeleton = !skeleton; guides(); };
  $('#focus').onclick = () => focus(+who.value);
  $('#solo').onclick = () => isolate(+who.value);
  $('#snapshot').onclick = () => { flush(); snapshot(current().p.name); };
  who.onchange = () => { show(); guides(); focus(+who.value); };
  joint.onchange = show;
  sliders.forEach((s, i) => s.oninput = () => {
    const a = current();
    (a.rig.edits[joint.value] ??= [0, 0, 0])[i] = +s.value;
    if (a.rig.edits[joint.value].every(x => !x)) delete a.rig.edits[joint.value];
    s.nextElementSibling.value = s.value + '°';
    dirty.add(a);
    if (!frame) frame = requestAnimationFrame(flush);
  });
  $('#resetActor').onclick = () => {
    const a = current();
    for (const k of Object.keys(a.rig.edits)) delete a.rig.edits[k];
    dirty.add(a); flush(); show();
  };
  $('#savePose').onclick = () => {
    const data = {version: 1, scene: 'birth-of-venus-opus5.5', actors: actors.map(a => ({name: a.p.name, angles: a.rig.edits}))};
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
    link.download = '维纳斯的诞生 · 群像姿势.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  const file = $('#poseFile');
  $('#loadPose').onclick = () => file.click();
  file.onchange = async () => {
    const item = file.files?.[0];
    file.value = '';
    if (!item) return;
    try {
      if (item.size > 200000) throw Error('too large');
      const data = JSON.parse(await item.text());
      if (data?.version !== 1 || !Array.isArray(data.actors) || data.actors.length !== actors.length) throw Error('shape');
      // Files from this page match by name. A file from another version of the scene with the same
      // number of figures is applied in order, which keeps Venus first.
      const byName = data.actors.every((x, i) => x?.name === actors[i].p.name);
      const next = data.actors.map(({angles}) => {
        if (!angles || typeof angles !== 'object' || Array.isArray(angles)) throw Error('angles');
        const out = {};
        for (const [k, v] of Object.entries(angles)) {
          if (!Object.hasOwn(JOINTS, k) || !Array.isArray(v) || v.length !== 3 || !v.every(x => Number.isFinite(x) && Math.abs(x) <= JOINTS[k][1])) throw Error('joint');
          out[k] = v.map(Math.round);
        }
        return out;
      });
      actors.forEach((a, i) => {
        const e = a.rig.edits;
        if (!Object.keys(e).length && !Object.keys(next[i]).length) return;
        for (const k of Object.keys(e)) delete e[k];
        Object.assign(e, next[i]);
        dirty.add(a);
      });
      flush(); show();
      note.textContent = byName ? '已载入 22 人的姿势' : '人物名称不同，已按顺序载入 22 人的姿势';
    } catch { note.textContent = '请选择本页保存的群像姿势 JSON 文件'; }
  };
  addEventListener('keydown', e => {
    if (e.target.matches?.('input,select') && e.key !== 'Escape') return;
    if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && !panel.hidden) open(false);
    else if (e.key.toLowerCase() === 'p') open(panel.hidden);
  });
  show();
  return {
    close: () => open(false), isOpen: () => !panel.hidden,
    step: d => { who.value = String((+who.value + d + actors.length) % actors.length); who.onchange(); },
    pick: i => { who.value = String(i); show(); guides(); }
  };
}
