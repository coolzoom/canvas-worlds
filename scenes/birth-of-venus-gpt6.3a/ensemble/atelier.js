import * as T from 'three';
import {vec,material,add,cluster,rand,merge,pi,tau,surface} from '../immersion/art.js';
import {armature} from './rig.js';
import {poses} from './poses.js';
const S=Math.sin,C=Math.cos;
const gold=material(0xd89a47,{roughness:.36,metalness:.27});
const enamel=material(0xffefd2,{roughness:.31}),iris=material(0x564744),onyx=material(0x201c1a);
const leaf=material(0x70703d),bloom=material(0xe4c38d);
function bead(g,m,at,dims,n=10){
 const o=add(g,new T.SphereGeometry(1,n,Math.max(6,Math.floor(n*.7))),m,...at);
 o.scale.set(...dims);return o;
}
function strand(group,points,w,mat,n=24,r=7){
 const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)));
 const g=new T.TubeGeometry(path,n,1,r,false),p=g.attributes.position,q=vec();
 for(let i=0;i<=n;i++){
  const center=path.getPointAt(i/n),width=typeof w==='number'?w:w(i/n);
  for(let j=0;j<=r;j++){
   const k=i*(r+1)+j;
   q.fromBufferAttribute(p,k).sub(center).multiplyScalar(width).add(center);
   p.setXYZ(k,q.x,q.y,q.z);
  }
 }
 g.computeVertexNormals();
 return add(group,g,mat);
}
const rgb=x=>new T.Color(x).convertLinearToSRGB();
function stone(p,base){
 const eye=base.pts['eye.L'].a,mouth=base.pts.oris01.b;
 const skin=p.star?0xffe7d0:p.type==='M'?0xba8765:p.type==='A'?0xf5cba7:0xf3cbb1;
 return new T.ShaderMaterial({
  uniforms:{skin:{value:rgb(skin)},eye:{value:eye},mouth:{value:mouth},
    silk:{value:rgb(p.silk||0x619c99)},kind:{value:p.type==='A'?2:p.type==='M'?1:0}},
  vertexShader:`
    varying vec3 P,N,R;
    attribute vec3 rest;attribute float visibility;varying float ao;
    void main(){
     P=(modelMatrix*vec4(position,1.)).xyz;
     N=mat3(modelMatrix)*normal;R=rest;ao=visibility;
     gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
  fragmentShader:`
   varying vec3 P,N,R;
   varying float ao; uniform vec3 skin,eye,mouth,silk;
   uniform float kind;
   float blur(vec3 p,vec3 r){p/=r;return exp(-dot(p,p));}
   void main(){
    if(P.y<-.105)discard;
    vec3 n=normalize(N),v=normalize(cameraPosition-P);
    vec3 l=normalize(vec3(-.72,.88,.53)),b=normalize(vec3(-.44,.45,-.81));
    float form=dot(l,n)*.5+.5,edge=pow(max(0.,1.-max(0.,dot(n,v))),3.);
    vec3 stone=skin;
    vec3 a=vec3(abs(R.x),R.yz);
    float s=kind==2.?.72:1.;
    vec3 f=(a-eye)/s,lip=(a-mouth)/s;
    float lids=blur(f-vec3(0.,.015,.15),vec3(.21,.115,.12));
    float blush=blur(f-vec3(.085,-.205,.11),vec3(.27,.2,.16));
    float lips=blur(lip-vec3(.0,.018,.018),vec3(.202,.068,.103));
    stone=mix(stone,vec3(.64,.30,.23),lips*.82+blush*.19);
    stone*=1.-.41*lids-.15*blur(f-vec3(0.,.086,.1),vec3(.25,.13,.17));
    float forehead=1.-smoothstep(.69,.94,(R.y-eye.y)/s);
    stone*=.92+.08*forehead;
    if(kind==2.){
      // A pleated tunic wraps the torso, with continuous coverage including seated poses.
      float shoulder=2.16-.37*abs(R.x);
      float fabric=step(-.96,R.y)*step(R.y,shoulder)*step(abs(R.x),.96+.28*(1.-smoothstep(-.9,.45,R.y)));
      float pleats=sin(atan(R.x,R.z)*19.+R.y*.9);
      vec3 cloth=silk*(.945+.055*pleats);
      if(abs(R.y-.52)<.06 || abs(R.y-shoulder)<.04 || abs(R.y+.93)<.03)cloth=vec3(.87,.64,.34);
      stone=mix(stone,cloth,fabric);
    }else if(kind==1. && abs(R.x)<2.05 && R.y<.15+.09*R.x){
      stone=mix(vec3(.18,.32,.34),vec3(.24,.45,.46),.5+.5*sin(6.*R.x+14.*R.y));
    }
    vec3 lit=stone*mix(vec3(.49,.446,.502),vec3(1.05,1.015,.963),smoothstep(-.13,1.03,form));
    lit+=vec3(.14,.125,.082)*max(dot(n,b),0.)+vec3(.013,.052,.068)*max(-n.y,0.);
    lit+=vec3(1.,.79,.52)*edge*(.09+.33*max(dot(n,b),0.));
    lit+=vec3(.066,.055,.04)*pow(max(0.,dot(n,normalize(l+v))),18.);
    lit*=mix(vec3(.57,.451,.387),vec3(1.),smoothstep(-.13,1.08,ao));
    lit*=.65+.35*smoothstep(-.05,.34,P.y);
    lit=mix(lit,vec3(.94,.797,.705),1.-exp(-.00069*dot(cameraPosition-P,cameraPosition-P)));
    gl_FragColor=vec4(lit,1.);
   }`
 });
}
function features(p,base){
 const g=new T.Group(),angel=p.type==='A',man=p.type==='M';
 const hair=new T.Color(p.hair),mats=[.51,.68,.85,1,1.18].map(x=>material(hair.clone().multiplyScalar(x),{roughness:.56}));
 const center=base.pts.head.a;
 const eye=base.pts['eye.L'].a.clone().sub(center);
 const radius=angel?.142:man?.169:.16;
 for(const d of [-1,1]){
  const cx=d*eye.x,cy=eye.y,cz=eye.z;
  bead(g,p.star?material(0xdcb198):enamel,[cx,cy,cz],[radius,radius,radius],18);
  if(!p.star){
  const x=cx+radius*(p.star?.14:-.04),y=cy-radius*(p.star?.27:.087);
  bead(g,iris,[x,y,cz+radius*.925],[radius*.424,radius*.438,radius*.106],16);
  bead(g,onyx,[x,y,cz+radius*.99],[radius*.216,radius*.234,radius*.073],12);
  bead(g,enamel,[x-.02,y+.019,cz+radius*1.04],[.011,.011,.007],7);
  }else{
   const arc=Array.from({length:14},(_,i)=>{
    const u=i/13,x=(u-.5)*.298;
    return [cx+d*x,cy-.024-.016*S(u*pi)+.013*u,cz+Math.sqrt(Math.max(.004,radius*radius-x*x))+.003];
   });
   strand(g,arc,t=>.005+.012*S(t*pi),mats[0],14,6);
  }
  const brow=[];
  for(let i=0;i<=9;i++){
   const t=i/9;
   const bx=(angel?.094:.106)+(angel?.269:.404)*t;
   const by=cy+(angel?.13:man?.151:.178)+(angel?.037:.062)*S(t*pi)-.051*t*t;
   let bz=-9;
   const a=base.rest;
   for(let j=0;j<a.length;j+=3){
    const dist=Math.hypot(a[j]-bx,a[j+1]-center.y-by);
    if(dist<.115)bz=Math.max(bz,a[j+2]-center.z-.30*dist);
   }
   brow.push([d*bx,by,bz+.024]);
  }
  strand(g,brow,t=>.004+(man?.047:angel?.018:.025)*S(pi*t)**.54,mats[1],16);
 }
 // Hairline follows the forehead, exposing both cheeks, ears and jaw in profile.
 const scalp=cluster(g);
 scalp.scale.set(angel?.78:man?1.06:1,angel?.79:man?1.1:1,angel?.76:man?1.08:1);
 const cap=(u,v,r=1)=>{
  const a=u*tau,z=C(a);
  const phi=(1.845-.694*z-.138*z*z+.031*S(a*7))*v;
  return [.803*S(a)*S(phi)*r,.376+1.109*C(phi)*r,.037+1.027*z*S(phi)*r];
 };
 add(scalp,surface(56,22,cap),mats[0]).material.side=T.DoubleSide;
 if(man||angel){
  for(let i=0;i<101;i++){
   const t=i/101,u=(i*.618033)%1;
   const pos=cap(u,Math.sqrt(t)*.96,.965);
   const r=.118+rand()*.115;
   const curl=bead(scalp,mats[i%5],pos,[r*1.10,r*1.18,r*.96],9);
   curl.rotation.z=rand()*pi;
   const o=curl.geometry.attributes.position;
   for(let k=0;k<o.count;k++){
    const scale=.99+.066*S(o.getX(k)*6.5+o.getY(k)*9)+.041*C(o.getZ(k)*10.7);
    o.setXYZ(k,o.getX(k)*scale,o.getY(k)*scale,o.getZ(k)*scale);
   }
   curl.geometry.computeVertexNormals();
  }
 }else{
  for(const d of [-1,1])for(let i=0;i<26;i++){
   const t=i/26,pts=[];
   for(let j=0;j<=10;j++){
    const u=j/10,a=d*(.024+u*.44+.029*S(u*pi*2))+.017;
    const v=(.985-t*.92)*(1-.66*u)+.68*u;
    pts.push(cap(a,v,1.019+.019*S(u*9+i*.6)));
   }
   strand(scalp,pts,t=>.014+.066*S(t*pi)**.54,mats[i%5],20);
  }
 }
 if(p.star||p.long||p.wreath||p.bun){
  bead(scalp,mats[1],[0,.32,-.86],[.69,.67,.56],22);
  for(let i=0;i<30;i++){
   const r=rand(),z=rand()*tau;
   bead(scalp,mats[i%5],[.57*C(z)*r,.32+.65*S(z)*r,-1.16+.13*r],[.18,.19,.23],10);
  }
 }
 if(p.beard){
  for(let i=0;i<44;i++){
   const t=i/43*2-1;
   bead(g,mats[i%4],[t*.54,-.74+.34*t*t+rand()*.16,.92-.39*t*t],[.14,.28-rand()*.08,.14],9);
  }
 }
 if(p.wreath||p.star){
  const ring=Array.from({length:48},(_,i)=>cap(i/47,.805,1.13));
  strand(scalp,ring,p.star?.021:.045,gold,48);
  for(let i=0;i<36;i++){
   const pt=cap(i/36,.805,1.148);
   if(p.star)bead(scalp,i%3?gold:enamel,pt,[.037,.038,.038],7);
   else {
    const l=bead(scalp,leaf,pt,[.086,.227,.046],9);
    l.rotation.set(0,i/36*tau,i%2?.83:-.83,'YXZ');
    if(i%3===0)bead(scalp,bloom,pt.map(v=>v*1.068),[.095,.102,.094],8);
   }
  }
 }
 merge(g);
 return g;
}
function tresses(parent,p,j){
 const g=cluster(parent);
 const mats=[.48,.61,.8,1,1.14].map(f=>material(new T.Color(p.hair).multiplyScalar(f),{roughness:.49}));
 const init=j.head.start.clone().add(vec(0,.35,-.96).applyQuaternion(j.head.q));
 const target=j.spine01.start.clone().add(vec(p.star?-.42:0,.51,-1.03).applyQuaternion(j.spine01.q));
 const sway=p.star?-1.64:p.long?-1.75:.66;
 for(let i=0;i<(p.star?88:34);i++){
  const s=i*3.883,r=Math.sqrt((i+.5)/(p.star?88:34)),a=r*S(s),b=r*C(s),length=2.73+rand()*3.25;
  const ps=[];
  for(let l=0;l<=6;l++){
   const t=l/6,o=init.clone().lerp(target,t);
   ps.push([o.x+(.46+t*.96)*a-(p.star?.71:.21)*S(pi*t),o.y+.4*b*(1-t),o.z+.31*b-.63*S(pi*t)-.19*t]);
  }
  for(let l=1;l<15;l++){
   const t=l/14;
   ps.push([target.x+a*1.42+Math.sin(2.38*t)*sway+.153*S(s+13*t)+.24*S(s*.19+6*t),target.y-length*t,target.z+.31*b-.19-.54*t+.148*S(s+17*t)]);
  }
  const w=.051+rand()*.155;
  strand(g,ps,t=>.007+w*(1-t**4)*(.85+.15*S(t*24+s)),mats[i%5],p.star?46:28);
 }
 merge(g);
 const rest=g.children.map(o=>o.geometry.attributes.position.array.slice());
 g.userData.bend=joints=>{
  // A soft transition from the head to the spine keeps long hair rooted when editing.
  const transform=k=>{
   const q=joints[k].q.clone().multiply(j[k].q.clone().invert());
   const d=joints[k].start.clone().sub(j[k].start.clone().applyQuaternion(q));
   return [q,d];
  };
  const [a,b]=transform('head'),[c,d]=transform('spine01'),v=vec(),u=vec();
  g.children.forEach((o,i)=>{
   const pos=o.geometry.attributes.position;
   for(let k=0;k<pos.count;k++){
    v.fromArray(rest[i],k*3);
    const t=T.MathUtils.smoothstep(v.y,target.y,init.y);
    u.copy(v).applyQuaternion(a).add(b);
    v.applyQuaternion(c).add(d).lerp(u,t);
    pos.setXYZ(k,v.x,v.y,v.z);
   }
   pos.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere();
  });
 };
 return g;
}
function wings(g){
 const down=material(0xf8e8d0,{side:T.DoubleSide});
 const cord=material(0xe2c293,{side:T.DoubleSide});
 for(const d of [-1,1]){
  for(let i=0;i<13;i++){
   const t=i/12;
   const feather=(u,v)=>{
    const a=pi*u*2,w=.15*(S(pi*v)**.57);
    return [d*(.29+(.98-t*.62)*v+.32*S(pi*v)+w*C(a)),1.71+v*(1.9-t*1.91)+w*C(a)*.47-.22*v*v,
       -.38-v*(1.68-.71*t)+w*S(a)*.43+.075*S(4*v)];
   };
   add(g,surface(7,10,feather),i%4?down:cord);
  }
  for(let i=0;i<10;i++){
   const t=i/9;
   const o=bead(g,down,[d*(.4+.52*t),1.81+t*.65,-.48-.55*t],[.18,.36,.19],8);
   o.rotation.set(-.77,0,-.55*d);
  }
 }
 merge(g);
}
function garment(g,p){
 const cloth=material(p.silk||0x407f7f,{side:T.DoubleSide});
 const size=p.type==='A'?1:2.16;
 const hem=(u,v)=>{
  const a=u*tau,fold=.056*S(a*14+v*1.78)+.039*S(a*9+v*1.4);
  const r=(p.type==='A'?.73:.85)+v*.40+fold*((p.type==='M'?.13:.43)+.65*v);
  return [size*r*S(a),size*((p.type==='A'?.56:.35)-v*1.30+.08*C(a+1)+.09*S(a*5)*v),size*(r*.815*C(a)+(p.type==='M'?.076:-.06)+.062*v)];
 };
 add(g,surface(80,10,hem),cloth);
 for(const end of [.02,.96])strand(g,Array.from({length:91},(_,i)=>hem(i/90,end)),.031*size,gold,100,5);
 merge(g);
}
function trumpet(g,j,base,p){
 const at=(k,t)=>j[k].start.clone().lerp(j[k].end,t);
 const mouth=at('oris01',.86),hand=at('finger3-1.R',.32);
 const axis=hand.clone().sub(mouth),len=axis.length()+.67;
 const shell=cluster(g,...mouth.toArray());
 shell.quaternion.setFromUnitVectors(vec(0,1,0),axis.normalize());
 const shape=(u,t)=>{
  const a=u*tau,whorl=t*5.45+u,spine=Math.pow(Math.max(0,S(a*9+t*8)),8);
  const r=(.091+.72*t**1.06)*(.91+.14*S(whorl*tau)+.15*spine+.24*t**6);
  return [r*C(a),len*t+t**6*(.37*C(a)+.21*S(a*4)),r*S(a)];
 };
 const ivory=material(0xe3b48a,{side:T.DoubleSide}),rose=material(0xbd735c,{side:T.DoubleSide});
 add(shell,surface(72,66,shape),ivory);
 add(shell,surface(72,24,(u,t)=>{const [x,y,z]=shape(u,.54+t*.46);return [x*t*.97,y,z*t*.97]}),rose);
 strand(shell,Array.from({length:73},(_,i)=>shape(i/72,1)),.047,gold,96);
 for(let j=0;j<5;j++)strand(shell,Array.from({length:61},(_,i)=>shape(1-i/60,(j+.28+i/60)/5.45)),.021,gold,72);
}
export function actor(base,p){
 const group=new T.Group(),rig=armature(base,p),j=rig.update();
 group.name=p.name;group.position.set(...p.at);
 group.quaternion.setFromEuler(new T.Euler((p.lean?.[0]||0)*pi/180,p.yaw*pi/180,(p.lean?.[2]||0)*pi/180,'YZX'));
 group.scale.setScalar(p.scale);
 const body=add(group,rig.geo,stone(p,base));body.name=p.name+' · 骨骼蒙皮';
 const head=features(p,base);group.add(head);
 let feathers,fabric,hair,shell;
 if(p.type==='A'){feathers=cluster(group);wings(feathers)}
 if(p.type!=='V'){fabric=cluster(group);garment(fabric,p)}
 if(p.star||p.long||p.wreath)hair=tresses(group,p,j);
 if(p.horn)shell=cluster(group);
 const guide=cluster(group);
 const guideNodes=new T.MeshBasicMaterial({color:0xffe399,depthTest:false,depthWrite:false});
 const guideLinks=new T.MeshBasicMaterial({color:0x155a56,depthTest:false,depthWrite:false});
 const jewels=[];
 if(p.type!=='A'){
  for(const s of ['L','R']){
   const o=cluster(group),k='lowerarm02.'+s;
   const r=p.type==='M'?.341:.273;
   for(const dy of [-.045,.045])add(o,new T.TorusGeometry(r,.024,7,30),gold,0,dy,0).rotation.x=pi/2;
   jewels.push({o,k});
  }
 }
 const guides=['spine05','spine04','spine03','spine02','spine01','neck01','neck02','neck03','head',
  ...['.L','.R'].flatMap(s=>['pelvis','upperleg01','upperleg02','lowerleg01','lowerleg02','foot','clavicle','shoulder01','upperarm01','upperarm02','lowerarm01','lowerarm02','wrist','metacarpal2','finger3-1','finger3-2','finger3-3'].map(k=>k+s))];
 let joints=j;
 const attach=(o,k)=>{if(o){o.position.copy(joints[k].start);o.quaternion.copy(joints[k].q)}};
 function sync(refresh=false){
  if(refresh)joints=rig.update();
  if(p.star)group.position.y=.158-p.scale*rig.geo.boundingBox.min.y;
  attach(head,'head');attach(fabric,'spine05');attach(feathers,'spine01');
  if(feathers)feathers.position.set(0,0,0).copy(joints.spine01.d);
  if(hair&&refresh)hair.userData.bend(joints);
  if(shell){
   shell.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material!==gold)o.material.dispose()}});
   shell.clear();trumpet(shell,joints,base,p);
  }
  for(const {o,k} of jewels){
   const {start,end}=joints[k];
   o.position.copy(start).lerp(end,.81);
   o.quaternion.setFromUnitVectors(vec(0,1,0),end.clone().sub(start).normalize());
  }
  if(guide.visible){
   guide.children.forEach(o=>o.geometry.dispose());guide.clear();
   const bones=guideNodes,line=guideLinks;
   for(const k of guides){
    const {start,end}=joints[k],r=p.type==='A'?.04:.076;
    bead(guide,bones,start.toArray(),[r,r,r],8);
    const v=end.clone().sub(start),mid=start.clone().lerp(end,.5);
    add(guide,new T.CylinderGeometry(r*.37,r*.52,v.length(),6),line,...mid.toArray()).quaternion.setFromUnitVectors(vec(0,1,0),v.normalize());
   }
   merge(guide);guide.children.forEach((g,i)=>g.renderOrder=502-i);
  }
 }
 guide.visible=false;sync();
 return {p,group,guide,sync,rig,center:group.position.clone(),get joints(){return joints}};
}
export function cast(scene,shell,bases){
 const actors=poses.map(p=>actor(bases[p.type],p));
 actors.forEach(({p,group})=>(p.star?shell:scene).add(group));
 const update=t=>actors.forEach(({p,group,center},i)=>{
  if(p.star)return;
  group.position.y=center.y+(p.sky?.055*S(.78*t+i*1.7):i===7||i===8?.022*S(t*1.29):.023*S(t*1.29+i));
 });
 return {actors,update};
}
