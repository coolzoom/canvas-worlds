import {unpack} from './rig.js';
import {cast} from './atelier.js';
import {dolphin} from './sea-life.js';
import {air} from '../immersion/air.js';
import * as T from 'three';
import {nacre,cluster} from '../immersion/art.js';
import {sea} from '../immersion/sea.js';
import {coast} from '../immersion/coast.js';

function getData(name){
 const el=document.getElementById(name),b64=el.textContent;
 el.remove();
 const str=atob(b64),buf=new Uint8Array(str.length);
 for(let i=0;i<buf.length;i++)buf[i]=str.charCodeAt(i);
 return buf.buffer;
}
async function texture(id,mime,srgb=false){
 const url=URL.createObjectURL(new Blob([getData(id)],{type:mime}));
 try{
  const image=await new T.TextureLoader().loadAsync(url);
  if(srgb)image.colorSpace=T.SRGBColorSpace;
  image.anisotropy=4;return image;
 }finally{URL.revokeObjectURL(url)}
}
export async function makeWorld(renderer){
 const scene=new T.Scene();
 const [sky,west,photo]=await Promise.all([texture('dawn','image/png'),texture('west','image/png'),texture('photo','image/jpeg')]);
 scene.fog=new T.FogExp2(0xf3d3c4,.0205);
 scene.add(new T.HemisphereLight(0xfffaff,0xaaa9ce,1.64));
 const sun=new T.DirectionalLight(0xffdfad,2.4);
 sun.position.set(-5,5,-10);scene.add(sun);
 const lamp=new T.DirectionalLight(0xfff0d7,1.34);lamp.position.set(-5,7,5);scene.add(lamp);
 const sculpture=cluster(scene);
 nacre(sculpture);
 const bases=unpack(document.getElementById('figure').textContent);
 document.getElementById('figure').remove();
 const troupe=cast(scene,sculpture,bases),swim=dolphin(scene,troupe.actors[7]);
 const values=new Uint8Array(getData('ao'));
 let start=0;
 for(const {rig} of troupe.actors){
  const n=rig.geo.attributes.position.count;
  rig.geo.setAttribute('visibility',new T.BufferAttribute(values.subarray(start,start+n),1,true));
  start+=n;
 }
 if(start!==values.length)throw Error('Vertex count mismatch');
 const water=sea(scene,sky,west,renderer,true);
 const updateCoast=coast(scene,photo),updateAir=air(scene);
 function update(t,cam){
  sculpture.position.y=.018*Math.sin(t*1.12)+.012*Math.sin(t*.7);
  sculpture.rotation.z=.008*Math.sin(t*.64);
  sculpture.rotation.x=.011*Math.sin(t*.86);
  troupe.update(t);swim(t);updateCoast(t);updateAir(t); water(t,cam);
 }
 function solo(id){
  water.setCast(id);
  sculpture.visible=id===0||id==null;
  swim.group.visible=id==null||id===7||id===8;
  troupe.actors.forEach((a,i)=>{a.group.visible=id==null||id===i});
 }
 return {scene,update,actors:troupe.actors,solo};
}
