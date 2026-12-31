import * as T from '../three.module.js';
import {buildCoconutWorld} from '../coconut-world.js';
import {buildDesertTdWorld} from '../desert-td-world.js';
import {buildShootHouseWorld} from '../shoot-house-world.js';
import {buildNuketownWorld} from '../nuketown-world.js';
import assert from 'node:assert/strict';
const cases=[['coconut',buildCoconutWorld],['desert-td',buildDesertTdWorld],['shoot-house',buildShootHouseWorld],['nuketown',buildNuketownWorld]];
const selected=process.argv[2]?.split(',')??cases.map(([id])=>id);
const prev=globalThis.document;
globalThis.document={createElement(tag){if(tag!=='canvas')return {};const canvas={width:0,height:0,getContext:()=>ctx};const ctx=new Proxy({}, {get(_,k){if(k==='canvas')return canvas;if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});return ()=>{};},set(){return true;}});return canvas;}};
try{
 for(const [id,build] of cases.filter(([id])=>selected.includes(id))){
  const scene=new T.Scene(),before=new T.Group();scene.add(before);
  let n=0;
  for(let i=0;i<5;i++){
   const w=build(scene),late=new T.Group();scene.add(late);
   const instances=[];scene.traverse(o=>{if(o.isInstancedMesh)instances.push(o);});
   assert(instances.length>0,`${id}: no instances`);
   const counts=new Map(instances.map(o=>[o,0]));for(const o of instances)o.addEventListener('dispose',()=>counts.set(o,counts.get(o)+1));
   w.setTime('dusk');w.setQuality('high');w.update(1,1/60);w.dispose();
   assert.equal(scene.children.length,2,`${id}: own objects leaked or other owners removed`);assert(scene.children.includes(before)&&scene.children.includes(late));
   assert([...counts.values()].every(x=>x===1),`${id}: instance dispose missing or repeated`);n+=instances.length;
   scene.remove(late);
  }
  console.log(JSON.stringify({status:'PASS',id,cycles:5,instancesDisposed:n,foreignObjectsPreserved:true}));
 }
}finally{if(prev===undefined)delete globalThis.document;else globalThis.document=prev;}