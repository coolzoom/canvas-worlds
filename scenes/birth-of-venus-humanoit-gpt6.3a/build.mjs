import {model,original} from './model.mjs';
import {readFileSync as read,writeFileSync as save} from 'node:fs';
import {build} from 'esbuild';
const folder=process.cwd();
process.chdir(original);
const {ao}=await import('../birth-of-venus-gpt6.3a/ensemble/light.mjs');
process.chdir(folder);
const js=await build({absWorkingDir:folder,entryPoints:['viewer.js'],bundle:true,format:'iife',minify:true,target:'es2022',write:false});
const pack=(id,value)=>'<script type="application/octet-stream" id="'+id+'">'+value+'</script>';
const data=pack('figure',model)+pack('ao',ao)+[['dawn','immersion/dawn.png'],['west','immersion/west.png'],['photo','Bouguereau-1879.jpg']].map(([id,name])=>pack(id,read(original+name).toString('base64'))).join('');
const output=read('page.html','utf8').replace('/*STYLE*/',()=>read('study.css','utf8')).replace('<!--ASSETS-->',()=>data)
.replace('/*APP*/',()=>js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
.replace('</body>',()=>'<!--'+read('humanoit/LICENSE','utf8')+'\n'+read('../../node_modules/three/LICENSE','utf8')+'--></body>');
save('study.html',output);
console.log('study.html',Buffer.byteLength(output));
