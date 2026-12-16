// Bake the fraction of visible sky on the neutral tableau. Only ambient light is baked.
// Directional lights, glancing reflections and tint still follow view and live normals.
import {poses} from './poses.js';
import {actor} from './atelier.js';
import {unpack} from './rig.js';
import {model} from './pack.mjs';
import {vec} from '../immersion/art.js';
const bases=unpack(model),parts=poses.map(p=>actor(bases[p.type],p));
const size=1536,sw=size/12,depth=new Float32Array(size*size);
let count=0;
const meshes=[];
for(const a of parts){
 a.group.updateMatrixWorld(true);
 a.group.traverseVisible(o=>{
  if(!o.isMesh)return;
  const g=o.geometry,geo=g.clone().applyMatrix4(o.matrixWorld);
  const pos=geo.attributes.position.array,norm=geo.attributes.normal.array,n=pos.length/3,idx=g.index.array;
  const body=a.rig.geo===g;
  meshes.push({pos,norm,n,idx,body,offset:count,vis:new Float32Array(n),sum:new Float32Array(n)});
  count+=n;
 });
}
const px=new Float32Array(count),py=new Float32Array(count),pz=new Float32Array(count);
const maps=26;
for(let d=0;d<maps;d++){
 const y=2*(d+.5)/maps-1,l=Math.sqrt(1-y*y),a=2.39996323*d;
 const z=vec(l*Math.cos(a),y,l*Math.sin(a)),x=vec(z.z,0,-z.x).normalize(),v=z.clone().cross(x);
 depth.fill(-20);
 for(const {pos,n,offset,idx} of meshes){
  for(let i=0;i<n;i++){
   const h=pos[3*i],j=pos[3*i+1]-2.2,k=pos[3*i+2];
   px[offset+i]=(h*x.x+k*x.z)*sw+size/2;
   py[offset+i]=(h*v.x+j*v.y+k*v.z)*sw+size/2;
   pz[offset+i]=h*z.x+j*z.y+k*z.z;
  }
  for(let i=0;i<idx.length;i+=3){
   const a=offset+idx[i],b=offset+idx[i+1],c=offset+idx[i+2];
   const u=px[a],w=py[a],ax=px[b]-u,ay=py[b]-w,bx=px[c]-u,by=py[c]-w;
   const det=ax*by-bx*ay;if(Math.abs(det)<.01)continue;
   const x0=Math.max(0,Math.ceil(Math.min(u,px[b],px[c]))),x1=Math.min(size-1,Math.floor(Math.max(u,px[b],px[c])));
   const y0=Math.max(0,Math.ceil(Math.min(w,py[b],py[c]))),y1=Math.min(size-1,Math.floor(Math.max(w,py[b],py[c])));
   for(let j=y0;j<=y1;j++)for(let k=x0;k<=x1;k++){
    const s=((k-u)*by-(j-w)*bx)/det,t=(ax*(j-w)-ay*(k-u))/det;
    if(s<0||t<0||s+t>1)continue;
    const value=pz[a]*(1-s-t)+pz[b]*s+pz[c]*t,m=j*size+k;
    if(value>depth[m])depth[m]=value;
   }
  }
 }
 for(const {n,offset,norm,vis,sum,body} of meshes){
  if(!body)continue;
  for(let i=0;i<n;i++){
   const cos=z.x*norm[i*3]+z.y*norm[i*3+1]+z.z*norm[i*3+2];if(cos<=0)continue;
   const j=offset+i,m=Math.round(py[j])*size+Math.round(px[j]),w=cos*(1+.35*z.y);
   const dz=depth[m]-pz[j];
   sum[i]+=w;
   vis[i]+=w*(dz<.008/cos || dz>1.08?1:Math.min(1,dz*.84));
  }
 }
}
const out=[];
for(const {n,vis,sum,idx,body} of meshes)if(body){
 const v=Float32Array.from(vis,(j,i)=>sum[i]?j/sum[i]:1);
 const tmp=new Float32Array(n),deg=new Uint16Array(n);
 for(const x of idx)deg[x]++;
 for(let pass=0;pass<4;pass++){
  tmp.fill(0);
  for(let i=0;i<idx.length;i+=3){
   const a=idx[i],b=idx[i+1],c=idx[i+2];
   tmp[a]+=v[b]+v[c];tmp[b]+=v[a]+v[c];tmp[c]+=v[b]+v[a];
  }
  for(let j=0;j<n;j++)v[j]=v[j]*.5+.25*tmp[j]/deg[j];
 }
 out.push(Buffer.from(Uint8Array.from(v,x=>Math.round(x*255))));
}
export const ao=Buffer.concat(out).toString('base64');
