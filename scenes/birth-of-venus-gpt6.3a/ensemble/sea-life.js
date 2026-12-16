import * as T from 'three';
import {vec,material,surface,add,cluster,tau,pi} from '../immersion/art.js';
export function dolphin(scene,rider){
 const g=cluster(scene,1.8,0,1.95);
 g.rotation.y=.72;
 const blue=material(0x345561,{roughness:.27,side:T.DoubleSide}),fin=material(0x254652,{roughness:.28,side:T.DoubleSide});
 const pearl=material(0xf8ebc4),dark=material(0x1e2026);
 const spline=new T.CatmullRomCurve3([[0,.01,-1.34],[0,.048,-1],[0,.2,-.53],[0,.22,.11],[0,.18,.46],[0,.087,.59],[0,.068,.8],[0,.058,.88]].map(v=>vec(...v)));
 const width=[.038,.106,.227,.28,.227,.10,.079,.011];
 const profile=(u,t)=>{
  const k=t*7,i=Math.min(Math.floor(k),6),a=u*tau;
  const r=width[i]+(width[i+1]-width[i])*(k-i);
  const c=spline.getPoint(t);
  return [r*Math.cos(a),c.y+r*.96*Math.sin(a),c.z];
 };
 add(g,surface(34,77,profile),blue);
 for(const d of [-1,1]){
  const eye=add(g,new T.SphereGeometry(.027,14,9),dark,d*.222,.201,.424);
  add(g,new T.SphereGeometry(.008,8,7),pearl,d*.24,.215,.44);
  for(const tail of [false,true])add(g,surface(14,19,(u,t)=>{
   const a=tau*u,w=Math.sin(t*pi)**.65;
   return [d*(tail?.46*t:.208+t*.39),(tail?.07:.128)+.038*w*Math.cos(a)+(tail?.085:-.21)*t,
    (tail?-1.209:.219)-.37*t+.158*Math.sin(a)*w];
  }),fin);
 }
 add(g,surface(14,18,(u,t)=>[.048*(1-t)*Math.cos(u*tau),.33+.344*t,-.33-.216*t+.205*(1-t)*Math.sin(u*tau)]),fin);
 const reins=material(0xc39554,{roughness:.43,metalness:.34});
 const straps=['R','L'].map((s,i)=>{
  const path=new T.CatmullRomCurve3([vec(),vec(),vec()]);
  const mesh=add(g,new T.TubeGeometry(path,15,.005,5),reins);
  let prev;
  return ()=>{
   const joint=rider.joints['finger3-1.'+s];
   if(prev===joint)return;
   prev=joint;
   const start=g.worldToLocal(rider.group.localToWorld(joint.start.clone().lerp(joint.end,.57)));
   const end=vec((i?1:-1)*.233,.231,.352);
   const mid=start.clone().lerp(end,.5);mid.y-=.03;mid.x+=i?.064:-.064;
   mesh.geometry.dispose();mesh.geometry=new T.TubeGeometry(new T.CatmullRomCurve3([start,mid,end]),19,.005,6);
  };
 });
 const swim=t=>{g.position.y=.022*Math.sin(t*1.29);straps.forEach(fn=>fn())};
 swim.group=g;return swim;
}
