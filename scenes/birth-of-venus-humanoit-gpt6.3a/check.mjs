import assert from 'node:assert/strict';
import {model} from './model.mjs';
import {unpack,armature} from '../birth-of-venus-gpt6.3a/ensemble/rig.js';
import {poses} from '../birth-of-venus-gpt6.3a/ensemble/poses.js';
import {marks,landmarks,defaults,fit} from './fit.js';
import {portrait} from './face.js';
import {Group} from 'three';

const b=unpack(model).V;
const baseline=landmarks(armature(b,poses[0]).update(),b);
const f=fit(b),trial=landmarks(f.joints,f.body);
const error=(a,key)=>Math.hypot(marks[key][0]-a[key][0],marks[key][1]-a[key][1]);
const avg=(a,keys)=>keys.reduce((sum,key)=>sum+error(a,key),0)/keys.length;
const keys=Object.keys(marks),limbs=keys.filter(k=>/^(lower|wrist|foot)/.test(k));
assert.equal(limbs.length,8);
console.log('Landmark   Target  Original  Study');
for(const key of keys)console.log(key,...[marks,baseline,trial].map(set=>set[key].map(Math.round).join(',')));
for(const selection of [limbs,keys]){
 console.log('Mean projection distance ('+selection.length+' points, width 1000):',avg(baseline,selection).toFixed(2),'→',avg(trial,selection).toFixed(2));
 assert(avg(trial,selection)<avg(baseline,selection));
}
assert(limbs.every(k=>error(trial,k)<13));
const {position,rest}=f.rig.geo.attributes;
function sole(side){
 let min=Infinity;
 for(let i=0;i<rest.count;i++)if(rest.getX(i)*side>0&&rest.getY(i)<-7)min=Math.min(min,position.getY(i));
 return min;
}
assert(Math.abs(sole(1)-sole(-1))<.06);
for(const s of [defaults,{...defaults,bow:10,elbow:16,reach:-5,turn:-20,body:15,stance:10},
 {...defaults,bow:-23,elbow:-26,reach:23,turn:25,body:125,stance:-15,nose:-65,cheek:90,chin:65}]){
 const {body,rig,joints}=fit(b,s);
 assert.equal(Object.keys(joints).length,163);
 for(const [key,t] of Object.entries(joints)){
  const {a,b}=body.pts[key];
  assert(Math.abs(t.start.distanceTo(t.end)-a.distanceTo(b))<1e-5,key);
 }
 assert(rig.geo.attributes.position.array.every(Number.isFinite));
}
const head=portrait(new Group(),f,new Uint8Array(rest.count).fill(255));
head.update(defaults);
const closed=position.array.slice();
head.update({...defaults,lid:8,smile:45,brow:35});
assert(position.array.some((v,i)=>Math.abs(v-closed[i])>.025));
assert(position.array.every(Number.isFinite));
head.update(defaults);
assert.deepEqual(position.array,closed);
console.log('OK · bone lengths, foot levels, expression deformation and reset');
