import * as T from 'three';
import {strata} from './contours.js';

export const W=1000, H=5670/4014*W, D=3550, rim=29;
const nx=501, ny=Math.round(H/2)+1, N=nx*ny, dx=W/(nx-1), dy=H/(ny-1);
const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};

function rasterize() {
  const c=document.createElement('canvas');
  c.width=nx; c.height=ny;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.translate(.5,.5);g.scale(1/dx,1/dy);
  const front=new Uint8Array(N);
  const masks=strata.map(({path},i)=>{
    if(!path) return new Uint8Array(N).fill(1);
    g.clearRect(-5,-5,W+10,H+10);
    g.fill(new Path2D(path),'evenodd');
    const data=g.getImageData(0,0,nx,ny).data, mask=new Uint8Array(N);
    for(let k=0;k<N;k++)if(data[k*4+3]>=110){mask[k]=1;front[k]=i}
    return mask;
  });
  return {front,masks};
}

// Two chamfer passes measure distance to the nearest point of a mask.
function distanceTo(seed) {
  const d=new Float32Array(N);
  for(let k=0;k<N;k++){d[k]=seed(k)?0:1e4}
  function relax(k,j,w) {
    if(d[j]+w<d[k]) {d[k]=d[j]+w}
  }
  for(let pass=0;pass<2;pass++){
    const step=pass?-1:1;
    for(let n=0;n<N;n++){
      const k=pass?N-1-n:n;
      if(!d[k])continue;
      const prev=k-step*nx,x=k%nx;
      if(x!== (pass?nx-1:0)) {relax(k,k-step,2);relax(k,prev-step,2.828)}
      relax(k,prev,2);
      if(x!== (pass?0:nx-1))relax(k,prev+step,2.828);
    }
  }
  return {d};
}

function heights(layer,index,edge) {
  const h=new Float32Array(N);
  for(let j=0,k=0;j<ny;j++){
    const y=j*dy;
    for(let i=0;i<nx;i++,k++){
      const x=i*dx;
      const sea=smooth(848,1450,y);
      let z=layer.base;
      if(index===0) z+=sea*(118+2*Math.sin(.073*y+.01*x)+1.2*Math.sin(.212*y+.003*x));
      else {
        z+=Math.min(16,layer.base*.16)*smooth(0,38,edge[k]);
        if(index===5)z-=27*smooth(810,1140,y); // contact with the shell
        if(index===6)z-=14*smooth(1200,1370,y);
      }
      h[k]=z;
    }
  }
  // Rounded forms, independent of the light and dark paint on the photograph.
  for(const [x0,y0,x1,y1,r,a] of layer.ridges) {
    const vx=x1-x0,vy=y1-y0,len=vx*vx+vy*vy||1;
    const top=Math.max(0,Math.floor((Math.min(y0,y1)-2.5*r)/dy));
    const bottom=Math.min(ny,(Math.max(y0,y1)+2.5*r)/dy);
    const left=Math.max(0,Math.floor((Math.min(x0,x1)-2.5*r)/dx));
    const right=Math.min(nx,(Math.max(x0,x1)+2.5*r)/dx);
    for(let j=top;j<bottom;j++){
      for(let i=left;i<right;i++){
        const x=i*dx-x0,y=j*dy-y0,t=Math.min(1,Math.max(0,(x*vx+y*vy)/len));
        h[j*nx+i]+=a*Math.exp(-((x-t*vx)**2+(y-t*vy)**2)/(r*r));
      }
    }
  }
  for(let k=0;k<N;k++){
    const x=(k%nx)*dx,y=Math.floor(k/nx)*dy;
    // The image meets the rebate of the frame on every side.
    // Let the reference plane follow the recession of the water. Otherwise
    // a large absolute z close to the rim shears the foreground at oblique angles.
    const datum=6+26*smooth(60,540,y)+84*smooth(835,1250,y);
    const offset=h[k]-datum;
    const inset=Math.min(x,W-x,y,H-y);
    h[k]=offset*smooth(0,Math.max(136,Math.abs(offset)*2.1),inset);
  }
  return h;
}


// Low-frequency support for the narrow strips revealed by parallax.
// Push trustworthy samples up a pyramid, then interpolate from coarse to
// fine through missing cells. The original photograph stays on the surface.
function supportField(index,front,pixels) {
  if(index===strata.length-1)return null;
  const clearance=distanceTo(k=>front[k]>index).d;
  const base=new Float32Array(N*4);
  for(let k=0;k<N;k++){
    const t=k*4;
    if(front[k]===index&&clearance[k]>9){
      base[t]=pixels[t]/255; base[t+1]=pixels[t+1]/255; base[t+2]=pixels[t+2]/255;
      base[t+3]=1;
    }
  }
  function fill(a,w,h){
    if(w<2&&h<2)return;
    const u=Math.ceil(w/2),v=Math.ceil(h/2),b=new Float32Array(u*v*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4,t=((y>>1)*u+(x>>1))*4;
      for(let j=0;j<3;j++)b[t+j]+=a[i+j]*a[i+3];
      b[t+3]+=a[i+3];
    }
    for(let t=0;t<b.length;t+=4){
      if(!b[t+3])continue;
      for(let j=0;j<3;j++)b[t+j]/=b[t+3];
      b[t+3]=Math.min(1,b[t+3]*.4);
    }
    fill(b,u,v);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4;if(a[i+3]>=1)continue;
      const X=Math.max(0,x*.5-.25),Y=Math.max(0,y*.5-.25);
      const x0=Math.floor(X),y0=Math.floor(Y),fx=X-x0,fy=Y-y0;
      const k=(y0*u+x0)*4, right=x0+1<u?4:0, down=y0+1<v?4*u:0;
      for(let j=0;j<3;j++){
        const upper=b[k+j]*(1-fx)+b[k+right+j]*fx;
        const lower=b[k+down+j]*(1-fx)+b[k+right+down+j]*fx;
        a[i+j]=a[i+j]*a[i+3]+(upper*(1-fy)+lower*fy)*(1-a[i+3]);
      }
    }
  }
  fill(base,nx,ny);
  if(index===0){
    // Carry the horizontal changes in sea colour across the occluded band.
    // A coarse pyramid alone would blend the horizon and the water together.
    for(let j=415;j<ny;j++){
      const start=j*nx;
      let left=-1, right=0;
      for(let x=0;x<nx;x++){
        const k=start+x;
        if(clearance[k]>9){left=x;continue}
        if(right<x)right=x;
        while(right<nx&&clearance[start+right]<=9)right++;
        const a=x-left,b=right-x;
        const f1=left<0?0:1-smooth(5,46,a);
        const f2=right===nx?0:1-smooth(5,46,b);
        const blend=.94*smooth(415,451,j)*Math.max(f1,f2);
        if(!blend)continue;
        const m=(start+Math.max(0,left-Math.floor(a*.36)))*4;
        const n=(start+Math.min(nx-1,right+Math.floor(b*.36)))*4;
        for(let l=0;l<3;l++){
          const tone=(pixels[m+l]*f1+pixels[n+l]*f2)/((f1+f2)*255);
          base[4*k+l]+=(tone-base[4*k+l])*blend;
        }
      }
    }
  }
  for(let k=0;k<N;k++)base[4*k+3]=1-smooth(3,10,clearance[k]);
  return base;
}

function layerGeometry(index,front,mask,pixels) {
  const inside=index?distanceTo(k=>!mask[k]).d:null;
  const outside=index?distanceTo(k=>mask[k]).d:null;
  const backing=supportField(index,front,pixels);
  const h=heights(strata[index],index,inside);
  const g=new T.BufferGeometry(), map=new Int32Array(N).fill(-1);
  let count=0;
  for(let k=0;k<N;k++)if(!index||outside[k]<=14)map[k]=count++;
  const pos=new Float32Array(count*3),extra=new Float32Array(count*4),slope=new Float32Array(count*2);
  const matte=new Float32Array(count);
  const ids=new Uint32Array(6*(nx-1)*(ny-1));
  let p=0;
  for(let k=0;k<N;k++){
    const m=map[k];
    if(m<0)continue;
    const i=k%nx,j=Math.floor(k/nx);
    pos.set([i*dx-W/2,H/2-j*dy,h[k]],3*m);
    if(backing) {
      extra[m*4]=backing[k*4];extra[m*4+1]=backing[k*4+1];
      extra[m*4+2]=backing[k*4+2];extra[m*4+3]=backing[k*4+3];
    }
    matte[m]=index?inside[k]-outside[k]:20;
    if(i>2&&i<nx-3&&j>2&&j<ny-3){
      slope.set([(h[k-3]-h[k+3])/(6*dx),(h[k+3*nx]-h[k-3*nx])/(6*dy)],m*2);
    }
    if(i<nx-1&&j<ny-1){
      const b=map[k+1],c=map[k+nx],d=map[k+nx+1];
      if(b>=0&&c>=0&&d>=0) {
        ids[p++]=m;ids[p++]=c;ids[p++]=b;ids[p++]=b;ids[p++]=c;ids[p++]=d;
      }
    }
  }
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('support',new T.BufferAttribute(extra,4));
  g.setAttribute('matte',new T.BufferAttribute(matte,1));
  g.setAttribute('slope',new T.BufferAttribute(slope,2));
  g.setIndex(new T.BufferAttribute(ids.slice(0,p),1));
  return g;
}

export function relief(texture,uniforms) {
  const group=new T.Group();
  const {front,masks}=rasterize();
  const c=document.createElement('canvas');
  c.width=nx;c.height=ny;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(texture.image,0,0,nx,ny);
  const pixels=ctx.getImageData(0,0,nx,ny).data;
  const mat=new T.ShaderMaterial({
    uniforms:{...uniforms, painting:{value:texture},size:{value:new T.Vector2(W,H)},distance0:{value:D}},
    side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      attribute float matte;
      attribute vec4 support;
      attribute vec2 slope;
      varying float vMatte;
      varying vec4 vSupport;
      varying vec2 vUV;
      varying float vLight;
      uniform vec2 size;
      uniform vec2 angle;
      uniform float strength;
      uniform float distance0;
      void main(){
        vSupport=support;
        vSupport.w*=smoothstep(0.,.042,length(angle)*strength);
        vMatte=matte;
        vUV=position.xy/size+.5;
        float z=position.z*strength;
        // Reproject to keep all layers exactly registered at a frontal view.
        vec3 p=vec3(position.xy*(1.-z/distance0),z);
        vLight=1.+strength*clamp(dot(normalize(vec3(slope,1.)).xy,angle)*.46,-.13,.13);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D painting;
      varying float vMatte;
      varying vec4 vSupport;
      varying vec2 vUV;
      varying float vLight;
      void main() {
        float coverage=smoothstep(-10.,-1.,vMatte);
        vec3 rgb=texture2D(painting,vUV).rgb;
        if(coverage<=0.)discard;
        vec2 p=fract(floor(vUV*vec2(1700.,2400.))*vec2(.1031,.11369));
        p+=dot(p,p.yx+19.19);
        float grain=(fract((p.x+p.y)*p.x)-.5)*.045;
        rgb=mix(rgb,vSupport.rgb+grain,vSupport.w);
        gl_FragColor=vec4(rgb*vLight,coverage);
      }`
  });
  strata.forEach((s,i)=>{
    const mesh=new T.Mesh(layerGeometry(i,front,masks[i],pixels),mat);
    mesh.name=s.name;mesh.renderOrder=i;group.add(mesh);
  });
  return group;
}
