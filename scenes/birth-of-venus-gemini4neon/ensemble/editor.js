// Interactive 22-Actor Pose Studio: 12 controllable major joints per actor,
// 3-axis sliders, Solo Character Orbit, Live Skeleton Overlay, Reset, JSON Pose
// Save/Load (v1 schema compatible), and clean HUD-free PNG screenshot export.

const $ = s => document.querySelector(s);

export const JOINTS = [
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

export function createPoseStudio(world, callbacks) {
  const panel = $('#pose-panel');
  const actorSel = $('#actor');
  const jointSel = $('#joint');
  const rx = $('#rx'), ry = $('#ry'), rz = $('#rz');
  const rxVal = $('#rx-val'), ryVal = $('#ry-val'), rzVal = $('#rz-val');
  const btnSolo = $('#solo');
  const btnSkel = $('#btn-skel');
  const fileInput = $('#poseFile');
  const fileNote = $('#fileNote');

  let open = false;
  let actorIdx = 0;
  let jointId = JOINTS[0].id;
  let showSkel = false;

  // Populate 22 actors & 12 major joints
  world.actors.forEach((a, i) => {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = `${String(i + 1).padStart(2, '0')}  ${a.name}`;
    actorSel.appendChild(opt);
  });
  JOINTS.forEach(j => {
    const opt = document.createElement('option');
    opt.value = j.id;
    opt.textContent = j.label;
    jointSel.appendChild(opt);
  });

  function syncSliders() {
    const actor = world.actors[actorIdx];
    const [ax, ay, az] = actor.rig.edits[jointId] || [0, 0, 0];
    rx.value = String(Math.round(ax));
    ry.value = String(Math.round(ay));
    rz.value = String(Math.round(az));
    rxVal.textContent = `${Math.round(ax)}°`;
    ryVal.textContent = `${Math.round(ay)}°`;
    rzVal.textContent = `${Math.round(az)}°`;
  }

  function syncButtons() {
    const isSolo = world.getSolo() != null;
    btnSolo.setAttribute('aria-pressed', String(isSolo));
    btnSolo.textContent = isSolo ? '回到群像' : '单人环绕';
    btnSkel.setAttribute('aria-pressed', String(showSkel));
    btnSkel.textContent = showSkel ? '隐藏骨架' : '显示骨架';
    $('#btn-pose').setAttribute('aria-pressed', String(open));
    panel.hidden = !open;
  }

  function refreshRigAndVisuals() {
    const actor = world.actors[actorIdx];
    actor.updatePose();
    if (actorIdx === 7) world.seaLife.updateReins(actor);
    world.refreshSkeleton(actorIdx, showSkel);
  }

  function applySliderChange() {
    const actor = world.actors[actorIdx];
    const vals = [Number(rx.value), Number(ry.value), Number(rz.value)];
    if (vals[0] === 0 && vals[1] === 0 && vals[2] === 0) {
      delete actor.rig.edits[jointId];
    } else {
      actor.rig.edits[jointId] = vals;
    }
    rxVal.textContent = `${vals[0]}°`;
    ryVal.textContent = `${vals[1]}°`;
    rzVal.textContent = `${vals[2]}°`;
    refreshRigAndVisuals();
  }

  function selectActor(idx, autoFocus = false) {
    actorIdx = (idx + world.actors.length) % world.actors.length;
    actorSel.value = String(actorIdx);
    syncSliders();
    if (world.getSolo() != null) {
      world.setSolo(actorIdx);
      callbacks.onSoloChanged(actorIdx);
    } else if (autoFocus) {
      callbacks.onFocusActor(actorIdx);
    }
    world.refreshSkeleton(actorIdx, showSkel);
    syncButtons();
  }

  actorSel.addEventListener('change', () => selectActor(Number(actorSel.value), true));
  jointSel.addEventListener('change', () => {
    jointId = jointSel.value;
    syncSliders();
  });
  rx.addEventListener('input', applySliderChange);
  ry.addEventListener('input', applySliderChange);
  rz.addEventListener('input', applySliderChange);

  $('#btn-focus').addEventListener('click', () => callbacks.onFocusActor(actorIdx));
  btnSolo.addEventListener('click', () => {
    if (world.getSolo() != null) {
      world.setSolo(null);
      callbacks.onSoloChanged(null);
    } else {
      world.setSolo(actorIdx);
      callbacks.onSoloChanged(actorIdx);
    }
    world.refreshSkeleton(actorIdx, showSkel);
    syncButtons();
  });
  btnSkel.addEventListener('click', () => {
    showSkel = !showSkel;
    world.refreshSkeleton(actorIdx, showSkel);
    syncButtons();
  });

  $('#btn-reset-actor').addEventListener('click', () => {
    const actor = world.actors[actorIdx];
    for (const k of Object.keys(actor.rig.edits)) delete actor.rig.edits[k];
    syncSliders();
    refreshRigAndVisuals();
    fileNote.textContent = `已复原「${actor.name}」的初始姿势。`;
  });

  $('#btn-snap').addEventListener('click', () => {
    const prevSkel = showSkel;
    if (prevSkel) world.refreshSkeleton(actorIdx, false);
    const dataUrl = callbacks.onSnapshot();
    if (prevSkel) world.refreshSkeleton(actorIdx, true);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `birth-of-venus-v2-${Date.now()}.png`;
    a.click();
    fileNote.textContent = '已导出无界面 PNG 画面。';
  });

  $('#btn-save-pose').addEventListener('click', () => {
    const payload = {
      version: 1,
      actors: world.actors.map(a => ({
        name: a.name,
        angles: Object.fromEntries(
          Object.entries(a.rig.edits).map(([k, v]) => [k, v.map(n => Math.round(n))])
        )
      }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'venus-ensemble-v2-pose.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    fileNote.textContent = '已保存全组 22 人姿势 JSON 文件。';
  });

  $('#btn-load-pose').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      if (!Array.isArray(json.actors)) throw new Error('无效的姿势文件格式');
      const byName = new Map(json.actors.map(item => [item.name, item.angles || {}]));
      let touched = 0;
      for (const actor of world.actors) {
        for (const k of Object.keys(actor.rig.edits)) delete actor.rig.edits[k];
        const saved = byName.get(actor.name);
        if (saved) {
          for (const [bone, ang] of Object.entries(saved)) {
            if (Array.isArray(ang) && ang.length === 3 && ang.every(Number.isFinite)) {
              actor.rig.edits[bone] = ang.map(Number);
              touched++;
            }
          }
        }
        actor.updatePose();
      }
      world.seaLife.updateReins(world.actors[7]);
      syncSliders();
      world.refreshSkeleton(actorIdx, showSkel);
      fileNote.textContent = `已载入 ${file.name}（应用 ${touched} 处关节微调）。`;
    } catch (err) {
      fileNote.textContent = '载入失败：' + err.message;
    } finally {
      fileInput.value = '';
    }
  });

  $('#btn-close-pose').addEventListener('click', () => {
    open = false;
    syncButtons();
  });

  syncSliders();
  syncButtons();

  return {
    toggle() {
      open = !open;
      syncButtons();
    },
    setOpen(flag) {
      open = Boolean(flag);
      syncButtons();
    },
    getActorIndex: () => actorIdx,
    selectActor,
    refreshSkeleton() {
      if (showSkel) world.refreshSkeleton(actorIdx, true);
    }
  };
}
