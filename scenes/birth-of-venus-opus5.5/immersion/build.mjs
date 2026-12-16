// Builds venus-360.html: the projected sculpture, sea, sky and coast in one offline page.
import {build} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';

const read = file => readFileSync(file, 'utf8'), base64 = file => readFileSync(file).toString('base64');
const {outputFiles: [bundle]} = await build({entryPoints: ['immersion/main.js'], bundle: true, format: 'iife', target: 'es2020', minify: true, write: false});
const assets = [['photo', 'Bouguereau-1879.jpg'], ['figure', 'immersion/venus.bin']]
  .map(([id, file]) => '<script id="' + id + '" type="application/octet-stream">' + base64(file) + '</script>').join('\n');
const html = read('immersion/page.html')
  .replace('/*STYLE*/', () => read('immersion/page.css'))
  .replace('<!--ASSETS-->', () => assets + '\n<!--\n' + read('../../node_modules/three/LICENSE') + '\n-->')
  .replace('/*APP*/', () => bundle.text.replace(/<\/script/gi, '<\\/script'));
writeFileSync('venus-360.html', html);
console.log('venus-360.html', (Buffer.byteLength(html) / 1048576).toFixed(2), 'MiB');
