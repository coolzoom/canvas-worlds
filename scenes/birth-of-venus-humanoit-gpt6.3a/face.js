import * as T from 'three';
import {eyeMotion,eyeChannels} from './humanoit/portrait/eye-motion.js';
import {ribbonGeometry} from './humanoit/portrait/fiber-ribbon.js';
import {random} from './humanoit/portrait/surface.js';
import {add,vec,cluster} from '../birth-of-venus-gpt6.3a/immersion/art.js';

const {sin,cos,PI,abs,exp}=Math;
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const bell=(x,r)=>exp(-((x/r)**2));
const F=6.37166667;
const makeup=new T.ShaderMaterial({
 uniforms:{offset:{value:0}},
 vertexShader:`
 attribute vec3 rest;
 attribute float visibility;
 varying vec3 P,N,S;
 varying float ao;
 uniform float offset;
 void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  S=rest+vec3(0.,offset,0.);
  N=mat3(modelMatrix)*normal;
  ao=visibility;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`,
 fragmentShader:`
 varying vec3 P,N,S;
 varying float ao;
 float spot(vec2 p,vec2 r){p/=r;return exp(-dot(p,p));}
 float hash(vec2 p){return fract(sin(dot(p,vec2(39.04,235.14)))*6387.6);}
 void main(){
  vec3 n=normalize(N),v=normalize(cameraPosition-P);
  vec3 l=normalize(vec3(-.46,.84,.6)),b=normalize(vec3(.63,.48,-.76));
  float light=dot(n,l)*.48+.52;
  float edge=1.-abs(dot(n,v));
  vec3 a=vec3(abs(S.x),S.yz);
  float face=smoothstep(.45,1.02,a.z)*smoothstep(5.48,5.92,a.y);
  vec3 albedo=vec3(.985,.897,.803);
  vec2 eye=a.xy-vec2(.292,6.651);
  float bt=clamp((a.x-.112)/.409,0.,1.);
  float by=6.806+.071*sin(bt*3.14159)-.041*bt;
  float bw=.013+.023*sin(bt*3.14);
  float brow=exp(-pow(abs((a.y-by)/bw),2.))*smoothstep(.103,.177,a.x)*(1.-smoothstep(.43,.523,a.x));
  albedo=mix(albedo,vec3(.319,.183,.144),.69*brow*face);
  float blush=spot(a.xy-vec2(.342,6.35),vec2(.28,.18));
  albedo=mix(albedo,vec3(.8,.38,.323),face*(.31*blush+.15*spot(a.xy-vec2(.12,6.33),vec2(.22,.11))));
  albedo*=1.-face*(.21*spot(eye,vec2(.234,.16))+.119*spot(eye-vec2(0.,.077),vec2(.17,.064)));
  float w=a.x/.229, shape=max(0.,1.-w*w);
  float seam=6.047+.018*sin(min(1.,w)*3.14159);
  float top=seam+shape*(.061+.034*exp(-pow(abs(w-.34)*4.,2.)));
  float bottom=seam-shape*.085;
  float mask=(1.-smoothstep(.20,.238,a.x))*smoothstep(1.04,1.115,a.z);
  float vermilion=mask*smoothstep(bottom-.02,bottom+.022,a.y)*(1.-smoothstep(top-.015,top+.02,a.y));
  albedo=mix(albedo,mix(vec3(.82,.422,.386),vec3(.62,.215,.188),smoothstep(seam-.01,seam+.036,a.y)),.84*vermilion);
  albedo=mix(albedo,vec3(.286,.122,.115),mask*.9*exp(-pow(abs(a.y-seam)*89.,2.)));
  albedo*=1.-.46*spot(a.xy-vec2(.087,6.306),vec2(.044,.024))*smoothstep(1.12,1.25,a.z);
  albedo*=1.-.24*spot(a.xy-vec2(0.,1.14),vec2(.077,.054))*smoothstep(.45,.88,a.z);
  albedo*=1.-.08*spot(a.xy-vec2(.88,3.02),vec2(.17,.123))*smoothstep(.7,1.25,a.z);
  float occ=mix(.58,1.,smoothstep(.08,.95,ao));
  vec3 shade=mix(vec3(.54,.442,.46),vec3(1.055,1.034,.994),smoothstep(.054,1.,light));
  shade+=vec3(.21,.17,.145)*max(0.,dot(n,b));
  vec3 color=albedo*shade*occ;
  color+=vec3(.192,.143,.099)*pow(edge,3.)*(.28+max(0.,dot(n,b)));
  color+=vec3(.06,.034,.026)*pow(max(0.,dot(n,normalize(l+v))),22.);
  color+=.013*(hash(floor(gl_FragCoord.xy))-.5);
  gl_FragColor=vec4(color,1.);
 }`
});
function fibers(parent,count,steps,color){
 const g=ribbonGeometry(count,steps);
 const mesh=add(parent,g,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
 mesh.frustumCulled=false;
 const a=g.attributes.position;
 return fn=>{
  for(let i=0,k=0;i<count;i++)for(let j=0;j<=steps;j++){
   const [x,y,z,dx,dy,dz]=fn(i,j/steps);
   a.setXYZ(k++,x+dx,y+dy,z+dz);
   a.setXYZ(k++,x-dx,y-dy,z-dz);
  }
  a.needsUpdate=true;
 };
}
function frontSample(rest,offset){
 // Probe only the forehead when attaching the individual brow fibres.
 const points=[];
 for(let i=0;i<rest.count;i++){
  const x=rest.getX(i),y=rest.getY(i)+offset,z=rest.getZ(i);
  if(x>0&&x<.72&&y>6.67&&y<7.29&&z>.65)points.push([x,y,z]);
 }
 return (x,y)=>{
  let sum=0,w=0;
  for(const [u,v,z] of points){
   const d=((x-u)**2+(y-v)**2);
   const a=1/((d+.00025)**2);
   sum+=a*z;w+=a;
  }
  return sum/w;
 };
}
export function portrait(parent,f,ao){
 const {body,rig,joints}=f,g=rig.geo;
 const offset=F-body.pts.head.a.y,mat=makeup.clone();
 mat.uniforms.offset.value=offset;
 g.setAttribute('visibility',new T.BufferAttribute(ao,1,true));
 const model=add(parent,g,mat);
 model.name='彩绘雕塑';
 const posed=cluster(parent);
 posed.quaternion.copy(joints.head.q);posed.position.copy(joints.head.start);
 const head=cluster(posed,0,-F,-body.pts.head.a.z);
 const pos=g.attributes.position,rest=g.attributes.rest,init=pos.array.slice();
 const sample=frontSample(rest,offset);
 const face=[];
 for(let i=0;i<rest.count;i++){
  const x=rest.getX(i),y=rest.getY(i)+offset,z=rest.getZ(i),u=abs(x);
  if(y<5.64||y>7.11||z<.75||u>.68)continue;
  const t=(u-.29)/.159,corner=Math.max(0,1-t*t);
  const line=6.643+.009*t;
  const eye=Math.pow(corner,.47)*bell(y-line,.124)*smooth(z,.86,.988);
  const lip=bell(y-6.058,.137)*bell(u-.191,.134)*smooth(z,.94,1.11);
  face.push({i,x,y,z,u,eye,upper:y>line,lip,
    brow:bell(y-6.852,.108)*bell(u-.29,.28),
    cheek:bell(y-6.37,.16)*bell(u-.37,.2)});
 }
 const eyes=[];
 const solid=color=>new T.MeshBasicMaterial({color});
 for(const sign of [-1,1]){
  const ball=cluster(head,sign*.29,6.647,.887);
  const sphere=add(ball,new T.SphereGeometry(.153,40,32),solid(0xd6b8a1));
  const iris=add(ball,new T.SphereGeometry(.064,32,20),solid(0x59422e),0,0,.142);
  iris.scale.z=.27;
  const pupil=add(ball,new T.SphereGeometry(.032,24,20),solid(0x211715),0,0,.155);
  pupil.scale.z=.19;
  add(ball,new T.SphereGeometry(.009,12,9),solid(0xf6e9dc),-.015,.016,.161);
  const brow=fibers(head,92,8,0x5b3022);
  const lash=fibers(head,63,7,0x321e1b);
  const seam=fibers(head,1,40,0x361413);
  const rand=random(1879),seeds=Array.from({length:100},()=>rand());
  let cached;
  eyes.push((closed,look,vertical,raise)=>{
   const lid=t=>{
    const x=.14+.297*t,bump=sin(PI*t)**.6;
    const y=6.638+.018*t+(.044-.079*closed)*bump;
    const z=1.061-2.48*(x-.249)**2-.012*t;
    return [sign*x,y,z];
   };
   ball.rotation.set(-vertical*.47,look*.6,0);
   // At full contact, the surface of the lids covers the entire orbit.
   sphere.material.color.set(closed>.75?0xd2a488:0xe7d6bd);
   iris.visible=pupil.visible=ball.children[3].visible=closed<.84;
   if(cached!==raise){
    cached=raise;
    const curve=Array.from({length:92},(_,i)=>{
     const t=i/92,x=.114+.412*t,y=6.81+.071*sin(t*PI)-.041*t+raise*.064;
     return [x,y,sample(x,y)+.014,(seeds[i]-.5)*(.032+.035*sin(PI*t)),t];
    });
    brow((i,t)=>{
     const [x,y,z,scatter,fraction]=curve[i];
     const weight=.0024*sin(PI*t)**.33*(1-.51*fraction);
     return [sign*(x+t*.033),y+scatter+.012*sin(PI*t)+t*(.023-.057*fraction),z+.01*sin(PI*t)-.037*t*fraction,0,weight,weight];
    });
   }
   seam((i,t)=>{
    const [x,y,z]=lid(t),r=.013*sin(t*PI)**.36;
    return [x,y,z,0,r,.004];
   });
   lash((i,t)=>{
    const fraction=(i+.5)/63,[x,y,z]=lid(fraction);
    const h=(.023+.042*fraction)*(.77+seeds[i]*.47);
    const r=.0033*(1-t**1.5);
    return [x+sign*t*h*(.16+fraction*.67),y-h*(t*.59+.18*sin(t*PI)),z+h*(.59*t+.205*t*t),r,0,0];
   });
  });
 }
 const qa=joints.head.q,work=vec(),motion=eyeMotion(1879);
 const keys=['eyeBlinkL','eyeBlinkR','eyeLookUpL','eyeLookDownL','eyeLookLeftL','eyeLookRightL','eyeCheekRaiseL'];
 let channel,prior='',last='';
 function update(s,dt=0,live=false){
  const state=[s.lid,s.gaze].join();
  if(state!==prior){
   const look=s.gaze/100;
   channel=eyeChannels(keys,[s.lid/100,s.lid/100,Math.max(0,look),Math.max(0,-look),0,.04,0]);prior=state;
  }
  const frame=live?motion(dt):{x:0,y:0,blink:0};
  const [blink,,up,down,left,right,lift]=channel(frame);
  const mood=s.smile/100,raise=s.brow/100;
  const code=[Math.round(200*blink),mood,raise].join();
  for(const apply of eyes)apply(blink,right-left,up-down,raise);
  if(last===code)return;
  last=code;
  for(const v of face){
   const {i,x,eye,upper,lip,cheek,brow}=v;
   work.set(.027*lip*mood*Math.sign(x),
     eye*blink*(upper?-.077:.015)+.067*lip*mood+.062*raise*brow+cheek*(mood*.028+lift*.09),
     eye*blink*.011-.018*lip*mood+cheek*.023*mood).applyQuaternion(qa);
   pos.setXYZ(i,init[i*3]+work.x,init[i*3+1]+work.y,init[i*3+2]+work.z);
  }
  pos.needsUpdate=true;g.computeVertexNormals();
 }
 return {posed,update};
}
