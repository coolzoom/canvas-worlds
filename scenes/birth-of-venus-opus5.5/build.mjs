// Builds index.html: the layered relief with the photograph, Three.js and the viewer in one file.
import {build} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const {outputFiles: [bundle]} = await build({
  entryPoints: ['src/viewer.js'], bundle: true, format: 'iife', target: 'es2020', minify: true, write: false, legalComments: 'none'
});
const html = read('src/page.html')
  .replace('/*STYLE*/', () => read('src/gallery.css'))
  .replace('<!--CREDITS-->', () => '<!--\n' + read('../../node_modules/three/LICENSE') + '\n-->')
  .replace('/*VIEWER*/', () => bundle.text.replace(/<\/script/gi, '<\\/script'))
  .replace('__PAINTING__', () => readFileSync('Bouguereau-1879.jpg').toString('base64'));
writeFileSync('index.html', html);
console.log('index.html', (Buffer.byteLength(html) / 1048576).toFixed(2), 'MiB');
