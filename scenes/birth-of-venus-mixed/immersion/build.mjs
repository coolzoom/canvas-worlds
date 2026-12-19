import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { model } from '../ensemble/pack.mjs';

const read = f => readFileSync('immersion/' + f, 'utf8');
const { outputFiles } = await build({
  entryPoints: ['immersion/main.js'],
  bundle: true, format: 'iife', target: 'es2020', minify: true, write: false
});
const b64 = f => readFileSync(f).toString('base64');
const licensePath = new URL('../../../node_modules/three/LICENSE', import.meta.url);
const assets = [
  ['dawn', 'immersion/dawn.jpg'],
  ['west', 'immersion/west.jpg'],
  ['photo', 'Bouguereau-1879.jpg'],
  ['figure', null],
  ['ao', 'immersion/venus.bin']
].map(([id, f]) => `<script id="${id}" type="application/octet-stream">${f ? b64(f) : model}</script>`).join('\n')
  + `\n<!--\n${readFileSync(licensePath, 'utf8')}\n-->`;

const html = read('page.html')
  .replace('/*STYLE*/', () => read('page.css'))
  .replace('<!--ASSETS-->', () => assets)
  .replace('/*APP*/', () => outputFiles[0].text.replace(/<\/script/ig, '<\\/script'));

writeFileSync('venus-360.html', html);
console.log('venus-360.html · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB');
