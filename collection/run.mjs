import {build} from 'esbuild';
import {readFileSync as read,writeFileSync as save,existsSync,mkdirSync,statSync} from 'node:fs';
import {join,resolve,basename} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {catalog,entry,locationOf,here,hash,symbolic,progress,number,notes} from './progress.mjs';
import {plan} from './poses.js';
import costumes from './costumes.json' with {type:'json'};
import {unpack,armature} from '../scenes/birth-of-venus-gpt6.3a/ensemble/rig.js';

const [task='build',...selected]=process.argv.slice(2);
assert(['build','check','gallery','init'].includes(task));
assert.equal(new Set(catalog.map(r=>r.slug)).size,70);
for(const id of selected)assert(catalog.some(r=>r.no===+id||r.slug===id),'Unknown scene '+id);
const venus=locationOf(catalog[26]);
const cache=join(here,'.cache');mkdirSync(cache,{recursive:true});
const txt=f=>read(f,'utf8'),base64=f=>read(f).toString('base64'),jpeg=f=>'data:image/jpeg;base64,'+base64(f);
const target=r=>'../'+r.slug+'/'+entry(r);
const rows=catalog.filter(r=>r.no!==27&&(!selected.length||selected.some(id=>r.no===+id||r.slug===id)));
let model,skies,code,template,bases;
if(task==='build'||task==='check'){
 const cwd=process.cwd();
 try{process.chdir(venus);({model}=await import('../scenes/birth-of-venus-gpt6.3a/ensemble/pack.mjs'))}
 finally{process.chdir(cwd)}
 bases=unpack(model);
}
if(task==='build'){
 skies=['dawn','west'].map(k=>{
  const jpg=join(cache,k+'.jpg'),png=join(venus,'immersion',k+'.png');
  if(!existsSync(jpg)||statSync(jpg).mtimeMs<statSync(png).mtimeMs)
   execFileSync('sips',['-s','format','jpeg','-s','formatOptions','90',png,'--out',jpg]);
  return jpeg(jpg);
 });
 const result=await build({entryPoints:[join(here,'viewer.js')],bundle:true,write:false,format:'iife',target:'es2022',minify:true});
 code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
 template=txt(join(here,'page.html')).replace('__CODE__',()=>code).replace('</body>',()=>'<!--'+txt(join(here,'../node_modules/three/LICENSE'))+'--></body>');
}
const envNames={sea:'海岸',garden:'庭园',meadow:'原野',grove:'林间',bath:'浴场',hall:'柱厅',silk:'帷幕',forum:'广场',city:'街巷',cloud:'云端'};
for(const row of rows){
 const {no:n,title,year,artist,slug,sources}=row,folder=locationOf(row),file=x=>join(folder,x);
 const allegory=symbolic(row),cast=plan(row);
 const manifest={title:slug.replace(/-gpt6\.3a$/,'').split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join(' '),titleZh:title,artist,year,preview:allegory?'emblem.svg':'thumb.jpg',build:['build.mjs'],check:['check.mjs'],pages:['study.html']};
 if(task==='init'){
  mkdirSync(folder,{recursive:true});
  if(allegory)save(file('emblem.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 460"><rect width="400" height="460" fill="#1c3233"/><circle cx="200" cy="230" r="116" fill="none" stroke="#ba9761"/><text x="200" y="255" fill="#e6c38a" font-size="76" text-anchor="middle">'+number(n)+'</text></svg>');
  save(file('scene.json'),JSON.stringify(manifest,null,2)+'\n');
  for(const cmd of ['build','check'])save(file(cmd+'.mjs'),"process.argv=[process.execPath,import.meta.filename,'"+cmd+"','"+slug+"'];\nawait import('../../collection/run.mjs');\n");
  save(file('README.md'),'# '+number(n)+' · '+title+'\n\n'+artist+' · '+year+' · '+envNames[row.environment]+' · '+cast.length+' 人雕塑习作\n\n构建后打开 `study.html` · [制作与操作](../../collection/README.md) · [进度表](../../PROGRESS.md)\n\n'+(notes[n]?notes[n]+'\n\n':'')+sources.map(s=>'[图版与署名信息]('+s.page+')　'+s.width+' × '+s.height).join('<br>\n')+'\n\n'+(allegory?'只收录象征性雕塑。':'原画、深度浮雕与三维雕塑可在页面内切换。')+'人物姿势、侧后方和环境均为推演。\n\n从仓库根目录运行 `node collection/run.mjs build '+n+'`。\n');
 }
 if(task!=='build'&&task!=='check')continue;
 assert(slug.endsWith('-gpt6.3a')&&sources.length&&cast.length);
 const wardrobe=costumes[n].split(' ');
 assert.equal(wardrobe.length,cast.length,'Each actor needs one explicit clothing record in '+slug);
 for(const [index,item] of wardrobe.entries()){
  assert.match(item,/^(?:-|leaf|putto|symbol|(?:cape|coat|drape|gown|robe|ruth|sarong|skirt|turban|veil|wrap):[0-9a-f]{6})$/);
  assert.equal(cast[index].cut,item.split(':')[0]);
 }
 const references={1:'leaf leaf',2:'-',3:'- - -',5:'turban',8:'turban',10:'cape cape - gown',
   12:'-',41:'- coat coat gown',51:'-',52:'- sarong'};
 if(references[n])assert.equal(cast.map(p=>p.cut).join(' '),references[n]);
 if(n===5||n===8||n===43)assert(Math.abs(cast[0].chest[1]+cast[0].yaw)>90);
 if(n===2||n===51)assert.equal(Math.sign(cast[0].lean[2]),n===2?1:-1);
 if(n===41)assert(cast.slice(0,3).every(p=>p.grounded&&p.kind==='sit'));
 for(const [i,s] of sources.entries()){
  assert.equal(hash(resolve(here,s.path)),s.sha256);
  if(!allegory){
   assert.equal(txt(file('relief'+i+'.sha256')).trim(),s.sha256);
   assert.equal(statSync(file('relief'+i+'.bin')).size,65536);
   assert(statSync(file('texture'+i+'.jpg')).size>1024);
  }
 }
 if(task==='check'){
  for(const p of cast){
   const r=armature(bases[p.type],p),j=r.update(),geo=r.geo;
   assert.equal(Object.keys(j).length,163);
   for(const [k,joint] of Object.entries(j)){
    const bone=bases[p.type].pts[k];
    assert(Math.abs(joint.start.distanceTo(joint.end)-bone.a.distanceTo(bone.b))<1e-5);
   }
   assert(geo.attributes.position.array.every(Number.isFinite));
   assert(geo.index.array.every(x=>x<geo.attributes.position.count));
   r.edits['upperarm01.L']=[8,7,12];
   assert(r.update()['wrist.L'].start.distanceTo(j['wrist.L'].start)>.01);
   geo.dispose();
  }
 }else{
  const data={row,model,sky:skies,images:allegory?[]:sources.map((s,i)=>jpeg(file('texture'+i+'.jpg'))),
   grids:allegory?[]:sources.map((s,i)=>base64(file('relief'+i+'.bin'))),
   prev:target(catalog[(n+68)%70]),next:target(catalog[n%70])};
  const output=template.replace('__DATA__',()=>JSON.stringify(data).replace(/</g,'\\u003c'));
  assert(output.includes('</html>'));save(file('study.html'),output);
 }
 console.log(task,n,title,cast.length);
}
if(task==='gallery'||task==='build'){
 const cards=catalog.map(row=>{
  const venus=row.no===27,folder=locationOf(row),local='../scenes/'+row.slug+'/';
  return {...row,area:envNames[row.environment],url:local+entry(row),available:existsSync(join(folder,entry(row))),
   thumb:local+(venus?'preview.png':symbolic(row)?'emblem.svg':'thumb.jpg'),count:venus?22:row.cast.length};
 });
 save(join(here,'gallery.html'),txt(join(here,'gallery.template.html')).replace('__CARDS__',()=>JSON.stringify(cards).replace(/</g,'\\u003c')));
}
if(!selected.length||task==='gallery')progress();
