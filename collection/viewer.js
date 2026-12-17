import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {world} from './world.js';
const $=id=>document.getElementById(id), press=(id,value)=>$(id).setAttribute('aria-pressed',String(value));
const data=JSON.parse($('data').textContent),{row,images}=data;
$('data').remove();
document.title=row.title+' · 画境漫游';
document.querySelector('h1').textContent=row.title;
$('no').textContent='画 境 漫 游     /     '+String(row.no).padStart(2,'0')+'  ·  70';
$('info').textContent=row.artist+'　·　'+row.year+(!images.length?'　·　象征性改编':'');
$('prev').href=data.prev;$('next').href=data.next;
let renderer,canvas,controls,mode,stage,rotating=false,walking=false,solo=false,bones=false,vr=false;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.025,500);
const ortho=new T.OrthographicCamera(-1,1,1,-1,.001,100);
const wall=new T.Group();scene.add(wall);
const mouse={x:0,y:0},keys=new Set();
const ratio=()=>innerWidth/innerHeight;
let width=0,zoom=1,base=1,last=0,slide=0;
const texture=async src=>{
 const tex=await new T.TextureLoader().loadAsync(src);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
};
function buildRelief(textures){
 width=textures.reduce((sum,t)=>sum+t.image.width/t.image.height,0)+.024*(textures.length-1);
 let start=-width/2;
 textures.forEach((map,i)=>{
  const w=map.image.width/map.image.height;
  const height=atob(data.grids[i]), mesh=new T.PlaneGeometry(w,1,255,255);
  const points=mesh.attributes.position;
  for(let j=0;j<points.count;j++){
   const edge=Math.min(1,(.5-Math.abs(points.getY(j)))*14,(.5-Math.abs(points.getX(j))/w)*14);
   points.setZ(j,.071*Math.max(0,edge)*(height.charCodeAt(j)/255));
  }
  mesh.computeVertexNormals();
  const work=new T.Mesh(mesh,new T.MeshBasicMaterial({map,side:T.DoubleSide}));
  work.position.x=start+w/2;wall.add(work);start+=w+.024;
 });
 for(const [r,z,h,c] of [[.002,.008,.008,0xe4be72],[.009,.003,.006,0x765332],[.014,.005,.004,0xf2d399],[.021,.002,.013,0x835832],[.028,.009,.005,0xc5965a],[.032,.001,.005,0x4b301f]]){
  for(const s of [-1,1])for(const horiz of [true,false]){
   const rail=new T.Mesh(new T.BoxGeometry(horiz?width+r*2:h,horiz?h:1+r*2,.024),new T.MeshBasicMaterial({color:c}));
   rail.position.set(horiz?0:s*(width/2+r),horiz?s*(.5+r):0,z);wall.add(rail);
  }
 }
 $('amount').oninput=()=>wall.scale.z=Number($('amount').value)/62;
}
function fit(w,h){
 const mobile=innerWidth<761, available=Math.max(.27,1-(mobile?286:205)/innerHeight);
 return Math.max(w/(ratio()*.89),h/available)/(2*Math.tan(camera.fov*Math.PI/360));
}
function flat(){
 $('flat').style.transform='translate('+mouse.x+'px,'+mouse.y+'px) scale('+zoom+')';
}
function selected(){return stage.actors[Number($('person').value)||0]}
function reset(angle=0){
 mouse.x=mouse.y=slide=0;zoom=1;flat();
 if(!controls)return;
 walking=false;press('walk',false);
 const space=mode==='space';
 let center=new T.Vector3();
 if(space){
  center=solo?new T.Box3().setFromObject(selected().group.children[0],true).getCenter(new T.Vector3()):stage.center.clone();
  base=solo?fit(2.65,2.45):fit(...stage.frame);
 }else base=fit(width+.09,1.09);
 controls.target.copy(center);
 controls.minPolarAngle=space?.1:1.31;controls.maxPolarAngle=space?1.79:1.83;
 controls.minAzimuthAngle=space?-Infinity:-.42;controls.maxAzimuthAngle=space?Infinity:.42;
 controls.minDistance=space?.19:Math.max(.23,base/9);controls.maxDistance=space?Math.max(24,base*1.5):base*1.3;
 camera.position.set(Math.sin(angle)*base,space?base*.104:0,Math.cos(angle)*base).add(center);
 controls.update();camera.lookAt(center);
}
function resize(){
 camera.aspect=ratio();camera.updateProjectionMatrix();
 renderer?.setSize(innerWidth,innerHeight);reset();
}
function setMode(next){
 if(next!=='space'&&!images.length)next='space';
 if(!renderer&&next!=='original')return;
 if(next==='space'&&!stage)return;
 mode=next;
 $('flat').hidden=mode!=='original';if(canvas)canvas.hidden=mode==='original';
 for(const id of ['original','relief','space'])press(id,id===mode);
 $('panel').hidden=true;press('pose',false);$('reference').hidden=true;press('compare',false);
 $('compare').hidden=mode!=='space'||!images.length;$('pose').hidden=mode!=='space';$('strength').hidden=mode!=='relief';$('walk').hidden=mode!=='space';$('xr').hidden=!vr||mode!=='space';
 $('spin').hidden=mode==='original';rotating=false;press('spin',false);
 if(stage){solo=bones=false;visibility()}
 $('hint').textContent=mode==='space'?'雕塑习作　·　拖动环绕　/　侧面 3　背面 4　调姿 P':mode==='relief'?'拖动观察起伏　·　滚轮缩放　·　右键平移':'滚轮或双指放大　·　拖动平移　·　双击复位';
 if(controls)controls.enabled=mode!=='original';
 if(renderer)renderer.shadowMap.needsUpdate=true;document.body.dataset.mode=mode;reset();
}
const joints={head:'头部',spine02:'上身','upperarm01.L':'左肩','upperarm01.R':'右肩','lowerarm01.L':'左肘','lowerarm01.R':'右肘','wrist.L':'左腕','wrist.R':'右腕','upperleg01.L':'左髋','upperleg01.R':'右髋','lowerleg01.L':'左膝','lowerleg01.R':'右膝'};
function visibility(){
 renderer.shadowMap.needsUpdate=true;
 for(const a of stage.actors){
  a.group.visible=!solo||a===selected();
  const show=bones&&a===selected();
  if(a.guide.visible!==show){a.guide.visible=show;a.sync()}
 }
 stage.stage.visible=!solo;press('solo',solo);press('guide',bones);
}
function download(name,url){
 const a=document.createElement('a');a.download=row.slug+'-'+name;a.href=url;a.click();
}
function editor(){
 stage.actors.forEach((a,i)=>$('person').add(new Option(a.p.name,i)));
 for(const [k,v] of Object.entries(joints))$('joint').add(new Option(v,k));
 const axes=['俯仰','转向','侧倾'].map((t,i)=>{
  const label=document.createElement('label'); label.textContent=t;
  const slider=document.createElement('input');slider.type='range';slider.min=-65;slider.max=65;
  slider.oninput=()=>{
   const a=selected();(a.rig.edits[$('joint').value]??=[0,0,0])[i]=+slider.value;a.sync(true);
  };
  label.append(slider);$('axes').append(label);return slider;
 });
 const sync=()=>axes.forEach((s,i)=>s.value=selected().rig.edits[$('joint').value]?.[i]||0);
 $('person').onchange=()=>{visibility();sync();if(solo)reset()};
 $('joint').onchange=sync;
 $('guide').onclick=()=>{bones=!bones;visibility()};
 $('solo').onclick=()=>{solo=!solo;visibility();reset()};
 function assign(a,pose){
  for(const k of Object.keys(a.rig.edits))delete a.rig.edits[k];
  Object.assign(a.rig.edits,pose);a.sync(true);sync();
 }
 $('clear').onclick=()=>assign(selected(),{});
 $('save').onclick=()=>download('pose.json','data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({slug:row.slug,edits:stage.actors.map(a=>a.rig.edits)},null,2)));
 $('restore').onclick=()=>$('input').click();
 $('input').onchange=async()=>{
  try{
   const f=JSON.parse(await $('input').files[0].text());
   if(f.slug!==row.slug||!Array.isArray(f.edits)||f.edits.length!==stage.actors.length||f.edits.some(e=>!e||typeof e!=='object'||Object.entries(e).some(([k,v])=>!Object.hasOwn(joints,k)||!Array.isArray(v)||v.length!==3||!v.every(x=>Number.isFinite(x)&&Math.abs(x)<=65))))throw Error();
   stage.actors.forEach((a,i)=>assign(a,f.edits[i]));
  }catch{alert('请选择本幅作品导出的有效姿势文件。')}
  $('input').value='';
 };
 $('photo').onclick=()=>{const a=selected();a.guide.visible=false;renderer.render(stage.scene,camera);download('view.png',canvas.toDataURL());a.guide.visible=bones};
 sync();
}
function walk(){
 if(mode!=='space')return;
 if(walking){setMode('space');return}
 walking=true;rotating=false;press('spin',false);press('walk',true);
 camera.position.copy(controls.target).add(new T.Vector3(0,.4,3.8));
 camera.lookAt(controls.target);camera.rotation.order='YXZ';controls.enabled=false;
 $('hint').textContent='拖动转向　·　WASD 移动　·　Q / E 升降　·　R 返回';
}
function animate(t){
 const dt=Math.min(.05,(t-last)/1000);last=t;
 if(mode==='original')return;
 if(!renderer.xr.isPresenting){
  controls.enabled=!walking;
  if(walking){
   camera.translateX(((+keys.has('d'))-(+keys.has('a')))*dt*2);
   camera.translateZ(((+keys.has('s'))-(+keys.has('w')))*dt*2);
   camera.position.y=Math.max(.33,camera.position.y+((+keys.has('e'))-(+keys.has('q')))*dt*2);
  }else{
   if(rotating){
    const d=camera.position.distanceTo(controls.target);slide+=dt*.31;
    const a=mode==='space'?slide:.35*Math.sin(slide*1.6);
    camera.position.set(Math.sin(a)*d,mode==='space'?.061*d:0,Math.cos(a)*d).add(controls.target);
   }
   controls.update();
  }
 }
 if(mode==='space'){
  // On narrow screens a wide group needs a long viewing distance. Clip scenery
  // between the viewer and the stage, leaving the stage and far vista intact.
  const near=walking||renderer.xr.isPresenting?.025:Math.max(.025,camera.position.distanceTo(controls.target)-Math.max(3.35,stage.frame[0]*.58));
  if(Math.abs(camera.near-near)>.001){camera.near=near;camera.updateProjectionMatrix()}
  stage.scene.fog.near=walking||renderer.xr.isPresenting?6:camera.position.distanceTo(controls.target)+1.6;
  stage.scene.fog.far=stage.scene.fog.near+30;
  stage.update(t/1000,camera);
 }
 if(mode==='space'){renderer.render(stage.scene,camera);return}
 // A parallel projection keeps the zero-angle canvas exactly registered to the flat scan.
 const half=Math.tan(camera.fov*Math.PI/360)*camera.position.distanceTo(controls.target);
 Object.assign(ortho,{left:-half*ratio(),right:half*ratio(),top:half,bottom:-half});
 ortho.position.copy(camera.position);ortho.quaternion.copy(camera.quaternion);
 ortho.translateZ(3);ortho.updateProjectionMatrix();renderer.render(scene,ortho);
}
async function init(){
 for(const src of images){const img=new Image();img.src=src;$('flat').append(img)}
 $('original').hidden=$('relief').hidden=!images.length;
 for(const id of ['space','relief','original'])$(id).onclick=()=>setMode(id);
 $('reset').onclick=()=>setMode(mode);$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
 $('pose').onclick=()=>{if(mode!=='space')setMode('space');$('panel').hidden=!$('panel').hidden;press('pose',!$('panel').hidden)};
 $('compare').hidden=!images.length;
 for(const src of images){const pic=new Image();pic.src=src;$('reference').append(pic)}
 $('compare').onclick=()=>{$('reference').hidden=!$('reference').hidden;press('compare',!$('reference').hidden)};
 $('reference').onclick=()=>$('compare').click();
 $('walk').onclick=walk;
 $('spin').onclick=()=>{if(walking)reset();rotating=!rotating;press('spin',rotating)};
 const pointers=new Map();let gap=0;
 const paper=$('flat');
 paper.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.002),1,10);flat()};
 paper.onpointerdown=e=>{paper.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)};
 paper.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const prev=pointers.get(e.pointerId);pointers.set(e.pointerId,e);
  if(pointers.size===2){
   const [a,b]=pointers.values(),d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
   if(gap)zoom=T.MathUtils.clamp(zoom*d/gap,1,10);gap=d;
  }else{mouse.x+=e.clientX-prev.clientX;mouse.y+=e.clientY-prev.clientY}flat();
 };
 paper.onpointerup=paper.onpointercancel=e=>{pointers.delete(e.pointerId);gap=0};
 paper.ondblclick=()=>reset();
 try{renderer=new T.WebGLRenderer({alpha:true,antialias:true})}catch{
  setMode('original');$('loading').textContent=images.length?'':'此场景需要 WebGL 2';$('hint').textContent='WebGL 2 不可用';
  for(const id of ['space','relief','pose','compare'])$(id).hidden=true;return;
 }
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.xr.enabled=true;
 canvas=renderer.domElement;document.body.prepend(canvas);controls=new OrbitControls(camera,canvas);
 controls.addEventListener('start',()=>{rotating=false;press('spin',false)});
 canvas.onpointerdown=e=>{if(walking)canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(walking&&e.buttons){camera.rotation.y-=e.movementX*.005;camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-e.movementY*.005,-1.42,1.42)}};
 if(images.length)buildRelief(await Promise.all(images.map(texture)));
 const skies=await Promise.all(data.sky.map(texture));
 for(const tex of skies)tex.colorSpace=T.NoColorSpace;
 stage=world(row,data.model,skies,renderer);
 for(const a of stage.actors){
  const sync=a.sync;
  a.sync=refresh=>{sync(refresh);renderer.shadowMap.needsUpdate=true};
 }
 editor();
 document.body.dataset.actors=String(stage.actors.length);
 window.addEventListener('resize',resize);
 window.addEventListener('keydown',e=>{
  if(['INPUT','SELECT'].includes(e.target.tagName))return;
  const k=e.key.toLowerCase();keys.add(k);if(e.repeat)return;
  if(k==='r'||k==='escape')setMode(mode);
  if(k==='m')walk();
  if(k==='p')$('pose').click();
  if(k==='h')document.body.classList.toggle('hide');
  if(k===' '){e.preventDefault();$('spin').click()}
  if(['1','3','4'].includes(k)){setMode('space');reset(k==='3'?Math.PI*.5:k==='4'?Math.PI:0)}
 });
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 window.addEventListener('blur',()=>keys.clear());
 resize();setMode(images.length?'relief':'space');$('loading').hidden=true;renderer.setAnimationLoop(animate);
 if(navigator.xr){
  vr=await navigator.xr.isSessionSupported('immersive-vr').catch(()=>false);
  $('xr').hidden=!vr||mode!=='space';
  $('xr').onclick=async()=>{
   try{
    const session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']});
    renderer.xr.setReferenceSpaceType('local');camera.position.set(0,0,Math.max(3,stage.frame[0]*.69));
    session.addEventListener('end',()=>reset());await renderer.xr.setSession(session);
   }catch{$('hint').textContent='头显未就绪，请检查浏览器权限和安全上下文'}
  };
 }
}
init().catch(e=>{$('loading').textContent='布展失败 · '+e.message;console.error(e)});
