const joints={
 'head':['头部',30],'spine02':['上身',16],
 'upperarm01.R':['右肩',32],'lowerarm01.R':['右肘',32],'wrist.R':['右腕',38],
 'upperarm01.L':['左肩',32],'lowerarm01.L':['左肘',32],'wrist.L':['左腕',38],
 'upperleg01.R':['右髋',14],'lowerleg01.R':['右膝',16],
 'upperleg01.L':['左髋',14],'lowerleg01.L':['左膝',16]
};
export function editor(actors,{focus,save,stop,isolate}){
 const $=s=>document.querySelector(s),panel=$('#atelier'),who=$('#actor'),bone=$('#bone');
 const sliders=['#rx','#ry','#rz'].map($);
 const actor=()=>actors[+who.value];
 actors.forEach(({p},i)=>who.add(new Option(String(i+1).padStart(2,'0')+'　'+p.name,i)));
 for(const [k,[name]] of Object.entries(joints))bone.add(new Option(name,k));
 function display(){
  const v=actor().rig.edits[bone.value]||[0,0,0];
  sliders.forEach((s,i)=>{
   s.min=-joints[bone.value][1];s.max=joints[bone.value][1];s.value=v[i];
   s.nextElementSibling.value=v[i]+'°';
  });
 }
 let show=false,frame=0;
 const pending=new Set();
 function flush(){
  if(frame)cancelAnimationFrame(frame);
  frame=0;pending.forEach(a=>a.sync(true));pending.clear();
 }
 function guide(){
  for(const a of actors){
   const enabled=show&&!panel.hidden&&actor()===a;
   if(enabled!==a.guide.visible){a.guide.visible=enabled;if(enabled)a.sync()}
  }
  $('#bones').setAttribute('aria-pressed',String(show));
  $('#bones').textContent=show?'隐藏骨架':'显示骨架';
 }
 function toggle(on){
  panel.hidden=!on;stop();
  document.body.classList.toggle('editing',on);
  $('#pose').setAttribute('aria-pressed',String(on));
  display();guide();
 }
 $('#pose').onclick=()=>toggle(panel.hidden);
 $('#closePanel').onclick=()=>toggle(false);
 $('#bones').onclick=()=>{show=!show;guide()};
 $('#focus').onclick=()=>focus(+who.value);
 $('#solo').onclick=()=>isolate(+who.value);
 $('#snapshot').onclick=()=>{flush();save(actor().p.name)};
 const file=$('#poseFile'),message=$('#fileNote');
 $('#savePose').onclick=()=>{
  const content={version:1,actors:actors.map(a=>({name:a.p.name,angles:a.rig.edits}))};
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:'application/json'}));
  link.download='维纳斯的诞生 · 群像姿势.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 };
 $('#loadPose').onclick=()=>file.click();
 file.onchange=async()=>{
  const item=file.files?.[0];file.value='';
  if(!item)return;
  try{
   if(item.size>100000)throw Error();
   const data=JSON.parse(await item.text());
   if(data?.version!==1||!Array.isArray(data.actors)||data.actors.length!==actors.length)throw Error();
   const next=data.actors.map(({name,angles},i)=>{
    if(name!==actors[i].p.name||!angles||typeof angles!=='object'||Array.isArray(angles))throw Error();
    const values={};
    for(const [k,v] of Object.entries(angles)){
     if(!Object.hasOwn(joints,k)||!Array.isArray(v)||v.length!==3||!v.every(x=>Number.isInteger(x)&&Math.abs(x)<=joints[k][1]))throw Error();
     values[k]=v;
    }
    return values;
   });
   actors.forEach((a,i)=>{
    const edits=a.rig.edits;
    if(!Object.keys(edits).length&&!Object.keys(next[i]).length)return;
    for(const k of Object.keys(edits))delete edits[k];
    Object.assign(edits,next[i]);pending.add(a);
   });
   flush();display();message.textContent='已载入 22 人的姿势';
  }catch{message.textContent='请选用本页保存的群像姿势 JSON 文件'}
 };

 who.onchange=()=>{display();guide();focus(+who.value)};
 bone.onchange=display;
 sliders.forEach((s,i)=>s.oninput=()=>{
   const a=actor();
   (a.rig.edits[bone.value]??=[0,0,0])[i]=+s.value;
   s.nextElementSibling.value=s.value+'°';
   pending.add(a);if(!frame)frame=requestAnimationFrame(flush);
 });
 $('#resetActor').onclick=()=>{
  const a=actor();
  for(const k in a.rig.edits)delete a.rig.edits[k];
  a.sync(true);display();
 };
 window.addEventListener('keydown',e=>{
  if(e.target.matches('input,select')&&!['Escape'].includes(e.key))return;
  if($('dialog[open]'))return;
  if(e.key==='Escape'&&!panel.hidden)toggle(false);
  if(e.key.toLowerCase()==='p'&&!e.metaKey&&!e.ctrlKey)toggle(panel.hidden);
 });
 display();
 return {close:()=>toggle(false),step:d=>{who.value=String((+who.value+d+actors.length)%actors.length);who.onchange()}};
}
