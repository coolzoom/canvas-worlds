import {finishFigure} from './figure.js';
import * as T from 'three';
import {actor} from '../scenes/birth-of-venus-gpt6.3a/ensemble/atelier.js';
import {unpack} from '../scenes/birth-of-venus-gpt6.3a/ensemble/rig.js';
import {add,cluster,merge,vec,material,tau,surface,nacre} from '../scenes/birth-of-venus-gpt6.3a/immersion/art.js';
import {sea} from '../scenes/birth-of-venus-gpt6.3a/immersion/sea.js';
import {plan} from './poses.js';
const stone=material(0xc9ab88), marble=material(0xecd6b3), basalt=material(0x594e48),
 brass=material(0xe5aa52,{metalness:.38,roughness:.38}),cloth=material(0x8a3737,{side:T.DoubleSide}),
 blue=material(0x274354,{side:T.DoubleSide}),white=material(0xffeacc,{side:T.DoubleSide}),
 walnut=material(0x573326),leaf=material(0x435338),green=material(0x667447),rose=material(0xcc7460);
const box=(g,m,x,y,z,w,h,d)=>add(g,new T.BoxGeometry(w,h,d),m,x,y,z);
const drum=(g,m,x,y,z,r,h,r2=r)=>add(g,new T.CylinderGeometry(r,r2,h,32),m,x,y,z);
function oval(g,m,x,y,z,w,h=w,d=w){
 const a=add(g,new T.SphereGeometry(1,20,13),m,x,y,z);a.scale.set(w,h,d);return a;
}
function cable(g,m,pts,r){
 const curve=new T.CatmullRomCurve3(pts.map(pt=>vec(...pt)));
 return add(g,new T.TubeGeometry(curve,26,r,7),m);
}
function pot(g,x,y,z,r,m=blue){
 const v=cluster(g,x,y,z);v.scale.setScalar(r);
 const pts=[[.02,0],[.57,0],[.61,.1],[.39,.2],[.6,.5],[.83,1.15],[.78,1.39],[.52,1.57],[.32,1.61],[.33,1.91],[.42,2],[.28,2],[.29,1.59],[.01,1.3]];
 add(v,new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),40),m);
 for(const [a,b] of [[.58,.1],[.79,1.05],[.81,1.25],[.4,1.97]])drum(v,brass,0,b,0,a+.02,.046);
 for(const s of [-1,1])cable(v,brass,[[s*.34,1.86,0],[s*.93,1.66,0],[s*.79,1.23,0]],.064);
 return v;
}
function horse(g,x,z,scale=1){
 const h=cluster(g,x,.26,z);h.scale.setScalar(scale);
 oval(h,walnut,0,1.06,0,.89,.42,.35);
 oval(h,cloth,.1,1.27,0,.56,.24,.41);
 for(const s of [-1,1])for(const d of [-1,1]){
  const x=s*.56,z=d*.18;
  oval(h,walnut,x,.95,z,.26,.41,.18);
  cable(h,walnut,[[x,1,z],[x-.08*s,.54,z],[x+.12*d,.13,z]],.071);
  drum(h,basalt,x+.12*d,.095,z,.084,.15,.11);
 }
 oval(h,walnut,-.72,1.48,0,.28,.59,.245).rotation.z=.55;
 oval(h,walnut,-1.15,1.72,0,.182,.408,.161).rotation.z=-.67;
 for(const s of [-1,1]){
  oval(h,walnut,-.97,2.08,s*.102,.05,.132,.053);
  oval(h,basalt,-1.14,1.837,s*.15,.033);
  cable(h,brass,[[-1.29,1.58,s*.15],[-.83,1.32,s*.345],[-.22,1.71,s*.21]],.014);
 }
 for(let i=0;i<16;i++)cable(h,basalt,[[.78,1.27,i*.009],[1.06,.86,.08],[1.14+i*.013,.28,.06]],.022);
}
function scenery(scene,row,span){
 const env=row.environment, g=cluster(scene),wide=span/2+1.75;
 let seed=row.no*8819;const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const garden=['garden','meadow','grove'].includes(env), inside=['bath','silk','hall','forum','city'].includes(env);
 if(garden){
  drum(g,leaf,0,-.28,0,68,.59);
  for(let i=0;i<60;i++){
   const a=i*2.4,r=wide+9+random()*20,x=r*Math.cos(a),z=r*Math.sin(a),h=2+random()*6;
   if(env==='meadow'&&i%4!==0){oval(g,green,x*1.9,0,z*1.9,6,h*.36,5);continue}
   drum(g,walnut,x,h/2,z,.084,h,.25);
   for(let k=0;k<7;k++){
    const u=random()*5,d=1.38*random(),cx=x+d*Math.cos(u),cz=z+d*Math.sin(u),cy=h+random()*1.9;
    if(k<3)cable(g,walnut,[[x,h*.45,z],[x,h*.7,z],[cx,cy,cz]],.069);
    const o=add(g,new T.IcosahedronGeometry(1,1),k%2?leaf:green,cx,cy,cz);
    o.scale.set(1+random(),.74+random(),1.63);
   }
  }
  for(let i=0;i<390;i++){
   const a=random()*tau,r=wide+.6+random()*8;
   const o=add(g,new T.ConeGeometry(.04,.38+random()*.48,4),i%2?green:leaf,r*Math.cos(a),.13,r*Math.sin(a));
   o.rotation.z=random()-.5;
   if(i%3===0) add(g,new T.IcosahedronGeometry(.056),i%4?rose:white,o.position.x,.38,o.position.z);
  }
 }
 if(inside){
  const room=wide+8;
  for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++)box(g,(i+j)%2?stone:marble,i*1.25,-.06,j*1.25,1.249,.18,1.249);
  for(let i=0;i<18;i++){
   const a=i*tau/18,x=room*Math.sin(a),z=-room*Math.cos(a),w=room*Math.tan(Math.PI/18);
   const col=cluster(g,x,0,z);col.rotation.y=-a;
   const h=env==='city'?4+(i%4)*1.3:4.9;
   drum(col,stone,0,h/2,0,.28,h,.38);
   for(const [y,r,d] of [[.15,.56,.3],[.4,.44,.13],[h-.27,.34,.1],[h-.1,.47,.21]])drum(col,y===.4?brass:marble,0,y,0,r,d);
   const arch=add(col,new T.TorusGeometry(w,.255,10,32,Math.PI),stone,w,h,0);
   arch.rotation.y=-Math.PI/18;
   if(env==='city'){
    box(col,walnut,w,h*.67,-1.5,2*w,h*1.4,2);
    for(const s of [-1,1])box(col,basalt,w+s*.54,3.5,-.43,.71,1.36,.18);
   }else if((env==='silk'||env==='hall')&&i%3!==1){
    add(col,surface(80,14,(u,v)=>[u*2.08*w,.1+(h+w)*v,.16*Math.sin(46*u)+.2*Math.sin(v*5)]),i%2?blue:cloth);
   }
  }
 }
 const r=wide+.42;
 if(!garden&& !inside && env!=='sea'){
  for(let i=0;i<38;i++){
   const a=i*2.4; oval(g,white,(r+7)*Math.sin(a),-.95+random(),(r+7)*Math.cos(a),2.4,1.26,2.2);
  }
 }
 if([2,41].includes(row.no)){
  drum(g,green,0,.092,-.53,r,.336);
  if(row.no===41)oval(g,blue,-.48,.272,.43,.76,.042,.58);
 }else if(env!=='sea'||row.motif!=='shell'){
  for(const [y,t,m,k] of [[.081,.16,basalt,1.05],[.165,.035,brass,1.025],[.208,.058,stone,1],[.246,.024,marble,.97]]){
   const o=drum(g,m,0,y,-.53,r,t);o.scale.z=Math.min(1,(row.cast.length>10?4.57:3.07)/r);
  }
  for(const k of [.75,.78,.93]){
   const ring=add(g,new T.TorusGeometry(k*r,.012,5,96),brass,0,.26,-.53);
   ring.rotation.x=Math.PI/2;ring.scale.y=Math.min(1,(row.cast.length>10?4.57:3.07)/r);
  }
 }else {
  const shell=cluster(scene);nacre(shell);shell.scale.set(1.43,1.12,1.38);
 }

 merge(g);g.traverse(o=>{if(o.isMesh)o.receiveShadow=true});
}
function emblem(g,row,w,actors){
 const motif=row.motif,X=w/2+.62,z=-.55;
 if(motif==='apple'){
  cable(g,walnut,[[0,.25,z],[-.2,1.94,z],[.02,3.24,z]],.114);
  for(let i=0;i<9;i++){
   const x=(i-4)*.46,y=3.47-Math.abs(x)*.28,depth=z+Math.cos(i)*.3;
   cable(g,walnut,[[0,2.44,z],[.54*x,y-.37,z],[x,y,depth]],.043);
   oval(g,i%2?green:leaf,x,y,depth,.62,.36,.49);
   oval(g,cloth,x-.09,y-.38,depth,.097);
  }
  cable(g,green,Array.from({length:42},(_,i)=>[.187*Math.sin(i*.54)-.09,.61+i*.049,z+.182*Math.cos(i*.54)]),.034);
 }
 if(['sun','moon','globe','mirror','shield','coins'].includes(motif)){
  const globe=motif==='globe',mirror=['mirror','shield'].includes(motif);
  const x=globe||!mirror?0:X,y=globe?.51:mirror?1.41:2.61;
  oval(g,globe?blue:motif==='shield'?brass:white,x,y,-1.36,.64,.64,globe?.64:.062);
  for(const r of [.65,.69,.79])add(g,new T.TorusGeometry(r,.017,7,80),brass,x,y,-1.36);
  if(mirror)drum(g,brass,x,.67,-1.36,.045,.94);
  if(motif==='coins')for(let k=1;k<=51;k++)drum(g,brass,Math.sin(k*37)*1.12,.42+2.09*(k%19)/19,-.79,.045,.022).rotation.x=k;
 }
 if(['wreath','masks'].includes(motif)){
  for(let k=0;k<3;k++){
   const o=add(g,new T.TorusGeometry(1.51+k*.11,.032,7,96,Math.PI*1.2),[brass,green,cloth][k],0,1.23,-1.53);o.rotation.z=-.1*Math.PI;
  }
  for(let i=0;i<=70;i++){
   const a=i*.051-.22;
   oval(g,[rose,white,green,brass,leaf][i%5],1.65*Math.cos(a),1.21+1.65*Math.sin(a),-1.4,.081,.093,.08);
  }
  if(motif==='masks')for(const s of [-1,1]){
   oval(g,marble,s*.22,.52,.98,.18,.24,.1);
   for(const t of [-1,1])oval(g,basalt,s*.22+t*.07,.56,1.07,.041,.021,.015);
  }
 }
 if(['urn','jar','wine','hookah'].includes(motif)){
  const jar=pot(g,-X,.264,.29,.46,cloth);
  if(motif==='urn'){
   const a=actors[0];
   const grip=side=>a.joints['finger3-1.'+side].start.clone().multiplyScalar(a.p.scale).applyQuaternion(a.group.quaternion).add(a.group.position);
   const top=grip('R'),bottom=grip('L');
   top.y-=.034;top.x+=.032;bottom.x+=.074;
   jar.position.copy(top);jar.scale.set(.215,top.distanceTo(bottom)*.5,.215);
   jar.quaternion.setFromUnitVectors(vec(0,1,0),bottom.clone().sub(top).normalize());
   cable(g,material(0x86c7c1,{transparent:true,opacity:.62}),[bottom.toArray(),[bottom.x+.14,bottom.y-.085,bottom.z],[bottom.x+.18,.29,bottom.z+.05]],.017);
  }

  if(motif==='hookah')cable(g,brass,[[-X,1.12,.26],[-.3,.28,1],[.3,.48,.23]],.026);

 }
 if(motif==='fan'){
  const a=actors[0];
  const wrist=a.joints['finger3-1.R'].start.clone().multiplyScalar(a.p.scale).applyQuaternion(a.group.quaternion).add(a.group.position);
  const fan=cluster(g,...wrist.toArray());
  for(let i=-6;i<=6;i++){
   const feather=oval(fan,i%2?brass:green,.168,-.116+i*.019,.029,.17,.032,.009);
   feather.rotation.z=-.67+i*.078;
  }
 }
 if(motif==='light'){
  const a=actors[0];
  const hand=a.joints['finger3-1.R'].start.clone().multiplyScalar(a.p.scale).applyQuaternion(a.group.quaternion).add(a.group.position);
  const light=cluster(g,...hand.toArray());
  drum(light,brass,0,.063,0,.018,.28);
  oval(light,white,0,.282,0,.131,.131,.023);
  add(light,new T.TorusGeometry(.134,.012,8,48),brass,0,.282,0);
 }
 if(['lyre','bow','flute','books'].includes(motif)){
  const y=.36;
  if(motif==='books')for(let i=0;i<4;i++)box(g,i%2?cloth:blue,-X,y+.104*i,.4,.56,.093,.41).rotation.y=i*.51;
  else if(motif==='flute')cable(g,brass,[[-X,.29,.57],[-X+.43,.57,.51],[-X+.84,.83,.41]],.037);
  else if(motif==='bow'){
   cable(g,walnut,[[-X,.29,.83],[-X-.28,1,.83],[-X,1.7,.83]],.03);
   drum(g,brass,-X,1,.83,.006,1.41);
  }else{
   oval(g,walnut,-X,.45,.55,.35,.18,.14);
   cable(g,brass,[[-X-.32,1.36,.55],[-X-.24,.46,.55],[-X+.24,.46,.55],[-X+.32,1.36,.55]],.035);
   box(g,brass,-X,1.16,.55,.69,.036,.042);
   for(let i=-4;i<=4;i++)drum(g,brass,-X+i*.058,.861,.55,.006,.61);
  }
 }
 if(motif==='flag'){
  const a=actors[3],grip=a.joints['finger3-1.R'].start.clone().multiplyScalar(a.p.scale).applyQuaternion(a.group.quaternion).add(a.group.position);
  const flag=cluster(g,...grip.toArray());flag.rotation.z=-.32;
  drum(flag,walnut,0,-.31,0,.026,1.57);
  for(let i=0;i<3;i++)add(flag,surface(24,12,(u,v)=>[-.43*(u+i),.39-.77*v-.23*Math.sin((u+i)*1.2),.19*Math.sin(3*(u+i)+v)]),[blue,white,cloth][i]);
 }
 if(['trident','ship','spear'].includes(motif)){
  const x=X-.35;
  drum(g,brass,x,1.83,-.19,.029,3.22);
  if(motif==='ship'){oval(g,walnut,x,.62,-1.16,1.7,.42,.49);box(g,white,x,2.21,-.19,1.43,1.89,.06)}
  if(motif==='trident')for(const s of [-1,1])cable(g,brass,[[x,2.9,-.19],[x+s*.2,3.06,-.19],[x+s*.2,3.44,-.19]],.021);
 }
 if(motif==='horse')horse(g,0,row.no===70?0:-2.1,row.no===70?1:1.44);

}
export function world(row,packed,skies,renderer){
 const scene=new T.Scene(),bases=unpack(packed),plans=plan(row);
 const span=Math.max(...plans.map(p=>Math.abs(p.at[0])*2));
 const actors=plans.map(p=>actor(bases[p.type],p));
 scene.fog=new T.Fog(0xe8cda9,7,43);
 scene.add(new T.HemisphereLight(0xeceaff,0xca9686,1.19));
 const sun=new T.DirectionalLight(0xffead0,2.35);sun.position.set(-4,7,3);scene.add(sun);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 sun.castShadow=true;
 const cone=Math.max(3,span*.76+1.6);
 sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.017;sun.shadow.bias=-.00032;
 Object.assign(sun.shadow.camera,{left:-cone,right:cone,top:cone,bottom:-cone,near:.3,far:34});
 sun.shadow.camera.updateProjectionMatrix();
 sun.position.multiplyScalar(1.7);
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const rim=new T.DirectionalLight(0xffe5ca,1.38);rim.position.set(2,4,-6);scene.add(rim);
 const seaUpdate=sea(scene,...skies,renderer,true);
 scenery(scene,row,span);
 const stage=cluster(scene),bounds=new T.Box3();
 for(const a of actors){
  const {group,p}=a;finishFigure(a,row.no);
  const lying=['maja','sleep','rest','touch'].includes(p.kind),sit=p.kind==='sit'||p.kind==='seatedHair';

  const floor=row.motif==='shell'?.185+.08*Math.abs(p.at[0]):.26;
  // Bring the ankle line of a reclining sculpture down to the daybed.
  // The whole frame rotates about the pelvis. The rig and its bone lengths stay intact.
  if(lying&&p.kind!=='touch'){
   const feet=['L','R'].map(side=>a.joints['foot.'+side].start.clone().applyQuaternion(group.quaternion));
   const foot=feet[0].y<feet[1].y?feet[0]:feet[1];
   const tilt=Math.atan2(foot.y+.47,Math.abs(foot.x))*Math.sign(foot.x);
   group.rotateOnWorldAxis(vec(0,0,1),-T.MathUtils.clamp(tilt,-.56,.56));
  }
  const lift=lying&&!p.grounded?.275:0;

  if(p.kind==='ride')group.position.y=1.813;
  group.updateMatrixWorld(true);
  const measured=new T.Box3().setFromObject(group.children[0],true);
  if(p.kind!=='ride')group.position.y+=floor+p.at[1]+lift-measured.min.y;
  if(p.grounded&&sit){
   // Support the pelvis, even if the soles or fingertips extend below the grass.
   const vertices=a.rig.geo.attributes.position,rest=a.rig.geo.attributes.rest;
   let lowest=Infinity;
   const pt=vec();
   for(let i=0;i<vertices.count;i++)if(Math.abs(rest.getX(i))<1.7&&Math.abs(rest.getY(i))<1.8)
    lowest=Math.min(lowest,pt.fromBufferAttribute(vertices,i).applyQuaternion(group.quaternion).y*p.scale);
   group.position.y=floor+p.at[1]-lowest+.006;
  }
  const {x,y,z}=group.position;
  const surfaceHeight=floor+p.at[1];
  if(row.no===14&&p.kind==='god'){
   const tip=(actor,side)=>actor.joints['finger2-3.'+side].end.clone().multiplyScalar(actor.p.scale).applyQuaternion(actor.group.quaternion).add(actor.group.position);
   const offset=tip(actors[0],'L').sub(tip(a,'R'));
   group.position.add(offset.add(vec(.061,.021,0)));
  }
  if(row.no===1&&a===actors[1]){
   const fruit=oval(group,cloth,0,0,0,.48);
   const sync=a.sync;
   a.sync=refresh=>{sync(refresh);fruit.position.copy(a.joints['finger3-1.L'].start);fruit.position.y+=.39};
   a.sync(false);
  }
  if((lying||sit)&&!p.grounded){
   const h=lying?.24:Math.max(.14,y-surfaceHeight-.198);
   const seat=cluster(stage,x,surfaceHeight,z);

   seat.quaternion.setFromAxisAngle(vec(0,1,0),p.yaw*Math.PI/180);
   if(p.kind==='touch'){
    oval(seat,stone,.12,.12,0,1.26,.18,.51);
    oval(seat,basalt,-.18,.30,0,.69,.32,.4);
   }else if(lying){
    const linen=[2,5,8,15,32,45,51,52,63].includes(row.no)?white:cloth;
    const pillow=row.no===2?cloth:row.no===51?white:row.no===5?blue:linen;
    const head=a.joints.head.start.clone().applyQuaternion(group.quaternion).multiplyScalar(p.scale);
    const back=y+head.y-surfaceHeight;
    box(seat,row.no===52?marble:row.no===2?green:walnut,0,.077,0,2.46,.15,.9);
    box(seat,linen,0,.188,0,2.44,.096,.89);
    oval(seat,linen,0,.228,0,1.23,.064,.457);
    if(back>.42&&row.no!==52&&!p.grounded){
     const side=Math.sign(head.x);
     const support=oval(seat,pillow,head.x*.85,(back+.04)*.5,head.z*.72-.062,.47,.146,.358);
     support.rotation.z=side*.4;
     if(back>.65)oval(seat,pillow,head.x*.83,.315,head.z*.72,.463,.142,.381);
    }
   }else{
    const cushion=[8,43,49,60].includes(row.no)?white:cloth;
    box(seat,walnut,0,h/2,-.081,.6,h,.52);
    oval(seat,cushion,0,h,-.072,.37,.104,.317);
    if(row.no===8||row.no===43)add(seat,surface(44,14,(u,v)=>[(u-.5)*.74,h+.058-v*h*.92+.021*Math.sin(u*12),-.397-.026*Math.sin(u*42)]),white);
   }
  }
  if(p.at[1]>0&&!['fly','float','god'].includes(p.kind))
   box(stage,stone,x,floor+p.at[1]/2,z,lying?2.52:.89,p.at[1],1);
  group.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
  scene.add(group);group.updateMatrixWorld(true);bounds.expandByObject(group.children[0],true);
 }
 emblem(stage,row,span,actors);merge(stage);stage.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
 const center=bounds.getCenter(vec()),size=bounds.getSize(vec());
 center.z=-.38;
 if(row.no===70)center.y=1.36;
 const frame=[Math.max(3,size.x+1.3),Math.max(size.y+.58,row.no===70?3.5:2.95)];
 const ocean=row.environment==='sea';
 // Only the maritime scenes need the water reflection pass.
 if(!ocean)scene.children.find(o=>o.material?.uniforms?.reflection).visible=false;
 return {scene,actors,center,frame,stage,update:(time,cam)=>{if(ocean)seaUpdate(time,cam)}};
}
