import { ao } from './light.mjs';
import { model } from './pack.mjs';
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const read = p => readFileSync('ensemble/' + p, 'utf8');
const { outputFiles } = await build({
  entryPoints: ['ensemble/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  write: false
});

const b64 = f => readFileSync(f).toString('base64');
const threeLicense = new URL('../../../node_modules/three/LICENSE', import.meta.url);
const modelB64 = Buffer.from(model, 'utf8').toString('base64');

const payload = [
  ['dawn', b64('immersion/dawn.png')],
  ['west', b64('immersion/west.png')],
  ['photo', b64('Bouguereau-1879.jpg')],
  ['figure', modelB64],
  ['ao', ao]
].map(([id, data]) => `<script id="${id}" type="application/octet-stream">${data}</script>`).join('\n')
  + `\n<!--\n${readFileSync(threeLicense, 'utf8')}\n-->`;

const html = read('page.html')
  .replace('/*STYLE*/', () => readFileSync('immersion/page.css', 'utf8') + '\n' + read('panel.css'))
  .replace('<!--ASSETS-->', () => payload)
  .replace('/*APP*/', () => outputFiles[0].text.replace(/<\/script/ig, '<\\/script'));

writeFileSync('venus-ensemble.html', html);
console.log('venus-ensemble.html · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB');
