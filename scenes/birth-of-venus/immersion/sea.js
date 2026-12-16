import * as T from 'three';
import {add,vec,surface} from './art.js';

const atmosphere=`
 uniform sampler2D clouds,west;
 const vec3 sun=vec3(-.337,.169,-.926);
 vec3 firmament(vec3 ray){
   float longitude=atan(ray.x,-ray.z);
   float alt=asin(clamp(ray.y,-1.,1.));
   float v=clamp(.118+alt*.816,.115,.992);
   float x=.492+longitude*.325;
   // The painted horizon sweeps across the front hemisphere. In the west
   // use the violet bank of clouds so there is just one sun.
   float u=clamp(1.-abs(1.-abs(x)),.001,.999);
   vec3 sky=texture2D(clouds,vec2(u,v)).rgb;
   float amt=smoothstep(1.32,1.77,abs(longitude));
   vec3 rear=texture2D(west,vec2(.5+atan(-ray.x,ray.z)*.288,v-.021)).rgb;
   sky=mix(sky,rear,amt);
   sky=mix(sky,vec3(.243,.438,.679),smoothstep(.76,1.565,alt)*.93);
   sky=mix(sky,vec3(.96,.805,.705),.38*(1.-smoothstep(-.02,.04,alt)));
   sky+=vec3(.125,.092,.058)*pow(max(0.,dot(ray,sun)),26.);
   return sky;
 }`;

const swell=`
 uniform float time;
 float swell(vec2 p){
   float t=time;
   return .047*sin(dot(p,vec2(.81,1.48))+t*1.12)
         +.027*sin(dot(p,vec2(-1.28,1.01))+t*1.25)
         +.019*sin(dot(p,vec2(-.87,3.54))+t*2.15)
         +.008*sin(dot(p,vec2(4.79,4.84))+t*2.52)
         +.006*sin(dot(p,vec2(3.21,-6.27))-t*2.67);
 }`;

export function sea(scene,clouds,west,renderer,ensemble=false){
  const clock={value:0},tCloud={value:clouds},castId={value:-1};
  const space=add(scene,new T.SphereGeometry(385,64,32),new T.ShaderMaterial({
    uniforms:{clouds:tCloud,west:{value:west}},
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}`,
    fragmentShader:`varying vec3 ray;`+atmosphere+`
    void main(){gl_FragColor=vec4(firmament(normalize(ray)),1.);}`
  }));
  space.frustumCulled=false;space.renderOrder=-5;
  const target=new T.WebGLRenderTarget(856,540,{depthBuffer:true});
  const mirror=new T.PerspectiveCamera(),project=new T.Matrix4(),direction=vec();
  const waterMat=new T.ShaderMaterial({
    uniforms:{time:clock,castId,clouds:tCloud,west:{value:west},reflection:{value:target.texture},
      project:{value:project},useMirror:{value:1}},
    side:T.DoubleSide,
    vertexShader:swell+`
    varying vec3 P;
    varying vec4 refl;
    uniform mat4 project;
    void main(){
      P=(modelMatrix*vec4(position,1.)).xyz;
      P.y=swell(P.xz);
      refl=project*vec4(P.x,0.,P.z,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader:(ensemble?'#define ENSEMBLE\n':'')+atmosphere+swell+`
    varying vec3 P;
    varying vec4 refl;
    uniform sampler2D reflection;
    uniform float useMirror,castId;
    float hash(vec2 p){
      vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p){
      vec2 k=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(hash(k),hash(k+vec2(1,0)),u.x),mix(hash(k+vec2(0,1)),hash(k+1.),u.x),u.y);
    }
    float wrinkle(vec2 p){
      float a=noise(p*vec2(2.4,4.1)+time*vec2(.25,.42));
      a+=.43*noise(p*vec2(5.,12.)+a-time*.6);
      a+=.21*noise(p*vec2(17.,29.)+time*.87);
      return a;
    }
    float foam(vec2 p,float d){
      float n=noise(p*3.-time*.23)+.48*noise(p*13.+time*.5);
      float rings=sin(d*16.-time*2.5+n*3.)*.45+.55;
      float cell=abs(noise(p*19.-n+time*.3)-.47);
      return smoothstep(.57,1.04,n*rings+.21)*(1.-smoothstep(.5,1.1,d))*(1.-.84*smoothstep(.03,.24,cell));
    }
    void main(){
      vec2 p=P.xz;
      vec3 V=normalize(cameraPosition-P);
      float range=length(cameraPosition-P);
      float detail=1.-smoothstep(4.,38.,range);
      float l=swell(p-vec2(.033,0)),r=swell(p+vec2(.033,0)),u=swell(p-vec2(0,.033)),d=swell(p+vec2(0,.033));
      vec2 grad=vec2(l-r,u-d)/.066;
      float a=wrinkle(p);
      grad+=vec2(a-wrinkle(p+vec2(.028,0)),a-wrinkle(p+vec2(0,.028)))*(.23+.35*detail);
      vec3 N=normalize(vec3(grad.x,1.,grad.y));
      float fres=pow(max(0.,1.-max(0.,dot(N,V))),3.7);
      vec3 R=reflect(-V,N);
      vec3 env=firmament(normalize(vec3(R.x,abs(R.y),R.z)));
      vec2 uv=refl.xy/refl.w*.5+.5;
      vec2 offset=grad*(.043+.045*detail)+vec2(0.,P.y*.022);
      vec2 uvM=uv+offset;
      vec2 m=smoothstep(vec2(.0),vec2(.06),min(uvM,1.-uvM));
      vec3 reflected=texture2D(reflection,clamp(uvM,.001,.999)).rgb;
      float mask=useMirror*m.x*m.y*step(.01,refl.w);
      env=mix(env,reflected,mask*.9);
      float light=.48+.24*sin(.62*p.x+.9*p.y+time*.35)+.27*noise(.57*p+time*.06);
      vec3 base=mix(vec3(.021,.20,.27),vec3(.078,.55,.546),light);
      base+=.025*sin(4.*p.y+time+a)+.09*(a-.6)+P.y*.36;
      float sx=length(vec2(p.x*.76,p.y+.1));
      float shadow=(1.-smoothstep(.42,1.88,sx));
      #ifdef ENSEMBLE
      float bank=min(length((p-vec2(-2.42,-.62))*vec2(.82,1.13)),length((p-vec2(2.62,-.69))*vec2(.59,1.08)));
      float front=min(length(p-vec2(-2.37,2.14)),length((p-vec2(1.7,2.06))*vec2(.68,1.17)));
      float coast=min(bank,front);
      if(castId>=0.){
       coast=12.;
       if(castId>0.)shadow=0.;
       if(castId>0.&&castId<3.)coast=length(p-vec2(-2.44,-.58));
       if(castId>=3.&&castId<6.)coast=length((p-vec2(2.64,-.74))*vec2(.73,1.));
       if(castId==6.)coast=length(p-vec2(-2.37,2.14));
       if(castId==7.||castId==8.)coast=length((p-vec2(1.7,2.06))*vec2(.68,1.17));
      }
      shadow=max(shadow,1.-smoothstep(.34,1.08,coast));
      #endif
      base*=1.-.72*shadow;
      float w=(.205+fres*.73)*(1.-shadow*.3);
      vec3 color=mix(base,env,w);
      // Foam collects on the wave immediately outside the shell lip.
      float e=length((p-vec2(0.,.03))*vec2(.74,1.));
      float froth=foam(p,abs(e-1.25)*1.3);
      #ifdef ENSEMBLE
      if(castId>0.)froth=0.;
      froth+=.84*foam(p,abs(coast-.59)*1.62);
      #endif
      froth+=.21*smoothstep(.074,.10,P.y)*smoothstep(.61,.9,a);
      color=mix(color,vec3(.94,.972,.923),clamp(froth,0.,.86));
      float spec=max(dot(R,sun),0.);
      float trail=pow(max(0.,dot(normalize(R.xz),normalize(sun.xz))),18.);
      color+=vec3(1.,.72,.41)*(.27*pow(spec,36.)+1.15*pow(spec,290.)+.10*trail);
      color+=vec3(1.,.9,.76)*(.068+.55*trail)*smoothstep(.82,.99,noise(p*vec2(24.,85.)+time*.7))*smoothstep(.22,.91,spec);
      color=mix(color,vec3(.682,.731,.76),smoothstep(25.,174.,range)*.83);
      gl_FragColor=vec4(color,1.);
    }`
  });
  const geo=surface(276,175,(s,t)=>{
    const r=t*(13.+205.*t**5);return [r*Math.cos(s*6.28318530718),0,r*Math.sin(s*6.28318530718)];
  });
  const surfaceMesh=add(scene,geo,waterMat);
  surfaceMesh.frustumCulled=false;
  function update(time,camera){
    clock.value=time;
    const pos=camera.getWorldPosition(vec());
    surfaceMesh.position.set(pos.x,0,pos.z);
    waterMat.uniforms.useMirror.value=renderer.xr.isPresenting?0:1;
    if(renderer.xr.isPresenting)return;
    camera.getWorldDirection(direction);
    mirror.position.set(pos.x,-pos.y,pos.z);
    direction.y*=-1;
    mirror.lookAt(direction.add(mirror.position));
    mirror.fov=Math.min(155,camera.fov*1.2);mirror.aspect=camera.aspect;
    mirror.near=.04;mirror.far=460;
    mirror.updateProjectionMatrix();mirror.updateMatrixWorld();
    project.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    surfaceMesh.visible=false;
    renderer.setRenderTarget(target);renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    surfaceMesh.visible=true;
  }
  update.setCast=id=>castId.value=id??-1;
  return update;
}
