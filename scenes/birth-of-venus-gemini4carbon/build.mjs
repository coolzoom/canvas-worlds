import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const read = f => readFileSync(f, 'utf8');
const { outputFiles } = await build({
  entryPoints: ['src/viewer.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  minify: true,
  legalComments: 'inline'
});

const threeLicense = new URL('../../node_modules/three/LICENSE', import.meta.url);
const html = read('src/page.html')
  .replace('/*STYLE*/', () => read('src/gallery.css'))
  .replace('<!--CREDITS-->', () => '<!--\n' + readFileSync(threeLicense, 'utf8') + '\n-->')
  .replace('/*VIEWER*/', () => outputFiles[0].text.replace(/<\/script/ig, '<\\/script'))
  .replace('__PAINTING__', () => readFileSync('Bouguereau-1879.jpg').toString('base64'));

writeFileSync('index.html', html);
console.log('index.html · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB');
