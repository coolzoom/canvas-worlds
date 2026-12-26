import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {unpack} from '../birth-of-venus-gpt6.3a/ensemble/rig.js';
import {actor} from '../birth-of-venus-gpt6.3a/ensemble/atelier.js';
import {poses} from '../birth-of-venus-gpt6.3a/ensemble/poses.js';
import {makeWorld} from '../birth-of-venus-gpt6.3a/ensemble/world.js';
import {nacre,vec,cluster} from '../birth-of-venus-gpt6.3a/immersion/art.js';
import {defaults,fit,plane} from './fit.js';
import {portrait} from './face.js';
import {hair} from './hair.js';

const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)];
const press=(el,on)=>el.setAttribute('aria-pressed',String(on));
const group=(id,key,value)=>all('#'+id+' button[data-'+key+']').forEach(e=>press(e,e.dataset[key]===String(value)));
const status=msg=>{$('status').textContent=msg;$('status').hidden=!msg};
const base=unpack($('figure').textContent).V;
const ao=Uint8Array.from(atob($('ao').textContent),c=>c.charCodeAt(0));
const photo='data:image/jpeg;base64,'+$('photo').textContent;
for(const el of all('img'))el.src=photo;
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene(),studio=cluster(scene);
const sunlight=new T.DirectionalLight(0xffeccf,2.15);sunlight.position.set(-4,6,3);
scene.add(new T.HemisphereLight(0xfffaff,0xc7a59d,1.45),sunlight);
const before=actor(base,poses[0]);
before.rig.geo.setAttribute('visibility',new T.BufferAttribute(ao.subarray(0,before.rig.geo.attributes.position.count),1,true));
studio.add(before.group);
const shell=cluster(studio);nacre(shell);shell.scale.set(.76,.18,.69);shell.position.y=.122;
const after=cluster(studio);
after.scale.setScalar(poses[0].scale);
const ortho=new T.OrthographicCamera(-1,1,1,-1,.03,100);
const persp=new T.PerspectiveCamera(43,1,.04,400);
let world,loading,cam=ortho,controls,frame='head',version='new',panel='expression';
let settings={...defaults},live=false,spin=false,ghost=false,dirty=true,shapeDirty=true,face,locks;
let visibleHeight,center,ref,k,azimuth=0,detail=false;
const params={
 expression:[['lid','闭眼程度',0,100],['gaze','视线高低',-85,75],['smile','唇角',-70,90],['brow','眉弓起伏',-80,90]],
 pose:[['turn','头部转向',-38,25,'°'],['bow','低头',-23,21,'°'],['tilt','侧倾',-17,25,'°'],['reach','左手高度',-17,23,''],['elbow','右肘方向',-26,26,''],['stance','右脚落点',-15,16,'']],
 shape:[['body','形体拟合',0,125],['cheek','面颊饱满度',-65,90],['chin','下颌轮廓',-70,75],['nose','鼻梁高度',-65,75],['flow','长发垂度',35,140],['hue','发色明暗',-75,65]]
};
const profiles={'画中神态':[96,-36,8,0],'凝望':[8,-3,0,12],'浅笑':[26,-20,73,24]};
function dispose(root){
 const materials=new Set();
 root.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material)}});
 materials.forEach(m=>m.dispose());root.clear();
}
function rebuild(){
 dispose(after);
 const f=fit(base,settings),rig=f.rig;
 after.position.set(0,.158-poses[0].scale*rig.geo.boundingBox.min.y,poses[0].at[2]);
 face=portrait(after,f,ao.subarray(0,rig.geo.attributes.position.count));
 locks=hair(after,face.posed,f.joints,settings.flow/100,settings.hue/100);
 visibility();shapeDirty=false;dirty=true;
}
function visibility(){
 const cast=frame==='cast'&&!!world;
 $('faceCam').hidden=frame!=='head';
 const edited=version==='new';
 before.group.visible=!edited;shell.visible=frame==='body';
 const root=cast?world.actors[0].group.parent:studio;
 if(root!==after.parent)root.add(after);
 after.visible=edited;
 if(world)world.actors[0].group.visible=!edited;
 if(locks){locks.cap.visible=locks.body.visible=!settings.bald}
 group('edition','version',version);
 $('overlay').disabled=frame==='cast';
 $('tag').textContent='FIG. 0'+({head:1,body:2,cast:3})[frame];
 dirty=true;
}
function refit(){
 const w=$('stage').clientWidth,h=$('stage').clientHeight,a=w/h;
 renderer.setSize(w,h,false);
 const scale=poses[0].scale;
 const full=frame==='body',cast=frame==='cast';
 visibleHeight=Math.max(full?21.8:7.65,(full?9.5:8.4)/a)*scale;
 const focus=full?[275,545]:[272,249];
 center=vec((focus[0]-plane.x)/plane.k*scale,after.position.y+(plane.y-focus[1])/plane.k*scale,after.position.z);
 if(cast)center.set(0,2.21,0);
 // Keep the source crop tied to the same camera centre and world units.
 ref=cast?[500,706,1413]:full?[439,741,874]:[448,456,317];
 k=h*scale/(visibleHeight*plane.k);
 const paper=$('paper');
 paper.style.aspectRatio=cast?'0.708':full?'0.447':'1.06';
 const cw=Math.min(Math.max(135,w*.19),262,full?h*.31:h*.47);
 $('comp').style.width=$('comp').classList.contains('folded')?'109px':cw+'px';
 const ratio=paper.clientHeight/ref[2],pic=paper.querySelector('img');
 pic.style.width=1000*ratio+'px';
 pic.style.left=paper.clientWidth/2-ref[0]*ratio+'px';
 pic.style.top=paper.clientHeight/2-ref[1]*ratio+'px';
 const over=$('ghost').querySelector('img');
 over.style.width=1000*k+'px';over.style.left=w/2-k*(focus[0]+165)+'px';over.style.top=h/2-k*(focus[1]+200)+'px';
 cam=cast?persp:ortho;
 if(cast){cam.aspect=a;cam.fov=a<1?64:43}
 else Object.assign(cam,{left:-visibleHeight*a/2,right:visibleHeight*a/2,top:visibleHeight/2,bottom:-visibleHeight/2});
 cam.updateProjectionMatrix();
 controls?.dispose();
 controls=new OrbitControls(cam,renderer.domElement);
 controls.minPolarAngle=.13;controls.maxPolarAngle=3.01;
 controls.minZoom=.38;controls.maxZoom=6;controls.minDistance=.5;controls.maxDistance=24;
 controls.addEventListener('change',()=>dirty=true);
 controls.addEventListener('start',()=>{detail=false;ghost=false;spin=false;syncButtons()});
 position(0);
}
function inspectFace(){
 if(detail){position(0);return}
 detail=true;ghost=spin=false;
 const head=face.posed;
 const focus=vec(0,.14,.43).applyQuaternion(head.quaternion).add(head.position).multiplyScalar(poses[0].scale).add(after.position);
 const direction=vec(0,0,1).applyQuaternion(head.quaternion);direction.applyAxisAngle(vec(0,1,0),-.704);direction.y*=.022;
 cam.position.copy(focus).addScaledVector(direction.normalize(),10);
 cam.zoom=visibleHeight/(poses[0].scale*3.99);
 cam.updateProjectionMatrix();
 controls.target.copy(focus);controls.update();syncButtons();dirty=true;
}
$('faceCam').onclick=inspectFace;
function position(deg){
 detail=false;press($('faceCam'),false);
 const a=deg*Math.PI/180,r=frame==='cast'?Math.max(8,9.6/Math.min(1.5,cam.aspect)):10;
 cam.position.copy(center).add(vec(r*Math.sin(a),frame==='cast'?.72:0,r*Math.cos(a)));
 cam.zoom=1;cam.updateProjectionMatrix();
 controls.target.copy(center);controls.update();dirty=true;
 group('orbit','angle',deg);
}
function syncButtons(){
 press($('faceCam'),detail);group('frame','frame',frame);press($('spin'),spin);press($('overlay'),ghost);
 $('ghost').hidden=!ghost;
}
async function choose(next){
 if(next==='cast'&&!world){
  status('正在装配海上群像…');
  try{world=await (loading??=makeWorld(renderer))}
  catch(e){status('海景载入失败');console.error(e);return}
  status('');
 }
 frame=next;ghost=false;spin=false;visibility();refit();syncButtons();
}
function adjust(){
 version='new';visibility();dirty=true;
}
function panelContent(){
 const host=$('options');host.replaceChildren();
 group('tabs','panel',panel);
 const button=(parent,txt,action,id)=>{
  const el=document.createElement('button');el.textContent=txt;el.onclick=action;if(id)el.id=id;parent.append(el);return el;
 };
 if(panel==='expression'){
  const box=document.createElement('div');box.className='presets';host.append(box);
  for(const [name,v] of Object.entries(profiles)){
   const b=button(box,name,()=>{params.expression.forEach(([key],i)=>settings[key]=v[i]);adjust();panelContent()});
   press(b,params.expression.every(([key],i)=>settings[key]===v[i]));
  }
 }
 for(const [key,name,min,max,suffix='%'] of params[panel]){
  const wrap=document.createElement('div');
  wrap.innerHTML='<label for="'+key+'">'+name+'<output></output></label><input type="range" id="'+key+'" min="'+min+'" max="'+max+'">';
  const input=wrap.querySelector('input');input.value=settings[key];
  const sync=()=>{
   wrap.querySelector('output').textContent=settings[key]+suffix;
   input.style.setProperty('--v',100*(settings[key]-min)/(max-min)+'%');
  };
  input.oninput=()=>{settings[key]=Number(input.value);sync();if(panel!=='expression')shapeDirty=true;adjust();all('.presets button').forEach(b=>press(b,false))};
  sync();host.append(wrap);
 }
 if(panel==='expression'){
  const b=button(host,'自然眨眼与视线微动',()=>{live=!live;adjust();press(b,live)},'live');press(b,live);
 }
 if(panel==='shape'){
  const b=button(host,'隐藏头发检查轮廓',()=>{settings.bald=!settings.bald;adjust();press(b,settings.bald)},'bald');press(b,!!settings.bald);
 }
 const help=document.createElement('p');help.className='note';
 help.textContent=({expression:'画中维纳斯垂下眼睑。选择「凝望」可观察眼球、睫毛和眼睑的联动。',pose:'左右按人物自身区分。手腕和脚踝的位置由双段骨骼联动求解。',shape:'对照腰胯、下颌和鼻梁轮廓。侧面与背面的形态依据正面推演。'})[panel];
 host.append(help);
}
function save(){
 const a=document.createElement('a');a.download='venus-1879-pose.json';
 a.href=URL.createObjectURL(new Blob([JSON.stringify({study:'venus-1879',revision:1,settings},null,2)],{type:'application/json'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function restore(s={...defaults}){
 settings=s;live=spin=ghost=false;shapeDirty=true;adjust();panelContent();syncButtons();position(0);
}
$('save').onclick=$('save2').onclick=save;
$('load').onclick=()=>$('json').click();
$('json').onchange=async e=>{
 try{
  const data=JSON.parse(await e.target.files[0].text()),s=data.settings;
  if(data.study!=='venus-1879'||data.revision!==1)throw Error();
  const next={...defaults};
  for(const [key,,a,b] of Object.values(params).flat()){
   if(!Number.isFinite(s[key])||s[key]<a||s[key]>b)throw Error();
   next[key]=s[key];
  }
  restore({...next,bald:s.bald===true});
 }catch{status('请选择本试验导出的参数文件');setTimeout(()=>status(''),2500)}
 finally{e.target.value=''}
};
$('restore').onclick=()=>restore();
$('drawer').onclick=$('hidePanel').onclick=()=>document.body.classList.toggle('open');
$('refHead').onclick=()=>{
 const fold=$('comp').classList.toggle('folded');
 $('refHead').setAttribute('aria-expanded',!fold);
 $('refHead').querySelector('span').textContent=fold?'＋':'−';
 refit();
};
$('overlay').onclick=()=>{ghost=!ghost;spin=false;position(0);syncButtons()};
$('spin').onclick=()=>{spin=!spin;ghost=detail=false;syncButtons()};
for(const b of all('[data-frame]'))b.onclick=()=>choose(b.dataset.frame);
for(const b of all('[data-angle]'))b.onclick=()=>{spin=ghost=false;position(+b.dataset.angle);syncButtons()};
for(const b of all('[data-panel]'))b.onclick=()=>{panel=b.dataset.panel;panelContent()};
for(const b of all('[data-version]'))b.onclick=()=>{version=b.dataset.version;visibility()};
renderer.domElement.ondblclick=()=>{spin=ghost=false;position(0);syncButtons()};
let previous=0;
function render(time){
 const dt=Math.min(.06,(time-previous)/1000);previous=time;
 if(shapeDirty)rebuild();
 if(live||dirty)face.update(settings,dt,live);
 if(spin){const p=cam.position.clone().sub(controls.target).applyAxisAngle(vec(0,1,0),dt*.39);cam.position.copy(p).add(controls.target);controls.update()}
 if(!dirty&&!live&&!spin&&frame!=='cast')return;
 const deg=Math.round(controls.getAzimuthalAngle()*180/Math.PI);
 if(azimuth!==deg){
  $('angle').textContent=deg===0?'正面':deg+'°';azimuth=deg;group('orbit','angle',deg);
 }
 if(frame==='cast'){
  cam.updateMatrixWorld();
  world.update(time*.001,cam);renderer.render(world.scene,cam);
 }
 else renderer.render(scene,cam);
 dirty=false;
}
try{
 if(innerWidth<680){$("comp").classList.add("folded");$("refHead").setAttribute("aria-expanded","false");$("refHead").querySelector("span").textContent="＋"}
 rebuild();refit();panelContent();syncButtons();render(0);
 new ResizeObserver(()=>{refit();ghost=false;syncButtons()}).observe($('stage'));
 renderer.setAnimationLoop(render);status('');document.body.dataset.ready='true';
}catch(e){status('无法装配人物，请检查浏览器 WebGL 2 支持');throw e}
