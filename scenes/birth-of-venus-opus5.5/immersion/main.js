import * as T from 'three';
import {makeWorld} from './world.js';
import {tour} from './tour.js';

const places = [
  {name: '海上初诞', orbit: [0, .05, 5.4, [0, 1.05, 0]]},
  {name: '回望女神', orbit: [2.6, -.12, 5.0, [0, 1.05, 0]]},
  {name: '远海三列桨', at: [-14, 1.8, -12], look: [-26, 3, -30]},
  {name: '圆殿晨光', at: [18, 2.6, -13], look: [30, 7, -24]},
  {name: '海上画廊', at: [6.6, 1.75, 5.5], look: [10.44, 2.25, 8.95]}
];
async function start() {
  const renderer = new T.WebGLRenderer({canvas: document.querySelector('#ocean'), antialias: true, powerPreference: 'high-performance'});
  if (!renderer.capabilities.isWebGL2) throw Error('WebGL 2 required');
  const world = await makeWorld(renderer);
  tour({renderer, world, places, center: [0, 1.05, 0]});
}
start().catch(error => {
  console.error(error);
  document.querySelector('#notice').textContent = '无法载入场景，请用支持 WebGL 2 的浏览器重新打开。';
  document.querySelector('#fallback').hidden = false;
});
