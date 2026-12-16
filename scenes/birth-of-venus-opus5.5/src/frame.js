import * as T from 'three';
import {W, H, D} from './relief.js';

// Cross-section of the moulding: [offset beyond the canvas edge, height toward the viewer, ornament band].
// Bands: 0 plain, 1 pearl beads, 2 egg and dart, 3 acanthus, 4 back of the frame.
const profile = [
  [-6, 1, 0], [-5, 6, 0], [-3.5, 8.5, 1], [-1, 9, 1], [1.2, 7.5, 0], [3, 8.4, 0], [5.5, 12, 2], [8.5, 15.5, 2], [11.5, 16, 2],
  [13.5, 14, 0], [15.5, 11.5, 0], [19, 11, 0], [22, 13.5, 0], [25, 19.5, 3], [29, 24.5, 3], [33, 26, 3], [37, 23.5, 3],
  [40, 18.5, 0], [42, 19.5, 1], [44.5, 19.5, 1], [46.5, 16, 0], [48, 11, 0], [48, -10, 4], [48, -34, 4]
];
export const rim = 48;

export function frame(uniforms) {
  const pos = [], nrm = [], orn = [], ids = [];
  const flat = profile.map(([d, z], i) => {
    const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)];
    const td = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(td, tz) || 1;
    return [-tz / l, td / l];
  });
  for (let side = 0; side < 4; side++) {
    // Outward direction and the direction along the rail for each side: top, right, bottom, left.
    const out = [[0, 1], [1, 0], [0, -1], [-1, 0]][side], along = [[1, 0], [0, -1], [-1, 0], [0, 1]][side];
    const half = side % 2 ? H / 2 : W / 2, reach = side % 2 ? W / 2 : H / 2;
    profile.forEach(([d, z, band], i) => {
      const [nd, nz] = flat[i];
      for (const end of [-1, 1]) {
        const s = end * (half + d), m = reach + d;
        pos.push(out[0] * m + along[0] * s, out[1] * m + along[1] * s, z);
        nrm.push(out[0] * nd, out[1] * nd, nz);
        orn.push(s, d, band, side);
      }
      if (i) {
        const k = pos.length / 3 - 4;
        ids.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    });
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('ornament', new T.Float32BufferAttribute(orn, 4));
  geo.setIndex(ids);
  const mesh = new T.Mesh(geo, new T.ShaderMaterial({
    uniforms, side: T.DoubleSide,
    vertexShader: `
      attribute vec4 ornament; varying vec4 vOrn; varying vec3 vN, vP;
      void main(){
        vOrn=ornament; vN=normal;
        vP=vec3(position.xy*(1.-position.z/${D.toFixed(1)}),position.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);
      }`,
    fragmentShader: `
      uniform vec3 light, eye; varying vec4 vOrn; varying vec3 vN, vP;
      float hash(vec2 p){p=fract(p*vec2(.1031,.1103));p+=dot(p,p.yx+33.3);return fract((p.x+p.y)*p.x);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      float relief(float s,float d,float band){
        if(band<.5)return 0.;
        if(band<1.5){float p=fract(s/3.2)-.5;return sqrt(max(0.,.2-p*p))*1.6;}
        if(band<2.5){ // egg and dart
          float p=fract(s/9.)-.5,q=(d-8.5)/3.6;
          float egg=1.-smoothstep(.55,1.,length(vec2(p*2.4,q)));
          float dart=(1.-smoothstep(.0,.06,abs(abs(p)-.47)))*(1.-smoothstep(.2,1.,abs(q)));
          return egg*.9+dart*.6;
        }
        if(band<3.5){ // acanthus, alternating leaves along the torus
          float p=fract(s/24.)*2.-1.,q=(d-31.)/6.;
          float leaf=(1.-smoothstep(.3,1.,abs(q)+.35*abs(p)))*(.6+.4*cos(p*18.+q*3.));
          return leaf*(1.-smoothstep(.7,1.,abs(p)))+.25*cos(p*6.28318)*(1.-abs(q));
        }
        return 0.;
      }
      void main(){
        float s=vOrn.x,d=vOrn.y,band=vOrn.z;
        float h=relief(s,d,band);
        vec3 n=normalize(vN);
        // Bump from screen derivatives of the carved height.
        vec3 dpx=dFdx(vP),dpy=dFdy(vP);float hx=dFdx(h),hy=dFdy(h);
        vec3 r1=cross(dpy,n),r2=cross(n,dpx);float det=dot(dpx,r1);
        if(abs(det)>1e-6)n=normalize(abs(det)*n-sign(det)*(hx*r1+hy*r2)*2.5);
        float wear=noise(vec2(s*.05,d*.3))*.6+noise(vec2(s*.31,d*1.7))*.4;
        float hollow=band>3.5?1.:smoothstep(.05,.0,h)*(band>.5?1.:.35);
        vec3 gold=vec3(.93,.70,.36),bole=vec3(.42,.14,.07);
        vec3 base=mix(gold,bole,smoothstep(.62,.86,wear)*.55+hollow*.12);
        float diff=max(dot(n,light),0.);
        vec3 r=reflect(-eye,n);
        float env=.35+.65*smoothstep(-.3,.9,r.y)+.25*smoothstep(.7,1.,r.z);
        float spec=pow(max(dot(normalize(light+eye),n),0.),36.+60.*smoothstep(.2,1.,h));
        vec3 col=base*(.16+.62*diff)+base*env*.38+vec3(1.,.9,.7)*spec*.8*(1.-.5*hollow);
        if(band>3.5)col=vec3(.07,.045,.03)*(.6+.4*diff);
        gl_FragColor=vec4(col,1.);
      }`
  }));
  mesh.name = '描金画框';
  mesh.renderOrder = 20;
  return mesh;
}
