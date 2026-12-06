import * as T from './three.module.js';
import {makeEffects} from './deck-effects.js?v=8';

export function buildBreachWorld(scene) {
  const bounds = {minX:-15, maxX:15, minZ:-20, maxZ:20};
  const makeSpawns = z => [0, -2.65, 2.65].map(x => ({x, z, yaw:z > 0 ? 0 : Math.PI}));
  const spawns = [makeSpawns(17), makeSpawns(-17)];
  const site = {x:0, z:9, radius:2.7};
  const routes = [[{x:-9, z:-4}, {x:-8, z:5}], [{x:9, z:-4}, {x:8, z:5}]];
  const holds = [{x:-7, z:9}, {x:7, z:9}, {x:0, z:12}];
  const boundsWalls = [[-15,0,.6,40], [15,0,.6,40], [0,-20,30,.6], [0,20,30,.6]];
  // Side lanes pass the ends of the last wall. Two openings in the first
  // row reach the middle cross-connector and the backs of both side lanes.
  const interior = [
    [-10,-9,1.1,4.8], [10,-9,1.1,4.8], [0,-9,8.8,3.1],
    [-12,0,5,2.5], [12,0,5,2.5], [0,1.5,10.5,2.4],
    [-5.2,8,2.5,2.8], [5.2,8,2.5,2.8],
    [-11,11,2.6,2.7,1.15], [11,11,2.6,2.7,1.15],
    [0,14.3,4.6,1.1]
  ];
  const solids = [...boundsWalls, ...interior].map(([x,z,w,d,top=3]) => ({x,z,w,d,top,bottom:0,material:'concrete'}));
  const world = {
    id:'breach', bounds, solids, spawns, vents:[], site, routes, holds,
    menuCamera:{pos:[13,19,19],lookAt:[0,0,1]}
  };
  if (!scene) return world;

  const group = new T.Group();
  scene.add(group);
  const wall = new T.MeshStandardMaterial({color:0x7f8c8d, roughness:.88});
  const cover = new T.MeshStandardMaterial({color:0x55636b, roughness:.82});
  const floor = new T.MeshStandardMaterial({color:0x474f57, roughness:.92});
  const marker = new T.MeshBasicMaterial({color:0xf2bc59, side:T.DoubleSide});
  for (const {x,z,w,d,top} of solids) {
    const block = new T.Mesh(new T.BoxGeometry(w,top,d),top < 2 ? cover : wall);
    block.position.set(x,top/2,z);
    block.castShadow = block.receiveShadow = true;
    group.add(block);
  }
  const ground = new T.Mesh(new T.PlaneGeometry(30,40),floor);
  ground.rotation.x = -Math.PI/2;
  ground.receiveShadow = true;
  group.add(ground);
  const ring = new T.Mesh(new T.RingGeometry(site.radius-.08,site.radius,48),marker);
  ring.position.set(site.x,.013,site.z);
  ring.rotation.x = -Math.PI/2;
  group.add(ring);
  const letter = new T.Shape();
  letter.moveTo(-.72,-.7);letter.lineTo(-.14,.75);letter.lineTo(.14,.75);
  letter.lineTo(.72,-.7);letter.lineTo(.4,-.7);letter.lineTo(.26,-.34);
  letter.lineTo(-.26,-.34);letter.lineTo(-.4,-.7);letter.closePath();
  const cutout = new T.Path();
  cutout.moveTo(-.15,-.06);cutout.lineTo(0,.38);cutout.lineTo(.15,-.06);cutout.closePath();
  letter.holes.push(cutout);
  const sign = new T.Mesh(new T.ShapeGeometry(letter),marker);
  sign.position.set(site.x,.015,site.z);
  sign.rotation.x = -Math.PI/2;
  group.add(sign);

  const fill = new T.HemisphereLight(0xdbe9ff,0x69706b,2);
  const sun = new T.DirectionalLight(0xffedcf,2.35);
  sun.position.set(-13,25,10);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -25;
  sun.shadow.camera.right = sun.shadow.camera.top = 25;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias = .04;
  group.add(fill,sun);
  const fx = makeEffects(group);
  const setTime = time => {
    const dusk = time === 'dusk';
    scene.background = new T.Color(dusk ? 0x55526a : 0xa5b6bf);
    fill.intensity = dusk ? 1.35 : 2;
    sun.intensity = dusk ? 1.8 : 2.35;
    sun.color.set(dusk ? 0xffb282 : 0xffedcf);
  };
  const setQuality = quality => {
    sun.castShadow = quality !== 'low';
    fx.setQuality(quality);
  };
  setTime('day');
  setQuality('high');
  return Object.assign(world, {fx,setTime,setQuality,update:(_,dt) => fx.update(dt),dispose() {
    const materials = new Set();
    group.traverse(node => {
      node.dispose?.();
      node.geometry?.dispose();
      if (node.material) materials.add(node.material);
    });
    for (const material of materials) {
      material.map?.dispose();
      material.dispose();
    }
    sun.shadow.dispose();
    group.removeFromParent();
  }});
}
