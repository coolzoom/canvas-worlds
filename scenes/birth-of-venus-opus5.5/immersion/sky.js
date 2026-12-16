import * as T from 'three';
import {SUN} from './art.js';

// The sky is painted once on the GPU into an equirectangular target, in linear light.
// Dawn rises behind the viewer: the light falls on Venus from the front left, as in the painting,
// and the western sky behind her holds the rose band that astronomers call the Belt of Venus.
export const LOOKUP = `
  vec2 equirect(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}`;
const PAINT = `
  uniform vec3 sun;
  varying vec2 vUv;
  float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<6;i++){s+=a*noise(p);p=m*p;a*=.5;}return s;}
  vec3 horizonTint(vec3 d){
    vec2 hd=normalize(d.xz+1e-5),hs=normalize(sun.xz);
    float az=dot(hd,hs);
    vec3 side=vec3(.80,.81,.88),toward=vec3(1.,.82,.63),away=vec3(.82,.78,.87);
    return az>0.?mix(side,toward,az*az):mix(side,away,az*az);
  }
  void main(){
    float lon=(vUv.x-.5)*6.2831853,lat=(vUv.y-.5)*3.1415927;
    vec3 d=vec3(cos(lon)*cos(lat),sin(lat),sin(lon)*cos(lat));
    float e=max(lat,0.),cs=dot(d,sun);
    vec2 hd=normalize(d.xz+1e-5),hs=normalize(sun.xz);
    float az=dot(hd,hs),anti=smoothstep(.15,1.,-az);
    vec3 horizon=horizonTint(d);
    vec3 col=mix(horizon,vec3(.30,.48,.75),pow(clamp(e/1.5708,0.,1.),.38));
    col=mix(col,vec3(.92,.77,.81),anti*smoothstep(.02,.07,e)*(1.-smoothstep(.10,.26,e))*.32);
    col=mix(col,vec3(.56,.61,.75),anti*(1.-smoothstep(0.,.045,e))*.5);
    col+=vec3(1.,.70,.40)*(.30*pow(max(cs,0.),5.)+.5*pow(max(cs,0.),40.));
    // Cumulus on a curved ceiling: denser in banks around the horizon, thin overhead.
    vec2 p=d.xz/(max(d.y,0.)+.09)*.6;
    float banks=.5+.5*sin(lon*2.+1.3)*sin(lon*3.-.4);
    vec2 q=p+vec2(fbm(p*.55+3.1),fbm(p*.55-7.7))*1.7;
    float n=fbm(q*.7)+.18*(1.-abs(fbm(q*2.6)*2.-1.)),limit=mix(.70,.50,banks);
    float cover=smoothstep(limit,limit+.16,n)*smoothstep(.0,.06,e)*(1.-smoothstep(.75,1.25,e));
    float lit=clamp(.55+(n-fbm((q+normalize(sun.xz)*.2)*.7)-.18*(1.-abs(fbm((q+normalize(sun.xz)*.2)*2.6)*2.-1.)))*3.2,0.,1.);
    vec3 cloud=mix(vec3(.62,.60,.72),vec3(1.,.95,.88),lit);
    cloud+=vec3(1.,.72,.45)*pow(max(cs,0.),4.)*.4*lit;
    cloud=mix(cloud,horizon,(1.-smoothstep(.0,.16,e))*.6);
    col=mix(col,cloud,cover*.9);
    // Towering cumulus along parts of the horizon, lit on the side that faces the sun.
    vec2 ring=vec2(cos(lon),sin(lon));
    float tower=.06+.22*fbm(ring*1.6+1.7)*smoothstep(.15,.75,sin(lon*2.+2.2)*.5+.5);
    float body=fbm(ring*4.5+vec2(0.,e*14.))+.25*fbm(ring*15.+vec2(e*40.,0.));
    float mass=smoothstep(tower,tower-.05,e)*smoothstep(.55,.75,body+.35*(1.-e/max(tower,.01)));
    float side=clamp(.5+.5*dot(vec2(-sin(lon),cos(lon)),normalize(vec2(-sun.z,sun.x))),0.,1.);
    vec3 heap=mix(vec3(.66,.60,.70),vec3(1.,.90,.80),clamp(side*.7+body*.5,0.,1.));
    col=mix(col,mix(heap,horizon,.25),mass*.85);
    // Distant mountains, lilac with haze, on two stretches of the horizon.
    float ridge=.008+.022*fbm(ring*3.+4.2)*smoothstep(.3,.7,sin(lon-.9)*.5+.5);
    col=mix(col,mix(vec3(.50,.53,.68),horizon,.45),smoothstep(ridge,ridge-.003,e)*step(0.,lat));
    // Short brush marks keep the large forms from looking airbrushed.
    float a=fbm(q*3.)*6.28,stroke=noise(mat2(cos(a),-sin(a),sin(a),cos(a))*p*vec2(14.,90.));
    col*=.975+.05*stroke;
    if(lat<0.)col=horizon*.92;
    gl_FragColor=vec4(pow(col,vec3(2.2)),1.);
  }`;

export function paintSky(renderer) {
  const big = renderer.capabilities.maxTextureSize >= 4096 && !/Mobi|Android/i.test(navigator.userAgent);
  const target = new T.WebGLRenderTarget(big ? 4096 : 2048, big ? 2048 : 1024, {
    type: T.HalfFloatType, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true,
    colorSpace: T.LinearSRGBColorSpace, depthBuffer: false
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: {sun: {value: SUN}}, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: PAINT
  }));
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(quad);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  quad.geometry.dispose(); quad.material.dispose();
  target.texture.mapping = T.EquirectangularReflectionMapping;
  const pmrem = new T.PMREMGenerator(renderer), env = pmrem.fromEquirectangular(target.texture).texture;
  pmrem.dispose();
  return {texture: target.texture, env};
}

export function dome(scene, texture) {
  const mesh = new T.Mesh(new T.SphereGeometry(420, 64, 32), new T.ShaderMaterial({
    uniforms: {sky: {value: texture}, sun: {value: SUN}}, side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}',
    fragmentShader: `uniform sampler2D sky;uniform vec3 sun;varying vec3 vD;${LOOKUP}
      void main(){
        vec3 d=normalize(vD);
        vec3 col=textureLod(sky,equirect(d),0.).rgb;
        float c=dot(d,sun);
        col+=vec3(1.4,1.1,.75)*smoothstep(.99955,.9998,c)+vec3(1.,.7,.4)*pow(max(c,0.),900.)*.8;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  scene.add(mesh);
  return mesh;
}
