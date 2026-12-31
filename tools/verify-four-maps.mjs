import * as T from '../three.module.js';
import {createMatch} from '../match.js';
import {existsSync} from 'node:fs';
const entries=[
 ['ship','world.js','buildWorld'],
 ['coconut','coconut-world.js','buildCoconutWorld'],
 ['desert-td','desert-td-world.js','buildDesertTdWorld'],
 ['shoot-house','shoot-house-world.js','buildShootHouseWorld'],
 ['nuketown','nuketown-world.js','buildNuketownWorld']
];
const args=process.argv.slice(2);
const val=k=>{const a=args.find(x=>x.startsWith('--'+k+'=')); return a?.slice(k.length+3)};
const selection=val('map')||'new',sizes=val('size')?[Number(val('size'))]:[3,4,6,8];
const seeds=val('seed')?[Number(val('seed'))]:[20261231,20270101,20270102];
const selected=entries.filter(([id])=>selection==='all'||(selection==='new'&&id!=='ship')||id===selection);
const assert=(yes,msg)=>{if(!yes)throw Error(msg)};
const finite=(...ns)=>ns.every(Number.isFinite);
const R=.32,H=1.74, DT=1/60, MAX=300*60+3;
function bound(w,p,margin=0){const b=w.bounds;return p.x>=b.minX+margin-1e-5&&p.x<=b.maxX-margin+1e-5&&p.z>=b.minZ+margin-1e-5&&p.z<=b.maxZ-margin+1e-5;}
function overlaps(p,s){const yaw=s.yaw||0,c=Math.cos(yaw),n=Math.sin(yaw),dx=p.x-s.x,dz=p.z-s.z;
 const ex=Math.max(0,Math.abs(dx*c-dz*n)-s.w/2),ez=Math.max(0,Math.abs(dx*n+dz*c)-s.d/2),y=p.y??0;
 return s.bottom<y+H&&s.top>y+.001&&ex*ex+ez*ez<R*R;}
function checkSpawns(w,id){assert(w&&w.id===id,'wrong map id '+w?.id);assert(Array.isArray(w.solids)&&w.solids.length,'missing solids');
 assert(finite(w.bounds.minX,w.bounds.maxX,w.bounds.minZ,w.bounds.maxZ),'invalid bounds');
 for(const s of w.solids)assert(finite(s.x,s.z,s.w,s.d,s.bottom,s.top)&&s.w>0&&s.d>0&&s.top>s.bottom,'bad solid');
 for(let t=0;t<2;t++){const sp=w.spawns?.[t];assert(Array.isArray(sp)&&sp.length>=8,'team '+t+' has <8 candidates');for(let i=0;i<sp.length;i++){const p=sp[i];assert(finite(p.x,p.z,p.y??0)&&bound(w,p,R),'spawn out of bounds '+t+':'+i);assert(!w.solids.some(s=>overlaps(p,s)),'spawn intersects solid '+t+':'+i);for(let j=0;j<i;j++){const q=sp[j];assert(Math.hypot(p.x-q.x,p.z-q.z)>=R*2-1e-5||Math.abs((p.y??0)-(q.y??0))>=H,'overlapping spawn candidates '+t+':'+i+','+j);}}}
}
function seeded(seed){let n=seed>>>0;return ()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);}
function run(build,id,size,seed,team){const original=Math.random;Math.random=seeded(seed);let match,world;
 try {world=build();checkSpawns(world,id); const scene=new T.Scene(),camera=new T.PerspectiveCamera(78,1,.05,120),fx=new Proxy({reset(){}},{get:(t,k)=>t[k]||(()=>{})}),view=new Proxy({},{get:()=>()=>{}});
 let ticks=0,firstFeed=null; let lane=[0,0,0],attended=0,stationarySamples=0;const positions=new Map(),stationary=new Map();
 const start=performance.now();match=createMatch({scene,camera,world:{...world,fx},view,emit:(type,data)=>{if(type==='feed'&&firstFeed===null)firstFeed=ticks*DT;}});
 match.start({mode:'tdm',map:id,size,goal:30,diff:'normal',team});
 assert(match.state.phase==='playing','did not start');assert(match.state.actors.length===2*size-1,'bot count');
 const startUnits=[match.state.player,...match.state.actors];assert(startUnits.every(a=>a.alive),'not all initial units alive');
 for(let i=0;i<startUnits.length;i++)for(let j=0;j<i;j++){const a=startUnits[i],b=startUnits[j];assert(Math.hypot(a.x-b.x,a.z-b.z)>R*2-1e-3||Math.abs(a.y-b.y)>=H,'initial overlapping actors');}
 while(match.state.phase!=='ended'&&ticks<MAX){match.update(DT);ticks++;if(ticks%60===0){const units=[match.state.player,...match.state.actors];
   for(const a of units){assert(finite(a.x,a.y,a.z,a.yaw),'nonfinite actor'); if(a.alive){assert(bound(world,a,0),'actor outside bounds');if(a!==match.state.player){const xfrac=(a.x-world.bounds.minX)/(world.bounds.maxX-world.bounds.minX);lane[Math.min(2,Math.max(0,Math.floor(xfrac*3)))]++; attended++;
     const prev=positions.get(a.id);const st=prev&&Math.hypot(a.x-prev.x,a.z-prev.z)<.08&&Math.abs(a.y-prev.y)<.08?(stationary.get(a.id)||0)+1:0;
     stationary.set(a.id,st);if(st>=10)stationarySamples++;positions.set(a.id,{x:a.x,y:a.y,z:a.z});}}else{positions.delete(a.id);stationary.delete(a.id);}}
 }}
 assert(match.state.phase==='ended','did not end by legacy 300s gate');assert(match.state.score[0]>0&&match.state.score[1]>0,'no scores on both teams');
 const result=match.state.finalResult;assert(result,'no final result'); const respawns=(result.respawnLog||[]).filter(x=>!x.isInitialSpawn);
 const quick=respawns.filter(x=>x.timeToNextDeath!==null&&x.timeToNextDeath<=2).length;const fallback=respawns.filter(x=>x.usedFallback).length;
 return {id,size,seed,team,score:match.state.score,ticks,simSec:+(ticks*DT).toFixed(2),wallMs:Math.round(performance.now()-start),firstKillSec:firstFeed===null?null:+firstFeed.toFixed(2),respawns:respawns.length,quickDeaths2s:quick,fallbacks:fallback,spawnRetryAnomalies:result.spawnRetryAnomalies??0,spaceThirds:lane,stationarySamples10s:stationarySamples,sampledBotSeconds:attended};
 } finally {Math.random=original;match?.dispose?.();world?.dispose?.();}
}
let failed=0,passed=0;assert(selected.length>0,'no maps selected');for(const size of sizes)assert([3,4,6,8].includes(size),'bad size');
for(const [id,file,fn] of selected){try{const url=new URL('../'+file,import.meta.url);assert(existsSync(url),'missing map file '+file);const mod=await import(url);assert(typeof mod[fn]==='function','missing map export '+fn);for(const size of sizes){for(const [ix,seed] of seeds.entries()){try{const result=run(mod[fn],id,size,seed,ix%2);console.log(JSON.stringify({status:'PASS',...result}));passed++;}catch(e){failed++;console.error(JSON.stringify({status:'FAIL',id,size,seed,error:String(e)}));}}}}catch(e){failed++;console.error(JSON.stringify({status:'FAIL',id,error:String(e)}));}}
console.log(JSON.stringify({passed,failed,expected:selected.length*sizes.length*seeds.length}));if(failed||passed!==selected.length*sizes.length*seeds.length)process.exitCode=1;

