// Reads the MakeHuman CC0 data in ensemble/base and packs three body types for the page:
// V (young woman), M (young man) and A (putto, a toddler blend). Positions are in metres,
// centred between the hip joints. Each vertex keeps its four strongest skin weights.
import {readFileSync} from 'node:fs';

const read = file => readFileSync(new URL('./base/' + file, import.meta.url), 'utf8');
const obj = [], quads = [];
let body = false;
for (const line of read('base.obj').split('\n')) {
  const [key, ...rest] = line.trim().split(/\s+/);
  if (key === 'v') obj.push(rest.slice(0, 3).map(Number));
  else if (key === 'g') body = rest[0] === 'body';
  else if (key === 'f' && body) {
    if (rest.length !== 4) throw Error('The body group should be all quads');
    quads.push(...rest.map(t => parseInt(t) - 1));
  }
}
const n = 1 + Math.max(...quads);
const skeleton = JSON.parse(read('default.mhskel')), names = Object.keys(skeleton.bones);
const parents = names.map(k => names.indexOf(skeleton.bones[k].parent));
const influence = Array.from({length: n}, () => []);
for (const [bone, pairs] of Object.entries(JSON.parse(read('default_weights.mhw')).weights)) {
  const b = names.indexOf(bone);
  for (const [v, w] of pairs) if (v < n && w > 0) influence[v].push([b, w]);
}
const skin = new Uint8Array(n * 8);
influence.forEach((list, v) => {
  const top = list.sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, [, w]) => s + w, 0);
  if (!sum) throw Error('Vertex ' + v + ' has no weights');
  let left = 255;
  top.forEach(([b, w], i) => {
    const q = i === top.length - 1 ? left : Math.round(w / sum * 255);
    skin[v * 8 + i * 2] = b; skin[v * 8 + i * 2 + 1] = q; left -= q;
  });
});
const forms = {V: {'female-young': 1}, M: {'male-young': 1}, A: {'male-baby': .74, 'female-child': .26}};
const types = {};
for (const [type, mix] of Object.entries(forms)) {
  const p = obj.map(row => row.slice());
  for (const [form, weight] of Object.entries(mix)) {
    for (const line of read('caucasian-' + form + '.target').split('\n')) {
      if (!/^\d/.test(line)) continue;
      const [id, dx, dy, dz] = line.split(/\s+/).map(Number);
      p[id][0] += weight * dx; p[id][1] += weight * dy; p[id][2] += weight * dz;
    }
  }
  const joint = name => [0, 1, 2].map(j => skeleton.joints[name].reduce((s, i) => s + p[i][j], 0) / skeleton.joints[name].length);
  const hipL = joint(skeleton.bones['upperleg01.L'].head), hipR = joint(skeleton.bones['upperleg01.R'].head);
  const centre = hipL.map((v, j) => (v + hipR[j]) / 2), metres = a => a.map((v, j) => Math.round((v - centre[j]) * 200));
  const rest = new Int16Array(n * 3);
  for (let i = 0; i < n; i++) rest.set(metres(p[i]), i * 3);
  types[type] = {
    rest: Buffer.from(rest.buffer).toString('base64'),
    bones: names.map(k => [...metres(joint(skeleton.bones[k].head)), ...metres(joint(skeleton.bones[k].tail))])
  };
}
const b64 = a => Buffer.from(a.buffer).toString('base64');
export const model = JSON.stringify({names, parents, n, scale: 2000, types, quads: b64(new Uint16Array(quads)), skin: b64(skin)});
