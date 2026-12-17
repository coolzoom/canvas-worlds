import * as T from 'three';
import {add,cluster,material,surface,vec,tau} from '../scenes/birth-of-venus-gpt6.3a/immersion/art.js';

const sin=Math.sin, cos=Math.cos;
function tube(parent,mat,points,radius){
 const curve=new T.CatmullRomCurve3(points);
 return add(parent,new T.TubeGeometry(curve,28,radius,7),mat);
}

// Static cuts are evaluated in the unposed mesh so shoulders, knees and cuffs
// follow the same skin weights as the body. No costume is assigned by gender.
function stone(p){
 const ivory=material(0xede3cf,{side:T.DoubleSide,roughness:.86});
 const cut=p.cut;
 const upper=['robe','coat','gown','symbol','putto'].includes(cut);
 const lower=['skirt','drape','ruth','wrap','sarong'].includes(cut);
 if(!upper&&!lower)return ivory;
 const child=cut==='putto';
 const hem=child?-1.4:cut==='wrap'||cut==='symbol'?-2.1:-7.61;
 const top=child?2.2:cut==='coat'?5.65:cut==='gown'?5.19:upper?5.22:cut==='skirt'?1.25:.48;
 ivory.onBeforeCompile=shader=>{
  shader.uniforms.dye={value:new T.Color(p.silk)};
  shader.uniforms.flowered={value:p.flowered?1:0};
  shader.uniforms.limits={value:new T.Vector4(hem,top,child?1.06:cut==='coat'?5.06:cut==='gown'?4.45:upper?2.14:1.94,child?0:1)};
  shader.vertexShader='attribute vec3 rest; varying vec3 neutral;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nneutral=rest;');
  shader.fragmentShader='uniform float flowered; uniform vec3 dye; uniform vec4 limits; varying vec3 neutral;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float u=abs(neutral.x),y=neutral.y;
   float edge=limits.y-.12*sin(neutral.x*3.)-.25*limits.w*exp(-u*u*4.);
   float seam=min(edge-y,min(y-limits.x,limits.z-u));
   float wrinkle=.96+.09*sin(14.*neutral.x+.5*y)+.055*sin(9.*neutral.z-y*2.);
   vec2 tile=fract(vec2(atan(neutral.x,neutral.z)*1.7+y*.25,y*1.35))-.5;
   float petal=1.-smoothstep(.105,.21,length(tile)+.035*cos(5.*atan(tile.y,tile.x)));
   vec3 fabric=mix(dye,vec3(.41,.075,.06),flowered*petal);
   diffuseColor.rgb=mix(diffuseColor.rgb,fabric*wrinkle,smoothstep(-.02,.02,seam));
  `);
 };
 return ivory;
}

function foliage(root){
 const m=material(0x586339,{side:T.DoubleSide});
 for(const s of [-1,0,1]){
  const leaf=add(root,surface(10,14,(u,v)=>{
   const x=(u-.5)*Math.pow(sin(Math.PI*v),.58)*(.94+.052*cos(42*v));
   return [x+s*.62*v,-v*(s===0?1.31:.83),.31*sin(Math.PI*v)-.29*x*x];
  }),m,0,-.34,1.04);
  leaf.rotation.y=s*.28;
 }
 tube(root,m,[vec(0,-.42,1.03),vec(.55,-.19,1.05),vec(1.58,.32,.19)],.033);
}

// Build the folds between the actual hips, knees and ankles. A seated wrap
// bends over the lap, rather than passing vertically through the seat.
function folds(a,m){
 const {group,p}=a,short=p.cut==='wrap',n=60,rows=20;
 const geometry=surface(n,rows,(u,v)=>[u,v,0]);
 const mesh=add(group,geometry,m);
 mesh.name='衣褶';
 const across=(j,key)=>['R','L'].map(s=>j[key+'.'+s].start.clone());
 return ()=>{
  const j=a.joints,hips=across(j,'upperleg01'),knees=across(j,'lowerleg01'),feet=across(j,'foot');
  const center=pair=>pair[0].clone().lerp(pair[1],.5);
  const waist=center(hips).add(vec(0,p.cut==='skirt'?1.26:.74,0).applyQuaternion(j.spine05.q));
  const thigh=center(hips),knee=center(knees),foot=center(feet);
  const path=new T.CatmullRomCurve3([waist,thigh,thigh.clone().lerp(knee,.5),knee,knee.clone().lerp(foot,.5),foot]);
  const pos=geometry.attributes.position;
  for(let b=0;b<=rows;b++){
   const v=b/rows,t=v*(short?.51:.974);
   const centerPoint=path.getPoint(t);
   const delta=path.getTangent(t);
   const spread=hips[1].clone().sub(hips[0]).lerp(knees[1].clone().sub(knees[0]),Math.min(1,t*1.8)).lerp(feet[1].clone().sub(feet[0]),Math.max(0,t*2-1));
   const right=spread.clone().projectOnPlane(delta).normalize();
   const front=delta.clone().cross(right).normalize();
   const radius=Math.max(1.49+.5*Math.min(v*4,1),spread.length()/2+.87)+v*.32;
   for(let k=0;k<=n;k++){
    const u=k*tau/n,pleat=(.058+.086*v)*sin(14*u+v)+.037*sin(7*u-v);
    const point=centerPoint.clone().addScaledVector(right,(radius+pleat)*sin(u))
      .addScaledVector(front,(1.03+.31*v+pleat)*cos(u))
      .addScaledVector(delta,.14*v*sin(4*u));
    pos.setXYZ(b*(n+1)+k,point.x,point.y,point.z);
   }
  }
  pos.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
 };
}

export function finishFigure(a,n){
 const {group,p}=a;
 p.flowered=n===10&&p.cut==='gown';
 const body=group.children.find(x=>x.geometry===a.rig.geo);
 body.material.dispose();body.material=stone(p);
 const fabric=material(p.silk,{side:T.DoubleSide,roughness:.87});
 const updates=[];
 function attach(joint){
  const part=cluster(group);
  updates.push(()=>{part.position.copy(a.joints[joint].start);part.quaternion.copy(a.joints[joint].q)});
  return part;
 }
 if(p.cut==='leaf')foliage(attach('spine05'));
 if(['turban','ruth','sarong'].includes(p.cut)){
  const head=attach('head'),linen=material(p.cut==='ruth'?0xe7d7b7:p.cut==='sarong'?0xc07731:p.silk);
  for(let i=0;i<6;i++){
   const o=add(head,new T.TorusGeometry(.86-i*.037,.168,12,50),linen,0,1.01+i*.119,-.24);
   o.rotation.set(1.29+.07*sin(i),i*.05,.15*cos(i));o.scale.set(1,1.18,1);
  }
  const cap=add(head,new T.SphereGeometry(1,24,14),linen,0,1.32,-.29);
  cap.scale.set(.87,.55,1.03);
 }
 if(['drape','ruth','skirt','gown','robe','wrap','sarong'].includes(p.cut))updates.push(folds(a,fabric));
 if(['cape','veil','ruth','drape'].includes(p.cut)){
  const veil=p.cut==='veil',shawl=['ruth','drape'].includes(p.cut);
  const root=attach(veil?'head':'spine01');
  const mat=shawl?material(p.cut==='ruth'?0xf1ead7:0x8eadaf,{side:T.DoubleSide}):fabric;
  add(root,surface(64,32,(u,v)=>{
   const angle=(u-.5)*(veil?4.22:3.66),wave=.09*cos(37*u+4*v);
   if(shawl)return [(u-.5)*3.45,-v*1.31-3.43*u+1.07,1.38+.29*sin(u*3.14)+wave];
   return [(veil?1.17:1.89)*sin(angle)*(1+v*.49)+wave,(veil?1.51:.91)-v*(veil?8.3:6.58)+.22*sin(u*8),-1.25*cos(angle)-1.42*v+wave];
  }),mat);
 }
 if(p.cut==='coat'){
  const chest=attach('spine01');
  const shirt=material(0xe3ddcc,{side:T.DoubleSide});
  add(chest,surface(20,12,(u,v)=>[(u-.5)*(1.16-.95*v),1.13-v*2.28,.79+.36*v+.14*sin(v*3.14)]),shirt);
  for(const side of ['L','R']){
   const shoe=add(attach('foot.'+side),new T.SphereGeometry(1,16,12),fabric,0,-.45,.55);
   shoe.scale.set(.47,.43,1.21);
  }
 }
 if(p.hat){
  const head=attach('head');
  add(head,new T.CylinderGeometry(1.38,1.38,.085,32),fabric,0,1.21,-.22);
  add(head,new T.CylinderGeometry(.84,.94,.96,32),fabric,0,1.64,-.22);
 }
 if(n===10&&p.cut==='gown'){
  const rose=material(0xb14a45,{side:T.DoubleSide});
  const mantle=add(group,surface(48,40,(u,v)=>[u,v,0]),rose);
  updates.push(()=>{
   const top=a.joints['finger3-1.L'].start,low=a.joints['finger3-1.R'].start;
   const pos=mantle.geometry.attributes.position;
   for(let j=0;j<=40;j++)for(let i=0;i<=48;i++){
    const u=i/48,v=j/40,pt=top.clone().lerp(low,v);
    pos.setXYZ(j*49+i,pt.x-2.5*u+sin(v*5)*u,pt.y-v*u*6-.7*u,pt.z-3.5*u+.32*sin(28*u+v*7));
   }
   pos.needsUpdate=true;mantle.geometry.computeVertexNormals();mantle.geometry.computeBoundingSphere();
  });
 }
 // Hair crosses the torso in the Botticelli and Collier compositions.
 if((n===10&&p.kind==='fold')||n===70){
  const hair=material(p.hair);
  const root=attach('spine01');
  for(let i=0;i<22;i++){
   const x=.08*(i%6),z=.055*(i%4);
   tube(root,hair,[vec(.55+x,3.25,z),vec(1+x,2.1,.54+z),vec(.94+x,1,1.24+z),
    vec(.97+x,-.12,1.68+z),vec(.59+x,-2.34,1.39+z),vec(.04+x,-3.48,1.48+z),
    vec(-.18+x,-5.25+.44*sin(i),1.32+z)],.082);
  }
 }
 if(updates.length){
  const sync=a.sync;
  a.sync=refresh=>{sync(refresh);updates.forEach(update=>update())};
  a.sync(false);
 }
}
