import directions from './directions.json' with {type:'json'};
import costumes from './costumes.json' with {type:'json'};
import {Vector3,Quaternion,Euler,MathUtils} from 'three';

const rad=Math.PI/180;
const q=(angles,order='ZXY')=>new Quaternion().setFromEuler(new Euler(...angles.map(a=>a*rad),order));
const mean=(a,b)=>a&&b&&[(a[0]+b[0])/2,(a[1]+b[1])/2];
const diff=(a,b)=>a&&b&&new Vector3(b[0]-a[0],b[1]-a[1],0);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Measure the error in the painting plane. Rotate the limb in camera space
// about the viewing axis, then transform it back to the bone's local frame.
// This preserves the authored foreshortening, even in a turned or seated pose.
function orient(p,pts,n){
 if(!pts||p.type==='A')return;
 const shoulder=mean(pts[5],pts[6]),hip=mean(pts[11],pts[12]);
 const torso=diff(hip,shoulder);
 const frame=()=>q([p.lean?.[0]||0,p.yaw,p.lean?.[2]||0],'YZX');
 const axis=new Vector3(0,0,1);
 const trunk=torso?.length()||0;
 const face=diff(shoulder,pts[0]);
 if(trunk>22&&![12,14,70].includes(n)){
  const up=new Vector3(0,1,0).applyQuaternion(q(p.chest)).applyQuaternion(frame());
  const angle=wrap(Math.atan2(torso.y,torso.x)-Math.atan2(up.y,up.x))/rad;
  const max=['sit','seatedHair','bend','rest','maja','sleep'].includes(p.kind)?25:16;
  if(Math.abs(angle)<65)p.chest[2]+=MathUtils.clamp(angle*.64,-max,max)*(Math.abs(p.yaw)>90?-1:1);
  if(face&&face.length()>.17*trunk&&face.length()<.9*trunk){
   const turn=wrap(Math.atan2(face.y,face.x)-Math.atan2(torso.y,torso.x))/rad;
   p.head[2]=MathUtils.clamp(p.head[2]*.48+p.chest[2]*.52+turn*.55,-37,37);
  }
 }
 const torsoFrame=frame().multiply(q(p.chest));
 const legFrame=frame();
 let fitted=0;
 function fit(chain,joints,rotation,limit,strength){
  const inv=rotation.clone().invert();
  const result=chain.slice();
  for(let k=0;k<2;k++){
   const target=diff(pts[joints[k]],pts[joints[k+1]]);
   if(!target||target.length()<Math.max(8,trunk*.21)||trunk&&target.length()>trunk*1.52)continue;
   const v=new Vector3(...chain[k]).normalize().applyQuaternion(rotation);
   if(Math.hypot(v.x,v.y)<.15)continue;
   const delta=wrap(Math.atan2(target.y,target.x)-Math.atan2(v.y,v.x));
   if(Math.abs(delta)>rad*112)continue;
   const angle=MathUtils.clamp(delta*strength,-limit*rad,limit*rad);
   result[k]=v.applyAxisAngle(axis,angle).applyQuaternion(inv).toArray();
   if(k===1&&Array.isArray(chain[2])&&rotation===torsoFrame)
    result[2]=new Vector3(...chain[2]).applyQuaternion(rotation).applyAxisAngle(axis,angle).applyQuaternion(inv).toArray();
   fitted++;
  }
  return result;
 }
 for(const [side,i,sign] of [['L',0,1],['R',1,-1]]){
  if(![12,14,24].includes(n))p[side]=fit(p[side],[5+i,7+i,9+i],torsoFrame,53,.84);
  if([14,70].includes(n))continue;
  const leg=p['leg'+side]||[[sign*.06,-1,.16],[sign*.04,-1,-.15],[6,sign*10,0]];
  const knee=fit(leg,[11+i,13+i,15+i],legFrame,26,.73);
  const bend=knee.slice(0,2).map(v=>new Vector3(...v).normalize());
  if(bend[0].dot(bend[1])>-.74)p['leg'+side]=knee;
 }
 p.fitted=fitted;
}

// Annotations for silhouettes that cannot be inferred from 2D landmarks alone.
function reference(p,n,i){
 const id=n+'.'+i;
 const [cut,dye]=costumes[n].split(' ')[i].split(':');
 p.cut=cut;p.silk=dye?parseInt(dye,16):0xd6c9b4;
 if((cut==='putto')!==(p.type==='A'))throw Error('Actor mismatch '+id);
 p.wreath=false;
 if(n===1)p.hair=i?0x955328:0x633c2a;
 if(n===10)p.hair=0xac6736;
 if(n===70)p.hair=0x7a3d24;
 if(p.type==='V'){
  p.long=[1,10,11,13,17,19,25,63,68,70].includes(n)&&!['gown','turban'].includes(cut);
  p.bun=!p.long&&![5,8,12,24,43].includes(n);
 }
 if(['2.0','5.0','6.0','32.1','45.0','51.0','52.0'].includes(id)){
  // Side, tilt of the trunk in the picture, axial roll, head pitch and gaze.
  const [roll,twist,gaze]=({2:[67,39,12],5:[57,143,70],6:[70,22,-6],
    32:[-72,-31,-6],45:[70,22,6],51:[-70,-37,-12],52:[-86,159,176]})[n];
  p.lean=[-2,0,roll];p.yaw=0;
  p.chest=[-3,twist,0];p.hips=[0,twist*.76,0];p.head=[10,gaze,-Math.sign(roll)*24];
  p.legR=[[.20,-1,.04],[.32,-1,-.09],[24,-10,4]];
  p.legL=[[.27,-1,.18],[.31,-1,-.17],[33,8,3]];
  if(n===2||n===6){
   p.R=arm('sleep',-1);p.L=[[.26,-1,.22],[-.67,-.86,.64],[-.46,-.92,.4]];
  }
  if(n===5){
   p.R=[[-.18,-1,.44],[.18,-1,.52],[.03,-.92,.19]];
   p.L=[[.84,-.77,.11],[-.81,-.42,.21]];
   p.legL=[[.98,-.72,.5],[.32,-1,-.16],[41,-9,8]];
  }
  if(n===51){p.L=arm('sleep',1);p.R=arm('sleep',-1)}
  if(n===52){p.L=arm('hair',1);p.R=arm('crown',-1)}
 }
 if(n===8){p.yaw=-143;p.head=[8,-42,0];p.chest=[2,5,1];p.hips=[0,0,0]}
 if(n===9){p.chest=[69,0,-4];p.head=[107,0,13];p.hips=[24,0,0]}
 if(id==='10.2'){
  p.head=[7,-15,14];p.hips=[0,8,6];p.chest=[-4,-3,-3];
  p.R=[[-.37,-1,.52],[.94,.54,.76],[.97,.09,.04]];
  p.L=[[.15,-1,.13],[-.55,-1,.64],[-.62,-.85,.28]];
  p.legL=[[-.21,-1,.41],[-.26,-1,-.33],[22,13,0]];
 }
 if(id==='10.3')p.L=arm('rise',1);
 if(n===24){p.R=[[-.06,1,.22],[.06,1,.18],[.02,1,.08]];p.L=arm('low',1)}
 if(n===36){p.yaw=144;p.head=[-4,62,14];p.R=arm('low',-1)}
 if(n===43){p.yaw=176;p.head=[29,18,16];p.chest=[14,0,6]}
 if(n===48){p.R=arm('hair',-1);p.L=arm('crown',1)}
 if(n===70){p.chest=[24,0,0];p.head=[44,6,7];p.hips=[5,0,0]}
 orient(p,directions[n]?.[i],n);
 // The bent arms in these references cross the face or the torso. The
 // detector often swaps wrists in these particular occlusions.
 if(n===2||n===6){
  p.chest=[-4,64,-5];p.hips=[0,43,0];
  p.R=[[-.32,.85,.56],[.94,-.14,-.79],[.74,-.34,-.62]];
  p.L=[[.18,-1,.24],[-.83,-.77,.22],[-.57,-.82,-.22]];
  p.head=[5,17,-23];
 }
 if(n===3){
  p.at=[(i-1)*.57,0,i===1?.17:-.02];
  if(i===1){
   p.L=[[.83,-.55,.4],[.78,-.32,.23]];
   p.R=[[-1,.22,.12],[-.7,-.15,.75]];
   p.head=[2,34,6];
  }
  if(i===0){
   p.head=[2,49,-6];p.R=[[-.54,-.98,.38],[.51,-.18,1]];
   p.legR=[[.17,-1,.22],[.55,-1,-.31],[25,12,0]];
  }
  if(i===2){p.yaw=-73;p.head=[8,59,10];p.R=arm('veil',-1)}

 }
 if(n===5){p.head=[10,61,-28];p.chest=[-3,149,-5]}
 if(n===51){
  p.R=[[-.83,.71,.15],[1,.44,.24],[1,.07,.05]];
  p.L=[[.78,.36,.56],[-.84,.86,-.29],[-.95,.31,-.51]];
  p.chest=[-5,-44,30];p.head=[7,-9,46];p.hips=[0,-46,0];
  p.legL=[[-.18,-1,.26],[.01,-1,-.19],[41,9,5]];
  p.legR=[[-.19,-1,.04],[.33,-1,-.03],[39,-10,3]];
 }
 if(id==='52.0'){
  p.head=[6,139,12];p.chest=[-4,115,0];p.hips=[0,117,0];
  p.R=[[-1,.15,-.23],[.31,.95,-.41],[.32,.73,-.12]];
  p.L=[[.97,.27,-.11],[.16,1,-.54],[-.53,.91,.16]];
  p.legL=[[.22,-1,-.03],[.13,-1,-.14],[26,9,5]];
  p.legR=[[.09,-1,.13],[.08,-1,.04],[38,-14,7]];
 }
 if(id==='52.1'){
  p.at=[.08,0,-.64];p.yaw=-4;p.chest=[49,-9,-9];p.head=[51,18,-10];
  p.legR=[[-.34,-.85,.77],[.04,-.85,-.69],[0,-9,0]];
  p.legL=[[.44,-.85,.72],[.18,-.85,-.63],[0,9,0]];
  p.R=[[-.11,-1,1.28],[.42,-1,1.43]];
  p.L=[[.56,-.89,.44],[-.28,-1,.96]];
 }
 if(n===37&&p.kind==='rest')p.grounded=true;
 if(n===41&&i<3){
  p.grounded=true;
  if(i===0){
   p.at=[-.61,0,.28];p.yaw=71;p.head=[5,-55,5];p.chest=[17,3,-6];
   p.legR=[[-.13,.98,1],[.04,-.72,.78],[31,-6,0]];
   p.legL=[[.54,.41,1],[.17,-.39,.9],[38,15,0]];
   p.R=[[-.06,-.76,1],[.13,1,-.23],[.73,.57,-.36]];
   p.L=[[.3,-.75,.83],[-.61,-.28,.99]];
  }
  if(i===1){
   p.at=[-.12,0,-.48];p.yaw=31;p.head=[9,-21,-6];p.chest=[-9,-9,2];
   p.legL=[[.54,.77,1],[-.32,-.71,.94],[41,17,0]];
   p.legR=[[-.51,.34,1],[.48,-.36,1],[36,-16,0]];
   p.L=[[.68,-.61,.65],[.74,-.1,.72]];p.R=arm('rest',-1);
  }
  if(i===2){
   p.name='3 · 倚坐';p.at=[.99,0,.12];p.hat=true;p.hips=[-4,0,0];p.chest=[-19,7,-11];p.head=[-4,8,6];
   p.legL=[[.28,.16,1],[0,-.1,1],[54,10,0]];
   p.legR=[[-.32,.76,1],[-.18,-.64,.86],[34,-12,0]];
   p.L=arm('rest',1);p.R=[[-.38,-.53,1],[-.02,.1,1]];
  }
 }
 if(n===41&&i<3){
  for(const leg of [p.legL,p.legR])leg[2][0]=4;
 }
 if(id==='41.3'){p.at=[.12,0,-2.15];p.scale=.064}
 if(id==='37.3'){
  p.R=[[-.27,1,.11],[.23,1,.19],[.09,1,.03]];p.head=[2,-52,6];
  p.at=[.16,.41,-.3];p.scale=.143;
 }
 if(n===10&&i<2){
  p.at=[-1.67+i*.31,.66+i*.23,-.62-i*.33];
  p.lean=[-8,0,-48+i*11];
  if(i===0)p.winged=true;
  if(i===1){p.yaw=8;p.R=[[-.85,-.56,.46],[-.32,.32,1]];p.L=[[.01,-.8,1],[-.82,-.21,.61]]}
 }
 if(n===24)p.head=[-15,-22,-5];
}

// Local vectors are expressed relative to the sternum. The last number curls the fingers.
function arm(part,s){
 const table={
  down:[[s*.22,-1,.06],[s*.07,-1,.36]],
  hip:[[s*.85,-1,.19],[-s*.86,-.27,.68],[-s*.49,-.38,.22]],
  veil:[[s*.22,-1,.59],[-s*.98,.51,.57],[-s,.19,.23]],
  gift:[[s*.36,-.69,.72],[-s*.07,.6,1],[s*.08,.21,1],-s*57,23],
  crown:[[s*.71,.81,.31],[-s*.79,.59,-.42],[-s,.22,-.15]],
  hair:[[s,.3,.71],[-s*.84,.95,-.68],[-s*.53,.77,-.2]],
  rise:[[s*.35,1,.19],[-s*.21,1,.24]],
  side:[[s,.02,.4],[s,.14,.55],[s,-.04,.28]],
  offer:[[s*.37,-.32,1],[s*.19,.34,1],[s*.1,.28,1]],
  low:[[s*.21,-.91,.6],[-s*.39,-.9,.82]],
  lap:[[s*.29,-1,.34],[-s*.62,-.48,1]],
  rest:[[s*.59,-1,-.14],[s*.5,-.86,.66]],
  sleep:[[s,.44,.33],[-s*.81,.81,-.27],[-s*.97,.31,-.43]]
 };
 return table[part];
}
const presets={
 seatedHair:['hair','crown'],stand:['down','hip'],fruit:['down','gift'],fold:['veil','lap'],reach:['side','gift'],
 open:['side','side'],dance:['rise','side'],walk:['low','rest'],lift:['rise','gift'],
 hair:['hair','crown'],jar:['crown','gift'],truth:['rise','down'],offer:['offer','offer'],
 bend:['low','low'],sit:['rest','lap'],sleep:['sleep','lap'],maja:['hair','sleep'],
 rest:['rest','veil'],fly:['offer','side'],float:['rise','side'],touch:['rest','side'],
 god:['side','veil'],ride:['low','low']
};
const names={seatedHair:'坐姿绾发',stand:'立姿',fruit:'捧果',fold:'回望',reach:'伸臂',open:'展臂',dance:'舞步',walk:'前行',lift:'高举',hair:'绾发',jar:'擎罐',truth:'举光',offer:'相迎',bend:'俯身',sit:'坐姿',sleep:'酣眠',maja:'倚枕',rest:'斜倚',fly:'乘风',float:'翔舞',touch:'相触',god:'引领',ride:'骑行'};
export function plan(row){
 const count=row.cast.length;
 const width=row.no===22?2.91:row.no===14?6.6:count===1?0:count===2?3.45:count===3?4.1:Math.min(12,count*1.12);
 const lanes=[];
 return row.cast.map((spec,i)=>{
  const [key,pos,angle]=spec.split('.'),type=key[0],kind=key.slice(1);
  const [r,l]=presets[kind],x=(pos/100-.5)*width;
  const reclining=['sleep','maja','rest','touch'].includes(kind);
  const sitting=kind==='sit'||kind==='seatedHair', flying=['float','fly','god'].includes(kind);
  const yaw=Number(angle||0),turn=Math.sign(x)||1;
  const p={type,kind,name:(i+1)+' · '+names[kind],yaw,
   scale:type==='A'?.138:type==='M'?.118:.122,
   hair:[0x643721,0x342321,0x86502d,0xab7747,0x57382c][(i+row.no)%5],
   R:arm(r,-1),L:arm(l,1),bun:type==='V',beard:type==='M'&&[14,17,33,55,64].includes(row.no),
   hips:[0,4,3],chest:[-3,-8,-4],head:[6,-turn*18,-turn*7]};
  if(kind==='fold'||kind==='fruit')p.head=[9,turn*16,-14];
  if(kind==='truth'||kind==='lift')p.head=[-19,-21,13];
  if(kind==='jar')p.head=[4,14,-14];
  if(kind==='bend')Object.assign(p,{hips:[23,3,2],chest:[54,4,-11],head:[67,17,0],
   legL:[[.11,-1,.53],[.04,-1,-.32],[0,5,0]]});
  if(['walk','dance','fly','float'].includes(kind)){
   p.legR=[[-.34,-1,.79],[-.2,-1,-.28],[14,-9,0]];
   p.legL=[[.26,-1,-.27],[.21,-.7,-.92],[44,11,2]];
   p.head=[-6,21,14];p.chest=[-6,14,13];
  }
  if(sitting||kind==='ride'){
   p.legR=[[-.44,-.12,1],[.08,-1,.23],[8,-16,0]];
   p.legL=[[.24,.08,1],[-.22,-1,-.18],[6,9,0]];
   p.chest=[12,8,-8];p.head=[9,-19,6];
   if(kind==='ride'){
    p.legL=[[.88,-.65,.93],[.08,-1,-.35],[17,8,0]];
    p.legR=[[-.88,-.65,.93],[-.08,-1,-.35],[17,-8,0]];
    p.head=[33,5,4];
   }
  }
  if(reclining){
   p.lean=[-28,0,kind==='rest'||kind==='touch'?69:86];
   p.yaw=0;p.hips=[-8,3,1];p.chest=[-7,4,-7];p.head=[3,17,-24];
   p.legR=[[.16,-1,.07],[.27,-1,-.06],[30,-8,0]];
   p.legL=[[.61,-1,.55],[-.32,-1,-.17],[30,12,3]];
   if(kind==='touch'){
    p.lean=[-12,0,52];p.L=[[.7,-.69,.32],[.9,-.83,.24],[1,-.82,.12],0,8];
   }
   if(kind==='sleep')p.legL=[[.17,-1,.21],[.07,-1,-.12],[34,8,1]];
  }
  if(flying){p.lean=[-9,0,kind==='god'?65:i%2?35:-39];p.yaw=kind==='god'?0:yaw}

  const radius=reclining?1.06:type==='A'?.25:.377;
  let lane=0;
  if(!flying){
   while(lanes[lane]?.some(([a,b])=>Math.abs(x-a)<b+radius))lane++;
   (lanes[lane]??=[]).push([x,radius]);
  }
  const high=row.no===38&&i>=11;
  const z=(flying?-1.05:-1.07*lane)+.1*Math.cos(row.no+i*7);
  p.at=[x,high?1.38:flying?(kind==='float'?1.8+(i%3)*.36:.78):.17*lane,z];
  if(row.no===1&&i===0){p.L=[[.27,-.98,.18],[.93,.34,.37],[.89,.18,.33],-22,16];p.head=[4,31,-7]}
  if(row.no===3){
   if(i===0){p.L=arm('offer',1);p.R=arm('veil',-1)}
   if(i===2){p.R=arm('offer',-1);p.L=arm('veil',1)}
  }
  // Match the two grips on the pitched vase in The Source.
  if(row.no===12){
   p.R=[[-.1804,1.3059,.3274],[.8726,.3922,-.368],[1.51,.57,.13]];
   p.L=[[1.3473,-1.4087,-.459],[.5672,1.532,-.0535],[-.69,-.56,.23],-57,23];
   p.head=[5,-14,8];
  }
  if(row.no===14){
   if(i===0)Object.assign(p,{at:[-1.12,0,0],head:[0,28,-38],beard:false,legL:[[.92,-.42,.22],[-.28,-1,-.26],[14,21,0]]});
   if(i===1){p.at=[1.29,.69,.04];p.R=[[-.22,.98,.27],[-.58,.93,.18],[-.51,.93,.14],0,9]}
   if(i>=2){
    const t=(i-2)*Math.PI/6;
    p.at=[1.36+1.47*Math.cos(t),1.13+Math.sin(t)*.81,-.95-.36*Math.cos(2*t)];
    p.scale=.096;
   }
  }
  if(row.no===49&&i===0)p.at[2]=-.67;
  if(row.no===69&&i>=3){p.at[2]=-2.45;p.scale=.088}
  reference(p,row.no,i);
  return p;
 });
}
