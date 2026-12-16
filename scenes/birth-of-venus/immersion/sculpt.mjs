// The sculpture is authored in the coordinates of the painting's 1000-unit study.
// Each section describes altitude, centre, transverse radius and sagittal radius.
// A narrow volumetric grid lets adjoining anatomical forms meet smoothly.
import {triTable,edgeTable} from 'three/addons/objects/MarchingCubes.js';
import {writeFileSync} from 'node:fs';
const x0=254,y0=324,z0=-168,step=2.35;
const X=155,Y=358,Z=133,P=X*Y,field=new Float32Array(P*Z).fill(-1000);
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function sculpt(x1,x2,y1,y2,z1,z2,k,evalAt){
  const first=(p,c)=>Math.max(1,Math.floor((p-k-4-c)/step));
  const last=(p,c,s)=>Math.min(s-2,Math.ceil((p+k+4-c)/step));
  for(let l=first(z1,z0);l<=last(z2,z0,Z);l++){
    for(let j=first(y1,y0);j<=last(y2,y0,Y);j++){
      for(let i=first(x1,x0);i<=last(x2,x0,X);i++){
        const id=l*P+j*X+i;
        const b=evalAt(x0+i*step,y0+j*step,z0+l*step),a=field[id];
        const d=Math.max(0,k-Math.abs(a-b));
        field[id]=Math.max(a,b)+d*d/(4*k);
      }
    }
  }
}
function oval(x,y,z,rx,ry,rz,k=6){
  sculpt(x-rx,x+rx,y-ry,y+ry,z-rz,z+rz,k,(a,b,c)=>
    (1-Math.hypot((a-x)/rx,(b-y)/ry,(c-z)/rz))*Math.min(rx,ry,rz));
}
function loft(rows,k){
  for(let j=1;j<Y-1;j++){
    const y=y0+j*step, s=rows.findIndex(r=>r[0]>=y);
    if(s<=0)continue;
    const a=rows[s-1],b=rows[s],t=(y-a[0])/(b[0]-a[0]);
    const v=a.map((n,u)=>{
      const prev=rows[Math.max(0,s-2)][u],next=rows[Math.min(s+1,rows.length-1)][u];
      return n+(b[u]-n)*t*t*(3-2*t)+.5*t*(1-t)*((b[u]-prev)*(1-t)-(next-n)*t);
    });
    const [,cx,cz,rx,rz]=v;
    for(let l=Math.max(1,Math.floor((cz-rz-z0-k-4)/step));l<=Math.min(Z-2,(cz+rz-z0+k+4)/step);l++)
      for(let i=Math.max(1,Math.floor((cx-rx-x0-k-4)/step));i<=Math.min(X-2,(cx+rx-x0+k+4)/step);i++){
        const id=l*P+j*X+i;
        const a=field[id],b=(1-Math.hypot((x0+i*step-cx)/rx,(z0+l*step-cz)/rz))*Math.min(rx,rz);
        const d=Math.max(0,k-Math.abs(a-b));
        field[id]=Math.max(a,b)+d*d/(4*k);
      }
  }
}
function bridge(rows,k=4){
  for(let n=1;n<rows.length;n++){
    const [x,y,z,r]=rows[n-1],[u,v,w,s]=rows[n];
    const a=u-x,b=v-y,c=w-z,L=a*a+b*b+c*c;
    sculpt(Math.min(x-r,u-s),Math.max(x+r,u+s),Math.min(y-r,v-s),Math.max(y+r,v+s),
      Math.min(z-r,w-s),Math.max(z+r,w+s),k,(i,j,l)=>{
      const t=clamp(((i-x)*a+(j-y)*b+(l-z)*c)/L,0,1);
      return r+t*(s-r)-Math.hypot(x+t*a-i,y+t*b-j,z+t*c-l);
    });
  }
}
// Axial twist, raised shoulder line and contrapposto.
loft([[465,443,3,7,9],[477,444,4,27,26],[489,443,2,63,34],
 [507,441,0,81,39],[534,436,1,71,42],[567,432,0,64,44],[601,427,-1,58,43],
 [624,430,0,56,41],[647,438,5,63,45],[672,449,7,74,51],[704,455,5,79,56],
 [728,456,3,76,51],[749,457,1,54,36],[763,456,-2,21,21],[772,455,-1,2,2]],13);
oval(395,555,32,28,30,22,18);oval(465,555,34,32,29,25,17);
oval(420,716,-26,45,46,35,15);oval(489,717,-30,43,42,35,15);
loft([[690,413,3,5,12],[718,418,7,39,44],[749,422,13,43,57],[789,424,17,45,56],
 [831,428,23,41,48],[875,437,31,34,37],[899,441,36,29,32],[920,439,33,27,29],
 [958,429,22,28,34],[991,423,13,25,30],[1035,420,4,20,20],
 [1064,420,1,15,16],[1082,418,3,15,17],[1095,416,5,11,13],[1104,416,4,2,2]],9);
loft([[688,489,-2,3,7],[724,494,-4,40,47],[762,499,-6,43,54],[805,500,-7,38,47],
 [858,491,-6,31,35],[902,481,-7,24,28],[926,480,-11,24,23],[961,478,-21,25,33],
 [1005,466,-29,22,28],[1057,451,-35,16,19],[1090,446,-37,15,16],[1107,446,-37,13,16],[1115,445,-36,3,4]],7);
bridge([[418,1082,4,15],[403,1098,19,15],[385,1111,33,15],[370,1119,40,11]],6);
oval(378,1122,37,22,9,16,3);oval(416,1091,-6,13,12,16,5);
bridge([[446,1090,-35,15],[446,1110,-23,16],[450,1124,-2,14]],6);
oval(449,1129,3,21,11,20,5);oval(447,1124,-40,15,14,16,7);
for(let n=0;n<5;n++){
 oval(435+8*n,1132+n*.55,21-n*1.7,5.5-n*.42,7,9,2);
 oval(362+5*n,1121+n*.45,34+n*4,5.4,6,6,2);
}
// Neck, jaw, brow and profile. The face is turned down and to the right.
bridge([[439,493,2,26],[447,463,3,23],[467,437,10,26]],10);
loft([[395,480,-1,2,2],[402,481,0,26,32],[418,481,2,39,40],[435,480,3,42,45],
 [450,477,6,39,44],[464,474,11,32,37],[477,473,19,24,28],[486,475,29,14,17],[490,476,34,4,6]],6);
oval(494,450,34,16,16,15,8);
bridge([[508,442,33,6],[505,455,44,5],[506,466,45,4.2]],3);
oval(502,465,46,6,4,5,3);
oval(490,475,45,8,3,4,2);oval(488,479,44,8,3,4,2);
oval(474,483,40,9,7,8,4);
oval(460,435,45,6,11,4,3);
bridge([[490,427,44,4],[505,433,42,5],[516,437,35,5]],4);
// Arms are separated in depth from the face and the gathered hair.
bridge([[389,502,-1,24],[353,498,-13,22],[328,490,-31,20],[300,476,-46,17]],8);
bridge([[300,476,-46,17],[331,458,-51,20],[367,445,-50,17],[394,435,-48,14]],5);
oval(406,435,-46,24,17,10,6);
for(let n=0;n<4;n++)bridge([[409,425+n*6,-48,4.6],[422,424+n*6,-47,4],[429,427+n*6,-43,3.8]],2);
bridge([[497,512,0,25],[524,492,5,23],[550,461,18,21],[569,443,25,17]],9);
bridge([[569,442,25,17],[549,420,30,20],[507,397,27,16],[479,378,21,13]],5);
bridge([[479,378,21,13],[466,369,13,12],[458,356,6,9]],5);
for(let i=0;i<4;i++)bridge([[459,358,13-i*5,4],[455,349,12-i*5,4],[447,349,10-i*5,3.6],[441,351,7-i*5,2.7]],1.8);
bridge([[466,372,20,6],[458,367,24,4],[448,374,21,3.5]],2);

// March the zero level. Shared lattice edges yield an indexed, closed surface.
const shifts=[0,1,X+1,X,P,P+1,P+X+1,P+X];
const edgeEnds=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
const vertices=[],triangles=[],edges=new Map(),tmp=new Int32Array(12);
function vertex(i,j){
 if(i>j)[i,j]=[j,i];
 const id=i*3+(j-i===1?0:j-i===X?1:2);
 if(edges.has(id))return edges.get(id);
 const t=field[i]/(field[i]-field[j]),idx=vertices.length/3;
 vertices.push(x0+step*(i%X+(j-i===1?t:0)),y0+step*(Math.floor(i/X)%Y+(j-i===X?t:0)),z0+step*(Math.floor(i/P)+(j-i===P?t:0)));
 edges.set(id,idx);return idx;
}
for(let l=0;l<Z-1;l++)for(let j=0;j<Y-1;j++)for(let i=0;i<X-1;i++){
 const p=i+j*X+l*P;let config=0;
 for(let u=0;u<8;u++)if(field[p+shifts[u]]<0)config|=1<<u;
 const bits=edgeTable[config];if(!bits)continue;
 for(let u=0;u<12;u++)if(bits&(1<<u))tmp[u]=vertex(p+shifts[edgeEnds[u][0]],p+shifts[edgeEnds[u][1]]);
 for(let q=config*16;triTable[q]!==-1;q+=3)triangles.push(tmp[triTable[q]],tmp[triTable[q+2]],tmp[triTable[q+1]]);
}
// Mild Taubin relaxation without eroding details.
const a=new Float32Array(vertices),b=new Float32Array(a.length),weights=new Float32Array(a.length/3);
for(const i of triangles)weights[i]+=2;
for(let it=0;it<10;it++){
 b.fill(0);
 for(let n=0;n<triangles.length;n+=3){
  for(let q=0;q<3;q++){
   const i=triangles[n+q]*3,j=triangles[n+(q+1)%3]*3,k=triangles[n+(q+2)%3]*3;
   for(let p=0;p<3;p++)b[i+p]+=a[j+p]+a[k+p];
  }
 }
 for(let i=0;i<a.length;i++)a[i]+=(b[i]/weights[Math.floor(i/3)]-a[i])*(it%2?-.21:.63);
}
console.log(a.length/3,'vertices',triangles.length/3,'triangles');
const buf=Buffer.alloc(8+a.length*2+triangles.length*4);
buf.writeUInt32LE(a.length,0);buf.writeUInt32LE(triangles.length,4);
a.forEach((v,i)=>buf.writeInt16LE(Math.round(v*24),8+i*2));
triangles.forEach((v,i)=>buf.writeUInt32LE(v,8+a.length*2+i*4));
writeFileSync('immersion/venus.bin',buf);
