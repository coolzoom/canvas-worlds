import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {vec,cluster,surface,add} from '../birth-of-venus-gpt6.3a/immersion/art.js';
import {ribbonGeometry} from './humanoit/portrait/fiber-ribbon.js';
import {random} from './humanoit/portrait/surface.js';
const {PI,sin,cos}=Math;
const locksMaterial=hue=>new T.ShaderMaterial({
 uniforms:{dye:{value:hue}},
 side:T.DoubleSide,
 vertexShader:`
 varying vec3 P,N; varying vec2 U;
 void main(){N=mat3(modelMatrix)*normal;P=(modelMatrix*vec4(position,1.)).xyz;U=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 fragmentShader:`
 varying vec3 P,N;varying vec2 U;
 uniform float dye;
 void main(){
  vec3 n=normalize(N),v=normalize(cameraPosition-P);
  if(dot(n,v)<0.)n=-n;
  float grain=.025*sin(U.x*94.25+2.*sin(23.*U.y))+.02*cos(U.x*301.59+sin(U.y*54.));
  float k=pow(clamp(.56+.41*dot(n,normalize(vec3(-.7,.86,.18)))+grain,0.,1.),1.7);
  vec3 c=mix(vec3(.104,.052,.047),vec3(.39,.205,.111),k);
  c+=.085*vec3(1.,.69,.42)*pow(1.-max(0.,dot(n,v)),3.)*k;
  gl_FragColor=vec4(c*exp(dye*vec3(.86,1.13,1.25)),1.);
 }`
});
function wisps(o,curves,steps){
 const g=ribbonGeometry(curves.length,steps);
 const p=g.attributes.position,color=g.attributes.color;
 let k=0;
 for(const {curve,r,tone} of curves)for(let j=0;j<=steps;j++){
  const t=j/steps,a=curve.getPoint(t),tangent=curve.getTangent(t);
  const offset=tangent.cross(vec(.14,.12,1)).normalize().multiplyScalar(r*(.02+sin(PI*t)**.48));
  for(const sign of [-1,1]){
   p.setXYZ(k,a.x+sign*offset.x,a.y+sign*offset.y,a.z+sign*offset.z);
   color.setXYZW(k++,tone.r,tone.g,tone.b,1);
  }
 }
 add(o,g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
}
function capPoint(theta,v,depth=1){
 const c=cos(theta);
 const angle=(1.706-.636*c-.071*c*c+.063*sin(5*theta)-.032*cos(theta*8))*v;
 return vec(.826*sin(theta)*sin(angle)*depth,.392+1.137*cos(angle)*depth,.08+1.059*c*sin(angle)*depth);
}
export function hair(parent,head,j,flow,hue){
 const lockMat=locksMaterial(hue);
 const seed=random(1879),cap=cluster(head),body=cluster(parent);
 const shade=()=>new T.Color([0x4b2518,0x361c16,0x602e19,0x754423,0x412016,0x8e5230][Math.floor(seed()*6)]).multiplyScalar(Math.exp(1.9*hue));
 add(cap,surface(112,44,(u,v)=>capPoint(u*2*PI,v).toArray()),lockMat);
 const scalp=[];
 for(let i=0;i<520;i++){
  const a=2*PI*i/520,wave=seed()*6.28;
  const path=Array.from({length:13},(_,k)=>{
   const t=k/12;
   return capPoint(a+.52*(1-t)+.074*sin(t*8+wave),1+.057*seed()*(1-t)**7-t*.94,1+.023*sin(t*4+wave)**2+.011*seed());
  });
  scalp.push({curve:new T.CatmullRomCurve3(path),r:.002+.005*seed(),tone:shade()});
 }
 wisps(cap,scalp,23);
 const loose=[],locks=[];
 const fromHead=(x,y,z)=>vec(x,y,z).applyQuaternion(j.head.q).add(j.head.start);
 function lock(points,radius,num,phase){
  const curve=new T.CatmullRomCurve3(points,false,'catmullrom',.41);
  const steps=52,fr=curve.computeFrenetFrames(steps,false);
  const centers=Array.from({length:steps+1},(_,k)=>curve.getPointAt(k/steps));
  const point=(k,a,r)=>{
   const t=k/steps,radiusAt=radius*(.42+.60*sin(PI*Math.min(1,t*2.6+.12))+.58*T.MathUtils.smoothstep(t,.13,.33))*(1-t**3.45)*(.91+.085*sin(32*t+phase));
   return centers[k].clone().addScaledVector(fr.normals[k],sin(a)*r*radiusAt).addScaledVector(fr.binormals[k],cos(a)*r*radiusAt*.83);
  };
  const mesh=surface(11,steps,(u,v)=>point(Math.round(v*steps),2*PI*u,1).toArray());
  locks.push(mesh);
  for(let n=0;n<num;n++){
   const phase2=seed()*6.28,r=1+seed()*.24+(n===1?.27:0);
   const path=Array.from({length:27},(_,k)=>point(k*2,phase2+.39*sin(k*.41+phase2),r));
   loose.push({curve:new T.CatmullRomCurve3(path),r:.0026+.0035*seed(),tone:shade()});
  }
 }
 for(let i=0;i<44;i++){
  const b=i%6===0?1:-1,t=seed(),phase=i*2.399;
  const root=fromHead(.53*sin(phase),.38+.42*seed(),-.53);
  const mid=fromHead(.57*sin(phase),.18,-.86);
  const d=-1.1-.67*seed(),x=b*(i%4===1?t*.83:.68+t*1.16),bottom=-(b>0?-.92+1.46*seed():.39+2.44*seed())*flow;
  const points=[root,mid,vec(.45*x,5.5+.2*cos(phase),d+.31),vec(.81*x,4.65,d)];
  for(let k=1;k<=20;k++){
   const a=k/20,y=4.65+(bottom-4.65)*a;
   points.push(vec(x+b*.39*sin(a*2.65)+(.068+.087*a)*sin(phase+a*27),y,d-.035*a+.133*cos(phase+a*27)));
  }
  lock(points,.089+.117*seed(),19,phase);
 }
 // A gathered lock runs back from the raised hand to the crown.
 for(let i=0;i<7;i++){
  const a=2*PI*i/7,grip=j['finger3-1.L'].start;
  lock([fromHead(-.4,.9,-.32),fromHead(-.69,.77,-.26),grip.clone().add(vec(.067*sin(a),-.24,.055*cos(a)+.009)),
    vec(-.46,6.19,-.26),vec(-1.04,5.94,-.24),vec(-1.52,5.28,-.58),vec(-1.59,4.72,-.96),vec(-1.5+.22*sin(a),3.17,-1.42)],.118,9,a);
 }
 for(const s of [-1,1])for(let i=0;i<4;i++){
  const a=i*.057;
  lock([[.42,.98,.68],[.63,.79,.55],[.72,.57,.23],[.76,.39,-.09],[.69,.18,-.36],[.52,-.14,-.66]].map(([x,y,z])=>fromHead(s*x,y+a,z-a)),.067,8,a);
 }
 // Shorter curls break up the hairline at the temple and above the ear.
 for(const side of [-1,1])for(let i=0;i<18;i++){
  const a=.74+i*.047;
  const path=Array.from({length:11},(_,k)=>{
   const t=k/10;
   const P=capPoint(side*(a+.53*t),.75+.36*t+.059*sin(t*PI),1.025+.045*sin(PI*t));
   return fromHead(P.x,P.y,P.z);
  });
  lock(path,.022+.035*seed(),4,a);
 }
 add(body,mergeGeometries(locks),lockMat);
 for(const g of locks)g.dispose();
 wisps(body,loose,46);
 return {body,cap};
}
