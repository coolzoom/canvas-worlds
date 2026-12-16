import * as T from 'three';
import { relief, W, H, D } from './relief.js';
import { frame } from './frame.js';

const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const body=document.body,stage=$('#stage'),image=$('#image'),flat=$('.fallback');
const icon=(id,name)=>$(id+' use').setAttribute('href','#'+name);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rad=Math.PI/180;
const prefersStill=matchMedia('(prefers-reduced-motion: reduce)');
const pose={yaw:-8*rad,pitch:1.6*rad,z:1,x:0,y:0,power:.75};
const target={...pose},current={...pose};
const views=[
  {x:472,y:456,w:185,zoom:4.7,yaw:0},
  {x:758,y:366,w:225,zoom:3.65,yaw:0},
  {x:682,y:650,w:258,zoom:3.55,yaw:0}
];
const uniforms={angle:{value:new T.Vector2()},strength:{value:1}};
let scene,cam,gl,model,spatial=false,available=false,active=-1,playing=false,phase=0;
let width,height,cx,cy,scale,request,prevTime,toastTimer,ready=false;
const zoomed=()=>target.z>1.015;
function notify(s){
  clearTimeout(toastTimer);
  $('#status').textContent=s;
  toastTimer=setTimeout(()=>$('#status').textContent='',3000);
}

function buildRoom(){
  const sky=$('#sky'),c=sky.getContext('2d');
  sky.width=1600;sky.height=1050;
  // Cloud detail from the upper left of the painting, mirrored behind the work.
  for(let i=0;i<2;i++){
    c.save();if(i){c.translate(1600,0);c.scale(-1,1)}
    c.drawImage(image,0,0,1180,1730,0,0,802,1050);
    c.restore();
  }
  const dust=$('#dust'),p=dust.getContext('2d');
  dust.width=1800;dust.height=1100;
  let seed=1879;
  const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const grain=p.createImageData(dust.width,dust.height);
  for(let i=0;i<grain.data.length;i+=4){
    grain.data[i]=grain.data[i+1]=grain.data[i+2]=rand()>.5?255:0;
    grain.data[i+3]=Math.floor(rand()*10);
  }
  p.putImageData(grain,0,0);
  for(let i=0;i<370;i++){
    const x=rand()*1800,y=rand()*1100,r=rand()**3*1.35+.3;
    p.fillStyle='rgba(248,215,155,'+(.07+rand()*.45)+')';
    p.beginPath();p.arc(x,y,r,0,Math.PI*2);p.fill();
  }
  all('.spots canvas').forEach((el,i)=>{
    const {x,y,w}=views[i],f=image.naturalWidth/W;
    el.getContext('2d').drawImage(image,(x-w/2)*f,(y-w/2)*f,w*f,w*f,0,0,el.width,el.height);
  });
}

function setupGL(){
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!context)return false;
  gl=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  gl.setClearColor(0,0);
  gl.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  cam=new T.PerspectiveCamera(26,1,100,7000);cam.position.z=D;
  scene=new T.Scene();model=new T.Group();scene.add(model);
  const texture=new T.Texture(image);texture.needsUpdate=true;
  texture.anisotropy=Math.min(4,gl.capabilities.getMaxAnisotropy());
  model.add(relief(texture,uniforms),frame(uniforms));
  $('#mount').append(canvas);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();available=false;setMode(false);notify('显卡暂时不可用，已切换至原画');
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    available=true;setMode(true);resize();
  });
  return true;
}

function resize(){
  width=stage.clientWidth;height=stage.clientHeight;
  cx=flat.offsetLeft;cy=flat.offsetTop;
  scale=flat.offsetHeight/H;
  if(gl)gl.setSize(width,height);
  if(active>=0)goTo(active);
  constrain();
  invalidate();
}

function invalidate(){
  if(!request&&ready)request=requestAnimationFrame(draw);
}

function centerAt(z){
  const u=clamp((z-1)*1.6,0,1);
  return [cx+(width*.5-cx)*u,cy+(height*.5-cy)*u];
}
function draw(time){
  request=0;
  const dt=clamp((time-(prevTime||time-16))*.001,.001,.05);
  prevTime=time;
  if(playing){
    phase+=dt*.32;
    target.yaw=18*rad*Math.sin(phase);
    target.pitch=5.8*rad*Math.sin(phase*2+.45);
  }
  let moving=false;
  for(const key in current){
    const d=target[key]-current[key];
    const rate=active>=0?8.5:(pointers.size?23:12);
    if(Math.abs(d)<(key==='x'||key==='y'?.025:.00015)||prefersStill.matches&&!playing)current[key]=target[key];
    else {current[key]+=d*(1-Math.exp(-dt*rate));moving=true}
  }
  const {yaw,pitch,z,x,y,power}=current;
  const [u,v]=centerAt(z);
  // Keep the nearest corner clear of the controls as the frame turns.
  const extra=Math.max(0,Math.abs(yaw)*.145+Math.abs(pitch)*.16-.024);
  const fit=spatial?1-extra*clamp(2-z,0,1):1;
  const s=z*scale*fit, left=u-x*s, top=v-y*s;
  if(spatial){
    cam.fov=2*Math.atan(height/(2*D*s))/rad;
    cam.setViewOffset(width,height,width/2-left,height/2-top,width,height);
    uniforms.strength.value=1.18*power;
    uniforms.angle.value.set(yaw,-pitch);
    model.rotation.set(pitch,yaw,0,'YXZ');
    gl.render(scene,cam);
  } else {
    flat.style.transform='translate(-50%,-50%) translate('+(left-cx)+'px,'+(top-cy)+'px) scale('+z+')';
  }
  $('#zoom').textContent=Math.round(z*100)+'%';
  if(moving||playing)invalidate();
}
function constrain(){
  target.z=clamp(target.z,1,9);
  const f=clamp((target.z-1)*2.5,0,1);
  const mx=f*Math.max(0,W*.5-Math.min(width*.29/(target.z*scale),W*.36));
  const my=f*Math.max(0,H*.5-height*.28/(target.z*scale));
  target.x=clamp(target.x,-mx,mx);target.y=clamp(target.y,-my,my);
  target.yaw=clamp(target.yaw,-24*rad,24*rad);target.pitch=clamp(target.pitch,-13*rad,13*rad);
}
function ui(){
  body.classList.toggle('enlarged',zoomed());
  body.classList.toggle('flat',!spatial);
  $('#mode3').disabled=!available;
  $('#mode3').setAttribute('aria-pressed',String(spatial));
  $('#mode2').setAttribute('aria-pressed',String(!spatial));
  $('#less').disabled=!zoomed();
  $('#more').disabled=target.z>=9;
  $('#auto').disabled=$('#amount').disabled=!spatial;
  $('#auto').setAttribute('aria-pressed',String(playing));
  $('#auto span').textContent=playing?'暂停环视':'自动环视';
  $('#auto').setAttribute('aria-label',$('#auto span').textContent);
  icon('#auto',playing?'pause':'play');
  $('.tour').hidden=active<0;
  if(active>=0)$('.tour span').textContent=all('.spots span')[active].textContent;
  $('#dragText').textContent=zoomed()?'拖动平移':spatial?'拖动旋转':'双击放大';
  invalidate();
}
function reset(){
  playing=false;active=-1;
  Object.assign(target,pose,{power:target.power,yaw:0,pitch:0});
  ui();
}
function setMode(on){
  if(on&&!available)return;
  spatial=on;playing=false;
  target.yaw=current.yaw=on&&!zoomed()?pose.yaw:0;
  target.pitch=current.pitch=on&&!zoomed()?pose.pitch:0;
  ui();
}
function zoom(z,px,py){
  z=clamp(z,1,9);if(z<=1.015)z=1;
  const [beforeX,beforeY]=centerAt(target.z),[afterX,afterY]=centerAt(z);
  if(px!==undefined&&z!==target.z){
    target.x+=((px-beforeX)/target.z-(px-afterX)/z)/scale;
    target.y+=((py-beforeY)/target.z-(py-afterY)/z)/scale;
  }
  target.z=z;
  if(z===1){active=-1;target.x=target.y=0}
  constrain();ui();
}
function play(){
  if(!spatial)return;
  playing=!playing;
  if(playing)phase=Math.asin(clamp(current.yaw/(18*rad),-1,1));
  ui();
}
function goTo(i){
  active=(i+views.length)%views.length;
  const view=views[active];playing=false;
  Object.assign(target,{x:view.x-W/2,y:view.y-H/2,z:Math.min(view.zoom,width/(view.w*1.1*scale)),
    yaw:spatial?view.yaw*rad:0,pitch:0});
  constrain();ui();
}
function full(){
  if(document.fullscreenElement)document.exitFullscreen();
  else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>notify('此浏览器未允许全屏'));
  else notify('请使用浏览器菜单进入全屏');
}
document.addEventListener('fullscreenchange',()=>{
  const text=document.fullscreenElement?'退出全屏':'全屏';
  icon('#expand',document.fullscreenElement?'exit':'full');
  $('#expand span').textContent=text;
  $('#expand').setAttribute('aria-label',text);$('#expand').title=text+' (F)';
  resize();
});
const pointers=new Map();
let lastTap=null,gesture=null;
function pair(){
  const [a,b]=[...pointers.values()];
  return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
}
stage.onpointerdown=e=>{
  if(!ready||e.button!==0)return;
  stage.setPointerCapture(e.pointerId);
  if(playing){playing=false;ui()}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  gesture=pointers.size===1?{x:e.clientX,y:e.clientY,at:performance.now()}:null;
};
stage.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const a=pointers.get(e.pointerId),dx=e.clientX-a.x,dy=e.clientY-a.y;
  const prev=pointers.size===2?pair():null;
  a.x=e.clientX;a.y=e.clientY;
  if(gesture&&Math.hypot(gesture.x-a.x,gesture.y-a.y)>5)gesture=null;
  if(prev){
    const next=pair();
    zoom(target.z*next.d/prev.d,prev.x,prev.y);
    target.x-=(next.x-prev.x)/(target.z*scale);target.y-=(next.y-prev.y)/(target.z*scale);
  }else if(zoomed()&&(!spatial||!e.shiftKey)){
    target.x-=dx/(target.z*scale);target.y-=dy/(target.z*scale);
  }else if(spatial){
    target.yaw+=dx/(W*scale)*1.18;target.pitch+=dy/(H*scale)*1.05;
  }
  constrain();invalidate();
};
stage.onlostpointercapture=stage.onpointercancel=e=>{pointers.delete(e.pointerId);gesture=null};
stage.onpointerup=e=>{
  pointers.delete(e.pointerId);
  if(gesture&&performance.now()-gesture.at<350){
    if(lastTap&&gesture.at-lastTap.at<360&&Math.hypot(gesture.x-lastTap.x,gesture.y-lastTap.y)<38){
      zoomed()?reset():zoom(2.6,e.clientX,e.clientY);lastTap=null;
    }else lastTap=gesture;
  }
  gesture=null;
};
stage.addEventListener('wheel',e=>{
  e.preventDefault();if(!ready)return;
  const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?height:1);
  zoom(target.z*Math.exp(-clamp(d*(e.ctrlKey?.009:.0016),-.55,.55)),e.clientX,e.clientY);
},{passive:false});

$('#amount').oninput=e=>{
  const val=e.target.value;
  target.power=val/100;
  $('output').textContent=val+'%';e.target.style.setProperty('--depth',val+'%');
  if(Math.abs(target.yaw)+Math.abs(target.pitch)<.005)target.yaw=-.16;
  invalidate();
};
$('#more').onclick=()=>zoom(target.z*1.32);
$('#less').onclick=()=>zoom(target.z/1.32);
$('#zoom').onclick=$('#home').onclick=$('#back').onclick=reset;
$('#mode2').onclick=()=>setMode(false);$('#mode3').onclick=()=>setMode(true);
$('#auto').onclick=play;$('#expand').onclick=full;
$('#prev').onclick=()=>goTo(active-1);$('#next').onclick=()=>goTo(active+1);
all('[data-spot]').forEach((el,i)=>el.onclick=()=>goTo(i));
$('#info').onclick=$('#infoMobile').onclick=()=>$('#archive').showModal();
$('#help').onclick=()=>$('#instructions').showModal();
all('dialog').forEach(el=>{
  el.addEventListener('click',e=>{
    const r=el.getBoundingClientRect();
    if(e.target===el&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))el.close();
  });
});
window.addEventListener('keydown',e=>{
  if(!ready||$('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.target.matches('input')&&e.key.startsWith('Arrow'))return;
  if(e.target.matches('button')&&e.key===' ')return;
  if(e.key==='Escape'||e.key.toLowerCase()==='r')reset();
  else if(e.key.toLowerCase()==='f')full();
  else if(e.key===' ')play();
  else if('+-='.includes(e.key))zoom(target.z*(e.key==='-'?1/1.32:1.32));
  else if(e.key.startsWith('Arrow')){
    const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
    const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
    if(active>=0&&dx&&!e.shiftKey)goTo(active+dx);
    else {
      playing=false;
      if(zoomed()&&!e.shiftKey){target.x+=dx*100/target.z;target.y+=dy*100/target.z}
      else if(spatial){target.yaw+=dx*rad*3;target.pitch+=dy*rad*3}
      constrain();ui();
    }
  }else return;
  e.preventDefault();
});

async function start(){
  body.classList.add('loading');
  const data=$('#data');
  image.src='data:image/jpeg;base64,'+data.textContent.trim();
  data.remove();await image.decode();
  buildRoom();
  try{available=setupGL()}catch(err){console.error(err)}
  ready=true;
  body.classList.remove('loading');
  setMode(available);resize();
  if(!available)notify('WebGL 2 不可用，当前为高清原画模式');
  window.addEventListener('resize',resize);
  document.fonts.ready.then(resize);
}
start().catch(e=>{console.error(e);notify('高清图像载入失败，请重新打开本地文件')});
