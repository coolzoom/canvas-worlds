import * as T from 'three';
import {add,cluster,rand,surface,vec,merge,material,pi,tau} from './art.js';

const ivory=material(0xf3ddbf),sand=material(0xe4c49d),shade=material(0xb78a60),gold=material(0xe3aa50,{metalness:.44,roughness:.36});
const red=material(0xb3442f,{side:T.DoubleSide}),royal=material(0x235666),brown=material(0x58332a),black=material(0x291e1a);
const box=(g,m,x,y,z,w,h,d)=>add(g,new T.BoxGeometry(w,h,d),m,x,y,z);
const cylinder=(g,m,x,y,z,r,h,b=r,n=32)=>add(g,new T.CylinderGeometry(r,b,h,n),m,x,y,z);
const ball=(g,m,x,y,z,a,b=a,c=a,sub=12)=>{const s=add(g,new T.SphereGeometry(1,sub,Math.max(6,sub/2)),m,x,y,z);s.scale.set(a,b,c);return s};
function line(g,mat,start,end,r){
  const a=vec(...start),b=vec(...end),mid=a.clone().lerp(b,.5);
  const c=cylinder(g,mat,...mid.toArray(),r,a.distanceTo(b),r,7);
  c.quaternion.setFromUnitVectors(vec(0,1,0),b.sub(a).normalize());
  return c;
}
function curve(g,mat,pts,r){
  add(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>vec(...p))),Math.max(12,pts.length*3),r,6),mat);
}
function pillar(g,x,y,z,h,broken=false){
  const a=cluster(g,x,y,z);
  box(a,sand,0,.1,0,.99,.2,.99);
  for(const [w,t] of [[.476,.22],[.424,.283],[.389,.36],[.392,.426]])cylinder(a,ivory,0,t,0,w,.068);
  const bottom=.44,top=h-(broken?.0:.54);
  const geo=surface(96,4,(u,v)=>{
    const a=u*tau;
    const r=(.352-.064*v+.017*Math.sin(pi*v))*(.977+.027*Math.cos(a*24));
    return [r*Math.cos(a),bottom+(top-bottom)*v+(broken?(.15*Math.sin(a*2)+.052*Math.sin(13*a))*v**6:0),-r*Math.sin(a)];
  });
  add(a,geo,ivory);
  if(!broken){
    for(let i=0;i<4;i++)cylinder(a,i===2?gold:sand,0,h-.51+i*.086,0,.32+i*.046,.095);
    box(a,ivory,0,h-.09,0,1,.18,1);
  }else cylinder(a,sand,0,h-.05,0,.28,.05);
}
const rocks=[0x9b8272,0x948584,0x977762,0xba9d85,0xaba39c,0x646263].map(v=>material(v));
const veg=[0x495436,0x54673d,0x243836,0x375146].map(v=>material(v));
function pigment(mat,kind){
  mat.customProgramCacheKey=()=>kind;
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 block;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nblock=position;');
    shader.fragmentShader=`
      varying vec3 block;
      float grain(vec2 a){
        vec3 p=fract(a.xyx*vec3(.1231,.117,.141));
        p+=dot(p,p.yzx+22.9);
        return fract((p.x+p.z)*p.y);
      }
      float fleck(vec2 q){
        vec2 i=floor(q),p=fract(q);
        p=p*p*(3.-2.*p);
        return mix(mix(grain(i),grain(i+vec2(1.,0.)),p.x),
                   mix(grain(i+vec2(0.,1.)),grain(i+1.),p.x),p.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 xy=block.xy+block.z*vec2(.63,-.43);
      float h=fleck(xy*1.12),f=fleck(xy*6.6+h*2.),s=fleck(xy*29.+f);
      float g=grain(floor(xy*110.));
      ${kind==='plant'?`
        diffuseColor.rgb*=.33+(.64*h+.88*f+.39*s+g*.16);
        diffuseColor.rgb+=vec3(.155,.133,.029)*pow(f*s,2.1);
      `:kind==='rock'?`
        diffuseColor.rgb*=.45+.53*h+.26*f+.16*s+.14*g;
        diffuseColor.rgb+=.06*smoothstep(.86,.95,f);
      `:`
        float vein=sin(h*8.6+f*.42+s*.21+xy.y*2.);
        diffuseColor.rgb*=.84+.10*h+.073*f+.05*s+.09*g-.12*smoothstep(.962,1.,vein);
        diffuseColor.rgb*=.84+.16*smoothstep(.5,1.3,block.y);
      `}
    `);
  };
}
veg.forEach(m=>pigment(m,'plant'));rocks.forEach(m=>pigment(m,'rock'));
[ivory,sand,shade].forEach(m=>pigment(m,'marble'));
function stone(g,x,y,z,r,h){
 const shape=new T.IcosahedronGeometry(1,2);
 const pos=shape.attributes.position;
 for(let k=0;k<pos.count;k++){
  const a=pos.getX(k),b=pos.getY(k),c=pos.getZ(k),f=.97+.1*Math.sin(a*21+b*14+c*9);
  pos.setXYZ(k,a*f,Math.min(.8,b*f),c*f);
 }
 const obj=add(g,shape,rocks[Math.floor(rand()*rocks.length)],x,y,z);
 obj.rotation.y=rand()*6.28;obj.scale.set(r,h,r*(.6+.5*rand()));
}
function cypress(g,x,y,z,h){
 cylinder(g,brown,x,y+h*.32,z,.023*h,.64*h,.033*h,8);
 for(let i=0;i<3;i++){
  const m=add(g,new T.IcosahedronGeometry(1,1),veg[Math.floor(rand()*veg.length)],x+(rand()-.5)*.09*h,y+h*(.37+.156*i),z);
  m.scale.set(h*(.091-.018*i),h*(.27+i*.019),h*.075);
  m.rotation.y=rand()*6;
  for(let t=0;t<8;t++){
    const n=add(g,new T.IcosahedronGeometry(1,0),veg[Math.floor(rand()*veg.length)],x+Math.sin(t*2.4)*h*.055,m.position.y+(rand()-.5)*.35*h,z+Math.cos(t*2.4)*h*.055);
    n.rotation.y=rand()*6;n.scale.set(h*.039,h*(.11+rand()*.075),h*.043);
  }
 }
}
function island(scene){
 const g=cluster(scene,20,0,-31);g.rotation.y=-.88;
 const h=5.1;
 cylinder(g,rocks[1],0,1.35,0,6.7,4.7,10,14);
 for(let i=0;i<126;i++){
   const a=rand()*tau,r=5+rand()*6,u=Math.max(0,10.7-r);
   stone(g,Math.cos(a)*r,-.56,Math.sin(a)*r,1.2+rand()*2.2,u*.75+rand()*1.7);
 }
 for(let i=0;i<41;i++){
   const a=rand()*tau,r=9+rand()*4;
   if(Math.cos(a)>.45||Math.cos(a)<-.58){
     const x=Math.cos(a)*r,z=Math.sin(a)*r;
     stone(g,x,-.1,z,1.29,1.45);
     cypress(g,x,.34+(12-r)*.24,z,2+rand()*4.6);
   }
 }
 for(let j=0;j<4;j++)box(g,j%2?ivory:sand,0,3.55+j*.27,0,11.3-j*.55,.27,13.4-j*.55);
 for(let n=0;n<152;n++){
    const a=rand()*tau,d=7.1+rand()*2.9;
    const m=add(g,new T.IcosahedronGeometry(1,1),veg[Math.floor(rand()*veg.length)],Math.sin(a)*d,(10.6-d)*.75+.3,Math.cos(a)*d);
    m.scale.set(1.05,.51+rand()*.42,.85);
 }
 const floor=4.5;
 for(let i=0;i<6;i++)for(let j=0;j<7;j++){
   if(i===0||j===0||i===5||j===6)pillar(g,(i-2.5)*1.633,floor,(j-3)*1.6,h);
 }
 box(g,shade,0,7.03,-.6,6.25,5.08,7.2);
 for(const [m,w,h,d] of [[sand,3.54,4.23,3.02],[gold,3.19,4,3.08],[brown,2.96,3.91,3.13],[royal,2.7,3.79,3.19]])
   box(g,m,0,4.5+h*.5,d,w,h,.12);
 for(let i=0;i<5;i++)box(g,ivory,0,4.38-i*.21,5.77+i*.38,4.3,.22,.52);
 for(const k of [-1,1]){
   for(let j=0;j<3;j++){
    box(g,gold,.67*k,5.18+j*1.22,3.26,1.22,1.12,.11);
    box(g,royal,.67*k,5.18+j*1.22,3.32,1.06,.96,.08);
    box(g,gold,.67*k,5.18+j*1.22,3.38,.29,.29,.05).rotation.z=pi/4;
   }
   box(g,red,k*2.37,7.3,3.26,.56,3.86,.05);
 }
 for(let i=-13;i<=13;i++)box(g,ivory,i*.34,9.98,5.067,.14,.245,.31);
 for(const side of [-1,1]){
  const a=cluster(g,0,0,5.47*side);
  a.rotation.y=side<0?pi:0;
  const front=new T.Shape();front.moveTo(-5.1,10.41);front.lineTo(5.1,10.41);front.lineTo(0,12.14);front.closePath();
  add(a,new T.ExtrudeGeometry(front,{depth:.26,bevelEnabled:false}),sand,0,0,-.31);
  for(const s of [-1,1])line(a,ivory,[s*5.25,10.42,.065],[0,12.18,.065],.12);
  for(let i=-7;i<=7;i++){
    const span=1.39-Math.abs(i)*.156;
    const leaf=ball(a,i%2?ivory:gold,i*.26,10.48+span*.43,0,.118,span*.51,.135);
    leaf.rotation.z=-i*.158;
  }
  for(const s of [-1,1])for(let i=0;i<8;i++){
    const leaf=ball(a,ivory,s*(2.59+.214*i),10.75-i*.024,0,.088,.23-i*.023,.094);
    leaf.rotation.z=s*(-.84-.12*i);
  }
  for(const n of [-5,0,5])ball(a,gold,n,n?10.7:12.45,0,.16,.28,.14);
 }
 for(let i=0;i<4;i++)box(g,[ivory,shade,gold,ivory][i],0,9.7+i*.22,0,9.3+i*.3,.22,10.5+i*.22);
 for(const k of [-1,1])box(g,red,k*2.52,11.22,0,5.35,.17,10.9).rotation.z=-k*.32;
 merge(g);
 for(const [x,z,r] of [[-27,5,6],[-10,27,6],[24,18,8],[39,-38,11],[-42,-33,6],[-13,-62,3]]){
   const b=cluster(scene,x,0,z);
   for(let j=0;j<34;j++){
     const a=rand()*tau,d=rand()*r;
     stone(b,d*Math.cos(a),-.25,d*Math.sin(a),1+rand()*2,(1-d/r)*r*.53+.38);
   }
   for(let j=0;j<12;j++){const v=rand()*2-1;cypress(b,v*r*.75,.25,r*rand()*.32,r*(.47+rand()*.59))}
   merge(b);
 }
}

function shrine(scene,photo){
 const g=cluster(scene,0,0,17);
 const stonework=cluster(g);
 for(let i=0;i<5;i++)cylinder(stonework,i%2?sand:ivory,0,-.13+i*.16,0,6.6-i*.34,.16,6.6-i*.34,80);
 const base=.59;
 for(const r of [2.83,2.95,4.18,4.37,5.05]){
   const band=add(stonework,new T.RingGeometry(r,r+.035,100),gold,0,.595,0);
   band.rotation.x=-pi/2;
 }
 for(let i=0;i<32;i++){
   const a=i/32*tau;
   const o=box(stonework,royal,Math.cos(a)*3.54,.593,Math.sin(a)*3.54,.19,.01,.19);o.rotation.y=pi*.25-a;
 }
 for(let i=-6;i<=6;i++){
   const a=i*.372;
   const p=cluster(stonework,4.75*Math.sin(a),base,4.75*Math.cos(a));p.rotation.y=a;
   pillar(p,0,0,0,5.95);
 }
 for(let i=0;i<5;i++){
   const r=5.29+.05*Math.sin(i),w=1.05,h=[.24,.19,.065,.16,.08][i];

   const sh=new T.Shape();
   sh.absarc(0,0,r,-.84,pi+.84,false);
   sh.absarc(0,0,r-w,pi+.84,-.84,true);sh.closePath();
   const b=add(stonework,new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false}),[ivory,shade,gold,sand,ivory][i],0,[6.54,6.78,6.97,7.035,7.195][i]+h,0);
   b.rotation.x=pi*.5;
 }
 // Original work mounted on the seaward side of a freestanding marble stele.
 box(stonework,sand,0,3.52,3.2,4.1,5.88,.5);
 for(let i=0;i<4;i++)box(stonework,i%2?gold:ivory,0,.73+i*.1,3.2,4.66-.1*i,.11,1.08-.1*i);
 for(const [m,w,h,d] of [[shade,3.78,5.22,2.927],[gold,3.66,5.12,2.89],[brown,3.51,4.95,2.85],[gold,3.46,4.87,2.82]])box(stonework,m,0,3.63,d,w,h,.064);
 const canvas=add(g,new T.PlaneGeometry(3.35,4.733),new T.ShaderMaterial({
  uniforms:{photo:{value:photo}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 v;uniform sampler2D photo;void main(){gl_FragColor=texture2D(photo,v);}'
 }),0,3.63,2.774);
 canvas.rotation.y=pi;
 for(const s of [-1,1]){
  const drape=surface(22,25,(u,v)=>[s*(2.88+1.06*(u-.5)+.22*Math.sin(pi*v)),
    6.46-4.58*v-.36*(.5-Math.abs(u-.5))*v**6,
    2.26+.066*Math.sin(29*u+v)+.22*Math.cos(v*3.1)]);
  add(stonework,drape,red);
  for(let i=0;i<3;i++)box(stonework,i%2?gold:sand,s*3.25,.78+.19*i,-1.69,.99-.17*i,.19,.99-.17*i);
  const vessel=new T.LatheGeometry([[0,0],[.21,0],[.23,.06],[.13,.14],[.16,.22],[.32,.46],[.36,.63],[.28,.72],[.18,.78],[.16,.9],[.23,.94],[.23,.98],[.15,.98],[.13,.87],[0,.81]].map(t=>new T.Vector2(...t)),32);
  add(stonework,vessel,brown,s*3.25,1.25,-1.69);
  for(const [y,r] of [[1.75,.338],[1.84,.359],[1.96,.29],[2.19,.215]])cylinder(stonework,gold,s*3.25,y,-1.69,r,.035);
  for(const q of [-1,1])curve(stonework,shade,[[s*3.25+q*.17,2.13,-1.69],[s*3.25+q*.45,2.04,-1.69],[s*3.25+q*.326,1.79,-1.69]],.03);
 }
 merge(stonework);
 for(const [x,z,h] of [[-10,-1,3.6],[-11,3,1.3],[-13,1.3,6.2],[11,2,3.1],[12,0,5.4],[9,0,1.7]]){
   const b=cluster(scene,x,0,z);pillar(b,0,-.45,0,h,h<5);
   for(let k=0;k<5;k++)stone(b,rand()*2-1,-.28,rand()*2-1,.25+rand(),.5+rand()*.55);
   merge(b);
 }
}

function ship(scene,x,z,yaw,size){
 const ship=cluster(scene,x,0,z);ship.rotation.y=yaw;ship.scale.setScalar(size);
 const g=cluster(ship),cloth=material(0xffe6bd,{side:T.DoubleSide});
 const hull=(a,b)=>{const q=Math.abs(a)**4;return [a*(4.32+.51*b),.04+.83*b+q*(.42+.32*b),1.08*(1-a*a)*Math.sqrt(.17+.85*b)]};
 for(const s of [-1,1]){
   const mat=material(0x653622,{side:T.DoubleSide});
   add(g,surface(54,5,(u,v)=>{const [x,y,z]=hull(2*u-1,v);return [x,y-.22,z*s]}),mat);
   for(const v of [.34,.84,1])curve(g,v===.84?red:gold,Array.from({length:31},(_,i)=>{const [x,y,z]=hull(i/15-1,v);return [x,y-.19,z*s]}),v===.84?.056:.032);
   for(let i=-6;i<=6;i++){const [x,y,z]=hull(i/8,.59);line(g,brown,[x,y-.17,z*s],[x-.67,-.028,z*s*1.83],.036)}
   curve(g,brown,[[s*4,.84,0],[s*4.74,1.32,0],[s*4.98,2.02,0],[s*4.8,2.26,0],[s*4.55,2.2,0]],.12);
   ball(g,gold,s*4.56,2.2,0,.12);
   line(g,brown,[0,6.1,0],[s*4.38,1.21,0],.021);
   line(g,brown,[s*2.8,5.48,0],[s*4.65,1.36,0],.018);
   line(g,brown,[s*2.8,5.48,0],[0,6.44,0],.022);
 }
 box(g,brown,0,.59,0,6,.1,1.09);
 cylinder(g,brown,0,3.56,0,.072,6.6,.103,12);
 line(g,brown,[-3.14,5.64,0],[3.14,5.54,0],.073);
 const sail=(u,v)=>[(u-.5)*(5.75-.55*v),5.58-.08*u-v*3.83-.32*Math.sin(pi*u)*v,.073+.98*Math.sin(v*pi)*(.67+.33*Math.sin(pi*u))+.061*Math.sin(7*pi*u)];
 add(g,surface(48,22,sail),cloth);
 for(const u of [.035,.125,.872,.966]){
   add(g,surface(5,22,(s,v)=>{const p=sail(u+(s-.5)*.032,v);p[2]+=.018;return p}),red);
 }
 for(let i=0;i<=12;i++){
   const a=i/12;curve(g,sand,Array.from({length:10},(_,k)=>sail(a,k/9)),.013);
 }
 add(g,surface(18,3,(u,v)=>[-1.95*u,6.82-(1-u)*v*.53-.25*u,.17*Math.sin(8*u)]),red);
 merge(g);
 return ship;
}
export function coast(scene,photo){
 island(scene);shrine(scene,photo);
 const ships=[ship(scene,-18,-24,.38,.94),ship(scene,-34,-13,1.5,.55),ship(scene,28,5,-.88,1.02)];
 return t=>{
   ships.forEach((s,i)=>{s.position.y=Math.sin(t*.86+i)*.047;s.rotation.z=.014*Math.sin(t*.77+2*i)});
 };
}
