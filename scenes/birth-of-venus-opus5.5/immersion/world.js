import * as T from 'three';
import {SUN, decode, image, shell, sculpture, tresses, group} from './art.js';
import {paintSky, dome} from './sky.js';
import {sea, waterHeight} from './sea.js';
import {coast} from './coast.js';
import {air} from './air.js';

export async function makeWorld(renderer) {
  const scene = new T.Scene();
  const img = await image('photo', 'image/jpeg'), photo = new T.Texture(img);
  photo.needsUpdate = true;
  photo.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const {texture: sky, env} = paintSky(renderer);
  scene.environment = env;
  scene.environmentIntensity = .9;
  dome(scene, sky);
  const sun = new T.DirectionalLight(0xffe2bd, 2.2);
  sun.position.copy(SUN).multiplyScalar(50);
  scene.add(sun);
  scene.add(new T.HemisphereLight(0xd7def0, 0x46706f, .55));
  const float = group(scene), figure = group(float);
  shell(float);
  sculpture(figure, decode('figure'), photo);
  tresses(figure, photo);
  const water = sea(scene, sky, renderer), shore = coast(scene, photo), sky2 = air(scene, photo);
  water.foam[0].set(0, -.05, .82, .78);
  function update(t, camera) {
    float.position.y = waterHeight(0, 0, t) * .55 + .012 * Math.sin(t * .9);
    float.rotation.z = .01 * Math.sin(t * .6);
    float.rotation.x = .012 * Math.sin(t * .8 + 1);
    shore(t); sky2(t); water(t, camera);
  }
  return {scene, update, blocks: shore.blocks, photo};
}
