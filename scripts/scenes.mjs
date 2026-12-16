import { readdirSync, readFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, resolve, sep } from 'node:path';

const root = fileURLToPath(new URL('../scenes/', import.meta.url));
const [task, ...selected] = process.argv.slice(2);
const folders = readdirSync(root, {withFileTypes: true})
  .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
  .map(entry => entry.name).sort();
if (!folders.length) throw new Error('No scenes found');
if (!['list', 'build', 'check'].includes(task)) throw new Error('Expected list, build or check');
for (const id of selected) {
  if (!folders.includes(id)) throw new Error('Unknown scene: ' + id + '. Run npm run list.');
}

for (const id of selected.length ? new Set(selected) : folders) {
  const cwd = join(root, id);
  const scene = JSON.parse(readFileSync(join(cwd, 'scene.json'), 'utf8'));
  const localFile = name => {
    const path = resolve(cwd, name);
    if (!path.startsWith(cwd + sep) || !statSync(path).isFile()) {
      throw new Error('Invalid scene file: ' + name);
    }
    return path;
  };
  for (const key of ['title','titleZh','artist','year','preview']) {
    if (!scene[key]) throw new Error(id + ' is missing ' + key);
  }
  for (const key of ['build', 'check', 'pages']) {
    if (!Array.isArray(scene[key]) || !scene[key].length) throw new Error(id + ' is missing ' + key);
  }
  for (const name of ['README.md', scene.preview, ...scene.build, ...scene.check]) localFile(name);
  console.log(id + '   ' + scene.titleZh + ' / ' + scene.title + ' · ' + scene.artist + ', ' + scene.year);
  if (task === 'list') continue;
  for (const entry of scene[task]) {
    const result = spawnSync(process.execPath, [localFile(entry)], {cwd, stdio: 'inherit'});
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
  if (task === 'build') {
    for (const page of scene.pages) {
      const html = readFileSync(localFile(page), 'utf8');
      if (!/<!doctype html>/i.test(html) || !/<\/html>/i.test(html) ||
          /<!--ASSETS-->|__PAINTING__|\/\*(APP|VIEWER|STYLE)\*\//.test(html)) {
        throw new Error('Incomplete output: ' + page);
      }
    }
    console.log('Open scenes/' + id + '/' + scene.pages[0]);
  }
}
