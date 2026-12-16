// Interactive 22-Actor Pose Studio for birth-of-venus-gemini4carbon.

const $ = q => document.querySelector(q);

export const CONTROLS = [
  { id: 'head', label: '头部' },
  { id: 'spine03', label: '上身' },
  { id: 'upperarm01.L', label: '左肩' },
  { id: 'lowerarm01.L', label: '左肘' },
  { id: 'wrist.L', label: '左腕' },
  { id: 'upperarm01.R', label: '右肩' },
  { id: 'lowerarm01.R', label: '右肘' },
  { id: 'wrist.R', label: '右腕' },
  { id: 'upperleg01.L', label: '左髋' },
  { id: 'lowerleg01.L', label: '左膝' },
  { id: 'upperleg01.R', label: '右髋' },
  { id: 'lowerleg01.R', label: '右膝' }
];

export function initPoseEditor(world, hooks) {
  const drawer = $('#pose-panel');
  const selActor = $('#actor');
  const selJoint = $('#joint');
  const rx = $('#rx'), ry = $('#ry'), rz = $('#rz');
  const rxOut = $('#rx-val'), ryOut = $('#ry-val'), rzOut = $('#rz-val');
  const btnSolo = $('#solo');
  const btnSkel = $('#btn-skel');
  const fileIn = $('#poseFile');
  const note = $('#fileNote');

  let visible = false;
  let curActor = 0;
  let curJoint = CONTROLS[0].id;
  let skelOn = false;

  world.actors.forEach((a, i) => {
    const o = document.createElement('option');
    o.value = String(i);
    o.textContent = `${String(i + 1).padStart(2, '0')}  ${a.name}`;
    selActor.appendChild(o);
  });
  CONTROLS.forEach(c => {
    const o = document.createElement('option');
    o.value = c.id;
    o.textContent = c.label;
    selJoint.appendChild(o);
  });

  function readAnglesToUI() {
    const [x, y, z] = world.actors[curActor].rig.edits[curJoint] || [0, 0, 0];
    rx.value = String(Math.round(x));
    ry.value = String(Math.round(y));
    rz.value = String(Math.round(z));
    rxOut.textContent = `${Math.round(x)}°`;
    ryOut.textContent = `${Math.round(y)}°`;
    rzOut.textContent = `${Math.round(z)}°`;
  }

  function refreshDrawerState() {
    const solo = world.getSolo() != null;
    btnSolo.setAttribute('aria-pressed', String(solo));
    btnSolo.textContent = solo ? '回到群像' : '单人环绕';
    btnSkel.setAttribute('aria-pressed', String(skelOn));
    btnSkel.textContent = skelOn ? '隐藏骨架' : '显示骨架';
    $('#btn-pose').setAttribute('aria-pressed', String(visible));
    drawer.hidden = !visible;
  }

  function applyActorUpdate() {
    const a = world.actors[curActor];
    a.updatePose();
    if (curActor === 7) world.marine.syncReins(a);
    world.updateSkeleton(curActor, skelOn);
  }

  function onSlider() {
    const a = world.actors[curActor];
    const v = [Number(rx.value), Number(ry.value), Number(rz.value)];
    if (!v[0] && !v[1] && !v[2]) delete a.rig.edits[curJoint];
    else a.rig.edits[curJoint] = v;
    rxOut.textContent = `${v[0]}°`;
    ryOut.textContent = `${v[1]}°`;
    rzOut.textContent = `${v[2]}°`;
    applyActorUpdate();
  }

  function chooseActor(idx, focusCam = false) {
    curActor = (idx + world.actors.length) % world.actors.length;
    selActor.value = String(curActor);
    readAnglesToUI();
    if (world.getSolo() != null) {
      world.setSolo(curActor);
      hooks.onSolo(curActor);
    } else if (focusCam) {
      hooks.onFocus(curActor);
    }
    world.updateSkeleton(curActor, skelOn);
    refreshDrawerState();
  }

  selActor.addEventListener('change', () => chooseActor(Number(selActor.value), true));
  selJoint.addEventListener('change', () => { curJoint = selJoint.value; readAnglesToUI(); });
  rx.addEventListener('input', onSlider);
  ry.addEventListener('input', onSlider);
  rz.addEventListener('input', onSlider);

  $('#btn-focus').addEventListener('click', () => hooks.onFocus(curActor));
  btnSolo.addEventListener('click', () => {
    const next = world.getSolo() != null ? null : curActor;
    world.setSolo(next);
    hooks.onSolo(next);
    world.updateSkeleton(curActor, skelOn);
    refreshDrawerState();
  });
  btnSkel.addEventListener('click', () => {
    skelOn = !skelOn;
    world.updateSkeleton(curActor, skelOn);
    refreshDrawerState();
  });

  $('#btn-reset-actor').addEventListener('click', () => {
    const a = world.actors[curActor];
    for (const k of Object.keys(a.rig.edits)) delete a.rig.edits[k];
    readAnglesToUI();
    applyActorUpdate();
    note.textContent = `已复原「${a.name}」的初始姿势。`;
  });

  $('#btn-snap').addEventListener('click', () => {
    const wasSkel = skelOn;
    if (wasSkel) world.updateSkeleton(curActor, false);
    const png = hooks.onCapture();
    if (wasSkel) world.updateSkeleton(curActor, true);
    const link = document.createElement('a');
    link.href = png;
    link.download = `venus-carbon-${Date.now()}.png`;
    link.click();
    note.textContent = '已导出无界面 PNG 画面。';
  });

  $('#btn-save-pose').addEventListener('click', () => {
    const doc = {
      version: 1,
      actors: world.actors.map(a => ({
        name: a.name,
        angles: Object.fromEntries(Object.entries(a.rig.edits).map(([k, v]) => [k, v.map(Math.round)]))
      }))
    };
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'venus-ensemble-pose.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    note.textContent = '已保存全组 22 人姿势 JSON。';
  });

  $('#btn-load-pose').addEventListener('click', () => fileIn.click());
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files?.[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.actors)) throw new Error('JSON 缺少 actors 数组');
      const map = new Map(data.actors.map(x => [x.name, x.angles || {}]));
      let editsCount = 0;
      for (const a of world.actors) {
        for (const k of Object.keys(a.rig.edits)) delete a.rig.edits[k];
        const angs = map.get(a.name);
        if (angs) {
          for (const [bn, arr] of Object.entries(angs)) {
            if (Array.isArray(arr) && arr.length === 3 && arr.every(Number.isFinite)) {
              a.rig.edits[bn] = arr.map(Number);
              editsCount++;
            }
          }
        }
        a.updatePose();
      }
      world.marine.syncReins(world.actors[7]);
      readAnglesToUI();
      world.updateSkeleton(curActor, skelOn);
      note.textContent = `已载入 ${f.name}（共 ${editsCount} 处关节微调）。`;
    } catch (e) {
      note.textContent = '载入失败：' + e.message;
    } finally {
      fileIn.value = '';
    }
  });

  $('#btn-close-pose').addEventListener('click', () => { visible = false; refreshDrawerState(); });

  readAnglesToUI();
  refreshDrawerState();

  return {
    toggle() { visible = !visible; refreshDrawerState(); },
    currentActor: () => curActor,
    chooseActor,
    tickSkeleton() { if (skelOn) world.updateSkeleton(curActor, true); }
  };
}
