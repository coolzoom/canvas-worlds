import * as T from 'three';
import { W,H,rim,D } from './relief.js';

// Mitred rails. Each section gives the offset, profile height and patina.
const section=[
  [-.95,0,.1],[-.9,5,.24],[0,9,.48],[1,11,1.08],[2.5,12,.98],
  [4,11,.59],[4.5,10,.21],[5,11,.85],[8.6,11,.66],[9,9,.16],
  [10,11,.75],[11,10,.23],[12,8,.27],[15,8,.45],[19,10,.52],
  [21,14,.32],[22,16,.91],[24,17,1.08],[26,16,.67],[27,14,.22],
  [28,12,.8],[rim,10,.57],[rim,3,.32],[rim,-3,.14],[rim,-8,.22],
  [rim,-11,.11],[rim,-35,.16],[rim,-40,.06]
];
export function frame(uniforms){
  const pos=[],attr=[],ids=[];
  for(let side=0;side<4;side++){
    for(let i=0;i<section.length;i++){
      const [d,z,tone]=section[i];
      for(let end=0;end<2;end++){
        const c=(side+end)%4;
        const x=(c===0||c===3?-1:1)*(W/2+d), y=(c<2?1:-1)*(H/2+d);
        const scale=z<0?1:1-z/D;
        const m=pos.length/3;
        pos.push(x*scale,y*scale,z);
        attr.push(d,side%2?y:x,tone,side);
        if(i>0&&end)ids.push(m-3,m-2,m,m,m-1,m-3);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('trim',new T.Float32BufferAttribute(attr,4));
  geo.setIndex(ids);
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,transparent:true,depthTest:true,depthWrite:true,forceSinglePass:true,
    vertexShader:`
      attribute vec4 trim;
      varying vec4 vTrim;
      void main(){
        vTrim=trim;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 vTrim;
      uniform vec2 angle;
      float hash(vec2 p){return fract(sin(dot(mod(p,101.),vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        float d=vTrim.x,x=vTrim.y,side=vTrim.w;
        float shine=side<.5?1.14:(side<1.5?.80+angle.x*.55:(side<2.5?.86:1.-angle.x*.6));
        float a=vTrim.z*shine;
        float noise=hash(floor(vec2(x,d)*1.3));
        if(d>5.&&d<8.6){
          vec2 b=vec2(mod(x,5.)-2.5,d-6.8);
          a*=.47+smoothstep(2.4,.15,length(b+vec2(.6,.65)))*1.25;
        }
        if(d>12.&&d<20.)a*=.94+.10*cos(x*1.6-d*.63);
        a*=(.92+.19*noise+.05*sin(.081*x)+.035*sin(.037*x+d*.13));
        a+=pow(max(0.,cos(x*.007+side+angle.x*5.)),8.)*.21*a;
        vec3 col=mix(vec3(.065,.039,.025),vec3(.99,.757,.4),clamp(a,0.,1.));
        col+=vec3(.025,.15,.39)*smoothstep(.85,1.24,a);
        gl_FragColor=vec4(col,1.);
      }`
  }));
  mesh.name='Gilded frame';mesh.renderOrder=12;
  return mesh;
}
