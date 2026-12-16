import {ao} from './light.mjs';
import {model} from './pack.mjs';
import {build} from 'esbuild';
import {readFileSync as file,writeFileSync as save} from 'node:fs';
const read=f=>file('ensemble/'+f,'utf8');
const {outputFiles}=await build({entryPoints:['ensemble/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false});
const toText=f=>file(f).toString('base64');
const result=read('page.html').replace('/*STYLE*/',()=>file('immersion/page.css','utf8')+read('panel.css')).replace('<!--ASSETS-->',()=>[
 ['dawn','immersion/dawn.png'],['west','immersion/west.png'],['photo','Bouguereau-1879.jpg'],['figure',null],['ao',null]
].map(([n,f])=>'<script id="'+n+'" type="application/octet-stream">'+(f?toText(f):n==='figure'?model:ao)+'</script>').join('\n')+'\n<!--'+file('../../node_modules/three/LICENSE','utf8')+'-->')
.replace('/*APP*/',()=>outputFiles[0].text.replace(/<\/script/ig,'<\\/script'));
save('venus-ensemble.html',result);
console.log('venus-ensemble.html',Buffer.byteLength(result),'bytes');
