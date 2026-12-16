import {readFileSync as file} from 'node:fs';
const read=f=>file('ensemble/base/'+f,'utf8');
const lines=read('base.obj').split('\n');
const obj=[],quads=[];
let body=false;
for(const line of lines){
 const [k,...a]=line.trim().split(/\s+/);
 if(k==='g')body=a[0]==='body';
 if(k==='v')obj.push(a.map(Number));
 if(body&&k==='f'){
  if(a.length!==4)throw Error('Expecting quads');
  quads.push(...a.map(t=>parseInt(t)-1));
 }
}
const rig=JSON.parse(read('default.mhskel')),weights=JSON.parse(read('default_weights.mhw')).weights;
const n=1+quads.reduce((a,b)=>Math.max(a,b)),influences=Array.from({length:n},()=>[]);
const names=Object.keys(rig.bones);
for(const [bone,pairs] of Object.entries(weights)){
 for(const [i,w] of pairs)if(i<n&&w)influences[i].push([names.indexOf(bone),w]);
}
const pack=[];
for(const inf of influences){
 const top=inf.sort((a,b)=>b[1]-a[1]).slice(0,6),sum=top.reduce((a,b)=>a+b[1],0);
 if(!sum)throw Error('No weights');
 for(let i=0;i<6;i++)pack.push(...(top[i]?[top[i][0],Math.round(top[i][1]*255/sum)]:[0,0]));
}
const positions=[],bones={},parents=names.map(k=>names.indexOf(rig.bones[k].parent));
for(const [type,forms] of Object.entries({V:{'female-young':1},M:{'male-young':1},A:{'male-baby':.82,'female-child':.18}})){
 const p=obj.map(row=>row.slice());
 for(const [form,weight] of Object.entries(forms)){
  for(const l of read('caucasian-'+form+'.target').split('\n')){
   if(!/^\d/.test(l))continue;
   const [id,...d]=l.split(/\s+/).map(Number);
   for(let i=0;i<3;i++)p[id][i]+=weight*d[i];
  }
 }
 const joint=id=>[0,1,2].map(j=>rig.joints[id].reduce((x,i)=>x+p[i][j],0)/rig.joints[id].length);
 const center=joint(rig.bones.spine05.head),offset=a=>a.map((v,j)=>Math.round((v-center[j])*3000));
 bones[type]=names.map(k=>['head','tail'].flatMap(end=>offset(joint(rig.bones[k][end]))));
 positions.push(...p.slice(0,n).flatMap(offset));
}
const data=a=>Buffer.from(a.buffer).toString('base64');
export const model=JSON.stringify({names,parents,bones,n,quads:data(new Uint16Array(quads)),skin:data(new Uint8Array(pack)),coords:data(new Int16Array(positions))});
