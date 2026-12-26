// Orthographic study coordinates, +X to the viewer's right. Left/right are anatomical.
import {Vector3,Quaternion,Euler,MathUtils} from 'three';
import {poses} from '../birth-of-venus-gpt6.3a/ensemble/poses.js';
import {armature} from '../birth-of-venus-gpt6.3a/ensemble/rig.js';
import {poseDrag} from './humanoit/posing/ik.js';
const rad=Math.PI/180,V=(...args)=>new Vector3(...args);
const bell=(d,r)=>Math.exp(-((d/r)**2));
const smooth=(x,a,b)=>MathUtils.smoothstep(x,a,b);
export const defaults={bow:0,turn:0,tilt:0,reach:0,elbow:0,stance:0,lid:96,gaze:-36,smile:8,brow:0,body:100,flow:100,cheek:0,chin:0,nose:0,hue:0};
export const plane={x:284,y:522,k:50};
export const marks={
 'lowerarm01.R':[139,274],'lowerarm01.L':[404,244],'wrist.R':[220,233],'wrist.L':[308,176],
 'lowerleg01.R':[273,704],'lowerleg01.L':[318,700],'foot.R':[250,882],'foot.L':[280,894],
 'eye.R':[333,244],nose:[342,267],lip:[327,271],chin:[314,289]
};
export function landmarks(j,body){
 const onFace=(x,y,z)=>V(x,y-6.37166667+body.pts.head.a.y,z).applyQuaternion(j.head.q).add(j.head.d);
 const anchors={nose:onFace(0,6.37,1.38),lip:onFace(0,6.05,1.19),chin:onFace(0,5.71,1.1),'eye.R':onFace(-.29,6.61,1.04)};
 return Object.fromEntries(Object.keys(marks).map(key=>{
  const p=anchors[key]||j[key].start;
  return [key,[plane.x+p.x*plane.k,plane.y-p.y*plane.k]];
 }));
}
export function anatomy(base,amount=1,s=defaults){
 const rest=base.rest.slice(),pts={};
 // Preserve the rings of the existing topology, and transform the joint sockets with them.
 function form(v){
  const {x,y,z}=v,u=Math.abs(x);
  const trunk=1-smooth(u,1.43,2.8),face=smooth(y,5.36,5.86);
  const hand=smooth(u,3.87,4.48)*(1-smooth(y,2,3.4));
  const wrist=base.pts[x<0?'wrist.R':'wrist.L'].a;
  const shoulder=smooth(y,2.1,4.36)*(1-smooth(y,4.6,5.4));
  const change=V(
    x*(trunk*(.074*bell(y+.28,1.14)-.028*bell(y-2.15,.68))-.103*shoulder)-.12*smooth(u,2.2,3.3)*Math.sign(x),
    -.49*smooth(y,.1,4.48),
    .11*trunk*bell(y-.4,1.24)*Math.tanh(3*z)
  );
  const elbow=base.pts[x<0?'lowerarm01.R':'lowerarm01.L'].a;
  const forearm=smooth(u,3.06,4.19);
  change.addScaledVector(wrist.clone().sub(elbow),.085*forearm);
  change.addScaledVector(v.clone().sub(wrist),-.188*hand);
  if(face){
   const front=smooth(z,.37,.86);
   change.x+=x*(.055*bell(y-6.27,.39)-.047*bell(y-5.89,.21))*face;
   change.z+=front*(.045*bell(y-6.33,.32)*bell(x,.095)+.028*bell(y-6.21,.22)*bell(u-.34,.29)
    +.033*bell(y-6.04,.14)*bell(x,.21)-.023*bell(y-5.78,.14));
   change.y-=.035*bell(y-5.74,.15);
  }
  v.addScaledVector(change,amount);
  if(face){
   const malar=bell(y-6.24,.225)*bell(u-.36,.29)*smooth(z,.19,.73);
   const jaw=bell(y-5.88,.24)*face;
   v.x+=s.cheek*.00084*malar*x+s.chin*.00126*jaw*x;
   v.z+=s.cheek*.00069*malar+s.nose*.00084*bell(x,.093)*bell(y-6.387,.188)*smooth(z,1.01,1.22);
   v.y-=s.chin*.00068*jaw;
  }
  return v;
 }
 for(let i=0;i<rest.length;i+=3)form(V().fromArray(rest,i)).toArray(rest,i);
 for(const [k,j] of Object.entries(base.pts))pts[k]={a:form(j.a.clone()),b:form(j.b.clone()),parent:j.parent};
 return {...base,rest,pts};
}
export function artwork(s=defaults){
 const p=structuredClone(poses[0]);
 Object.assign(p,{
  hips:[0,8,11],chest:[-4,-4,-3],head:[13+s.bow,64+s.turn,-29+s.tilt],
  R:[[-.83,.052,.96],[.85,.56,-.64],[.81,.08,-.68],-31,25],
  L:[[.9,.47,.724],[-1,.779,-.033],[-.98,.36,-.20],47,41],
  legL:[[.047,-1,.198],[-.29,-1,-.089],[0,8,0]],
  legR:[[.18,-1,.332],[-.10,-1,-.33],[15,-44,-3]]
 });
 return p;
}
// The Humanoit solver accepts the visible three-joint chain. Identity channel
// frames give world-space deltas, relative to the initial MakeHuman pose.
function solveChain(j,side,arm,delta){
 const suffix=side.toLowerCase();
 const names=(arm?['upperarm','lowerarm','hand']:['thigh','calf','foot']).map(k=>k+'_'+suffix);
 const bones=(arm?['upperarm01','lowerarm01','wrist']:['upperleg01','lowerleg01','foot']).map(k=>k+'.'+side);
 const xyz=bones.flatMap(k=>j[k].start.toArray());
 const state={angles:{},translations:{},keepRootHeight:true};
 const ctx={s:state,body:{jointNames:names},model:{joints:xyz,restJoints:xyz,poseEuler:Array(9).fill(0),
   rotations:[0,0,0,1,0,0,0,1,0,0,0,1]}};
 poseDrag(ctx,names[2],V(0,0,1),{fixed:true})(state,delta);
 return Object.fromEntries(names.map((k,i)=>{
  const e=new Euler(...(state.angles[k]||[0,0,0]).map(d=>d*rad),'ZYX');
  const a=new Euler().setFromQuaternion(new Quaternion().setFromEuler(e),'ZXY');
  return [bones[i],[a.x/rad,a.y/rad,a.z/rad]];
 }));
}
export function fit(base,s=defaults){
 const body=anatomy(base,s.body/100,s),p=artwork(s),rig=armature(body,p);
 p.R[0][1]+=s.elbow/70;
 const j=rig.update();
 for(const side of ['R','L']){
  for(const arm of [true,false]){
   const key=(arm?'wrist':'foot')+'.'+side;
   const [x,y]=marks[key];
   const delta=V((x-plane.x)/plane.k,(plane.y-y)/plane.k,j[key].start.z).sub(j[key].start);
   if(arm&&side==='L')delta.y+=s.reach/45;
   if(!arm&&side==='R')delta.x+=s.stance/40;
   Object.assign(rig.edits,solveChain(j,side,arm,delta));
  }
 }
 // Rotate palms edge-on, then close each articulated digit about the lock.
 hands(rig);
 const joints=rig.update();
 return {body,p,rig,joints};
}

function hands(rig){
 const j=rig.update();
 const dir=(s,k)=>j[k+'.'+s].end.clone().sub(j[k+'.'+s].start).normalize();
 const move=(k,q,parent)=>{
  const d=parent.clone().invert().multiply(q).multiply(j[k].delta);
  const v=new Euler().setFromQuaternion(d,'ZXY');
  rig.edits[k]=[v.x/rad,v.y/rad,v.z/rad];
  return q.clone().multiply(j[k].delta);
 };
 for(const s of ['L','R']){
  const left=s==='L',tag='.'+s;
  const palm=j['finger3-1'+tag].start.clone().sub(j['wrist'+tag].start).normalize();
  const line=j['finger5-1'+tag].start.clone().sub(j['finger2-1'+tag].start);
  const fwd=(left?V(-.51,.43,-.8):V(.74,.25,-.79)).normalize();
  const across=(left?V(.26,.30,-.98):V(.28,.86,-.35)).projectOnPlane(fwd).normalize();
  const rot=new Quaternion().setFromUnitVectors(palm,fwd);
  const before=line.applyQuaternion(rot).projectOnPlane(fwd).normalize();
  rot.premultiply(new Quaternion().setFromAxisAngle(fwd,Math.atan2(fwd.dot(before.clone().cross(across)),before.dot(across))));
  const wrist=move('wrist'+tag,rot,j['lowerarm02'+tag].delta);
  for(let d=1;d<=5;d++){
   const u=(d-3)*.095;
   const desired=left?(d===1?[[-.16,.83,-.54],[-.52,.14,-.75],[-.34,-.28,-.84]]:
    [[-.51+u,-.57,-.32],[-.08+u,-.76,.51],[.45,-.32,.78]]):
    (d===1?[[.43,.28,-.64],[.37,.45,-.76],[.62,.38,-.31]]:
    [[.64,.19+u,-.79],[.41,.09+u,-.81],[.05,-.25,-.89]]);
   let parent=wrist;
   for(let m=1;m<=3;m++){
    const key='finger'+d+'-'+m;
    // Preserve the thumb roll inherited from the palm.
    const aim=new Quaternion().setFromUnitVectors(dir(s,key).applyQuaternion(rot),V(...desired[m-1]).normalize()).multiply(rot);
    if(d===1)aim.slerp(rot,left?.23:.44);
    parent=move(key+tag,aim,parent);
   }
  }
 }
}
