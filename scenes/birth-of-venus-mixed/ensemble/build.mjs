import { ao } from './light.mjs';
import { model } from './pack.mjs';
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const read = f => readFileSync('ensemble/' + f, 'utf8');
const { outputFiles } = await build({
  entryPoints: ['ensemble/main.js'],
  bundle: true, format: 'iife', target: 'es2020', minify: true, write: false
});
const b64 = f => readFileSync(f).toString('base64');
const licensePath = new URL('../../../node_modules/three/LICENSE', import.meta.url);
const assets = [
  ['dawn', 'immersion/dawn.jpg'],
  ['west', 'immersion/west.jpg'],
  ['photo', 'Bouguereau-1879.jpg'],
  ['figure', null],
  ['ao', null]
].map(([id, f]) => `<script id="${id}" type="application/octet-stream">${f ? b64(f) : id === 'figure' ? model : ao}</script>`).join('\n')
  + `\n<!--\n${readFileSync(licensePath, 'utf8')}\n-->`;

const html = read('page.html')
  .replace('/*STYLE*/', () => readFileSync('immersion/page.css', 'utf8') + '\n' + read('panel.css'))
  .replace('<!--ASSETS-->', () => assets)
  .replace('/*APP*/', () => outputFiles[0].text.replace(/<\/script/ig, '<\\/script'));

writeFileSync('venus-ensemble.html', html);
console.log('venus-ensemble.html · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB');
