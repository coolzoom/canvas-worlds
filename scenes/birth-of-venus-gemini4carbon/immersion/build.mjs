import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const read = p => readFileSync('immersion/' + p, 'utf8');
const { outputFiles } = await build({
  entryPoints: ['immersion/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  write: false
});

const b64 = f => readFileSync(f).toString('base64');
const threeLicense = new URL('../../../node_modules/three/LICENSE', import.meta.url);
const payload = [
  ['dawn', 'immersion/dawn.png'],
  ['west', 'immersion/west.png'],
  ['photo', 'Bouguereau-1879.jpg'],
  ['figure', 'immersion/venus.bin']
].map(([id, file]) => `<script id="${id}" type="application/octet-stream">${b64(file)}</script>`).join('\n')
  + `\n<!--\n${readFileSync(threeLicense, 'utf8')}\n-->`;

const html = read('page.html')
  .replace('/*STYLE*/', () => read('page.css'))
  .replace('<!--ASSETS-->', () => payload)
  .replace('/*APP*/', () => outputFiles[0].text.replace(/<\/script/ig, '<\\/script'));

writeFileSync('venus-360.html', html);
console.log('venus-360.html · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB');
