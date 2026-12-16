import * as T from 'three';
import {makeWorld} from './world.js';
import {vec,pi,tau} from './art.js';

const $=q=>document.querySelector(q),canvas=$('#ocean'),body=document.body;
const clamp=T.MathUtils.clamp;
const camera=new T.PerspectiveCamera(54,1,.045,460),rig=new T.Group();
rig.add(camera);
const twin=new T.StereoCamera();
twin.aspect=.5;twin.eyeSep=.064;
const fields=['x','y','z','yaw','pitch','radius'];
const nav={x:0,y:1.55,z:6,yaw:0,pitch:.055,radius:6};
const view={...nav};
const originHeight=1.84;
let renderer,world,orbit=true,auto=false,stereo=false,clean=false,index=0,elapsed=0,last,changeTimer,fadeTimer,loaded=false;
const keys=new Set(),contacts=new Map();
const stick={x:0,y:0};
const xr={session:null,supported:false};
const places=[
 {name:'海上初诞',angle:0,pitch:.055,r:6.14},
 {name:'回望女神',angle:2.55,pitch:-.136,r:5.86},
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
 $('#current').textContent=String(index+1).padStart(2,'0');$('#placeName').textContent=places[index].name;
 $('#stick').hidden=orbit||(!matchMedia('(pointer:coarse)').matches&&innerWidth>770);
 icon('#auto',auto?'pause':'play');$('#auto span').textContent=auto?'暂停环游':'自动环游';
 $('#auto').setAttribute('aria-label',$('#auto span').textContent);
 body.classList.toggle('clean',clean||stereo);
 $('#returnUI').hidden=!clean&&!stereo;
 $('#returnUI span').textContent=stereo?'退出分屏':'退出沉浸';
}
function orbitPoint(p){
 const d=Math.cos(p.pitch)*p.radius;
 p.x=-Math.sin(p.yaw)*d;p.z=Math.cos(p.yaw)*d;p.y=originHeight-p.radius*Math.sin(p.pitch);
}
function constrain(p){
 if(orbit){
   p.radius=clamp(p.radius,2.15,10.4);
   p.pitch=clamp(p.pitch,-1.34,Math.asin((originHeight-.36)/p.radius));
   orbitPoint(p);
 }else{
   p.pitch=clamp(p.pitch,-1.548,1.548);
   p.x=clamp(p.x,-19,18.3);p.z=clamp(p.z,-16,18.25);p.y=clamp(p.y,.62,11.8);
   const clear=(x,z,r,h)=>{
     const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)||.001;
     if(p.y<h&&d<r){p.x=x+dx*r/d;p.z=z+dz*r/d}
   };
   clear(0,0,1.96,4.14);clear(-19,-22,5.4,6);
   clear(-27,5,9,7);clear(24,18,10,7);clear(-10,27,9,7);
   for(const [x,z,r] of [[-10,-1,1.15],[-11,3,1.08],[-13,1.3,1.13],[11,2,1.28],[12,0,1],[9,0,1]])clear(x,z,r,6);
   for(let i=-6;i<=6;i++)clear(4.75*Math.sin(.372*i),17+4.75*Math.cos(.372*i),.76,7.19);
   const r=Math.hypot(p.x,p.z-17);
   if(r<6.55)p.y=Math.max(p.y,1.95);
   if(r>4&&r<5.64&&p.y>6.1&&p.y<7.6)p.y=6.1;
 }
}
function select(i,transition=true){
 clearTimeout(changeTimer);
 const commit=()=>{
  index=(i+places.length)%places.length;
  const place=places[index];
  orbit='angle' in place;auto=false;keys.clear();
  if(orbit){
   Object.assign(nav,{yaw:place.angle,pitch:place.pitch,radius:place.r});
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
 const d=Math.hypot(view.x,view.z);
 if(d>10.2||Math.abs(view.y-originHeight)>7){select(0);return}
 orbit=true;index=0;auto=false;
 Object.assign(nav,{radius:Math.hypot(d,originHeight-view.y),pitch:Math.atan2(originHeight-view.y,d),yaw:Math.atan2(-view.x,view.z)});
 nav.yaw+=Math.round((view.yaw-nav.yaw)/tau)*tau;
 constrain(nav);ui();hint('拖动环绕 · 滚轮靠近');
}
function toggleMotion(){
 if(!orbit)select(0,false);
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
function resize(){
 if(!renderer||renderer.xr.isPresenting)return;
 const portrait=innerWidth<innerHeight;
 camera.aspect=innerWidth/innerHeight;
 camera.fov=stereo?73:portrait?Math.min(83,Math.max(63,57/Math.sqrt(camera.aspect))):54;
 if(!stereo&&camera.aspect<.6)camera.fov=Math.max(camera.fov,index===4?79:76);
 if(!stereo&&innerHeight<480&&camera.aspect>1.3)camera.fov=61;
 camera.updateProjectionMatrix();
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,Math.sqrt(2350000/(innerWidth*innerHeight)),1.8));
 renderer.setSize(innerWidth,innerHeight,false);
}
function fullscreen(){
 if(document.fullscreenElement)return document.exitFullscreen();
 if(document.documentElement.requestFullscreen)return document.documentElement.requestFullscreen().catch(()=>{clean=true;ui()});
 clean=true;ui();
}
function interactions(){
 $('#orbit').onclick=toOrbit;$('#free').onclick=toFree;
 $('#more').onclick=()=>distance(-.18);$('#less').onclick=()=>distance(.18);
 $('#resetPose').onclick=()=>select(0);$('#auto').onclick=toggleMotion;
 $('#prev').onclick=()=>select(index-1);$('#next').onclick=()=>select(index+1);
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
 window.addEventListener('resize',resize);
 window.addEventListener('keydown',e=>{
   const k=e.key.toLowerCase();
   if(e.altKey||e.ctrlKey||e.metaKey||$('dialog[open]')||xr.session)return;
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
    else if(/^[1-5]$/.test(k))select(Number(k)-1);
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
   $('#devices').showModal();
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
 interactions();ambient();immersive();select(0,false);
 renderer.setAnimationLoop(render);
 canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();body.classList.add('loading');$('#notice').textContent='正在恢复三维场景…';loaded=false;
 });
}
start().catch(e=>{
 console.error(e);$('#notice').textContent='无法加载场景，请使用启用 WebGL 2 的浏览器重新打开。';$('#fallback').hidden=false;
});
