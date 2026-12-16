import {build} from 'esbuild';
import {readFileSync as file,writeFileSync as save} from 'node:fs';
const read=f=>file('immersion/'+f,'utf8');
const {outputFiles}=await build({entryPoints:['immersion/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false});
const toText=f=>file(f).toString('base64');
const result=read('page.html').replace('/*STYLE*/',()=>read('page.css')).replace('<!--ASSETS-->',()=>[
 ['dawn','immersion/dawn.png'],['west','immersion/west.png'],['photo','Bouguereau-1879.jpg'],['figure','immersion/venus.bin']
].map(([n,f])=>'<script id="'+n+'" type="application/octet-stream">'+toText(f)+'</script>').join('\n')+'\n<!--'+file('../../node_modules/three/LICENSE','utf8')+'-->')
.replace('/*APP*/',()=>outputFiles[0].text.replace(/<\/script/ig,'<\\/script'));
save('venus-360.html',result);
console.log('venus-360.html',Buffer.byteLength(result),'bytes');
