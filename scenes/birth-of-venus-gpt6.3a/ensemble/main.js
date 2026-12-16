import {editor} from './editor.js';
import * as T from 'three';
import {makeWorld} from './world.js';
import {vec,pi,tau} from '../immersion/art.js';

const $=q=>document.querySelector(q),canvas=$('#ocean'),body=document.body;
const clamp=T.MathUtils.clamp;
const camera=new T.PerspectiveCamera(54,1,.045,460),rig=new T.Group();
rig.add(camera);
const twin=new T.StereoCamera();
twin.aspect=.5;twin.eyeSep=.064;
const fields=['x','y','z','yaw','pitch','radius'];
const nav={x:0,y:1.55,z:6,yaw:0,pitch:.055,radius:6};
const view={...nav};
let originHeight=2.14,studio,solo=null,ox=0,oz=0,focusName="";
let renderer,world,orbit=true,auto=false,stereo=false,clean=false,index=0,elapsed=0,last,changeTimer,fadeTimer,loaded=false;
const keys=new Set(),contacts=new Map();
const stick={x:0,y:0};
const xr={session:null,supported:false};
const places=[
 {name:'海上群像',angle:0,pitch:.126,r:7.55},
 {name:'维纳斯',angle:0,pitch:.014,r:5.09},
 {name:'女神侧影',angle:-1.12,pitch:-.047,r:5.22},
 {name:'回望群像',angle:2.97,pitch:-.087,r:10.15},
 {name:'云中行列',at:[0,4.0,4.9],focus:[0,4.09,-2.61]},
 {name:'海螺与花冠',at:[3.02,1.46,2.55],focus:[2.54,1.18,-.91]},
 {name:'远海风帆',at:[-9,1.83,-9],focus:[-18,3,-24]},
 {name:'神殿晨光',at:[11,3.26,-10],focus:[21,5.6,-30]},
 {name:'海上画廊',at:[0,2.23,12.46],focus:[0,3.43,19.77]}
];
function icon(q,i){$(q+' use').setAttribute('href','#'+i)}
function hint(s){
 const el=$('#hint');
 el.querySelector('span').textContent=s;
 el.classList.remove('off');clearTimeout(fadeTimer);
 fadeTimer=setTimeout(()=>el.classList.add('off'),5600);
}
function ui(){
 for(const [id,value] of [['#orbit',orbit],['#free',!orbit],['#auto',auto]])$(id).setAttribute('aria-pressed',String(value));
 $('#current').textContent=String((solo??index)+1).padStart(2,'0');$('#total').textContent=solo!=null?'22':'09';$('#placeName').textContent=focusName||places[index].name;
 $('#solo').setAttribute('aria-pressed',String(solo!=null));
 $('#solo').textContent=solo==null?'单人环绕':'回到群像';
 $('#stick').hidden=orbit||(!matchMedia('(pointer:coarse)').matches&&innerWidth>770);
 icon('#auto',auto?'pause':'play');$('#auto span').textContent=auto?'暂停环游':'自动环游';
 $('#auto').setAttribute('aria-label',$('#auto span').textContent);
 body.classList.toggle('clean',clean||stereo);layoutCamera();
 $('#returnUI').hidden=!clean&&!stereo;
 $('#returnUI span').textContent=stereo?'退出分屏':'退出沉浸';
}
function orbitPoint(p){
 const d=Math.cos(p.pitch)*p.radius;
 p.x=ox-Math.sin(p.yaw)*d;p.z=oz+Math.cos(p.yaw)*d;p.y=originHeight-p.radius*Math.sin(p.pitch);
}
function constrain(p){
 if(orbit){
   p.radius=clamp(p.radius,solo==null?2.32:solo===0?2.2:1.55,14.4);
   p.pitch=clamp(p.pitch,-1.34,Math.asin(Math.min(.983,(originHeight-.36)/p.radius)));
   orbitPoint(p);
 }else{
   p.pitch=clamp(p.pitch,-1.548,1.548);
   p.x=clamp(p.x,-19,18.3);p.z=clamp(p.z,-16,18.25);p.y=clamp(p.y,.62,11.8);
   const clear=(x,z,r,h)=>{
     const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)||.001;
     if(p.y<h&&d<r){p.x=x+dx*r/d;p.z=z+dz*r/d}
   };
   if(solo==null||solo===0)clear(0,0,1.96,4.14);
   world.actors.forEach((a,i)=>{
    if(!i||(solo!=null&&i!==solo))return;
    const c=a.group.position;
    if(a.p.sky&&p.y<c.y-.86)return;
    clear(c.x,c.z,a.p.type==='A'?.55:.61,c.y+(a.p.type==='A'?.85:2.08));
   });
   clear(-19,-22,5.4,6);
   clear(-27,5,9,7);clear(24,18,10,7);clear(-10,27,9,7);
   for(const [x,z,r] of [[-10,-1,1.15],[-11,3,1.08],[-13,1.3,1.13],[11,2,1.28],[12,0,1],[9,0,1]])clear(x,z,r,6);
   for(let i=-6;i<=6;i++)clear(4.75*Math.sin(.372*i),17+4.75*Math.cos(.372*i),.76,7.19);
   const r=Math.hypot(p.x,p.z-17);
   if(r<6.55)p.y=Math.max(p.y,1.95);
   if(r>4&&r<5.64&&p.y>6.1&&p.y<7.6)p.y=6.1;
 }
}
function fit(i){
 return Math.max(1,(i===0?.71:.59)*innerHeight/innerWidth);
}
let viewportFit=fit(0);
function select(i,transition=true){
 clearTimeout(changeTimer);
 const commit=()=>{
  if(solo!=null)world.solo(null);
  solo=null;ox=oz=0;focusName='';
  index=(i+places.length)%places.length;
  viewportFit=fit(index);
  const place=places[index];originHeight=[1,2].includes(index)?1.98:index===3?2.67:2.14;
  orbit='angle' in place;auto=false;keys.clear();
  if(orbit){
   Object.assign(nav,{yaw:place.angle,pitch:place.pitch,radius:place.r*(index===0||index===3?fit(index):1)});
  }else{
   const [x,y,z]=place.at,[a,b,c]=place.focus;
   Object.assign(nav,{x,y,z,yaw:Math.atan2(a-x,z-c),pitch:Math.atan2(b-y,Math.hypot(a-x,c-z))});
  }
  constrain(nav);Object.assign(view,nav);ui();resize();
  $('#veil').classList.remove('on');
  if(loaded)hint(orbit?'拖动环绕 · 滚轮靠近':'拖动转头 · WASD 移动 · Q / E 升降');
 };
 if(transition&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!xr.session){
   $('#veil').classList.add('on');
   changeTimer=setTimeout(commit,290);
 }else commit();
}
function toFree(){
 if(!orbit)return;
 auto=false;orbit=false;
 Object.assign(nav,view);constrain(nav);ui();
 hint('拖动转头 · WASD 移动 · Q / E 升降');
}
function toOrbit(){
 if(orbit)return;
 if(solo!=null){isolate(solo);return}
 focusName="";
 const d=Math.hypot(view.x,view.z);
 if(d>10.2||Math.abs(view.y-originHeight)>7){select(0);return}
 orbit=true;index=0;auto=false;
 Object.assign(nav,{radius:Math.hypot(d,originHeight-view.y),pitch:Math.atan2(originHeight-view.y,d),yaw:Math.atan2(-view.x,view.z)});
 nav.yaw+=Math.round((view.yaw-nav.yaw)/tau)*tau;
 constrain(nav);ui();hint('拖动环绕 · 滚轮靠近');
}
function toggleMotion(){
 if(!orbit)toOrbit();
 auto=!auto;ui();$('#hint').classList.add('off');
}
function stop(){if(auto){auto=false;ui()}$('#hint').classList.add('off')}
function move(p,side,front,rise,yaw=p.yaw){
 p.x+=side*Math.cos(yaw)+front*Math.sin(yaw);
 p.z+=side*Math.sin(yaw)-front*Math.cos(yaw);
 p.y+=rise;constrain(p);
}
function distance(delta){
 stop();
 if(orbit){nav.radius*=Math.exp(delta);constrain(nav)}
 else move(nav,0,-delta*4.4,0);
}
function layoutCamera(){
 if(!renderer||renderer.xr.isPresenting)return;
 camera.clearViewOffset();
 camera.zoom=1;
 if(!$('#atelier').hidden&&!clean&&!stereo&&innerWidth<=770&&innerHeight>=innerWidth){
  const w=innerWidth,h=innerHeight;
  const bottom=$('#atelier').getBoundingClientRect().top;
  camera.zoom=clamp((bottom-91)/(.47*h),.62,1);
  camera.setViewOffset(w,h,0,(h-bottom-75)*.5,w,h);
 }
 camera.updateProjectionMatrix();
}
function resize(){
 if(!renderer||renderer.xr.isPresenting)return;
 const portrait=innerWidth<innerHeight;
 camera.aspect=innerWidth/innerHeight;
 camera.fov=stereo?73:portrait?Math.min(83,Math.max(63,57/Math.sqrt(camera.aspect))):54;
 if(!stereo&&camera.aspect<.6)camera.fov=Math.max(camera.fov,index===8?79:84);
 if(!stereo&&innerHeight<480&&camera.aspect>1.3)camera.fov=61;
 layoutCamera();
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,Math.sqrt(2350000/(innerWidth*innerHeight)),1.8));
 renderer.setSize(innerWidth,innerHeight,false);
}
function fullscreen(){
 if(document.fullscreenElement)return document.exitFullscreen();
 if(document.documentElement.requestFullscreen)return document.documentElement.requestFullscreen().catch(()=>{clean=true;ui()});
 clean=true;ui();
}
function isolate(id){
 clearTimeout(changeTimer);$('#veil').classList.remove('on');
 if(id==null){select(0,false);return}
 solo=id;world.solo(id);
 const {p}=world.actors[id];
 [ox,,oz]=p.at;
 originHeight=id===0?1.98:p.sky?p.at[1]:p.type==='A'?.63:Math.max(.69,p.at[1]+.82);
 focusName=p.name;
 orbit=true;auto=false;keys.clear();
 const angle=-p.yaw*pi/180;
 Object.assign(nav,{yaw:angle,pitch:id===0?0:-.095,radius:id===0?4.94:p.type==='A'?2.36:3.26});
 constrain(nav);Object.assign(view,nav);ui();resize();
}
function focusActor(id){
 if(solo!=null){isolate(id);return}
 if(!id){select(1,false);return}
 clearTimeout(changeTimer);$('#veil').classList.remove('on');
 auto=false;orbit=false;keys.clear();
 const actor=world.actors[id],p=actor.p,[x,y,z]=p.at;focusName=p.name;
 const portrait=innerWidth<innerHeight;
 const reach=p.type==='A'?(p.sky?2.99:2.65):3.48;
 const side=id===6?-.78:id===2?-.21:id===4?.66:id===5?.12:0;
 const level=p.sky?y:Math.max(.92,y+.84);
 const aimX=portrait?.0:reach*.13;
 Object.assign(nav,{x:x+side,y:level+.22,z:z+reach,yaw:Math.atan2(aimX-side,reach),pitch:-Math.atan2(.22,reach)});
 constrain(nav);Object.assign(view,nav);ui();resize();
 nav.yaw=Math.atan2(x+aimX-nav.x,nav.z-z);
 nav.pitch=Math.atan2(level-nav.y,Math.hypot(x-nav.x,z-nav.z));
 Object.assign(view,nav);
}
function saveFrame(name){
 const guides=world.actors.filter(a=>a.guide.visible);
 guides.forEach(a=>a.guide.visible=false);
 try{
  camera.clearViewOffset();camera.zoom=1;camera.updateProjectionMatrix();
  world.update(elapsed,camera);renderer.render(world.scene,camera);
  canvas.toBlob(blob=>{
    if(!blob){hint('图像保存失败，请重试');return}
    const link=document.createElement('a');link.download='维纳斯的诞生 · '+name+'.png';
    link.href=URL.createObjectURL(blob);link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  },'image/png');
 }finally{guides.forEach(a=>a.guide.visible=true);layoutCamera()}
}
function interactions(){
 $('#orbit').onclick=toOrbit;$('#free').onclick=toFree;
 $('#more').onclick=()=>distance(-.18);$('#less').onclick=()=>distance(.18);
 $('#resetPose').onclick=()=>select(0);$('#auto').onclick=toggleMotion;
 $('#prev').onclick=()=>solo==null?select(index-1):studio.step(-1);$('#next').onclick=()=>solo==null?select(index+1):studio.step(1);
 $('#fullButton').onclick=fullscreen;
 $('#clean').onclick=()=>{clean=true;ui()};
 $('#returnUI').onclick=()=>{stereo=false;clean=false;ui();resize()};
 $('#help').onclick=()=>$('#guide').showModal();
 document.addEventListener('fullscreenchange',()=>{icon('#fullButton',document.fullscreenElement?'exit':'full');resize()});
 for(const dialog of document.querySelectorAll('dialog')){
   dialog.addEventListener('click',e=>{
    const a=dialog.getBoundingClientRect();
    if(e.target===dialog&&(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom))dialog.close();
   });
 }
 window.addEventListener('resize',()=>{
  if(orbit&&solo==null&&(index===0||index===3)){
   const next=fit(index);
   nav.radius*=next/viewportFit;viewportFit=next;constrain(nav);
   Object.assign(view,nav);
  }
  resize();
 });
 window.addEventListener('keydown',e=>{
   const k=e.key.toLowerCase();
   if((e.target.matches('input,select')&&e.key!=='Escape')||e.altKey||e.ctrlKey||e.metaKey||$('dialog[open]')||xr.session)return;
   if(e.target.matches('button')&&k===' '&&!e.repeat)return;
   if(['a','s','w','d','q','e','arrowleft','arrowup','arrowright','arrowdown','shift'].includes(k)){
    if(k.length===1)toFree();
    keys.add(k);stop();
   }else if(!e.repeat){
    if(k==='m')orbit?toFree():toOrbit();
    else if(k==='r')select(0);
    else if(k==='h'){clean=!clean;ui()}
    else if(k==='escape')$('#returnUI').click();
    else if(k==='f')fullscreen();
    else if(k===' ')toggleMotion();
    else if(k==='+'||k==='=')distance(-.14);
    else if(k==='-')distance(.14);
    else if(/^[1-9]$/.test(k))select(Number(k)-1);
    else return;
   }
   e.preventDefault();
 });
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 window.addEventListener('blur',()=>{keys.clear();contacts.clear();stick.x=stick.y=0});
 function span(){const [a,b]=[...contacts.values()];return Math.max(5,Math.hypot(a.x-b.x,a.y-b.y))}
 canvas.onpointerdown=e=>{
   stop();canvas.setPointerCapture(e.pointerId);
   contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 };
 canvas.onpointermove=e=>{
   const a=contacts.get(e.pointerId);if(!a)return;
   const d=contacts.size===2?span():0,dx=e.clientX-a.x,dy=e.clientY-a.y;
   a.x=e.clientX;a.y=e.clientY;
   if(d)distance(Math.log(d/span()));
   else {
    nav.yaw-=dx*(orbit?4.7:2.55)/Math.min(1150,Math.max(innerWidth,480));
    nav.pitch+=dy*(orbit?-2:1.94)/innerHeight;
    constrain(nav);
   }
 };
 canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>contacts.delete(e.pointerId);
 canvas.addEventListener('wheel',e=>{
   e.preventDefault();
   distance(clamp(e.deltaY*(e.deltaMode===1?.018:e.ctrlKey?.009:.0018),-.42,.42));
 },{passive:false});
 const pad=$('#stick');
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.onpointermove(e)};
 pad.onpointermove=e=>{
   if(!pad.hasPointerCapture(e.pointerId))return;
   const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
   const l=Math.max(32,Math.hypot(x,y));
   stick.x=x/l;stick.y=-y/l;$('#stick i').style.transform='translate('+stick.x*31+'px,'+(-stick.y*31)+'px)';
 };
 pad.onlostpointercapture=()=>{stick.x=stick.y=0;$('#stick i').style.transform='none'};
}
function ambient(){
 let ac,mix,enabled=false;
 $('#audio').onclick=async()=>{
  if(!ac){
    ac=new AudioContext();mix=ac.createGain();mix.gain.value=0;mix.connect(ac.destination);
    for(let i=0;i<3;i++){
     const noise=ac.createBuffer(1,ac.sampleRate*(7+i),ac.sampleRate);
     const arr=noise.getChannelData(0);for(let n=0;n<arr.length;n++)arr[n]=Math.random()*2-1;
     const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),amp=ac.createGain(),pan=ac.createStereoPanner();
     src.buffer=noise;src.loop=true;
     filter.type='lowpass';filter.frequency.value=[265,645,1220][i];filter.Q.value=.15;
     pan.pan.value=[0,-.71,.73][i];amp.gain.value=[.52,.146,.069][i];
     src.connect(filter).connect(amp).connect(pan).connect(mix);src.start();
     const lfo=ac.createOscillator(),gain=ac.createGain();lfo.frequency.value=.073+.049*i;gain.gain.value=amp.gain.value*.82;
     lfo.connect(gain).connect(amp.gain);lfo.start();
    }
  }
  await ac.resume();enabled=!enabled;
  mix.gain.setTargetAtTime(enabled?.65:0,ac.currentTime,.25);
  icon('#audio',enabled?'sound':'silent');
  $('#audio').title=enabled?'关闭海浪声':'开启海浪声';
  $('#audio').setAttribute('aria-label',$('#audio').title);$('#audio').setAttribute('aria-pressed',String(enabled));
 };
}
function immersive(){
 $('#vr').onclick=async()=>{
   studio.close();if(solo!=null)select(0,false);$('#devices').showModal();
   try{xr.supported=!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr')}catch{xr.supported=false}
   $('#startXR').disabled=!xr.supported;
   $('#xrNote').textContent=xr.supported?'已检测到 WebXR。进入头显后转头环顾，按手柄扳机跳至下一处景观，左摇杆可移动。':'此浏览器未检测到可用的 WebXR 头显。可先体验双眼分屏，或在支持 WebXR 的头显浏览器中通过 HTTPS 打开此页。';
 };
 $('#stereo').onclick=()=>{
   $('#devices').close();stereo=true;ui();resize();
 };
 $('#startXR').onclick=async()=>{
   try{
    const session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});
    const floor=await session.requestReferenceSpace('local-floor').then(()=>true).catch(()=>false);
    renderer.xr.setReferenceSpaceType(floor?'local-floor':'local');renderer.xr.enabled=true;
    xr.floor=floor;xr.session=session;
    await renderer.xr.setSession(session);
    $('#devices').close();auto=false;stereo=false;clean=false;orbit=false;
    const jump=()=>{
      select((index+1)%places.length,false);orbit=false;ui();
    };
    session.addEventListener('select',jump);
    session.addEventListener('end',()=>{
     xr.session=null;renderer.xr.enabled=false;
     rig.position.set(0,0,0);rig.rotation.set(0,0,0);
     camera.position.set(0,0,0);camera.rotation.set(0,0,0);
     select(index,false);resize();
    });
   }catch(e){
    if(xr.session)await xr.session.end().catch(()=>{});
    xr.session=null;renderer.xr.enabled=false;
    $('#xrNote').textContent='本次未能连接头显。请确认设备已就绪，并允许浏览器访问 VR 设备。';
   }
 };
}
function updateCamera(dt){
 if(xr.session){
   const input=Array.from(xr.session.inputSources).find(i=>i.handedness==='left'&&i.gamepad);
   if(input){
     const a=input.gamepad.axes;
     const d=renderer.xr.getCamera().getWorldDirection(vec());
     const dead=x=>Math.abs(x)>.17?x:0;
     move(nav,dead(a.at(-2))*dt*1.65,-dead(a.at(-1))*dt*1.65,0,Math.atan2(d.x,-d.z));
   }
   rig.position.set(nav.x,xr.floor?Math.max(0,nav.y-1.6):nav.y,nav.z);rig.rotation.y=-nav.yaw;
   camera.position.set(0,0,0);camera.rotation.set(0,0,0);
   rig.updateMatrixWorld(true);return;
 }
 const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
 if(!$('dialog[open]')){
  nav.yaw+=axis('arrowright','arrowleft')*dt*1.09;
  nav.pitch+=axis('arrowup','arrowdown')*dt*.69;
  if(auto)nav.yaw+=dt*.169;
  if(!orbit){
    const s=(keys.has('shift')?6.7:3.18)*dt;
    move(nav,s*(axis('d','a')+stick.x),s*(axis('w','s')+stick.y),s*axis('e','q'));
  }
 }
 constrain(nav);
 const factor=1-Math.exp(-dt*(contacts.size?20:11));
 for(const k of fields)view[k]+=(nav[k]-view[k])*factor;
 if(orbit)orbitPoint(view);
 camera.position.set(view.x,view.y,view.z);
 camera.rotation.set(view.pitch,-view.yaw,0,'YXZ');camera.focus=orbit?view.radius:5.8;
 camera.updateMatrixWorld();
 const heading=(Math.round(view.yaw*180/pi)%360+360)%360;
 $('#dial').setAttribute('transform','rotate('+(-heading)+')');
 $('#heading').textContent=String(heading).padStart(3,'0')+'°';
}
function render(now){
 const dt=clamp((now-(last??now-16))*.001,0,.1);last=now;
 elapsed+=dt;
 updateCamera(dt);world.update(elapsed,camera);
 if(stereo&&!xr.session){
   const w=Math.floor(innerWidth/2),h=innerHeight;
   twin.update(camera);
   renderer.setScissorTest(true);
   for(let i=0;i<2;i++){
    renderer.setScissor(i*w,0,w,h);renderer.setViewport(i*w,0,w,h);
    renderer.render(world.scene,i?twin.cameraR:twin.cameraL);
   }
   renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight);
 }else renderer.render(world.scene,camera);
 if(!loaded){
   loaded=true;body.classList.remove('loading');
   hint('拖动环绕 · 滚轮靠近');
 }
}
async function start(){
 renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 resize();world=await makeWorld(renderer);
 world.scene.add(rig);
 studio=editor(world.actors,{focus:focusActor,save:saveFrame,stop,isolate:id=>isolate(solo==null?id:null)});new ResizeObserver(layoutCamera).observe($('#atelier'));interactions();ambient();immersive();select(0,false);
 renderer.setAnimationLoop(render);
 canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();body.classList.add('loading');$('#notice').textContent='正在恢复三维场景…';loaded=false;
 });
}
start().catch(e=>{
 console.error(e);$('#notice').textContent='无法加载场景，请使用启用 WebGL 2 的浏览器重新打开。';$('#fallback').hidden=false;
});
