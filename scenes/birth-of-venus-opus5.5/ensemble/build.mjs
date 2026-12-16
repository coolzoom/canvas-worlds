// Builds venus-ensemble.html: the 22 posed figures, the packed MakeHuman data and the shared sea, sky and coast.
import {build} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';
import {model} from './pack.mjs';

const read = file => readFileSync(file, 'utf8');
const {outputFiles: [bundle]} = await build({entryPoints: ['ensemble/main.js'], bundle: true, format: 'iife', target: 'es2020', minify: true, write: false});
const assets = '<script id="photo" type="application/octet-stream">' + readFileSync('Bouguereau-1879.jpg').toString('base64') + '</script>\n' +
  '<script id="figure" type="application/json">' + model + '</script>';
const html = read('ensemble/page.html')
  .replace('/*STYLE*/', () => read('immersion/page.css') + read('ensemble/panel.css'))
  .replace('<!--ASSETS-->', () => assets + '\n<!--\n' + read('../../node_modules/three/LICENSE') + '\n-->')
  .replace('/*APP*/', () => bundle.text.replace(/<\/script/gi, '<\\/script'));
writeFileSync('venus-ensemble.html', html);
console.log('venus-ensemble.html', (Buffer.byteLength(html) / 1048576).toFixed(2), 'MiB');
