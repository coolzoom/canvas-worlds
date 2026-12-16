import * as T from 'three';
import {strata} from '../src/contours.js';
import {add,cluster,rand,surface,vec,merge,material,pi,tau} from './art.js';

function cloudPainting(scene,photo){
  // A faint image in the dome preserves the flying putti from the original oil.
  const c=document.createElement('canvas');c.width=1024;c.height=1024;
  const g=c.getContext('2d');
  g.setTransform(2,0,0,2,-948,-332);
  g.fillStyle='white';g.fill(new Path2D(strata[2].path),'evenodd');
  const matte=new T.CanvasTexture(c);
  const a=surface(38,34,(s,t)=>{
    const yaw=.317+(s-.5)*.49, alt=.389+(t-.5)*.485;
    return [80*Math.sin(yaw)*Math.cos(alt),80*Math.sin(alt),-80*Math.cos(yaw)*Math.cos(alt)];
  });
  const mat=new T.ShaderMaterial({
    uniforms:{photo:{value:photo},matte:{value:matte}},transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:`
    varying vec2 U;void main(){U=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    varying vec2 U;uniform sampler2D photo,matte;void main(){
      vec2 p=vec2(474.,166.)+vec2(U.x,1.-U.y)*512.;
      vec3 oil=texture2D(photo,vec2(p.x*.001,1.-p.y/1412.56)).rgb;
      float m=textureLod(matte,U,3.55).a;
      m*=smoothstep(558.,640.,p.x)*smoothstep(615.,520.,p.y);
      vec3 col=(oil-vec3(.75,.68,.65))*1.51+vec3(.89,.719,.59);
      gl_FragColor=vec4(col,m*.74);
    }`
  });
  const group=add(scene,a,mat);
  group.renderOrder=-2;
}
export function air(scene,photo){
  if(photo)cloudPainting(scene,photo);
  const birds=[];
  const feather=material(0xfff1d8,{side:T.DoubleSide}),tip=material(0x514950,{side:T.DoubleSide}),beak=material(0xffb54a);
  for(let i=0;i<15;i++){
    const g=cluster(scene),wings=[];
    const b=add(g,new T.SphereGeometry(1,10,7),feather);
    b.scale.set(.062,.075,.255);
    const head=add(g,new T.SphereGeometry(.068,10,7),feather,0,.047,-.2);
    add(g,new T.ConeGeometry(.029,.11,6),beak,0,.04,-.297).rotation.x=-pi*.5;
    add(g,surface(4,3,(u,v)=>[(u-.5)*(.09+.115*v),v*.026,.134+.227*v]),feather);
    for(const dir of [-1,1]){
      const elbow=cluster(g),wing=cluster(elbow,dir*.382,.145,0);
      add(elbow,surface(11,7,(s,t)=>[dir*s*.388,s*.145+.038*Math.sin(pi*s)+.018*Math.sin(pi*t),(t-.5)*(.224-.067*s)-.082*s]),feather);
      const blade=(u,v)=>[dir*.435*u,-.09*u*u+.035*Math.sin(u*pi),-.082+.19*u**1.45+(v-.5)*(.17*(1-u**2))];
      add(wing,surface(10,6,(s,t)=>blade(.72*s,t)),feather);
      add(wing,surface(6,5,(s,t)=>blade(.72+.28*s,t)),tip);
      wings.push({dir,elbow,wing});
    }
    const a=rand()*6.28,dist=11+10*rand();
    birds.push({g,wings,a,dist,level:3.75+rand()*5.75,speed:.103+rand()*.05});
    g.scale.setScalar(.45+rand()*.44);
  }
  const geo=surface(6,6,(u,v)=>{const a=tau*u;return [.049*Math.cos(a)*v,.018*v*v+.013*Math.sin(2*a)*v,.058*v*Math.sin(a)]});
  const petals= new T.InstancedMesh(geo,material(0xffdbcd,{side:T.DoubleSide}),116);
  const dummy=new T.Object3D(),spray=[];
  for(let i=0;i<petals.count;i++){
    spray.push({angle:rand()*tau,r:1.75+rand()*4.1,f:rand()*5.5,s:.29+rand()*.54});
    petals.setColorAt(i,new T.Color([0xffaeaf,0xff796d,0xffeed9,0xffdaca][i%4]));
  }
  scene.add(petals);petals.frustumCulled=false;
  return t=>{
    birds.forEach(({g,wings,a,dist,level,speed})=>{
      const q=t*speed+a;
      g.position.set(dist*Math.cos(q),level+.65*Math.sin(q*3.5),dist*Math.sin(q));
      g.rotation.y=pi-q;g.rotation.z=.13*Math.sin(q*3);
      for(const {wing,elbow,dir} of wings){
        const beat=6.9*t+a*7.9,flap=Math.pow(Math.max(0,Math.sin(.85*t+a)),2);
        elbow.rotation.z=dir*(.12+flap*Math.sin(beat)*.62);
        wing.rotation.z=dir*(.12+flap*.48*Math.sin(beat-1.22));
      }
    });
    spray.forEach(({angle,r,f,s},i)=>{
      const a=angle+t*.061,dx=r*Math.cos(a),dz=r*Math.sin(a);
      let h=.047*Math.sin(dx*.81+dz*1.48+t*1.12)+.027*Math.sin(-dx*1.28+dz*1.01+t*1.25)+.019*Math.sin(-dx*.87+dz*3.54+t*2.15);
      h+=.015;
      if(i<30)h+=(5.5+f-t*.23%5.5)%5.5;
      dummy.position.set(dx,h,dz);dummy.scale.setScalar(s);
      dummy.rotation.set(i<30?t+f:.14,f+.48*t,i<30?f+.48*t:.11);
      dummy.updateMatrix();petals.setMatrixAt(i,dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate=true;
  };
}
