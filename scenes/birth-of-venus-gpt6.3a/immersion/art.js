import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const vec=(...a)=>new T.Vector3(...a),pi=Math.PI,tau=2*Math.PI;
export const material=(color,properties={})=>new T.MeshStandardMaterial({color,roughness:.72,...properties});
export function add(parent,geo,mat,x=0,y=0,z=0){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
}
export function cluster(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
export function surface(nx,ny,get){
  const p=[],uv=[],tri=[];
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny;
    p.push(...get(u,v));uv.push(u,v);
    if(i&&j){
      const k=j*(nx+1)+i;
      tri.push(k-1,k-nx-2,k-nx-1,k-1,k-nx-1,k);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(tri);geo.computeVertexNormals();return geo;
}
export function merge(group,keepUV=false) {
  const batches=new Map();
  group.updateWorldMatrix(true,true);
  const inverse=group.matrixWorld.clone().invert();
  group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry.clone();
    g.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    if(!keepUV)g.deleteAttribute('uv');
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    if(!batches.has(mesh.material))batches.set(mesh.material,[]);
    batches.get(mesh.material).push(g);
  });
  group.clear();
  batches.forEach((v,k)=>{add(group,mergeGeometries(v),k);v.forEach(g=>g.dispose())});
}
let seed=1879;
export function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const sc=.00432;
function body(root,data,photo){
  const head=new Uint32Array(data,0,2),points=new Int16Array(data,8,head[0]);
  const position=new Float32Array(points.length),uv=[];
  for(let i=0;i<points.length;i+=3){
    const x=points[i]/24,y=points[i+1]/24,z=points[i+2]/24;
    position[i]=(x-435)*sc;position[i+1]=(1141-y)*sc;position[i+2]=z*sc;
    uv.push(x/1000,1-y/1412.556);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(position,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(new T.BufferAttribute(new Uint32Array(data,8+head[0]*2,head[1]),1));
  geo.computeVertexNormals();
  // Front: the actual oil painting. The sculpted sides turn into tinted alabaster.
  const mat=new T.ShaderMaterial({
    uniforms:{photo:{value:photo}},
    vertexShader:`
    varying vec3 N,P,S;
    varying vec2 U;
    void main(){
      P=(modelMatrix*vec4(position,1.)).xyz;
      N=mat3(modelMatrix)*normal;S=position;U=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader:`
    uniform sampler2D photo;
    varying vec3 N,P,S;
    varying vec2 U;
    void main(){
      vec3 n=normalize(N),v=normalize(cameraPosition-P);
      vec3 l=normalize(vec3(-.72,.61,.49)),back=normalize(vec3(-.6,.24,-.79));
      float key=.5+.5*dot(l,n);
      vec3 stone=mix(vec3(.58,.429,.426),vec3(1.,.945,.799),key);
      stone+=vec3(.11,.083,.045)*max(0.,dot(n,back));
      vec3 paint=texture2D(photo,U).rgb;
      float face=smoothstep(2.78,2.88,S.y)*(1.-smoothstep(3.10,3.21,S.y))*smoothstep(.0,.08,S.z);
      float valid=smoothstep(-.12,.47,n.z);
      valid*=smoothstep(-.03,.095,paint.r-paint.b);
      valid=mix(valid,1.,face);
      float head=smoothstep(2.82,2.97,S.y)*(1.-smoothstep(.0,.16,S.z));
      float hairline=smoothstep(2.94,3.11,S.y)*(1.-smoothstep(3.18,3.28,S.y));
      if(S.x>.0&&S.x<.39&&S.y<3.22)stone=mix(stone,vec3(.27,.135,.079),head*hairline);
      float turn=smoothstep(.04,.69,v.z);
      vec3 color=mix(stone,paint*(.9+.14*key),valid*(.08+.92*turn));
      float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
      color+=rim*(.07+.31*max(0.,dot(n,back)))*vec3(1.,.79,.44);
      color+=vec3(.05,.037,.025)*pow(max(0.,dot(n,normalize(l+v))),20.);
      gl_FragColor=vec4(color,1.);
    }`
  });
  const mesh=add(root,geo,mat);mesh.name='维纳斯 · 立体重塑';
}
const wp=([x,y,z])=>vec((x-435)*sc,(1141-y)*sc,z*sc);
function locks(root){
  const hair=cluster(root);
  const colors=[0x3c2219,0x512d19,0x623821,0x6e3f20,0x804d2b,0x8a5832,0x412319];
  const mats=colors.map(color=>new T.ShaderMaterial({
    uniforms:{tone:{value:new T.Color(color).convertLinearToSRGB()}},
    vertexShader:`
      varying vec3 N,P;
      varying vec2 U;
      void main(){
        P=(modelMatrix*vec4(position,1.)).xyz;
        N=mat3(modelMatrix)*normal;U=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      varying vec3 N,P;varying vec2 U;uniform vec3 tone;
      void main(){
        vec3 n=normalize(N),v=normalize(cameraPosition-P);
        float a=U.y*6.2831853+sin(U.x*17.)*.11;
        float k=.5+.5*dot(n,normalize(vec3(-.72,.46,-.38)));
        float strands=sin(a*16.)*.14+cos(a*35.+U.x*6.)*.082+cos(a*9.-U.x*2.)*.11;
        float gloss=pow(max(0.,dot(n,normalize(vec3(-.5,.4,-.33)+v))),14.);
        float edge=pow(1.-clamp(dot(n,v),0.,1.),4.)*max(0.,-n.x);
        vec3 hue=tone*(.72+.57*k+strands);
        hue+=vec3(.85,.55,.27)*(.29*gloss+.37*edge)*(.87+strands);
        gl_FragColor=vec4(hue,1.);
      }`
  }));
  const cap=add(hair,new T.SphereGeometry(1,32,28),mats[0]);
  cap.position.copy(wp([473,435,-12]));cap.scale.set(.208,.187,.20);
  function tress(points,radial,m,n=42){
    const spline=new T.CatmullRomCurve3(points.map(wp));
    const g=new T.TubeGeometry(spline,n,sc,8,false);
    const pos=g.attributes.position,q=vec();
    for(let i=0;i<=n;i++){
      const c=spline.getPointAt(i/n),w=radial(i/n);
      for(let j=0;j<=8;j++){
        const k=i*9+j;
        q.fromBufferAttribute(pos,k).sub(c).multiplyScalar(w*(1+.07*Math.cos(j*2.35))).add(c);
        pos.setXYZ(k,q.x,q.y,q.z);
      }
    }
    g.computeVertexNormals();add(hair,g,m);
  }
  for(let k=0;k<75;k++){
    const a=rand(),b=rand(),q=rand()*6.28,ln=rand();
    const pts=[[455+rand()*5,364+rand()*6,4+rand()*8],[454+a*24,382,-19+b*31],
      [468+a*39,399,-29+b*46],[443+a*65,434,-45+b*36],[408+a*92,466,-48-b*19],
      [376+124*a,513,-66-b*26]];
    const count=Math.floor(8+ln*10);
    for(let j=0;j<count;j++){
      const t=j/count;
      pts.push([375+139*a-34*Math.sin(t*2.3)+11*Math.cos(j*.75+q)+4*Math.cos(j*1.52+q),
        539+19*j,-77-35*b+11*Math.sin(q+j*.7)-19*t]);
    }
    const r=3+rand()*8;
    tress(pts,t=>.25+r*(.65+Math.sin(t*pi)*.47)*(1-t**5),mats[Math.floor(rand()*mats.length)],64);
  }
  for(let j=0;j<20;j++){
    const u=j/19;
    tress([[491,405,30],[474,401+u*21,30+u*10],[451,413+u*26,28+u*20],[435,428+u*34,19],[416,465,-31],[399,487,-48],[383,550,-62]],
      t=>1+6*Math.sin(t*pi),mats[j%5],34);
  }
  for(let i=0;i<34;i++){
    const a=rand(),r=5+rand()*4;
    tress([[456+15*a,379,2],[446+44*a,399,-29],[435+77*a,423,-47-11*Math.sin(pi*a)],
      [427+82*a,454,-58-14*Math.sin(pi*a)],[407+92*a,487,-71],[399+100*a,538,-80],[380+117*a,595,-80]],
      t=>.2+r*Math.sin(t*pi)**.65,mats[i%5],34);
  }
  merge(hair,true);
}
function shellPoint(u,v){
  const a=(u-.5)*3.05,r=v*(1+.027*Math.cos(a*34)+.009*Math.cos(a*68));
  const rib=(.044*Math.cos(34*a)+.008*Math.cos(a*68)+.003*Math.cos(238*a))*v**1.25;
  return [1.73*r*Math.sin(a),.138+(.39-.115*Math.cos(a)**2)*Math.pow(v,2.9)+rib+.075*Math.abs(Math.sin(a))**3*v,-.955+2.25*r*Math.cos(a)];
}
export function nacre(root){
  const geo=surface(320,35,shellPoint);
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide, vertexShader:`
    varying vec3 N,P;
    varying vec2 uv0;
    void main(){P=(modelMatrix*vec4(position,1.)).xyz;N=mat3(modelMatrix)*normal;
    uv0=uv;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:`
    varying vec3 N,P;
    varying vec2 uv0;
    void main(){
      vec3 n=normalize(N),v=normalize(cameraPosition-P);
      if(dot(n,v)<0.)n=-n;
      float r=uv0.y,t=(uv0.x-.5)*3.05;
      float l=.52+.48*dot(n,normalize(vec3(-.74,.61,.17)));
      float opal=dot(n,v);
      vec3 shade=mix(vec3(.61,.39,.39),vec3(1.,.955,.86),l);
      shade+=.043*cos(vec3(0,2,4)+opal*6.+t*7.+r*22.);
      shade+=.028*cos(t*34.)+.008*cos(r*432.);
      shade+=vec3(.25,.22,.12)*pow(opal,14.);
      shade=mix(shade,vec3(.43,.227,.185),.36*(1.-smoothstep(.13,.5,length(P.xz))));
      gl_FragColor=vec4(shade,1.);
    }`
  });
  add(root,geo,mat);
  const shell=surface(274,28,(u,v)=>{
    const [x,y,z]=shellPoint(u,v);
    return [x,y-.025-.33*(1-v**3)-.14*v*(1-v),z];
  });
  add(root,shell,mat);
  const gold=material(0xf1c581,{metalness:.32,roughness:.33});
  const edge=[];for(let i=0;i<=360;i++)edge.push(vec(...shellPoint(i/360,1)));
  add(root,new T.TubeGeometry(new T.CatmullRomCurve3(edge),540,.017,7),gold);
  for(const u of [0,1]){
    const side=surface(68,1,(v,w)=>{
      const [x,y,z]=shellPoint(u,v);
      return [x,y-w*(.025+.33*(1-v**3)+.14*v*(1-v)),z];
    });
    add(root,side,mat);
  }
  const pearl=material(0xffeddb,{roughness:.28,metalness:.13});
  const pearls=cluster(root);
  for(let i=0;i<34;i++){
    const [x,y,z]=shellPoint((i+.5)/34,.925);
    add(pearls,new T.SphereGeometry(.021+rand()*.019,12,8),pearl,x,y+.015,z);
  }
  merge(pearls);
}
export function venus(scene,data,photo){
  const shell=cluster(scene);nacre(shell);
  const sculpture=cluster(shell,0,.157,-.055);
  body(sculpture,data,photo);locks(sculpture);
  return shell;
}
