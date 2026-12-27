import * as T from './three.module.js';
import {sweep} from './kunai-model.js?v=4';

// Coordinates in millimetres relative to the safe hinge. The closed handles
// run along +Z, one at Y=0 and the other at Y=-26.
const grip = [
  [[24,0,83],[12,18,66],[-10,20,49],[-23,4,33]],
  [[24,-32,29],[0,-48,27],[-19,-33,25],[-18,-7,26]],
  [[24,-36,52],[-3,-50,51],[-21,-32,50],[-19,-5,49]],
  [[24,-35,75],[-3,-48,75],[-21,-32,74],[-19,-7,72]],
  [[24,-31,95],[1,-44,97],[-17,-31,96],[-17,-12,92]]
];
const spread = [
  [[13,7,86],[-18,29,78],[-42,33,58],[-37,17,39]],
  [[24,-20,32],[18,4,11],[7,19,16],[1,18,40]],
  [[24,-27,48],[22,-33,17],[18,-30,-10],[14,-23,-35]],
  [[24,-32,69],[17,-48,41],[13,-53,15],[9,-55,-12]],
  [[24,-32,89],[14,-50,71],[9,-67,51],[9,-75,28]]
];
// A relaxed arch for the three free fingers, while the pivot stays pinched.
const cupped = [
  spread[0],spread[1],
  [[24,-27,48],[17,-37,20],[9,-35,-6],[-4,-26,-26]],
  [[24,-32,69],[9,-51,48],[-2,-57,23],[-16,-58,4]],
  [[24,-32,89],[6,-51,76],[-7,-64,56],[-21,-67,38]]
];
// Route the closing fingertips around the lower edge of the loose handle.
const closing = [
  grip[0],
  [[24,-30,29],[1,-51,24],[-22,-56,26],[-43,-48,26]],
  [[24,-35,52],[-2,-57,48],[-26,-63,46],[-47,-48,43]],
  [[24,-34,75],[-1,-55,71],[-24,-65,69],[-45,-53,66]],
  [[24,-31,95],[2,-52,93],[-17,-62,92],[-36,-55,88]]
];
const radii = [13.3,10.6,11,10.35,9.2];

export function buildButterflyHands(parts,wrist,left){
  const {paint,pad,bake,twill}=parts;
  const leather=paint(0x202932,.56,.055,twill),suede=paint(0x465361,.78,.03,twill);
  const trim=paint(0x55869a,.48,.12,twill),skin=paint(0xbb7856,.64,.02);
  const crease=paint(0x94533f,.72,.02),nail=paint(0xd09a80,.53,.025);

  function finger(group,[a,b,c,d],radius,outward){
    const at=(p,q,t,r)=>[...p.map((v,i)=>v+(q[i]-v)*t),radius*r];
    sweep(group,leather,[[...a,radius*1.2],at(a,b,.45,1.18),at(a,b,.87,1.06)]);
    sweep(group,trim,[at(a,b,.68,1.16),at(a,b,.76,1.14),at(a,b,.89,1.08)]);
    sweep(group,skin,[at(a,b,.78,.97),[...b,radius],at(b,c,.28,.98),at(b,c,.56,.88),
      at(b,c,.84,.92),[...c,radius*.93],at(c,d,.16,.86),at(c,d,.25,.81),
      at(c,d,.45,.85),at(c,d,.7,.79),at(c,d,.88,.62),at(c,d,.97,.35),[...d,0]]);
    sweep(group,crease,[at(c,d,.185,.862),at(c,d,.224,.841)]);
    // Keep the nail on the back of the distal phalanx as it curls.
    const tangent=new T.Vector3(...d).sub(new T.Vector3(...c)).normalize();
    const side=new T.Vector3(...outward).cross(tangent).normalize();
    const normal=tangent.clone().cross(side);
    const center=new T.Vector3(...c).lerp(new T.Vector3(...d),.59).addScaledVector(normal,radius*.752);
    const plate=pad(group,nail,center.x*.001,center.y*.001,center.z*.001,
      radius*.00056,radius*.00044,radius*.00012);
    plate.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(tangent,side,normal));
  }

  const palm=new T.Group();
  wrist.add(palm);
  sweep(palm,leather,[[27,-19,124,30,25],[26,-18,103,27,30],[27,-18,82,22,36],
    [28,-17,53,20,36],[28,-16,32,18,31],[27,-14,19,14,21],[27,-12,12,0,0]]);
  pad(palm,suede,.013,-.017,.064,.008,.024,.043);
  sweep(palm,suede,[[27,-19,124,32,28],[26,-19,117,32,30],[26,-18,108,30,31]]);
  sweep(palm,trim,[[26,-18,111,31,32],[26,-18,108,31,32]]);
  sweep(palm,trim,[[9,-33,32,1],[6,-27,52,1.3],[6,-25,74,1.3],[8,-16,92,1]]);
  bake(palm);

  // Bake in identical vertex order so the five fingers can blend independently.
  function digits(paths){
    const group=new T.Group();
    for(let i=0;i<grip.length;i++){
      const back=i===0?[-1,1,0]:[-1,0,0];
      finger(group,paths[i],radii[i],back);
    }
    bake(group);
    return group;
  }
  const fingers=digits(grip);
  wrist.add(fingers);
  function addPose(target,reference,secondReference=reference){
    fingers.children.forEach((mesh,j)=>{
      const geometry=mesh.geometry;
      for(const key of ['position','normal']){
        const delta=target.children[j].geometry.attributes[key];
        const base=reference.children[j].geometry.attributes[key].array;
        const other=secondReference.children[j].geometry.attributes[key].array;
        for(let k=0;k<base.length;k++)delta.array[k]-=(base[k]+other[k])*.5;
        (geometry.morphAttributes[key]??=[]).push(delta);
      }
    });
  }
  for(let i=0;i<grip.length;i++){
    const pose=grip.slice();
    pose[i]=spread[i];
    addPose(digits(pose),fingers);
  }
  const openHand=digits(spread);
  addPose(digits(cupped),openHand);
  const halfOpen=spread.slice();
  halfOpen[0]=grip[0];
  addPose(digits(closing),fingers,digits(halfOpen));
  const weights=new Array(grip.length+2).fill(0);
  for(const mesh of fingers.children){
    mesh.geometry.morphTargetsRelative=true;
    mesh.updateMorphTargets();
    mesh.morphTargetInfluences=weights;
  }

  // Off hand, seen from the back during the forward reach.
  sweep(left,leather,[[0,0,9,32,29],[5,3,-14,36,28],[10,7,-37,41,24],
    [14,9,-62,42,20],[17,9,-74,32,16],[18,10,-80,0,0]]);
  sweep(left,trim,[[3,2,-5,35,31],[4,3,-10,37,31]]);
  pad(left,suede,.012,.026,-.044,.038,.012,.030);
  for(let i=0;i<3;i++){
    const z=-31-i*11;
    sweep(left,trim,[[-14,29,z,1],[6,37,z-4,1.3],[21,37,z-4,1.3],[36,29,z,1]]);
  }
  for(let i=0;i<4;i++){
    const x=44-20*i, length=[72,81,72,56][i];
    finger(left,[[x,11,-59],[x+8-i*4,15,-60-length*.4],
      [x+13-i*7,10-i*3,-60-length*.74],[x+18-i*9,-3-i*6,-60-length]],radii[i+1],[0,1,0]);
  }
  finger(left,[[28,-6,-14],[49,-9,-31],[65,-7,-53],[73,-1,-72]],13,[1,0,0]);

  const clamp=T.MathUtils.clamp;
  return function poseFingers(thumb,indexCurl,lowerCurl,pinch,roll){
    // Clear the rotating handle before the wrist rolls through the palm.
    const clearance=Math.min(1,Math.abs(Math.sin(roll*.5))*5)*Math.min(1,pinch*3);
    const release=clamp(Math.max(1-lowerCurl,pinch,clearance),0,1);
    weights[0]=clamp(Math.max(thumb,pinch),0,1);
    weights[1]=clamp(Math.max(1-indexCurl,pinch,clearance),0,1);
    weights[2]=clamp((release-.16)*1.21,0,1);
    weights[3]=clamp((release-.07)*1.15,0,1);
    weights[4]=clamp(release*1.15,0,1);
    weights[5]=pinch*clamp((lowerCurl-.06)*4,0,1)*Math.max(0,2*release-1);
    weights[6]=Math.min(release,1-release)*2;
  };
}
