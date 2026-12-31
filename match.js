import {newBurst,recoverBurst,firingCone,recordShot,spreadOffset} from './gunplay.js?v=10';
import * as T from './three.module.js';
import {arsenal,primaries,melees,isMelee,loadout,skills,falloff,penetration,meleeSlotFor,sniperPrimary} from './arsenal.js?v=46';
import {karambitContactTime} from './karambit-motion.js?v=25';
import {butterflyContactTime} from './butterfly-motion.js?v=25';
import {bayonetContactTime} from './bayonet-timing.js?v=3';
import {kunaiContactTime} from './kunai-timing.js?v=1';
import {classicBladeContact} from './classic-blade-timing.js?v=2';
import {matchRules,matchDuration,isSoloMode,isRivalMode,GUN_GAME_TIERS} from './match-rules.js?v=27';
import {breachRules,createBreachRound} from './breach-round.js';
import {createBreachSmoke} from './breach-smoke.js';
import {localDateKey} from './career.js';
import {pickBotRoster,createRivalTracker} from './rivals.js';

const clamp = T.MathUtils.clamp;
const EYE=1.60,RADIUS=.32,ROUND=600,GOAL=50;
const BOT_FIRE_ALIGNMENT=.075,BOT_AIM_SETTLE=.075;
const timedMeleeContacts={butterfly:butterflyContactTime,karambit:karambitContactTime,m9:bayonetContactTime,kunai:kunaiContactTime,blackwave:kunaiContactTime,...classicBladeContact};
const bayonetSurfaceCue={wood:'m9Wood',concrete:'m9Stone',metal:'m9Metal'};
const kunaiSurfaceCue={wood:'kunaiWood',concrete:'kunaiStone',metal:'kunaiMetal'};
const classicSurfaceCue={wood:'classicWood',concrete:'classicStone',metal:'classicMetal'};
const lightSweepAngles=[-12,-8,-4,4,8,12].map(degrees=>T.MathUtils.degToRad(degrees));
const heavySweepAngles=[-6,-3,3,6].map(degrees=>T.MathUtils.degToRad(degrees));
const spatialSounds=new Set(['shot','step','land','jump','light','heavy','reload','clang','bladeWall','timber','throw','bounce','explode','death',...Object.values(bayonetSurfaceCue),...Object.values(kunaiSurfaceCue),...Object.values(classicSurfaceCue)]);
const sq = n => n*n;
const rangeScale = (id,dist)=>{
  const f=falloff[id];if(!f||dist<=f.from)return 1;
  return Math.max(f.floor,1-(1-f.floor)*Math.min(1,(dist-f.from)/(f.to-f.from)));
};
const angleTo = (a,b) => Math.atan2(a.x-b.x,a.z-b.z);
const wrapAngle = a => Math.atan2(Math.sin(a),Math.cos(a));
const turnToward = (cur,target,maxDelta)=>{
  const d=wrapAngle(target-cur);
  return Math.abs(d)<=maxDelta?target:wrapAngle(cur+Math.sign(d)*maxDelta);
};

export function rankSoloUnits(list){
  const sorted=[...list].sort((a,b)=>{
    const sa=a.score??0, sb=b.score??0;
    if(sb!==sa)return sb-sa;
    const da=a.deaths??0, db=b.deaths??0;
    if(da!==db)return da-db;
    if(sa>0){
      const ta=a.reachedScoreAt??0, tb=b.reachedScoreAt??0;
      if(Math.abs(ta-tb)>1e-9)return ta-tb;
    }
    return (a.id??0)-(b.id??0);
  });
  let prevRank=1;
  return sorted.map((u,idx)=>{
    const score=u.score??0, deaths=u.deaths??0, reachedScoreAt=u.reachedScoreAt??0;
    let rank=idx+1;
    if(idx>0){
      const p=sorted[idx-1];
      const ps=p.score??0, pd=p.deaths??0, pt=p.reachedScoreAt??0;
      const same=score===ps&&deaths===pd&&(score===0||Math.abs(reachedScoreAt-pt)<=1e-9);
      if(same)rank=prevRank;
    }
    prevRank=rank;
    return {...u,unit:u,score,deaths,reachedScoreAt,rank};
  });
}

const SOLO_PALETTE=[
  ['#4e5d52','#343e37','#d4b46a'],
  ['#56534a','#3a3731','#c79f68'],
  ['#4a5861','#313c43','#9bc2b2'],
  ['#61524c','#3f3532','#dfb27d'],
  ['#4f5661','#353a42','#b8c49a'],
  ['#5a5b48','#3c3d30','#e0c784'],
  ['#5d4e58','#3d333a','#c9b5d4'],
  ['#465c5c','#2e3d3d','#9bd4c8'],
  ['#605a4f','#403b34','#d8b78c'],
  ['#50594d','#353c33','#c4cf9e']
];

export function createSquad(scene,bots,knifeMode=false,soloMode=false){
  const geometry={box:new T.BoxGeometry(1,1,1),ell:new T.SphereGeometry(.5,10,8)};
  const material=new T.MeshStandardMaterial({roughness:.76,metalness:.13});
  const batches={}, allParts=[];
  for(const bot of bots){
    const root=new T.Group();
    function joint(x,y,z){
      const j=new T.Group();j.position.set(x,y,z);root.add(j);return j;
    }
    function part(type,parent,color,x,y,z,w,h,d,tilt=0){
      const o=new T.Object3D();o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.x=tilt;parent.add(o);
      allParts.push({type,bot,o,color});
    }
    const pal=soloMode?SOLO_PALETTE[(bot.id||0)%SOLO_PALETTE.length]:null;
    const cloth=pal?pal[0]:(bot.team?'#716150':'#384e5a'), armor=pal?pal[1]:(bot.team?'#463e36':'#303f48'), band=pal?pal[2]:(bot.team?'#ef7549':'#72c6d4'), dark='#252b2b';
    const legs=[joint(-.103,.88,0),joint(.103,.88,0)];
    for(const leg of legs){
      part('ell',leg,cloth,0,-.19,0,.208,.50,.236);
      part('ell',leg,cloth,0,-.55,.012,.168,.48,.176);
      part('box',leg,dark,0,-.39,-.072,.152,.13,.072);
      part('ell',leg,dark,0,-.781,-.066,.192,.18,.32);
    }
    part('ell',root,cloth,0,.92,0,.405,.34,.29);
    part('ell',root,cloth,0,1.23,0,.49,.62,.31);
    part('box',root,armor,0,1.23,-.012,.41,.36,.315);
    part('box',root,dark,0,.993,-.014,.414,.067,.302);
    for(let j=-1;j<=1;j++)part('box',root,cloth,j*.115,1.145,-.176,.096,.138,.078);
    part('box',root,band,0,1.355,-.177,.23,.048,.012);
    part('box',root,band,0,1.33,.165,.20,.058,.018);
    part('ell',root,dark,0,1.571,-.016,.27,.31,.255);
    part('ell',root,'#957b68',0,1.606,-.109,.225,.112,.105);
    part('box',root,'#293334',0,1.623,-.152,.202,.055,.037);
    part('ell',root,armor,0,1.702,-.006,.326,.233,.30);
    part('box',root,cloth,0,1.675,-.10,.288,.048,.16);
    const strikeArm=knifeMode?joint(.237,1.326,-.06):null;
    for(const side of [-1,1]){
      const arm=side===1&&strikeArm?strikeArm:root;
      const {x,y,z}=arm.position;
      part('ell',arm,cloth,side*.237-x,1.326-y,-.06-z,.183,.285,.20,-.56);
      part('box',arm,band,side*.285-x,1.335-y,-.06-z,.065,.076,.15);
      part('ell',arm,cloth,side*.192-x,1.233-y,-.201-z,.15,.274,.16,-1.07);
      part('ell',arm,dark,side*.124-x,1.218-y,-.305-z,.115,.126,.136);
    }
    if(knifeMode){
      const grip=new T.Group();
      grip.position.set(-.113,-.108,-.245);strikeArm.add(grip);
      part('box',grip,'#242a2d',0,.01,-.03,.032,.038,.12,-.15);
      part('box',grip,'#cfd8dc',0,.045,-.17,.014,.052,.24,-.12);
      part('box',grip,'#eef4f6',0,.025,-.18,.010,.016,.22,-.12);
    }else{
      part('box',root,'#1f272a',.095,1.264,-.34,.080,.093,.39);
      part('box',root,'#313537',.095,1.261,-.567,.043,.047,.20);
      part('box',root,dark,.095,1.172,-.321,.056,.139,.082,-.2);
      part('box',root,dark,.095,1.327,-.323,.054,.052,.097);
    }
    bot.rig={root,legs,strikeArm};
  }
  for(const [type,g] of Object.entries(geometry)){
    const parts=allParts.filter(p=>p.type===type);
    const mesh=new T.InstancedMesh(g,material,parts.length);mesh.frustumCulled=false;mesh.castShadow=true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parts.forEach((p,i)=>mesh.setColorAt(i,new T.Color(p.color)));
    mesh.count=0; scene.add(mesh);batches[type]={mesh,parts};
  }
  const hidden=new T.Matrix4().makeScale(0,0,0);
  function animate(t,visible,firstPerson){
    for(const b of bots){
      const dying=!b.alive&&b.deathT<1.1;
      if(!b.alive&&!dying)continue;
      const {root,legs,strikeArm}=b.rig;
      if(dying){
        const fall=Math.min(1,b.deathT/.36);
        const ease=1-(1-fall)*(1-fall);
        root.position.set(b.x,b.y+.14*ease,b.z);
        root.rotation.set(-ease*1.48,b.yaw,ease*.22,'YXZ');
        root.scale.y=1;
        legs.forEach(leg=>{leg.rotation.x=ease*.25;});
        if(strikeArm)strikeArm.rotation.set(0,0,0);
      }else{
        root.position.set(b.x,b.y + (b.walking?.018*Math.abs(Math.sin(t*10+b.id)):0),b.z);
        root.rotation.set(0,b.yaw,0,'YXZ');root.scale.y=b.crouch?.75:1;
        legs.forEach((leg,i)=>{leg.rotation.x=b.walking?Math.sin(t*10+b.id+i*Math.PI)*.51:0;});
        if(strikeArm){
          let arc=0;
          if(b.strike){
            const progress=clamp(1-(b.strike.at-t)/b.strike.windup,0,1);
            arc=b.strike.heavy?Math.sin(progress*Math.PI*.72)*1.20:progress*.92;
          }
          else if(b.swingT>0){
            const progress=1-b.swingT/.28;
            arc=progress<.28?T.MathUtils.lerp(.92,-1.30,progress/.28):-1.30*(1-progress)/.72;
          }
          strikeArm.rotation.set(arc,arc*.35,-arc*.2);
        }
      }
      root.updateMatrixWorld(true);
    }
    for(const {mesh,parts} of Object.values(batches)){
      mesh.count=visible?parts.length:0;
      if(visible)parts.forEach((p,i)=>mesh.setMatrixAt(i,p.bot!==firstPerson&&(p.bot.alive||p.bot.deathT<1.1)?p.o.matrixWorld:hidden));
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  animate.dispose=()=>{for(const {mesh} of Object.values(batches)){scene.remove(mesh);mesh.dispose();}for(const g of Object.values(geometry))g.dispose();material.dispose();};
  return animate;
}

const STEP=.22, HEIGHT=1.74;

// Project the circular footprint into the collider's own coordinate system.
// Keeping both movement and navigation on this footprint avoids phantom corners.
function collider(s){
  const yaw=s.yaw||0, c=Math.cos(yaw), n=Math.sin(yaw);
  const hx=Math.abs(c)*s.w/2+Math.abs(n)*s.d/2;
  const hz=Math.abs(n)*s.w/2+Math.abs(c)*s.d/2;
  const box=new T.Box3(new T.Vector3(-s.w/2,s.bottom,-s.d/2),new T.Vector3(s.w/2,s.top,s.d/2));
  return {...s,c,n,minX:s.x-hx,maxX:s.x+hx,minZ:s.z-hz,maxZ:s.z+hz,box};
}
function footprint(x,z,s,r=RADIUS){
  const dx=x-s.x,dz=z-s.z;
  const ex=Math.max(0,Math.abs(dx*s.c-dz*s.n)-s.w/2);
  const ez=Math.max(0,Math.abs(dx*s.n+dz*s.c)-s.d/2);
  return ex*ex+ez*ez<r*r;
}
function makeGrid(list,bounds,cell=1,margin=RADIUS+.5){
  const ox=bounds.minX-3,oz=bounds.minZ-3;
  const cols=Math.ceil((bounds.maxX-bounds.minX+6)/cell),rows=Math.ceil((bounds.maxZ-bounds.minZ+6)/cell);
  const cells=Array.from({length:cols*rows},()=>[]);
  const ci=x=>clamp(Math.floor((x-ox)/cell),0,cols-1),ri=z=>clamp(Math.floor((z-oz)/cell),0,rows-1);
  for(const s of list){
    const hx=Math.abs(s.c)*s.w/2+Math.abs(s.n)*s.d/2+margin;
    const hz=Math.abs(s.n)*s.w/2+Math.abs(s.c)*s.d/2+margin;
    for(let r=ri(s.z-hz);r<=ri(s.z+hz);r++)for(let c=ci(s.x-hx);c<=ci(s.x+hx);c++)cells[r*cols+c].push(s);
  }
  return {at:(x,z)=>cells[ri(z)*cols+ci(x)]};
}
function treadHeight(x,z,treadGrid,maxTop=Infinity){
  let height=0;
  for(const s of treadGrid.at(x,z))if(s.top<=maxTop && s.top>height && footprint(x,z,s))height=s.top;
  return height;
}

function makeNavigator(world,solidGrid,treadGrid){
  const {minX,maxX,minZ,maxZ}=world.bounds, step=.9;
  const cols=Math.floor((maxX-minX)/step), rows=Math.floor((maxZ-minZ)/step), cellCount=cols*rows;
  const xOfCell=c=>minX+(c+.5)*step, zOfCell=r=>minZ+(r+.5)*step;
  function clear(x,z,height){
    return x>=minX+RADIUS && x<=maxX-RADIUS && z>=minZ+RADIUS && z<=maxZ-RADIUS && !solidGrid.at(x,z).some(s=>s.bottom<height+HEIGHT && s.top>height+.001 && footprint(x,z,s,RADIUS));
  }
  // Multi-layer navigation graph: each (col, row) can host multiple vertical layers
  // (e.g., ground underpass at y=0 and elevated bridge deck directly overhead at y=2.7).
  const cellNodes=Array.from({length:cellCount},()=>[]);
  const nodeX=[], nodeZ=[], nodeH=[], nodeCell=[];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const cx=xOfCell(c), cz=zOfCell(r), cell=r*cols+c;
    const candidates=[0];
    for(const s of treadGrid.at(cx,cz)){
      if(footprint(cx,cz,s))candidates.push(s.top);
    }
    candidates.sort((a,b)=>a-b);
    let last=-999;
    for(const h of candidates){
      if(h-last<.03)continue;
      last=h;
      if(clear(cx,cz,h)){
        const id=nodeX.length;
        nodeX.push(cx); nodeZ.push(cz); nodeH.push(h); nodeCell.push(cell);
        cellNodes[cell].push(id);
      }
    }
  }
  const n=nodeX.length, links=Array.from({length:n},()=>[]);
  // Validate the intervening segment along a specific vertical layer, including individual stair risers.
  // A ledge has a downward edge but no edge in the opposite direction.
  function canSegment(x0,z0,h0,x1,z1,h1,samples){
    let previous=h0;
    for(let k=1;k<=samples;k++){
      const t=k/samples,x=T.MathUtils.lerp(x0,x1,t),z=T.MathUtils.lerp(z0,z1,t);
      const h=treadHeight(x,z,treadGrid,previous+STEP);
      if(h>previous+STEP || !clear(x,z,h))return false;
      previous=h;
    }
    return Math.abs(previous-h1)<=STEP;
  }
  const dirs=[[0,1],[0,-1],[-1,0],[1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
  for(let at=0;at<n;at++){
    const cell=nodeCell[at], c0=cell%cols, r0=Math.floor(cell/cols);
    const x0=nodeX[at], z0=nodeZ[at], h0=nodeH[at];
    for(const [dc,dr] of dirs){
      const c1=c0+dc, r1=r0+dr;
      if(c1<0||c1>=cols||r1<0||r1>=rows)continue;
      const nextList=cellNodes[r1*cols+c1];
      if(!nextList.length)continue;
      if(dc&&dr){
        const s1=cellNodes[r0*cols+c1], s2=cellNodes[r1*cols+c0];
        if(!s1.some(id=>Math.abs(nodeH[id]-h0)<=STEP)||!s2.some(id=>Math.abs(nodeH[id]-h0)<=STEP))continue;
      }
      const samples=dc&&dr?8:6;
      for(const next of nextList){
        if(canSegment(x0,z0,h0,nodeX[next],nodeZ[next],nodeH[next],samples))links[at].push(next);
      }
    }
  }
  function nearest(x,z,y=null){
    const col=clamp(Math.floor((x-minX)/step),0,cols-1), row=clamp(Math.floor((z-minZ)/step),0,rows-1);
    let best=-1, dist=Infinity;
    for(let rad=0;rad<Math.max(cols,rows);rad++){
      for(let iz=Math.max(0,row-rad);iz<=Math.min(rows-1,row+rad);iz++)for(let ix=Math.max(0,col-rad);ix<=Math.min(cols-1,col+rad);ix++){
        if(Math.max(Math.abs(ix-col),Math.abs(iz-row))!==rad)continue;
        for(const id of cellNodes[iz*cols+ix]){
          const dh=y===null?0:Math.abs(nodeH[id]-y);
          const d=sq(nodeX[id]-x)+sq(nodeZ[id]-z)+(dh>.65?dh*dh*64:dh*dh*2);
          if(d<dist){best=id;dist=d;}
        }
      }
      if(best>=0&&(y===null||Math.abs(nodeH[best]-y)<=.65||rad>=2))return best;
    }
    return best;
  }
  function flatClear(x0,z0,h0,x1,z1){
    const dist=Math.hypot(x1-x0,z1-z0),samples=Math.max(3,Math.ceil(dist/.42));
    for(let k=1;k<=samples;k++){
      const t=k/samples,x=T.MathUtils.lerp(x0,x1,t),z=T.MathUtils.lerp(z0,z1,t);
      const h=treadHeight(x,z,treadGrid,h0+STEP);
      if(Math.abs(h-h0)>.06 || !clear(x,z,h))return false;
    }
    return true;
  }
  function route(x,z,tx,tz,y=0,ty=null){
    const a=nearest(x,z,y), b=nearest(tx,tz,ty);
    if(a<0||b<0||a===b)return [];
    const prev=new Int32Array(n).fill(-1), queue=new Int32Array(n);
    let start=0,end=1,closest=a,best=Infinity;
    queue[0]=a;prev[a]=a;
    while(start<end){
      const at=queue[start++];
      const dh=ty===null?0:Math.abs(nodeH[at]-ty);
      const diff=sq(nodeX[at]-tx)+sq(nodeZ[at]-tz)+dh*dh*12;
      if(diff<best){best=diff;closest=at;} if(at===b)break;
      for(const next of links[at]){
        if(prev[next]!==-1)continue;
        prev[next]=at; queue[end++]=next;
      }
    }
    const raw=[];
    for(let at=closest;at!==a;at=prev[at])raw.push({x:nodeX[at],z:nodeZ[at],h:nodeH[at]});
    raw.reverse();
    if(raw.length<=2)return raw.map(({x:px,z:pz,h})=>({x:px,z:pz,y:h}));
    const smooth=[];
    let anchor={x,z,h:nodeH[a]},i=0;
    while(i<raw.length){
      let far=i;
      const limit=Math.min(raw.length-1,i+8);
      for(let j=limit;j>i;j--){
        if(Math.abs(raw[j].h-anchor.h)<.06 && flatClear(anchor.x,anchor.z,anchor.h,raw[j].x,raw[j].z)){far=j;break;}
      }
      smooth.push({x:raw[far].x,z:raw[far].z,y:raw[far].h});
      anchor=raw[far];
      i=far+1;
    }
    return smooth;
  }
  const coverOrigin=new T.Vector3(),coverDir=new T.Vector3();
  function findCover(x,z,threatX,threatY,threatZ,wallDistFn,maxRadius=8.5,y=0,direct=false){
    const c0=clamp(Math.floor((x-minX)/step),0,cols-1),r0=clamp(Math.floor((z-minZ)/step),0,rows-1);
    const rad=Math.ceil(maxRadius/step);
    let best=null,bestScore=Infinity;
    for(let iz=Math.max(0,r0-rad);iz<=Math.min(rows-1,r0+rad);iz++){
      for(let ix=Math.max(0,c0-rad);ix<=Math.min(cols-1,c0+rad);ix++){
        for(const id of cellNodes[iz*cols+ix]){
          const cx=nodeX[id],cz=nodeZ[id],dSelf=Math.hypot(cx-x,cz-z);
          if(dSelf<1.1||dSelf>maxRadius)continue;
          const dThreat=Math.hypot(cx-threatX,cz-threatZ);
          if(dThreat<4.5)continue;
          const h=nodeH[id];
          if(Math.abs(h-y)>.65)continue;
          coverOrigin.set(cx,h+(direct?EYE:1.22),cz);
          coverDir.set(threatX-cx,threatY+(direct?EYE:1.35)-coverOrigin.y,threatZ-cz);
          const len=coverDir.length();
          if(len<.5)continue;
          coverDir.multiplyScalar(1/len);
          const hitDist=wallDistFn(coverOrigin,coverDir,len);
          if(hitDist<len-.45&&(!direct||flatClear(x,z,y,cx,cz))){
            // Prefer close cover that is near the blocking object (tight peekable cover).
            const score=dSelf+Math.min(hitDist,4)*.45-Math.min(dThreat,16)*.12;
            if(score<bestScore){bestScore=score;best={x:cx,z:cz,y:h};}
          }
        }
      }
    }
    return best;
  }
  return {route,findCover};
}

export function createMatch({scene,camera,world,view,emit=()=>{},network}){
  const colliders=world.solids.map(collider),treads=colliders.filter(s=>s.walkSurface);
  const solidGrid=makeGrid(colliders,world.bounds),treadGrid=makeGrid(treads,world.bounds);
  const ownsBots=!network||!!network.host;
  const navigator=ownsBots?makeNavigator(world,solidGrid,treadGrid):null, keys={};
  const p={id:0,name:'你',team:0,x:0,y:0,z:0,yaw:0,hp:100,armor:100,inventory:loadout('ak47','nepal'),slot:0};
  if(network)Object.assign(p,network.player,{takeHit,playSfx});
  const bots=network?.round.bots??[], units=network?.round.players??[p], grenades=[], effects=[];
  let animate=null, skill=skills.normal, primary='ak47', melee='nepal', sound=true, firstBlood=true, knifeMode=false, sniperMode=false, pistolMode=false, gunGameMode=false, ffaMode=false, headshotMode=false;
  let matchId='', startDate='', participated=false, maxDeficit=0, weaponKills={}, rivals=null, currentDiff='normal', currentDuration=ROUND, currentParticipants=12, currentRoster=[];
  let recentFfaSpawns=[], recentDeathSpots=[], spawnRetryLogged=false, spawnRetryAnomalies=0, respawnLog=[], debugMatch=false;
  const isSolo=()=>isSoloMode(state.mode);
  const isEnemy=(a,b)=>a!==b&&(isSolo()?true:a.team!==b.team);
  const isAlly=(a,b)=>a!==b&&!isSolo()&&a.team===b.team;
  const state={phase:'idle',mode:'tdm',hp:100,armor:100,team:0,ammo:30,reserve:90,score:[0,0],kills:0,deaths:0,headshots:0,remaining:ROUND,target:GOAL,grounded:true,sprinting:false,alive:true,respawnIn:0,reloading:false,aiming:false,zoom:0,spread:0,weapon:'ak47',inventory:p.inventory,slot:0,scoreboard:[],rows:[],player:p,actors:bots,solo:false,ammoRefillIn:0,tier:1,tierKills:0,tierTarget:1,tierTotal:0,nextWeapon:'',leaderScore:0,rank:1,participants:12,diff:'normal',map:world.id,participated:false,rivals:[],topRival:null,roster:[],finalResult:null};
  const ray=new T.Ray(), v=new T.Vector3(), dir=new T.Vector3(), eye=new T.Vector3(), aim=new T.Vector3(), tmp=new T.Vector3(), rot=new T.Euler(0,0,0,'YXZ');
  const localRay=new T.Ray(),bodyBox=new T.Box3(),headSphere=new T.Sphere(new T.Vector3(),.145);
  const sweepDir=new T.Vector3();
  const tracerGeo=new T.CylinderGeometry(.010,.015,1,4),tracerMaterial=new T.MeshBasicMaterial({color:0xffce73,transparent:true,opacity:.86,depthWrite:false});
  const tracerPool=Array.from({length:36},()=>{const m=new T.Mesh(tracerGeo,tracerMaterial);m.visible=false;m.frustumCulled=false;scene.add(m);return {m,left:0};});
  let tracerCursor=0;
  const srcVec=new T.Vector3(),startVec=new T.Vector3(),destVec=new T.Vector3(),hitPos=new T.Vector3(),deadCam=new T.Vector3();
  const nadeGeo=new T.IcosahedronGeometry(.12,1),nadeMat=new T.MeshStandardMaterial({color:0x536043,metalness:.4,roughness:.6});
  const axis=new T.Vector3(0,1,0);
  const smoke=world.site?createBreachSmoke(scene):null;
  let bombMarker=null, bombLedMat=null, bombRingMat=null;
  if(world.site){
    bombMarker=new T.Group();
    const casing=new T.Mesh(new T.BoxGeometry(.36,.15,.25),new T.MeshStandardMaterial({color:0x363e45,roughness:.58,metalness:.38}));
    const strap=new T.Mesh(new T.BoxGeometry(.37,.05,.09),new T.MeshStandardMaterial({color:0x7d3228,roughness:.75}));
    strap.position.y=.01;
    const screen=new T.Mesh(new T.BoxGeometry(.16,.012,.10),new T.MeshStandardMaterial({color:0x102218,emissive:0x2b7a4a,emissiveIntensity:.8,roughness:.3}));
    screen.position.set(-.05,.078,0);
    bombLedMat=new T.MeshStandardMaterial({color:0xff4433,emissive:0xff3322,emissiveIntensity:1.5,roughness:.2});
    const led=new T.Mesh(new T.SphereGeometry(.026,10,8),bombLedMat);
    led.position.set(.10,.085,-.04);
    const antenna=new T.Mesh(new T.CylinderGeometry(.008,.010,.20,6),new T.MeshStandardMaterial({color:0x22272c,metalness:.7,roughness:.4}));
    antenna.position.set(.13,.15,.08);
    bombRingMat=new T.MeshBasicMaterial({color:0xf2bc59,transparent:true,opacity:.55,side:T.DoubleSide,depthWrite:false});
    const ring=new T.Mesh(new T.RingGeometry(.24,.32,24),bombRingMat);
    ring.rotation.x=-Math.PI/2;ring.position.y=-.065;
    bombMarker.add(casing,strap,screen,led,antenna,ring);
    bombMarker.visible=false;
    scene.add(bombMarker);
  }
  let breach=null, spectator=null, breachPlan=0, c4BeepIn=0;
  let pitch=0,jumpVel=0,grounded=true,loadTimer=0,loadDuration=1,shotTimer=0,hudTimer=0,clock=0,bob=0;
  let camY=EYE,bobAmp=0,recoilFollow=.43,shake=0,lookSwayX=0,lookSwayY=0;
  let fireTap=false,altTap=false,restoreZoom=0,pendingStrike=null;
  let baseFov=camera.fov,lastSlot=0,semiLatch=false,attempts=0,hits=0,scopeTime=0;
  const eyeHeight=a=>a.crouch?1.07:EYE;
  const active=a=>a.inventory[a.slot];
  function sfx(kind,weapon,a=p,extra={}){
    if(network&&spatialSounds.has(kind)){
      for(const player of units)player.playSfx?.(kind,weapon,a,extra);
    }else playSfx(kind,weapon,a,extra);
  }
  function playSfx(kind,weapon,a,extra={}){
    if(!sound)return;
    const x=a.x-p.x,z=a.z-p.z,dist=Math.hypot(x,z);
    const base=extra.volume??1;
    const fall=kind==='step'?(dist>=22?0:(1-dist/22)**1.45):(kind==='clang'||kind==='timber')?(dist>18?0:1/(1+dist*.18)):1/(1+dist*.09);
    const vol=base*fall;
    if(vol<.025)return;
    const pan=clamp((x*Math.cos(p.yaw)-z*Math.sin(p.yaw))/Math.max(1,dist),-1,1);
    const forward=dist>.1?(-x*Math.sin(p.yaw)-z*Math.cos(p.yaw))/dist:1;
    const behind=clamp(-forward,0,1);
    emit('sfx',{...extra,kind,weapon,volume:vol,pan,dist,behind,local:a===p});
  }
  function buildSoloRows(){
    const nemesisSet=new Set(rivals?rivals.getNemesisIds():[]);
    const ranked=rankSoloUnits(units.map(u=>({
      id:u.id,
      botId:u.botId||'',
      isBot:!!u.isBot,
      icon:u.icon||'',
      style:u.style||'',
      name:u.name,
      team:u.team,
      kills:u.kills||0,
      deaths:u.deaths||0,
      headshots:u.headshots||0,
      bestStreak:u.bestStreak||0,
      alive:u.alive,
      score:gunGameMode?(u.tierTotal||0):(u.score||0),
      reachedScoreAt:u.reachedScoreAt||0,
      tier:(u.tier||0)+1,
      tierKills:u.tierKills||0,
      cleared:!!u.cleared,
      clearSec:u.clearSec??null,
      isPlayer:u.id===p.id,
      isNemesis:!!(u.botId&&nemesisSet.has(u.botId))
    })));
    return ranked;
  }
  function hud(){
    const focus=(breach&&!p.alive&&spectator?.alive)?spectator:p;
    const w=active(focus);
    const reloadProgress=focus===p&&loadTimer>0&&loadDuration>0?clamp(1-loadTimer/loadDuration,0,1):0;
    const solo=isSolo();
    const nemesisSet=new Set(rivals?rivals.getNemesisIds():[]);
    let soloRows=null;
    if(solo){
      soloRows=buildSoloRows();
      state.scoreboard=state.rows=soloRows;
      const myRow=soloRows.find(r=>r.isPlayer)||soloRows[0];
      const topRow=soloRows[0];
      const secondRow=soloRows[1];
      state.rank=myRow?.rank??1;
      state.leaderScore=topRow?.score??0;
      state.secondScore=secondRow?.score??0;
      state.soloGap=state.rank===1?(myRow.score-state.secondScore):(state.leaderScore-myRow.score);
      const tiedPeers=soloRows.filter(r=>r!==myRow&&r.score===myRow.score);
      if(tiedPeers.length){
        if(tiedPeers.some(r=>r.deaths!==myRow.deaths))state.tieNote='同分按死亡少排序';
        else if(myRow.score>0&&tiedPeers.some(r=>Math.abs(r.reachedScoreAt-myRow.reachedScoreAt)>1e-9))state.tieNote='同分同死亡按先达分排序';
        else state.tieNote='完全并列';
      }else state.tieNote='';
    }else{
      state.scoreboard=state.rows=units.map(u=>({
        name:u.name,team:u.team,kills:u.kills,deaths:u.deaths,headshots:u.headshots,alive:u.alive,
        id:u.id,botId:u.botId||'',isBot:!!u.isBot,icon:u.icon||'',style:u.style||'',
        bestStreak:u.bestStreak||0,isPlayer:u.id===p.id,isNemesis:!!(u.botId&&nemesisSet.has(u.botId))
      }));
      state.rank=1;state.leaderScore=0;state.secondScore=0;state.soloGap=0;state.tieNote='';
    }
    const tierDef=gunGameMode?GUN_GAME_TIERS[p.tier]:null;
    const nextTierDef=gunGameMode?GUN_GAME_TIERS[p.tier+1]:null;
    Object.assign(state,{
      hp:Math.ceil(focus.hp),armor:Math.ceil(focus.armor),alive:p.alive,respawnIn:Math.max(0,p.respawn),
      reloading:focus===p&&loadTimer>0,reloadProgress,weapon:w.id,ammo:w.ammo,maxAmmo:w.max,reserve:w.reserve,
      inventory:p.inventory,slot:p.slot,protect:p.shield,kills:p.kills,deaths:p.deaths,headshots:p.headshots,
      bestStreak:p.bestStreak||0,attempts,hits,accuracy:attempts?Math.round(hits/attempts*100):0,crouching:focus.crouch,
      solo,ammoRefillIn:pistolMode?(p.ammoRefillIn||0):0,participated,
      tier:gunGameMode?(p.tier+1):1,tierTotal:gunGameMode?(p.tierTotal||0):0,
      tierKills:gunGameMode?(p.tierKills||0):0,tierTarget:tierDef?tierDef.kills:1,
      nextWeapon:nextTierDef?nextTierDef.label:'',cleared:!!p.cleared,
      rivals:rivals?rivals.getAllRecords():[],topRival:rivals?rivals.getTopRival():null,
      participants:currentParticipants,diff:currentDiff,map:world.id,roster:currentRoster
    });
    state.aimName='';state.aimTeam=null;
    if(p.alive){
      camera.getWorldDirection(dir);const sight=actorHit(p,camera.position,dir,wallDistance(camera.position,dir,110),true);
      if(sight&&(!breach||!smoke.blocks(camera.position,dir,sight.distance))){
        state.aimName=sight.unit.name;state.aimTeam=solo?null:sight.unit.team;
      }
    }
    state.smokeInside=!!breach&&smoke.blocks(camera.position,dir,0);
    state.smokes=breach?smoke.activeClouds():[];
    emit('hud',state);
  }
  // The sheltered team starts also serve as fallback locations after the opening.
  const ffaPrimaryCount=(world.ffaSpawns||[]).length;
  const soloSpawns=[...(world.ffaSpawns||[]),...world.spawns.flat()];
  function spawnIdOf(sp){
    const idx=soloSpawns.indexOf(sp);
    if(sp.zone)return sp.zone+(idx>=0?'#'+idx:'');
    return idx>=0?('fb#'+idx):'custom';
  }
  function pickFfaSpawn(a,initial,reservedSet){
    const list=initial&&world.ffaSpawns?.length?world.ffaSpawns:soloSpawns;
    if(initial){
      const usedZones=new Set();
      for(const u of units){
        if(u===a||!u.alive)continue;
        if(u.spawnZone)usedZones.add(u.spawnZone);
      }
      const open=list.filter(sp=>{
        if(reservedSet?.has(sp))return false;
        const sy=sp.y??0;
        return !units.some(u=>u!==a&&u.alive&&Math.hypot(u.x-sp.x,u.z-sp.z)<1.4&&Math.abs(u.y-sy)<1.5);
      });
      const usedFallback=!open.length;
      const pool=open.length?open:list;
      const freshZone=pool.filter(sp=>sp.zone&&!usedZones.has(sp.zone));
      const candidates=freshZone.length?freshZone:pool;
      const pick=candidates[a.id%candidates.length]||candidates[0];
      if(reservedSet)reservedSet.add(pick);
      return {spot:pick,candidateCount:candidates.length,usedFallback};
    }
    const available=list.filter(sp=>{
      if(reservedSet?.has(sp))return false;
      const sy=sp.y??0;
      return !units.some(u=>u!==a&&u.alive&&Math.hypot(u.x-sp.x,u.z-sp.z)<1.4&&Math.abs(u.y-sy)<1.5);
    });
    if(!available.length){
      if(!spawnRetryLogged){
        spawnRetryLogged=true;
        console.warn('[ffa] All spawn points currently occupied or reserved; retrying in 0.25s');
      }
      return null;
    }
    // Check both the current sightline and the next bend on each moving
    // actor's route. An empty corner can be busy by the time protection ends.
    const traffic=units.filter(u=>isEnemy(a,u)&&u.alive).map(u=>{
      const next=u.path?.[0];
      if(!next||!u.walking)return {u};
      const scale=Math.min(1,7/Math.max(.1,Math.hypot(next.x-u.x,next.z-u.z)));
      return {u,ahead:{x:u.x+(next.x-u.x)*scale,z:u.z+(next.z-u.z)*scale,y:u.y}};
    });
    recentDeathSpots=recentDeathSpots.filter(r=>clock-r.at<=4.5);
    const scored=available.map(sp=>{
      const point={x:sp.x,y:sp.y??0,z:sp.z};
      let minDist=30,exposure=0;
      for(const {u,ahead} of traffic){
        const d=Math.hypot(u.x-sp.x,u.z-sp.z);
        minDist=Math.min(minDist,d);
        if(d<15)exposure+=(15-d)*18;
        if(d<10)exposure+=(10-d)*45;
        if(d<46&&visible(u,point,true))exposure+=650+Math.max(0,40-d)*28;
        if(ahead){
          const future=Math.hypot(ahead.x-sp.x,ahead.z-sp.z);
          minDist=Math.min(minDist,future);
          if(future<30&&visible(ahead,point,true))exposure+=220+Math.max(0,26-future)*12;
          if(future<d&&future<16)exposure+=(16-future)*12;
        }
      }
      for(const rd of recentDeathSpots){
        const dd=Math.hypot(rd.x-sp.x,rd.z-sp.z);
        if(dd<12)exposure+=(12-dd)*22;
      }
      const recent=recentFfaSpawns.some(r=>Math.hypot(r.x-sp.x,r.z-sp.z)<7);
      return {sp,score:minDist*10-exposure-(recent?65:0)+Math.random()*1.5};
    }).sort((a,b)=>b.score-a.score);
    let chosenItem=scored[0];
    // PRD v1.2 §3.2: Zone diversity when top safety scores are within 5 points.
    // Only override when the top candidate shares the unit's last respawn zone; skip if zone tag is missing.
    if(isSolo()&&a.lastRespawnZone&&chosenItem.sp.zone===a.lastRespawnZone){
      const bestScore=chosenItem.score;
      const alt=scored.find(item=>(bestScore-item.score)<=5&&item.sp.zone&&item.sp.zone!==a.lastRespawnZone);
      if(alt)chosenItem=alt;
    }
    const chosen=chosenItem.sp;
    if(reservedSet)reservedSet.add(chosen);
    recentFfaSpawns.push(chosen);
    if(recentFfaSpawns.length>4)recentFfaSpawns.shift();
    const chosenIdx=soloSpawns.indexOf(chosen);
    return {spot:chosen,candidateCount:available.length,usedFallback:chosenIdx>=ffaPrimaryCount};
  }
  function pickSpawn(a,initial,reservedSet){
    if(isSolo())return pickFfaSpawn(a,initial,reservedSet);
    const list=world.spawns[breach?breach.sideOf(a.team):a.team];
    if(initial)return {spot:list[a.id%list.length],candidateCount:list.length,usedFallback:false};
    const scored=list.map(sp=>{
      let score=Math.random()*1.5;
      const sy=sp.y??0;
      for(const u of units){
        if(u===a||!u.alive)continue;
        const d=Math.hypot(u.x-sp.x,u.z-sp.z);
        if(isEnemy(a,u)){
          if(d<14)score-=(14-d)*8;
          if(d<42&&visible(u,{x:sp.x,y:sy,z:sp.z,crouch:false},true))score-=75;
        }else if(d<1.4)score-=(1.4-d)*20;
      }
      return {sp,score};
    }).sort((u,v)=>v.score-u.score);
    return {spot:scored[0].sp,candidateCount:list.length,usedFallback:false};
  }
  function respawn(a,initial=false,reservedSet=null){
    const solo=isSolo();
    const picked=pickSpawn(a,initial,reservedSet);
    if(!picked||!picked.spot){
      a.alive=false;
      a.respawn=0.25;
      a.spawnRetryCount=(a.spawnRetryCount||0)+1;
      if(a.spawnRetryCount>=4&&!a.spawnRetryAnomalyLogged){
        a.spawnRetryAnomalyLogged=true;
        spawnRetryAnomalies+=1;
        console.warn('[ffa] 4+ consecutive respawn retries with no open spawn; waiting for slot release');
      }
      return false;
    }
    a.spawnRetryCount=0;
    a.spawnRetryAnomalyLogged=false;
    const {spot,candidateCount,usedFallback}=picked;
    const ggWeapon=gunGameMode?GUN_GAME_TIERS[a.tier||0].weapon:null;
    const unitPrimary=gunGameMode?ggWeapon:(a===p?primary:a.primary);
    const unitMelee=a===p?melee:(a.melee||'knife');
    const role=a===p?'player':(knifeMode||isMelee(unitPrimary))?'duelist':unitPrimary==='awm'?'sniper':unitPrimary==='mp5'?'flanker':(!solo&&a.team===p.team&&a.id===1)?'wingman':'rifle';
    const lane=a.id%3-1;
    Object.assign(a,{
      x:spot.x,y:spot.y??0,z:spot.z,yaw:spot.yaw??(solo?Math.random()*Math.PI*2:(a.team?Math.PI:0)),
      spawnZone:spot.zone||null,hp:100,armor:100,alive:true,deathT:9,respawn:0,
      feintReady:0,feintUntil:0,overextendedUntil:0,shield:solo?1.5:(initial?.75:2.4),path:[],think:Math.random()*.25,shot:.28+Math.random()*.45,
      walking:false,enemy:null,crouch:false,burst:newBurst(),vx:0,vz:0,tag:0,flinch:0,slot:0,
      inventory:loadout(unitPrimary,unitMelee,state.mode,ggWeapon),radarT:0,fall:0,streak:0,multi:0,
      lastKill:-99,lastHeard:null,lastSeen:null,report:null,trade:null,peek:null,peekReady:0,nadeReady:clock+12+Math.random()*16,role,lane,
      strafeDir:Math.random()<.5?-1:1,strafeAt:clock+.7+Math.random()*.9,reloadUntil:0,coverUntil:0,
      alertYaw:null,alertUntil:0,hurtAt:-99,burstLeft:3+Math.floor(Math.random()*3),
      stuckPos:{x:spot.x,z:spot.z},stuckAt:clock+.7,holdPos:null,holdUntil:0,swingT:0,
      ventUsed:false,ventDone:false,ammoRefillIn:0
    });
    a.lastRespawnZone=spot.zone||null;
    const logEntry={
      map:world.id,
      mode:state.mode,
      unitId:a.id,
      spawnId:spawnIdOf(spot),
      zone:spot.zone||null,
      isInitialSpawn:Boolean(initial),
      candidateCount,
      usedFallback:Boolean(usedFallback),
      spawnedAt:Number(clock.toFixed(4)),
      timeToNextDeath:null
    };
    respawnLog.push(logEntry);
    a.lastSpawnLog=logEntry;
    if(solo&&!initial){
      a.respawnCount=(a.respawnCount||0)+1;
      a.lastRespawnAt=clock;
    }
    a.strike=null;a.scopeTarget=null;a.fireTarget=null;a.fireShots=0;a.lastSniperSpot=null;a.swingUntil=0;a.swingDir=0;a.swingGoal=0;a.swingTraveled=0;a.swingKind='';a.swingSpd=0;a.swingStopUntil=0;a.jiggleReady=0;a.repeekUntil=0;
    if(breach){
      a.inventory[3].ammo=0;
      a.routeIndex=0;
      a.lastAttacker=null;
      a.reloadUntil=0;
    }
    if(a===p){
      p.damageTaken=new Map();
      p.damageGiven=new Map();
      state.deathReport=null;
      pendingStrike=null;
      fireTap=altTap=false;keys.fire=keys.aim=false;
      pitch=jumpVel=bob=loadTimer=0;grounded=true;
      shotTimer=active(p).id==='m9'?arsenal.m9.drawCd:active(p).id==='kunai'?arsenal.kunai.drawCd:.12;
      lastSlot=0;semiLatch=false;
      restoreZoom=0;state.zoom=0;state.aiming=false;state.killedBy='';camY=EYE;bobAmp=0;recoilFollow=.43;shake=0;lookSwayX=lookSwayY=0;
      view.equip?.(active(p).id);cameraAt(0);
    }
    return true;
  }
  function cameraAt(dt){
    const targetY=p.y+(p.alive?eyeHeight(p):.65);
    camY=dt>0?T.MathUtils.damp(camY,targetY,18,dt):targetY;
    bobAmp=dt>0?T.MathUtils.damp(bobAmp,p.walking?1:0,14,dt):0;
    recoilFollow=dt>0?T.MathUtils.damp(recoilFollow,state.aiming?.78:.43,18,dt):.43;
    shake=dt>0?shake*Math.exp(-dt*18):0;
    const sx=shake>1e-4?Math.sin(clock*68)*shake:0,sy=shake>1e-4?Math.cos(clock*83)*shake*.75:0;
    camera.position.set(p.x,camY+.022*Math.sin(bob)*bobAmp,p.z);
    camera.rotation.set(pitch+p.burst.pitch*recoilFollow+sy,p.yaw+p.burst.yaw*recoilFollow+sx,sx*.45,'YXZ');
    const desired=state.zoom===2?11:state.zoom===1?30:baseFov*(state.aiming?.75:1);
    if(Math.abs(camera.fov-desired)>.05){
      camera.fov=active(p).id==='awm'?desired:T.MathUtils.damp(camera.fov,desired,18,dt);
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
  function move(a,dx,dz){
    const b=world.bounds,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.14));
    for(let i=0;i<steps;i++){
      let x=clamp(a.x+dx/steps,b.minX+RADIUS,b.maxX-RADIUS),z=clamp(a.z+dz/steps,b.minZ+RADIUS,b.maxZ-RADIUS);
      const surface=treadHeight(x,z,treadGrid,a.y+STEP);
      const raised=(a!==p||grounded)&&surface<=a.y+STEP && surface>a.y;
      const y=raised?surface:a.y;
      // Project off each wall along its true contact normal to slide along oblique faces.
      for(let pass=0;pass<2;pass++)for(const s of solidGrid.at(x,z)){
        if(s.bottom>=y+(a.crouch?1.22:HEIGHT) || s.top<=y+.001 || !footprint(x,z,s))continue;
        const lx=(x-s.x)*s.c-(z-s.z)*s.n,lz=(x-s.x)*s.n+(z-s.z)*s.c;
        const vx=lx-clamp(lx,-s.w/2,s.w/2),vz=lz-clamp(lz,-s.d/2,s.d/2);
        const d=Math.hypot(vx,vz);
        if(d<1e-8){x=a.x;z=a.z;continue;}
        const push=(RADIUS-d+.00001)/d;
        x+=(vx*s.c+vz*s.n)*push;z+=(-vx*s.n+vz*s.c)*push;
      }
      a.x=clamp(x,b.minX+RADIUS,b.maxX-RADIUS);a.z=clamp(z,b.minZ+RADIUS,b.maxZ-RADIUS);
      const actual=treadHeight(a.x,a.z,treadGrid,a.y+STEP);
      if(raised && actual<=a.y+STEP)a.y=Math.max(a.y,actual);
    }
  }
  function vertical(dt){
    const old=p.y,wasGrounded=grounded;
    jumpVel-=18*dt;
    let next=old+jumpVel*dt, floor=0;
    for(const s of solidGrid.at(p.x,p.z)){
      if(!footprint(p.x,p.z,s))continue;
      if(s.top<=old+.085 && s.top>floor)floor=s.top;
      const height=p.crouch?1.22:HEIGHT;
      if(jumpVel>0 && s.bottom>=old+height-.001 && s.bottom<next+height){next=s.bottom-height;jumpVel=0;}
    }
    grounded=next<=floor;
    p.y=grounded?floor:next;
    if(grounded&&!wasGrounded&&jumpVel< -2.4)sfx('land',active(p).id);
    if(grounded)jumpVel=0;
  }
  const bayonetSurface={material:'metal',normal:new T.Vector3()};
  function wallDistance(origin,direction,max,surface,anyHit=false){
    ray.set(origin,direction);
    let dist=max;
    const ox=origin.x,oy=origin.y,oz=origin.z;
    const dx=direction.x,dy=direction.y,dz=direction.z;
    const ex=ox+dx*max,ey=oy+dy*max,ez=oz+dz*max;
    const rMinX=ox<ex?ox:ex,rMaxX=ox>ex?ox:ex;
    const rMinY=oy<ey?oy:ey,rMaxY=oy>ey?oy:ey;
    const rMinZ=oz<ez?oz:ez,rMaxZ=oz>ez?oz:ez;
    if(anyHit&&dy<-.0001){
      const g=-oy/dy;
      if(g<dist)return g;
    }
    for(const s of colliders){
      if(s.maxX<rMinX||s.minX>rMaxX||s.maxZ<rMinZ||s.minZ>rMaxZ||s.top<rMinY||s.bottom>rMaxY)continue;
      const x=ox-s.x,z=oz-s.z;
      localRay.origin.set(x*s.c-z*s.n,oy,x*s.n+z*s.c);
      localRay.direction.set(dx*s.c-dz*s.n,dy,dx*s.n+dz*s.c);
      if(!localRay.intersectBox(s.box,tmp))continue;
      const distance=localRay.origin.distanceTo(tmp);
      if(distance>=dist)continue;
      if(anyHit)return distance;
      dist=distance;
      if(surface){
        const nx=Math.abs(Math.abs(tmp.x)-s.w/2)<.002?Math.sign(tmp.x):0;
        const nz=!nx&&Math.abs(Math.abs(tmp.z)-s.d/2)<.002?Math.sign(tmp.z):0;
        surface.normal.set(nx*s.c+nz*s.n,nx||nz?0:dy<0?1:-1,nz*s.c-nx*s.n);
        surface.material=s.material||'metal';
      }
    }
    if(dy<-.0001&&-oy/dy<dist){
      dist=-oy/dy;
      if(surface){surface.normal.set(0,1,0);surface.material='metal';}
    }
    return dist;
  }
  function canUncrouch(x,z,y){
    return !solidGrid.at(x,z).some(s=>s.bottom>=y+1.22-.001&&s.bottom<y+HEIGHT&&s.top>y+.001&&footprint(x,z,s));
  }
  function clearPointSight(a,yA,b,yB){
    eye.set(a.x,yA,a.z);aim.set(b.x,yB,b.z).sub(eye);
    const len=aim.length();
    return len>0 && clearSight(eye,aim.multiplyScalar(1/len),len);
  }
  function visible(a,b,standA=false){
    const yA=a.y+(standA?EYE:eyeHeight(a));
    const chestY=b.y+(b.crouch?1.02:1.33);
    if(clearPointSight(a,yA,b,chestY))return true;
    const headY=b.y+(b.crouch?1.06:1.60);
    return clearPointSight(a,yA,b,headY);
  }
  function visibleCrouched(a,b){
    const yA=a.y+1.07;
    const chestY=b.y+(b.crouch?1.02:1.33);
    if(clearPointSight(a,yA,b,chestY))return true;
    const headY=b.y+(b.crouch?1.06:1.60);
    return clearPointSight(a,yA,b,headY);
  }
  function clearSight(origin,direction,distance){
    return (!breach||!smoke.blocks(origin,direction,distance))&&wallDistance(origin,direction,distance-.02,null,true)>=distance-.02;
  }
  function applyGunGameTierEquip(a){
    const tierDef=GUN_GAME_TIERS[a.tier];
    if(!tierDef)return;
    a.inventory=loadout(primary,a===p?melee:(a.melee||'knife'),'gunGame',tierDef.weapon);
    a.slot=0;
    a.burst=newBurst();
    a.ammoRefillIn=0;
    if(a===p){
      if(lastSlot>=a.inventory.length)lastSlot=0;
      pendingStrike=null;
      loadTimer=0;
      restoreZoom=0;
      state.zoom=0;
      state.aiming=false;
      fireTap=false;
      altTap=false;
      semiLatch=true;
      shotTimer=.14;
      view.equip?.(tierDef.weapon);
    }else{
      a.reloadUntil=0;
      a.strike=null;
      a.fireTarget=null;
      a.fireShots=0;
      a.scopeTarget=null;
      a.shot=Math.max(.18,a.shot);
      a.role=isMelee(tierDef.weapon)?'duelist':tierDef.weapon==='awm'?'sniper':'rifle';
    }
  }
  function finish(endReason='goal'){
    if(state.phase!=='playing')return;
    state.phase='ended';state.aiming=false;clearKeys();
    hud();
    const solo=isSolo();
    let outcome='loss', isSoloFirst=false, isMvp=false, myRow=null, exclusiveWinner=null;
    let matchMvp=null, teamKillShare=null;
    if(solo){
      const ranked=state.scoreboard;
      const topRankers=ranked.filter(r=>r.rank===1);
      const topScore=topRankers[0]?.score??0;
      exclusiveWinner=topRankers.length===1&&topScore>0?topRankers[0]:null;
      myRow=ranked.find(r=>r.isPlayer)||ranked[0];
      if(exclusiveWinner)outcome=exclusiveWinner.isPlayer?'win':'loss';
      else outcome=myRow?.rank===1?'draw':'loss';
      isSoloFirst=Boolean(exclusiveWinner&&exclusiveWinner.isPlayer);
    }else{
      const myScore=state.score[p.team]||0, oppScore=state.score[1-p.team]||0;
      outcome=myScore>oppScore?'win':myScore===oppScore?'draw':'loss';
      const sorted=[...state.scoreboard].sort((a,b)=>(b.kills*2-b.deaths+b.headshots)-(a.kills*2-a.deaths+a.headshots));
      matchMvp=sorted[0]||null;
      isMvp=Boolean(matchMvp?.isPlayer&&state.mode!=='duel');
      const teamKills=units.filter(u=>u.team===p.team).reduce((n,u)=>n+(u.kills||0),0);
      teamKillShare=teamKills>0?Math.round((p.kills/teamKills)*100):null;
    }
    state.finalResult={
      matchId,
      startDate,
      endedAt:new Date().toISOString(),
      endReason,
      online:!!network,
      debug:!!debugMatch,
      mode:state.mode,
      map:world.id,
      diff:currentDiff,
      participants:currentParticipants,
      goal:state.target,
      duration:currentDuration,
      elapsedSec:Number(clock.toFixed(2)),
      participated,
      outcome,
      score:[...state.score],
      scoreText:solo?`第 ${myRow?.rank??1} 名 · ${myRow?.score??0} 分`:`${state.score[p.team]} 比 ${state.score[1-p.team]}`,
      rank:solo?(myRow?.rank??1):null,
      soloGap:state.soloGap||0,
      leaderScore:state.leaderScore||0,
      tieNote:state.tieNote||'',
      winnerName:solo?(exclusiveWinner?exclusiveWinner.name:''):(outcome==='win'?'我方':'对方'),
      isSoloFirst,
      isMvp,
      mvpName:matchMvp?.name||'',
      mvpKills:matchMvp?.kills||0,
      teamKillShare,
      kills:p.kills,
      deaths:p.deaths,
      headshots:p.headshots,
      accuracy:state.accuracy,
      hits:state.hits,
      attempts:state.attempts,
      bestStreak:p.bestStreak||0,
      maxDeficit,
      weaponKills:{...weaponKills},
      tierReached:gunGameMode?(p.tier+1):null,
      cleared:gunGameMode?!!p.cleared:false,
      clearSec:gunGameMode&&p.cleared?(p.clearSec??Number(clock.toFixed(2))):null,
      someoneCleared:gunGameMode?units.some(u=>u.cleared):false,
      tierDurations:gunGameMode?GUN_GAME_TIERS.map((t,idx)=>({
        tier:t.tier,
        label:t.label,
        sec:p.tierDurations?.[idx]??(idx===p.tier&&!p.cleared?Number((clock-(p.tierStartAt||0)).toFixed(2)):null)
      })):[],
      revenges:rivals?rivals.getTotalRevenges():0,
      topRival:rivals?rivals.getTopRival():null,
      rivals:rivals?rivals.getAllRecords():[],
      roster:currentRoster.map(r=>({...r})),
      respawnCount:p.respawnCount||0,
      quickDeaths:p.quickDeaths||0,
      allRespawns:units.reduce((n,u)=>n+(u.respawnCount||0),0),
      allQuickDeaths:units.reduce((n,u)=>n+(u.quickDeaths||0),0),
      spawnRetryAnomalies,
      respawnLog:respawnLog.map(r=>({...r})),
      maxZeroKillDeathStreak:p.maxZeroKillDeathStreak||0
    };
    emit('end',state);
  }
  function actorHit(shooter,origin,direction,limit,friends=false){
    ray.set(origin,direction);let best=null;
    for(const unit of units){
      if(unit===shooter||!unit.alive||(!friends&&!isEnemy(shooter,unit)))continue;
      const headY=unit.crouch?1.06:1.63,bodyTop=unit.crouch?.96:1.49,limbTop=unit.crouch?.56:.78;
      headSphere.center.set(unit.x,unit.y+headY,unit.z);
      bodyBox.min.set(unit.x-.22,unit.y+.10,unit.z-.2);
      bodyBox.max.set(unit.x+.22,unit.y+bodyTop,unit.z+.2);
      for(const head of [true,false]){
        const point=head?ray.intersectSphere(headSphere,tmp):ray.intersectBox(bodyBox,tmp);
        if(!point)continue;
        const distance=point.distanceTo(origin);if(distance>=limit)continue;
        limit=distance;best={unit,distance,head,limb:!head&&point.y<unit.y+limbTop};
      }
    }
    return best;
  }
  function actorHits(shooter,origin,direction,limit){
    ray.set(origin,direction);const list=[];
    for(const unit of units){
      if(unit===shooter||!unit.alive||!isEnemy(shooter,unit))continue;
      const headY=unit.crouch?1.06:1.63,bodyTop=unit.crouch?.96:1.49,limbTop=unit.crouch?.56:.78;
      headSphere.center.set(unit.x,unit.y+headY,unit.z);
      bodyBox.min.set(unit.x-.22,unit.y+.10,unit.z-.2);
      bodyBox.max.set(unit.x+.22,unit.y+bodyTop,unit.z+.2);
      let unitBest=null,unitLimit=limit;
      for(const head of [true,false]){
        const point=head?ray.intersectSphere(headSphere,tmp):ray.intersectBox(bodyBox,tmp);
        if(!point)continue;
        const distance=point.distanceTo(origin);if(distance>=unitLimit)continue;
        unitLimit=distance;unitBest={type:'actor',unit,distance,head,limb:!head&&point.y<unit.y+limbTop};
      }
      if(unitBest)list.push(unitBest);
    }
    list.sort((u,v)=>u.distance-v.distance);
    return list;
  }
  function tally(log,opponent,health,armor,part){
    let entry=log.get(opponent);
    if(!entry){
      entry={health:0,armor:0,hits:0,parts:{}};
      log.set(opponent,entry);
    }
    entry.health+=health;
    entry.armor+=armor;
    entry.hits++;
    const zone=entry.parts[part]??={hits:0,health:0};
    zone.hits++;
    zone.health+=health;
  }
  function takeHit(a,amount,id,kill,part,rivalInfo=null){
    sfx('hurt',id);shake=Math.min(.022,shake+amount*.00035);
    emit('hurt',{bearing:angleTo(p,a),damage:amount});
    if(kill){
      const targets=[];
      if(a!==p)targets.push({name:a.name,killer:true,damage:p.damageGiven.get(a)??null});
      for(const [enemy,damage] of p.damageGiven){
        if(enemy!==a)targets.push({name:enemy.name,damage});
      }
      state.deathReport={
        killer:a.name, killerIsSelf:a===p, weapon:id, part,
        healthLeft:a.hp, armorLeft:a.armor,
        taken:p.damageTaken.get(a),
        targets,
        rival:rivalInfo?.record||null,
        isNemesis:Boolean(rivalInfo?.isNemesis)
      };
      pendingStrike=null;state.killedBy=a===p?'自己的手雷':a.name;state.zoom=0;state.aiming=false;loadTimer=0;clearKeys();
    }
  }
  function damage(a,b,amount,id,head=false,wall=false,limb=false,opts=null){
    if(!b.alive||b.shield>0||state.phase!=='playing'||(a!==b&&!isEnemy(a,b)))return null;
    if(headshotMode&&!head)return null;
    const healthBefore=b.hp;
    const absorb=Math.min(b.armor,amount*(1-arsenal[id].armor));b.armor-=absorb;b.hp=Math.max(0,b.hp-amount+absorb);
    const healthLost=healthBefore-b.hp;
    const part=id==='he'?'blast':head?'head':limb?'limb':'body';
    if(b.damageTaken)tally(b.damageTaken,a,healthLost,absorb,part);
    // A grenade may still land after its owner dies, or after a report is shown.
    if(a!==b&&a.alive&&a.damageGiven)tally(a.damageGiven,b,healthLost,absorb,part);
    if(arsenal[id].interval)b.tag=.24;
    if(b!==a){
      b.lastAttacker=a;b.hurtAt=clock;
      if((!network||b.isBot)&&b!==p){
        if(id!=='he'){
          hear(b,a,1.1);b.alertYaw=angleTo(b,b.lastHeard);b.alertUntil=clock+1.8;
        }
        b.think=Math.min(b.think,.12);
        // Brief aim-punch when taking fire so shooting first rewards aggressive peeking.
        b.flinch=Math.min(.38,(b.flinch||0)+(head?.28:.16));
      }
      for(const mate of bots){
        if(isAlly(b,mate)&&mate.alive&&!mate.enemy&&Math.hypot(mate.x-b.x,mate.z-b.z)<16){
          if(id!=='he')reportContact(mate,a);
        }
      }
    }
    const kill=b.hp<=0;
    let first=false, rivalKillInfo=null, revengeHit=false, hitRivalRecord=null;
    if(kill){
      sfx('death',id,b);b.alive=false;b.deathT=0;b.walking=false;b.respawn=isSolo()?2.0:2.5;b.deaths++;b.streak=0;b.lastAttacker=a;
      if(arsenal[id].interval)requestTrade(b,a);
      if(isSolo())recentDeathSpots.push({x:b.x,z:b.z,at:clock});
      if(b.lastSpawnLog&&b.lastSpawnLog.timeToNextDeath===null){
        b.lastSpawnLog.timeToNextDeath=Number((clock-b.lastSpawnLog.spawnedAt).toFixed(4));
      }
      if(isSolo()&&b.lastRespawnAt>=0){
        const lifeSec=Number((clock-b.lastRespawnAt).toFixed(4));
        if(lifeSec<=3.0)b.quickDeaths=(b.quickDeaths||0)+1;
      }
      if(b===p){
        p.zeroKillDeathStreak=(p.zeroKillDeathStreak||0)+1;
        if(p.zeroKillDeathStreak>(p.maxZeroKillDeathStreak||0))p.maxZeroKillDeathStreak=p.zeroKillDeathStreak;
      }
      if(a!==b){
        if(a===p)p.zeroKillDeathStreak=0;
        first=network?network.round.firstBlood:firstBlood;
        if(network)network.round.firstBlood=false;
        firstBlood=false;
        a.kills++;a.headshots+=+head;a.streak++;
        if(a.streak>(a.bestStreak||0))a.bestStreak=a.streak;
        a.multi=clock-a.lastKill<5?a.multi+1:1;a.lastKill=clock;
        if(a===p)weaponKills[id]=(weaponKills[id]||0)+1;
        if(gunGameMode){
          const tierDef=GUN_GAME_TIERS[a.tier];
          if(!a.cleared&&tierDef&&id===tierDef.weapon){
            a.tierKills=(a.tierKills||0)+1;
            a.tierTotal=(a.tierTotal||0)+1;
            a.score=a.tierTotal;
            a.reachedScoreAt=clock;
            if(a.tierKills>=tierDef.kills){
              if(!Array.isArray(a.tierDurations))a.tierDurations=[];
              a.tierDurations[a.tier]=Number((clock-(a.tierStartAt||0)).toFixed(2));
              if(a.tier+1<GUN_GAME_TIERS.length){
                a.tier+=1;
                a.tierKills=0;
                a.tierStartAt=clock;
                applyGunGameTierEquip(a);
                if(a.tier===GUN_GAME_TIERS.length-1&&!a.finalTierAnnounced){
                  a.finalTierAnnounced=true;
                  emit('gunGameFinal',{name:a.name,isPlayer:a===p});
                }
              }else{
                a.cleared=true;
                a.clearSec=Number(clock.toFixed(2));
              }
            }
          }
        }else if(isSolo()){
          a.score=(a.score||0)+1;
          a.reachedScoreAt=clock;
        }else if(!breach){
          state.score[a.team]++;
          const deficit=(state.score[1-p.team]||0)-(state.score[p.team]||0);
          if(deficit>maxDeficit)maxDeficit=deficit;
        }
        if(rivals?.enabled){
          if(b===p&&a.isBot)rivalKillInfo=rivals.onBotKillPlayer(a,clock);
          else if(a===p&&b.isBot){
            const res=rivals.onPlayerKillBot(b,clock);
            if(res){revengeHit=res.revenge;hitRivalRecord=res.record;}
          }
        }
      }
    }
    const pierce=!!opts?.pierce;
    const collateral=kill&&opts?.prevShotKills?opts.prevShotKills+1:0;
    if(b===p)takeHit(a,amount-absorb,id,kill,part,rivalKillInfo);
    else if(network&&b.takeHit)b.takeHit(a,amount-absorb,id,kill,part);
    if(kill)emit('feed',{killer:a.name,victim:b.name,weapon:id,team:isSolo()?null:a.team,head,wall,pierce,collateral,first,isPlayerKiller:a===p});
    let hitEvent=null;
    if(a===p&&a!==b){
      if((knifeMode||gunGameMode)&&isMelee(id))hits++;
      hitEvent={kill,head,wall,pierce,collateral,first,weapon:id,victim:b.name,multi:kill?a.multi:0,revenge:revengeHit,rival:hitRivalRecord};
      if(!opts?.deferHit){
        sfx(classicBladeContact[id]?'classicFlesh':id==='m9'?'m9Flesh':id==='kunai'?'kunaiFlesh':timedMeleeContacts[id]?'bladeFlesh':'hit',id,p,{head});
        emit('hit',hitEvent);
      }
    }
    if(network&&!breach&&state.score[a.team]>=state.target)finish('goal');
    return {kill,head,wall,pierce,collateral,hitEvent};
  }
  function shot(a,direction,id){
    a.shield=0;
    const def=arsenal[id];srcVec.set(a.x,a.y+eyeHeight(a),a.z);
    const pen=penetration[id]||{maxTargets:1,bodyKeep:0,maxWalls:def.power>=1?1:0,wallKeep:def.power>=1?Math.min(.72,.30+.15*def.power):0};
    const maxDist=100;
    const events=actorHits(a,srcVec,direction,maxDist);
    const ox=srcVec.x,oy=srcVec.y,oz=srcVec.z;
    const dxR=direction.x,dyR=direction.y,dzR=direction.z;
    const ex=ox+dxR*maxDist,ey=oy+dyR*maxDist,ez=oz+dzR*maxDist;
    const rMinX=ox<ex?ox:ex,rMaxX=ox>ex?ox:ex;
    const rMinY=oy<ey?oy:ey,rMaxY=oy>ey?oy:ey;
    const rMinZ=oz<ez?oz:ez,rMaxZ=oz>ez?oz:ez;
    for(const s of colliders){
      if(s.maxX<rMinX||s.minX>rMaxX||s.maxZ<rMinZ||s.minZ>rMaxZ||s.top<rMinY||s.bottom>rMaxY)continue;
      const dx=ox-s.x,dz=oz-s.z;
      localRay.origin.set(dx*s.c-dz*s.n,oy,dx*s.n+dz*s.c);
      localRay.direction.set(dxR*s.c-dzR*s.n,dyR,dxR*s.n+dzR*s.c);
      const loc=localRay.intersectBox(s.box,tmp);if(!loc)continue;
      const distance=loc.distanceTo(localRay.origin);if(distance>=maxDist)continue;
      const nx=Math.abs(Math.abs(loc.x)-s.w/2)<.002?Math.sign(loc.x):0,nz=Math.abs(Math.abs(loc.z)-s.d/2)<.002?Math.sign(loc.z):0;
      events.push({type:'wall',s,distance,n:new T.Vector3(nx*s.c+nz*s.n,nx||nz?0:(dyR<0?1:-1),nz*s.c-nx*s.n)});
    }
    if(dyR<-.0001&&-oy/dyR<maxDist)events.push({type:'wall',s:{},distance:-oy/dyR,n:new T.Vector3(0,1,0)});
    events.sort((u,v)=>u.distance-v.distance);
    let factor=1,wallsPierced=0,bodiesPierced=0,shotKills=0,end=maxDist,countedHit=false;
    const hitEvents=[],killVictims=[];
    for(const ev of events){
      if(ev.type==='wall'){
        hitPos.copy(srcVec).addScaledVector(direction,ev.distance);
        world.fx.impact(hitPos,ev.n,ev.s.material);
        sfx(ev.s.material==='wood'?'timber':'clang',id,hitPos,{volume:.13});
        if(ev.s.material==='wood'&&ev.s.penetrable!==false&&pen.wallKeep>0&&wallsPierced<pen.maxWalls){
          wallsPierced++;factor*=pen.wallKeep;continue;
        }
        end=ev.distance;factor=0;break;
      }
      if(!factor||ev.unit.shield>0)continue;
      hitPos.copy(srcVec).addScaledVector(direction,ev.distance);
      if(headshotMode&&!ev.head){
        world.fx.impact(hitPos,direction.clone().negate(),'metal');
        if(a===p)sfx('clang',id,hitPos,{volume:.12});
        end=ev.distance;break;
      }
      if(ev.head)world.fx.headshot?.(hitPos);else world.fx.wound?.(hitPos);
      const pierce=bodiesPierced>0;
      const res=damage(a,ev.unit,def.damage*(ev.head?def.head:ev.limb?.78:1)*factor*rangeScale(id,ev.distance),id,ev.head,wallsPierced>0,ev.limb,{pierce,prevShotKills:shotKills,deferHit:true});
      if(res){
        if(res.kill){shotKills++;killVictims.push(ev.unit.name);}
        if(a===p){
          if(!countedHit){hits++;countedHit=true;}
          if(res.hitEvent)hitEvents.push(res.hitEvent);
        }
      }
      bodiesPierced++;
      if(bodiesPierced>=pen.maxTargets||pen.bodyKeep<=0){end=ev.distance;break;}
      factor*=pen.bodyKeep;
    }
    if(a===p&&hitEvents.length){
      const anyHead=hitEvents.some(e=>e.head);
      const kills=hitEvents.filter(e=>e.kill);
      let bestHit=kills.length?kills[kills.length-1]:(hitEvents.find(e=>e.head)||hitEvents[0]);
      if(shotKills>=2){
        bestHit={
          ...bestHit,
          collateral:shotKills,
          pierce:true,
          victim:killVictims.join(' + '),
          first:hitEvents.some(e=>e.first),
          wall:hitEvents.some(e=>e.wall),
          head:kills.some(e=>e.head)
        };
      }
      sfx('hit',id,p,{head:anyHead});
      emit('hit',bestHit);
    }
    startVec.copy(srcVec).addScaledVector(direction,.56);startVec.y-=.14;
    destVec.copy(srcVec).addScaledVector(direction,end);
    if(network)emit('tracer',{start:startVec.toArray(),end:destVec.toArray()});
    const slot=tracerPool[tracerCursor];tracerCursor=(tracerCursor+1)%tracerPool.length;
    slot.m.position.copy(startVec).lerp(destVec,.5);v.subVectors(destVec,startVec);
    slot.m.scale.y=Math.max(.01,v.length());slot.m.quaternion.setFromUnitVectors(axis,v.normalize());
    slot.m.visible=true;slot.left=.055;
    world.fx.muzzle(startVec,direction);world.fx.eject(startVec,direction);sfx('shot',id,a);a.radarT=1.25;
    for(const b of bots)if(isEnemy(a,b)&&Math.hypot(b.x-a.x,b.z-a.z)<28)hear(b,a,1.4);
  }
  function toss(a,direction,speedOverride=null){
    if(headshotMode)return;
    a.shield=0;
    if(breach)breach.smoke[a.team]=Math.max(0,breach.smoke[a.team]-1);
    const m=new T.Mesh(nadeGeo,nadeMat);m.position.set(a.x,a.y+eyeHeight(a)-.13,a.z);scene.add(m);
    const speed=speedOverride??(breach?13.2:12);
    grenades.push({a,m,velocity:direction.clone().multiplyScalar(speed).add(new T.Vector3(0,breach?3.2:3.5,0)),time:breach?1.15:2.55});sfx('throw','he',a);
  }
  const nadeSurface={material:'metal',normal:new T.Vector3()};
  function updateGrenades(dt){
    for(let i=grenades.length-1;i>=0;i--){
      const g=grenades[i],pos=g.m.position;g.time-=dt;g.velocity.y-=12*dt;
      const delta=g.velocity.clone().multiplyScalar(dt),length=delta.length();
      if(length>1e-5){
        const toward=delta.clone().multiplyScalar(1/length);
        const hitDist=wallDistance(pos,toward,length+.12,nadeSurface);
        if(hitDist<length+.12){
          const advance=Math.max(0,hitDist-.12);
          pos.addScaledVector(toward,advance);
          const n=nadeSurface.normal,vn=g.velocity.dot(n);
          if(Math.abs(vn)>1)sfx('bounce','he',pos);
          if(vn<0)g.velocity.addScaledVector(n,-1.42*vn);
          else g.velocity.multiplyScalar(-.42);
          g.velocity.multiplyScalar(.84);
          pos.addScaledVector(n,.005);
        }else pos.addScaledVector(g.velocity,dt);
      }
      pos.y=Math.max(.13,pos.y);g.m.rotation.x+=dt*g.velocity.length();
      if(g.time>0)continue;
      scene.remove(g.m);grenades.splice(i,1);
      if(breach){smoke.add(pos);sfx('smokePop','he',pos,{volume:.95});continue;}
      world.fx.explode(pos);sfx('explode','he',pos);
      const distP=Math.hypot(p.x-pos.x,p.z-pos.z);
      if(p.alive&&distP<16)shake=Math.min(.032,shake+(1-distP/16)*.026);
      for(const b of units){
        const diff=new T.Vector3(b.x,b.y+.85,b.z).sub(pos),r=diff.length();
        if(r<7.5){const cover=wallDistance(pos,diff.normalize(),r)<r-.05?.24:1;damage(g.a,b,(1-r/7.5)*143*cover,'he');}
      }
    }
  }
  function useSlot(slot,reequip=false){
    if(!p.alive||!p.inventory[slot]||(!reequip&&p.slot===slot)||(!p.inventory[slot].ammo&&slot===3))return;
    // Buffered attack taps belong to the blade being drawn.
    const oldId=active(p).id,newId=p.inventory[slot].id;
    if(oldId==='karambit'||newId==='karambit'||oldId==='m9'||newId==='m9'||oldId==='kunai'||newId==='kunai'||
      oldId==='blackwave'||newId==='blackwave'||
      classicBladeContact[oldId]||classicBladeContact[newId])fireTap=altTap=false;
    pendingStrike=null;
    if(p.slot!==slot)lastSlot=p.slot;
    p.slot=slot;restoreZoom=0;state.zoom=0;state.aiming=false;p.burst=newBurst();loadTimer=0;semiLatch=!!keys.fire;
    const w=active(p),def=arsenal[w.id];
    shotTimer=def.melee?(def.drawCd??.12):w.id==='awm'?.34:.26;
    view.equip(w.id);
    if(!timedMeleeContacts[w.id]&&!['ak47','m4a1','awm','mp5','deagle'].includes(w.id))sfx('equip',w.id);
    hud();
  }
  function reload(){
    const w=active(p),d=arsenal[w.id];if(!p.alive||loadTimer||!d.reload||w.ammo>=w.max||!w.reserve)return;
    restoreZoom=0;state.zoom=0;state.aiming=false;loadTimer=loadDuration=d.reload;view.reload(loadTimer);sfx('reload',w.id);hud();
  }
  function playerMelee(id,heavy){
    p.shield=0;
    const def=arsenal[id],reach=heavy?def.heavyReach:def.reach;
    const classic=!!classicBladeContact[id];
    const surfaceCues=classic?classicSurfaceCue:id==='m9'?bayonetSurfaceCue:id==='kunai'?kunaiSurfaceCue:null;
    camera.getWorldDirection(dir);
    const wallDist=wallDistance(camera.position,dir,reach,surfaceCues?bayonetSurface:null);
    let hit=actorHit(p,camera.position,dir,wallDist);
    const aimedHit=!!hit;
    const sweepAngles=heavy?heavySweepAngles:(knifeMode||timedMeleeContacts[id]&&!classic?lightSweepAngles:null);
    if(!hit&&sweepAngles){
      // Preserve the aimed hit first. An off-center slash/thrust can only reach the nearest exposed target.
      for(const angle of sweepAngles){
        sweepDir.copy(dir).applyAxisAngle(axis,angle);
        const limit=wallDistance(camera.position,sweepDir,hit?.distance??reach);
        const sideHit=actorHit(p,camera.position,sweepDir,limit);
        if(sideHit){
          hit=sideHit;
          if(surfaceCues)hitPos.copy(camera.position).addScaledVector(sweepDir,hit.distance);
        }
      }
    }
    if(hit){
      if(timedMeleeContacts[id]&&hit.unit.shield>0)return 'air';
      if(headshotMode&&!hit.head){
        hitPos.copy(camera.position).addScaledVector(dir,hit.distance);
        world.fx.impact(hitPos,dir.clone().negate(),'metal');
        sfx('clang',id,p,{volume:.22});
        return 'wall';
      }
      const rear=Math.cos(hit.unit.yaw-p.yaw)>.5;
      const baseDmg=heavy?def.heavyDmg:def.lightDmg;
      if(surfaceCues){
        if(aimedHit)hitPos.copy(camera.position).addScaledVector(dir,hit.distance);
        world.fx.wound?.(hitPos);
      }
      damage(p,hit.unit,baseDmg*(rear?1.8:1)*(hit.head?1.3:1),id,hit.head,false,hit.limb);
      return 'flesh';
    }
    if(wallDist<reach){
      const point=camera.position.clone().addScaledVector(dir,wallDist);
      if(surfaceCues){
        const {normal,material}=bayonetSurface;
        world.fx.impact(point,normal,material);
        sfx(surfaceCues[material]||surfaceCues.metal,id,point,{volume:.76});
      }else{
        world.fx.impact(point,dir.clone().negate());
        if(timedMeleeContacts[id])sfx('bladeWall',id,point);
        else sfx('clang',id,p,{volume:.26});
      }
      return 'wall';
    }
    return 'air';
  }
  function advancePlayer(dt){
    const w=active(p),d=arsenal[w.id];
    recoverBurst(p.burst,d,clock,dt);p.crouch=!!keys.crouch||(p.crouch&&!canUncrouch(p.x,p.z,p.y));
    state.aiming=!loadTimer&&!d.melee&&(w.id==='awm'?!!state.zoom:p.slot<2&&!!keys.aim);
    const sideways=Number(!!keys.right)-Number(!!keys.left),forward=Number(!!keys.forward)-Number(!!keys.back),mag=Math.hypot(sideways,forward);
    const speed=(p.crouch?2.25:keys.walk?3.05:state.zoom?2.90:state.aiming?4.10:5.75)*d.speed;
    // A missed thrust leaves a short opening. Footwork stays available while winding up.
    const footwork=knifeMode&&!p.crouch&&!keys.walk;
    const recovery=(knifeMode&&clock<p.overextendedUntil) ? .62 : 1;
    const oldX=p.x,oldZ=p.z;
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw),tagPenalty=d.speed>1?.28:.45,stride=speed*recovery*(1-tagPenalty*Math.min(1,p.tag/.15))/Math.max(1,mag);
    const interacting=!!(breach&&breach.phase==='live'&&keys.interact&&grounded&&breach.available(p));
    const goalX=interacting?0:(c*sideways-s*forward)*stride,goalZ=interacting?0:(-s*sideways-c*forward)*stride;
    if(grounded){
      const dx=goalX-p.vx,dz=goalZ-p.vz,dv=Math.hypot(dx,dz);
      const countering=mag>0&&(p.vx*goalX+p.vz*goalZ)<-.5;
      const acceleration=interacting?90:footwork?(countering?126:mag?68:72):countering?92:mag?44:48;
      const ratio=dv?Math.min(1,acceleration*dt/dv):0;
      p.vx+=dx*ratio;p.vz+=dz*ratio;
    }else if(mag){
      const wishSpeed=Math.hypot(goalX,goalZ);
      const wishX=goalX/wishSpeed,wishZ=goalZ/wishSpeed;
      const speedAlongWish=p.vx*wishX+p.vz*wishZ;
      const acceleration=clamp(wishSpeed*.55-speedAlongWish,0,wishSpeed*8*dt);
      // Let active air strafes keep momentum without adding much top speed.
      const maxSpeed=Math.max(Math.hypot(p.vx,p.vz),wishSpeed*1.06);
      p.vx+=wishX*acceleration;p.vz+=wishZ*acceleration;
      const horizontalSpeed=Math.hypot(p.vx,p.vz);
      if(horizontalSpeed>maxSpeed){p.vx*=maxSpeed/horizontalSpeed;p.vz*=maxSpeed/horizontalSpeed;}
    }else{
      p.vx=T.MathUtils.damp(p.vx,0,2.6,dt);
      p.vz=T.MathUtils.damp(p.vz,0,2.6,dt);
    }
    if(p.vx||p.vz)move(p,p.vx*dt,p.vz*dt);
    if(breach?.phase==='prep'){
      if(breach.sideOf(p.team)===0)p.z=Math.max(15.55,p.z);
      else p.z=Math.min(-15.55,p.z);
    }
    if(dt>0){p.vx=(p.x-oldX)/dt;p.vz=(p.z-oldZ)/dt;}
    p.quiet=!!keys.walk||p.crouch;const walked=Math.hypot(p.x-oldX,p.z-oldZ);p.walking=walked>dt*.45;
    if(p.walking&&!p.quiet&&grounded&&Math.floor(bob)!==Math.floor(bob+walked*2))for(const b of bots){
      if(isEnemy(p,b)&&Math.hypot(b.x-p.x,b.z-p.z)<11)hear(b,p,2.1);
    }bob+=walked*2;vertical(dt);state.grounded=grounded;state.verticalSpeed=jumpVel;
    state.sprinting=false;cameraAt(dt);
    if(pendingStrike&&clock+1e-8>=pendingStrike.at){
      const {id,heavy}=pendingStrike;
      pendingStrike=null;
      const contact=playerMelee(id,heavy);
      if(knifeMode&&heavy&&contact!=='flesh')p.overextendedUntil=clock+.21;
      view.meleeContact(contact);
      if(state.phase!=='playing')return;
    }
    if(loadTimer>0){loadTimer=Math.max(0,loadTimer-dt);if(!loadTimer){const add=Math.min(w.max-w.ammo,w.reserve);w.ammo+=add;w.reserve-=add;hud();}}
    const previous=shotTimer;shotTimer-=dt;if(w.id==='awm'&&previous>.88&&shotTimer<=.88)sfx('bolt','awm');
    if(w.id==='awm'&&restoreZoom&&shotTimer<=0){state.zoom=restoreZoom;restoreZoom=0;scopeTime=clock;sfx('scope','awm');}
    if(w.id==='he'&&!w.ammo&&shotTimer<=0){useSlot(lastSlot===3?0:lastSlot);return;}
    state.spread=firingCone(d,p.burst,{speed:Math.hypot(p.vx,p.vz),grounded,crouch:p.crouch,ads:state.aiming,scope:d.scopeSettle&&state.zoom?(clock-scopeTime)/d.scopeSettle:0});
    if(breach&&(breach.phase==='prep'||interacting)){fireTap=altTap=false;return;}
    const trigger=keys.fire||fireTap,secondary=keys.aim||altTap;
    if(!trigger&&!(d.melee&&secondary))return;
    if(shotTimer>0||loadTimer){if(shotTimer>(knifeMode?.095:.3)||loadTimer)fireTap=altTap=false;return;}
    fireTap=altTap=false;
    if(d.melee){
      if(knifeMode||gunGameMode)attempts++;
      const heavy=!!secondary,action=heavy?'heavy':'light';
      shotTimer=heavy?d.heavyCd:d.lightCd;
      const contactTime=timedMeleeContacts[w.id]?.[action];
      if(contactTime){
        pendingStrike={id:w.id,heavy,at:clock+contactTime};
        if(w.id==='m9'||w.id==='kunai'||w.id==='blackwave'||classicBladeContact[w.id])view.shoot(action,network?0:dt);
        else view.shoot(action);
      }else{
        playerMelee(w.id,heavy);
        view.shoot(action);
        sfx(action,w.id);
      }
      p.shield=0;return;
    }
    if(semiLatch&&['awm','deagle','he'].includes(w.id))return;
    if(!w.ammo){if(!w.reserve){sfx('dry',w.id);shotTimer=.32;}else reload();return;}
    w.ammo--;semiLatch=true;view.shoot();camera.getWorldDirection(dir);
    if(w.id==='he'){toss(p,dir);shotTimer=.65;hud();return;}
    const deviation=spreadOffset(state.spread);
    rot.set(pitch+p.burst.pitch+deviation.y,p.yaw+p.burst.yaw+deviation.x,0,'YXZ');
    dir.set(0,0,-1).applyEuler(rot);attempts++;shot(p,dir,w.id);
    const adsRate=state.aiming&&['ak47','m4a1'].includes(w.id)?.90:1;
    shotTimer=d.interval/adsRate+(previous>0?Math.max(-dt,shotTimer):0);
    recordShot(p.burst,d,clock,state.aiming,p.crouch);
    if(w.id==='awm'){shake=Math.max(shake,.024);if(state.zoom){restoreZoom=state.zoom;state.zoom=0;state.aiming=false;}}
    hud();
  }
  function botWeaponRange(id){
    if(id==='awm')return {min:15,max:38};
    if(id==='mp5')return {min:4.5,max:13.5};
    if(id==='deagle')return {min:5,max:16};
    return {min:9.5,max:23};
  }
  function pickWideSwingDir(b,aimYaw,preferFlip=false,minClearance=1.05){
    const rx=Math.cos(aimYaw),rz=-Math.sin(aimYaw);
    let preferred=0;
    if(preferFlip&&b.strafeDir){
      preferred=Math.random()<.65?-b.strafeDir:b.strafeDir;
    }else{
      const vLat=(b.vx||0)*rx+(b.vz||0)*rz;
      if(Math.abs(vLat)>.55){
        preferred=Math.sign(vLat);
      }else if(b.path?.length){
        const q=b.path[0],dx=q.x-b.x,dz=q.z-b.z,len=Math.hypot(dx,dz);
        if(len>.15){
          const lat=(dx*rx+dz*rz)/len;
          if(Math.abs(lat)>.22)preferred=Math.sign(lat);
        }
      }
    }
    const clearance=s=>{
      eye.set(b.x,b.y+1.1,b.z);aim.set(rx*s,0,rz*s);
      const d=wallDistance(eye,aim,2.6);
      if(d<minClearance)return 0;
      if(b.y>.2){
        const probe=Math.min(d,1.35);
        const tx=b.x+rx*s*probe,tz=b.z+rz*s*probe;
        if(Math.abs(treadHeight(tx,tz,treadGrid,b.y+STEP)-b.y)>.35)return 0;
      }
      return d;
    };
    const cPos=clearance(1),cNeg=clearance(-1);
    if(preferred>0&&cPos>=minClearance)return {dir:1,clearance:cPos};
    if(preferred<0&&cNeg>=minClearance)return {dir:-1,clearance:cNeg};
    if(cPos<minClearance&&cNeg<minClearance)return null;
    if(cPos>=minClearance&&cNeg>=minClearance){
      const dir=Math.abs(cPos-cNeg)>.35?(cPos>cNeg?1:-1):(Math.random()<.5?1:-1);
      return {dir,clearance:dir>0?cPos:cNeg};
    }
    return cPos>=minClearance?{dir:1,clearance:cPos}:{dir:-1,clearance:cNeg};
  }
  function startCornerPeek(b,foe,aimYaw,w,range,isPro,isHell,isRepeek=false){
    const def=arsenal[w.id];
    const highSkill=skill.strafe>=.60;
    const canJiggle=highSkill&&!isRepeek&&clock>=(b.jiggleReady||0)&&b.hp>=42&&!b.fall&&b.coverUntil<=clock&&!b.trade&&!(breach&&(breach.bomb.carrier===b||breach.remaining<12));
    // Randomized Valorant corner-peek mix: ~45% Wide Swing, ~35% Tight Peek, ~20% Jiggle -> Re-peek (high difficulty).
    const roll=Math.random();
    if(canJiggle&&roll<.20){
      const cover=navigator.findCover(b.x,b.z,foe.x,foe.y,foe.z,wallDistance,2.4,b.y,true);
      if(cover&&!visible(foe,cover)&&Math.hypot(cover.x-b.x,cover.z-b.z)<=2.35){
        const rx=Math.cos(aimYaw),rz=-Math.sin(aimYaw);
        const outPick=pickWideSwingDir(b,aimYaw,false,.55);
        const outDir=outPick?outPick.dir:(((b.x-cover.x)*rx+(b.z-cover.z)*rz)>=0?1:-1);
        b.peek={
          cover,target:foe.id,entry:{x:b.x,z:b.z},until:clock+1.55,
          jiggle:true,pauseDur:.20+Math.random()*.15,
          flashUntil:clock+.05+Math.random()*.035,outDir,aimYaw
        };
        b.jiggleReady=clock+2.4;b.peekReady=clock+2.4;
        b.fireTarget=null;b.fireShots=0;b.swingUntil=0;b.swingStopUntil=0;b.path=[];
        return 'jiggle';
      }
    }
    const wantWide=canJiggle?(roll<.65):(roll<.5625);
    if(wantWide){
      const pick=pickWideSwingDir(b,aimYaw,false,1.15);
      if(pick){
        const goal=clamp(1.4+Math.random()*.7,1.0,Math.max(1.0,pick.clearance-.22));
        const spd=(w.id==='mp5'?4.95:(5.30+skill.strafe*.25))*(isRepeek?(.95+Math.random()*.08):1);
        const estDur=goal/Math.max(2.4,spd*def.speed);
        b.swingDir=pick.dir;b.strafeDir=pick.dir;b.swingKind='wide';
        b.swingGoal=goal;b.swingTraveled=0;b.swingSpd=spd;
        b.swingUntil=clock+estDur+.22;b.swingStopUntil=0;
        b.strafeAt=b.swingUntil+.32+Math.random()*.38;
        if(w.id!=='mp5'){
          b.burstLeft=isHell?2:(Math.random()<.65?2:3);
          b.fireAt=Math.max(b.fireAt,clock+estDur+(isPro?.055:isHell?.065:.075));
        }
        return 'wide';
      }
    }
    // Tight Peek (短拉急停): crisp 0.6~0.9m lateral step -> instant counter-strafe -> 2-shot burst.
    const tightPick=pickWideSwingDir(b,aimYaw,false,.72);
    if(tightPick){
      const goal=clamp(.6+Math.random()*.3,.55,Math.max(.55,tightPick.clearance-.16));
      const spd=(4.85+skill.strafe*.30)*(isRepeek?(.90+Math.random()*.16):1);
      const estDur=goal/Math.max(2.4,spd*def.speed);
      b.swingDir=tightPick.dir;b.strafeDir=tightPick.dir;b.swingKind='tight';
      b.swingGoal=goal;b.swingTraveled=0;b.swingSpd=spd;
      b.swingUntil=clock+estDur+.18;b.swingStopUntil=0;
      b.strafeAt=b.swingUntil+.28+Math.random()*.35;
      if(w.id==='ak47'||w.id==='m4a1')b.burstLeft=2;
      if(w.id!=='mp5')b.fireAt=Math.max(b.fireAt,clock+estDur+(isPro?.05:isHell?.06:.07));
      return 'tight';
    }
    return '';
  }
  function friendlyInLine(b,tx,tz,range,maxProj=4.0,maxPerp=.52){
    if(isSolo())return false;
    const dx=tx-b.x,dz=tz-b.z,len=Math.hypot(dx,dz);
    if(len<.5)return false;
    const ux=dx/len,uz=dz/len;
    const limit=Math.min(range,len,maxProj)-.3;
    for(const u of units){
      if(!isAlly(b,u)||!u.alive||Math.abs(u.y-b.y)>1.35)continue;
      const rx=u.x-b.x,rz=u.z-b.z,proj=rx*ux+rz*uz;
      if(proj>.30&&proj<limit){
        const perp=Math.abs(rx*uz-rz*ux);
        if(perp<maxPerp)return true;
      }
    }
    return false;
  }
  // Store a noisy snapshot, never the actor. Bursts from the same direction
  // share an error for a moment so aim does not jitter with every bullet.
  function estimate(b,source,error){
    const angle=b.id*2.4+source.id*1.7+Math.floor(clock*1.5)*2.1;
    const radius=Math.min(error,Math.hypot(source.x-b.x,source.z-b.z)*.24);
    return {x:source.x+Math.cos(angle)*radius,y:source.y,z:source.z+Math.sin(angle)*radius,t:clock};
  }
  function hear(b,source,error){
    b.lastHeard=estimate(b,source,error);
    if(!b.enemy&&!b.trade&&clock>=b.alertUntil){
      b.alertYaw=angleTo(b,b.lastHeard);b.alertUntil=clock+.75;
    }
  }
  function reportContact(b,source){
    if(!b.report&&!b.trade&&!b.enemy)b.report={point:estimate(b,source,1.2),at:clock+.22};
  }
  function requestTrade(victim,shooter){
    if(isSolo()||knifeMode||!shooter.alive||!isEnemy(victim,shooter))return;
    let nearest=null,best=10;
    for(const m of bots){
      if(!isAlly(victim,m)||!m.alive||m.hp<38||m.reloadUntil>clock||!active(m).ammo||
         m.peek||m.trade||m.coverUntil>clock||m.enemy?.alive||m.shield>0||
         (breach&&(breach.action?.actor===m||breach.bomb.carrier===m||breach.bomb.status==='planted')))continue;
      const d=Math.hypot(m.x-victim.x,m.z-victim.z);
      if(d<best&&Math.abs(m.y-victim.y)<1.5){nearest=m;best=d;}
    }
    if(!nearest)return;
    nearest.trade={at:clock+.18,until:clock+2.2,point:estimate(nearest,shooter,.95),
      entry:{x:victim.x,y:victim.y,z:victim.z},id:shooter.id};
    nearest.report=null;
  }
  function duckBack(b,foe){
    if(clock<b.peekReady||b.hp<38||b.fall||b.coverUntil>clock||b.trade||
       (breach&&(breach.bomb.carrier===b||breach.remaining<12)))return false;
    b.peekReady=clock+1.2;
    const cover=navigator.findCover(b.x,b.z,foe.x,foe.y,foe.z,wallDistance,2.6,b.y,true);
    if(!cover||visible(foe,cover))return false;
    b.peek={cover,target:foe.id,entry:{x:b.x,z:b.z},until:clock+1.95};
    b.peekReady=clock+3.4;b.swingUntil=0;b.path=[];
    return true;
  }
  function advancePeek(b,dt,hasSight,turnSpeed){
    const peek=b.peek;
    const isJiggle=Boolean(peek.jiggle);
    if(clock>peek.until||b.hp<38||b.reloadUntil>clock||!active(b).ammo||
       (hasSight&&(b.enemy.id!==peek.target||peek.returning||Math.hypot(b.enemy.x-b.x,b.enemy.z-b.z)<(isJiggle?4:5)))){
      if(isJiggle&&peek.returning){b.repeekUntil=clock+1.1;}
      b.peek=null;b.think=0;return false;
    }
    if(hasSight)b.lastSeen={x:b.enemy.x,y:b.enemy.y,z:b.enemy.z,t:clock};
    if(b.lastSeen)b.yaw=turnToward(b.yaw,angleTo(b,b.lastSeen),turnSpeed*dt);
    b.crouch=false;b.fireTarget=null;b.fireShots=0;
    if(isJiggle&&!peek.returning&&clock<peek.flashUntil){
      const rx=Math.cos(peek.aimYaw),rz=-Math.sin(peek.aimYaw);
      const flashSpd=4.6*arsenal[active(b).id].speed*(b.tag>0?.55:1)*dt;
      move(b,rx*peek.outDir*flashSpd,rz*peek.outDir*flashSpd);b.walking=true;
      return true;
    }
    const q=peek.returning?peek.entry:peek.cover,dx=q.x-b.x,dz=q.z-b.z,d=Math.hypot(dx,dz);
    if(d>.08){
      const baseSpd=isJiggle?(peek.returning?5.25:5.15):4.2;
      const step=Math.min(d,baseSpd*arsenal[active(b).id].speed*(b.tag>0?.55:1)*dt);
      move(b,dx/d*step,dz/d*step);b.walking=true;
    }else if(peek.returning||(!isJiggle&&hasSight)){
      if(isJiggle&&peek.returning){b.repeekUntil=clock+1.1;}
      b.peek=null;b.think=0;
    }else{
      peek.resume??=clock+(isJiggle?peek.pauseDur:(.22+(b.id%3)*.08));
      if(clock>=peek.resume)peek.returning=true;
    }
    return true;
  }
  function startBotReload(b){
    const w=active(b),def=arsenal[w.id];
    if(!def.reload||w.ammo>=w.max||b.reloadUntil>clock||((breach||pistolMode)&&!w.reserve))return false;
    b.reloadUntil=clock+def.reload;b.shot=Math.max(b.shot,def.reload);
    b.reloadingSlot=b.slot;sfx('reload',w.id,b);return true;
  }
  function clampOutOfEnemySpawn(b,dest){
    if(knifeMode||isSolo()||!dest)return dest;
    const [z0=20,z1=-20]=world.ai?.spawnZoneZ||[];
    const z=b.team===0?Math.max(z1+1.5,dest.z):Math.min(z0-1.5,dest.z);
    return z===dest.z?dest:{...dest,z};
  }
  // Count intended routes at spawn and actual positions once teammates deploy.
  function pickAlleyLane(b){
    const pressure=[0,0,0];
    for(const mate of units){
      if(mate===b||!mate.alive||mate.team!==b.team)continue;
      const deployed=Math.abs(mate.z)<13.8;
      if(deployed)pressure[mate.x<-10.4?0:mate.x>10.4?2:1]+=.75;
      if(mate!==p)pressure[mate.lane+1]+=deployed?.25:1;
    }
    // The narrow west door sees less through traffic than the open east lane.
    pressure[0]-=b.role==='flanker'?.85:.32;
    pressure[2]+=.22;
    const scores=pressure.map((n,i)=>n+Math.random()*.65+(b.lastLane===i-1 ? .36 : 0));
    return scores.indexOf(Math.min(...scores))-1;
  }
  function pickBotDest(b){
    if(b.trade?.active){
      const entry=b.trade.entry;
      if(Math.hypot(entry.x-b.x,entry.z-b.z)<1.25)return b;
      return entry;
    }
    if(breach){
      const {bomb,site,attack,action}=breach;
      const mates=units.filter(u=>u.alive&&u.team===b.team);
      const hold=world.holds[b.id%world.holds.length];
      if(b.team!==attack){
        // Defenders: retake & designate closest defender to defuse while others clear/cover
        if(bomb.status==='planted'){
          const sorted=[...mates].sort((u,v)=>Math.hypot(u.x-bomb.position.x,u.z-bomb.position.z)-Math.hypot(v.x-bomb.position.x,v.z-bomb.position.z));
          if(sorted[0]===b||mates.length===1)return bomb.position;
          if(b.lastSeen&&clock-b.lastSeen.t<3.5)return {x:b.lastSeen.x,y:b.lastSeen.y,z:b.lastSeen.z};
          const pp=world.postPlant||world.holds;
          return pp[b.id%pp.length];
        }
        if(b.lastSeen&&clock-b.lastSeen.t<3.2&&Math.hypot(b.lastSeen.x-site.x,b.lastSeen.z-site.z)<14)return {x:b.lastSeen.x,y:b.lastSeen.y,z:b.lastSeen.z};
        if(b.lastHeard&&clock-(b.lastHeard.t||0)<3.6&&Math.hypot(b.lastHeard.x-site.x,b.lastHeard.z-site.z)<14)return b.lastHeard;
        return hold;
      }
      // Attackers: post-plant crossfire + immediate contest when hearing defuse!
      if(bomb.status==='planted'){
        if(action?.kind==='defuse')return bomb.position;
        if(b.lastSeen&&clock-b.lastSeen.t<2.8)return {x:b.lastSeen.x,y:b.lastSeen.y,z:b.lastSeen.z};
        const pp=world.postPlant||world.holds;
        return pp[(b.id+breach.number)%pp.length];
      }
      if(bomb.status==='dropped')return bomb.position;
      // Execute 5v5 round tactical plan (3-2 left heavy, 3-2 right heavy, or 2-1-2 full split)
      const routeIdx=breachPlan===0?(b.id%3===0?2:0):breachPlan===1?(b.id%3===0?3:1):(b.id%world.routes.length);
      const lane=world.routes[routeIdx%world.routes.length];
      while(b.routeIndex<lane.length&&Math.hypot(b.x-lane[b.routeIndex].x,b.z-lane[b.routeIndex].z)<1.5)b.routeIndex++;
      if(lane[b.routeIndex])return lane[b.routeIndex];
      if(bomb.carrier===b)return site;
      if(b.lastSeen&&clock-b.lastSeen.t<3.2)return {x:b.lastSeen.x,y:b.lastSeen.y,z:b.lastSeen.z};
      return hold;
    }
    const solo=isSolo();
    const dirZ=solo?(b.z>=0?-1:1):(b.team===0?-1:1);
    const {minX,maxX,minZ,maxZ}=world.bounds;
    const loX=minX+1.5,hiX=maxX-1.5,loZ=minZ+1.5,hiZ=maxZ-1.5;
    const midX=(minX+maxX)*.5,midZ=(minZ+maxZ)*.5,halfZ=(maxZ-minZ)*.5;
    const meleeNow=isMelee(active(b).id);
    if(knifeMode||meleeNow){
      if(b.lastSeen&&clock-b.lastSeen.t<4.2)return {x:b.lastSeen.x,y:b.lastSeen.y,z:b.lastSeen.z};
      if(b.lastHeard&&clock-b.lastHeard.t<3)return b.lastHeard;
      if(!b.holdPos||clock>b.holdUntil||Math.hypot(b.x-b.holdPos.x,b.z-b.holdPos.z)<1.5){
        b.holdPos={x:clamp(midX+b.lane*4.2,loX,hiX),z:clamp(midZ+(b.z>=midZ?-1:1)*halfZ*.4,loZ,hiZ)};
        b.holdUntil=clock+5;
      }
      return b.holdPos;
    }
    if(b.lastSeen&&clock-b.lastSeen.t<3.8){
      if(b.role==='sniper'&&!solo){
        const cov=navigator.findCover(b.x,b.z,b.lastSeen.x,b.lastSeen.y||0,b.lastSeen.z,wallDistance,7,b.y);
        if(cov&&!inSpawnZone({team:b.team,z:cov.z}))return clampOutOfEnemySpawn(b,cov);
      }
      return clampOutOfEnemySpawn(b,{x:b.lastSeen.x,z:b.lastSeen.z,y:b.lastSeen.y});
    }
    if(!solo&&b.role==='flanker'&&world.vents?.length&&!b.ventDone){
      const vent=world.vents[b.team===0?1:0];
      if(vent){
        const transverse=Math.abs(vent.exit.x-vent.entry.x)>Math.abs(vent.exit.z-vent.entry.z);
        const ownSide=b.team===0?b.z>midZ+halfZ*.2:b.z<midZ-halfZ*.2;
        const maxEntryDist=Math.max(18,Math.hypot(maxX-minX,maxZ-minZ)*.45);
        if(ownSide&&Math.hypot(b.x-vent.entry.x,b.z-vent.entry.z)<maxEntryDist&&!b.ventUsed){
          if(Math.hypot(b.x-vent.entry.x,b.z-vent.entry.z)<2.2){b.ventUsed=true;return {...vent.exit,y:vent.exit.y??0};}
          return {...vent.entry,y:vent.entry.y??0};
        }
        if(b.ventUsed){
          const nearExit=Math.hypot(b.x-vent.exit.x,b.z-vent.exit.z)<=3.2;
          const pastExit=transverse?nearExit:((b.z-vent.exit.z)*dirZ>=1.5||nearExit);
          const offGallery=transverse?(Math.abs(b.z-vent.exit.z)>3.8):(b.x<Math.min(vent.entry.x,vent.exit.x)-3.2||b.x>Math.max(vent.entry.x,vent.exit.x)+3.2);
          if(pastExit||offGallery){b.ventUsed=false;b.ventDone=true;}
          else return {...vent.exit,y:vent.exit.y??0};
        }
      }
    }
    if(b.lastHeard&&clock-(b.lastHeard.t||0)<4.8)return clampOutOfEnemySpawn(b,b.lastHeard);
    // v1.1 Teamplay style: in team modes, stay closer to teammates when idle; in solo modes, use independent movement.
    if(!solo&&b.style==='teamplay'){
      const mates=units.filter(u=>isAlly(b,u)&&u.alive);
      if(mates.length){
        const nearest=mates.reduce((best,m)=>Math.hypot(m.x-b.x,m.z-b.z)<Math.hypot(best.x-b.x,best.z-b.z)?m:best,mates[0]);
        const dMate=Math.hypot(nearest.x-b.x,nearest.z-b.z);
        if(dMate>6.5){
          const side=nearest.x>midX?-3.2:3.2;
          return clampOutOfEnemySpawn(b,{x:clamp(nearest.x+side,loX,hiX),z:clamp(nearest.z+dirZ*2.2,loZ,hiZ),y:nearest.y});
        }
      }
    }
    if(!solo&&b.role==='wingman'&&p.alive&&p.z>minZ+5&&p.z<maxZ-5){
      const side=p.x>midX?-4.2:4.2;
      const tx=clamp(p.x+side,loX,hiX),tz=clamp(p.z+dirZ*3.5,loZ,hiZ);
      if(Math.hypot(b.x-tx,b.z-tz)>3.2)return {x:tx,y:p.y,z:tz};
    }
    if(!solo&&b.role==='sniper'){
      const spots=world.ai?.snipers?.[b.team]??(b.team===0?[{x:0,z:18.7},{x:-7.8,z:13.5},{x:7.8,z:12.5}]:[{x:0,z:-18.7},{x:7.8,z:-13.5},{x:-7.8,z:-12.5}]);
      if(spots?.length){
        const rotate=world.id==='alley'||Boolean(world.ai?.rotateSnipers);
        const holdingSpot=b.holdPos&&b.holdPos.isSniper&&clock<=b.holdUntil;
        if(holdingSpot)return b.holdPos;
        if(rotate&&b.holdPos?.isSniper)b.holdPos=null;
        const teamBots=bots.filter(m=>m.alive&&(m===b||isAlly(b,m)));
        const maxAnchors=sniperMode?Math.min(spots.length,Math.max(1,Math.floor(teamBots.length/2))):spots.length;
        const currentAnchors=teamBots.filter(m=>m!==b&&m.holdPos?.isSniper).length;
        if(currentAnchors<maxAnchors){
          const open=spots.filter(sp=>{
            if(teamBots.some(m=>m!==b&&m.holdPos&&Math.hypot(m.holdPos.x-sp.x,m.holdPos.z-sp.z)<2.5))return false;
            if(!rotate||!b.lastSniperSpot)return true;
            if(sp===b.lastSniperSpot)return false;
            const end=navigator.route(b.x,b.z,sp.x,sp.z,b.y,sp.y??null).at(-1)??b;
            return Math.hypot(end.x-sp.x,end.z-sp.z)<1.6&&Math.abs(end.y-(sp.y??0))<=STEP;
          });
          if(open.length){
            const spot=open[Math.floor(Math.random()*open.length)];
            b.lastSniperSpot=spot;
            b.holdPos={...spot,isSniper:true};
            b.holdUntil=clock+(sniperMode?5+Math.random()*4:8+Math.random()*7);
            return b.holdPos;
          }
        }
      }
    }
    const splitAlley=world.id==='alley'&&!solo&&b.role!=='sniper';
    const arrived=b.holdPos&&Math.hypot(b.x-b.holdPos.x,b.z-b.holdPos.z)<2.2;
    if(!b.holdPos||clock>b.holdUntil||(arrived&&b.style!=='steady')){
      if(splitAlley){
        const next=pickAlleyLane(b);
        b.lastLane=b.lane;
        b.lane=next;
      }else if(b.style==='roamer'){
        const options=[-1,0,1].filter(l=>l!==b.lastLane);
        b.lastLane=b.lane;
        b.lane=options[Math.floor(Math.random()*options.length)];
      }
      const laneX=world.ai?.lanes?.[b.lane+1]??b.lane*7.0;
      const deepEnemy=(b.z-midZ)*dirZ>halfZ*.55;
      let advanceZ;
      if(b.style==='steady'&&b.holdPos){
        advanceZ=clamp(b.z+(Math.random()-.5)*4.5,loZ+3.5,hiZ-3.5);
      }else if(b.style==='aggressive'){
        advanceZ=clamp(deepEnemy?midZ:b.z+dirZ*halfZ*.65,loZ+3.5,hiZ-3.5);
      }else{
        advanceZ=deepEnemy
          ? clamp(midZ+(Math.random()-.5)*halfZ*.5,loZ+3.5,hiZ-3.5)
          : clamp(b.z+dirZ*(b.role==='sniper'?(7.5+Math.random()*6):(9+Math.random()*8)),loZ+3.5,hiZ-3.5);
      }
      if(!splitAlley&&deepEnemy&&b.style!=='roamer')b.lane=((b.lane+2)%3)-1;
      const anchors=world.ai?.upperAnchors;
      const upperSlots=(b.style==='roamer'||b.role==='flanker'||b.role==='sniper')?3:2;
      if(anchors?.length&&((b.id+Math.floor(clock/9))%5<upperSlots)){
        const pick=anchors[(b.id*2+Math.floor(clock/7))%anchors.length];
        b.holdPos=clampOutOfEnemySpawn(b,{x:pick.x+(Math.random()-.5)*1.2,z:pick.z+(Math.random()-.5)*1.2,y:pick.y});
      }else{
        const targetX=clamp(laneX+(Math.random()-.5)*(b.lane===0&&world.ai?.bridgeY?2.8:4.5),loX,hiX);
        const wantBridge=world.ai?.bridgeY&&Math.abs(advanceZ)<4.2&&((b.id+Math.floor(clock/12))%3===0);
        const targetY=world.ai?.bridgeY?(wantBridge?world.ai.bridgeY:(Math.abs(advanceZ)<4.2&&Math.abs(targetX)<3.5?0:undefined)):undefined;
        b.holdPos=clampOutOfEnemySpawn(b,{x:wantBridge?(Math.random()-.5)*4.2:targetX,z:wantBridge?(Math.random()-.5)*1.6:advanceZ,y:targetY});
      }
      b.holdUntil=clock+(b.style==='aggressive'?(2.2+Math.random()*2.0):b.style==='steady'?(8.0+Math.random()*5.0):(5+Math.random()*4));
    }
    return b.holdPos;
  }
  function resolveBotStrike(b){
    if(!b.strike||clock<b.strike.at)return;
    const {foe,heavy,yaw}=b.strike;
    b.strike=null;
    b.swingT=.28;
    b.shield=0;
    b.radarT=.9;
    const {id}=active(b),def=arsenal[id];
    sfx(heavy?'heavy':'light',id,b);
    const reach=heavy?def.heavyReach:def.reach;
    const distance=Math.hypot(foe.x-b.x,foe.z-b.z);
    const facing=Math.abs(wrapAngle((yaw??b.yaw)-angleTo(b,foe)));
    const arc=knifeMode?(heavy?.28:.50):.55;
    if(!foe.alive||foe.shield>0||distance>reach||Math.abs(b.y-foe.y)>.75||facing>arc||!visible(b,foe)){
      if(knifeMode&&heavy)b.overextendedUntil=clock+.21;
      return;
    }
    const rear=Math.cos(foe.yaw-b.yaw)>.5;
    const head=Math.random()<skill.head*.8;
    const damageAmount=heavy?def.heavyDmg:def.lightDmg;
    damage(b,foe,damageAmount*(rear?1.8:1)*(head?1.3:1),id,head);
  }
  function advanceBot(b,dt){
    const startX=b.x,startZ=b.z;
    try{
    const wNow=active(b);
    recoverBurst(b.burst,arsenal[wNow.id],clock,dt);
    const support=treadHeight(b.x,b.z,treadGrid,b.y+.085);
    if(b.y>support){b.fall=(b.fall||0)+18*dt;b.y=Math.max(support,b.y-b.fall*dt);}else b.fall=0;
    if(b.reloadUntil>0&&clock>=b.reloadUntil){
      const rw=b.inventory[b.reloadingSlot??b.slot];
      if(rw){
        const amount=rw.max-rw.ammo;
        const limited=breach||pistolMode;
        const refill=limited?Math.min(amount,rw.reserve):amount;
        rw.ammo+=refill;
        if(limited)rw.reserve-=refill;
      }
      b.reloadUntil=0;b.crouch=false;
    }
    const enemies=units.filter(a=>a.alive && isEnemy(b,a));
    if(b.walking&&!b.crouch&&!b.fall){
      if(b.stepIn===undefined)b.stepIn=Math.random()*.42;
      b.stepIn-=dt;
      if(b.stepIn<=0){
        sfx('step','',b);b.stepIn=.41+Math.random()*.05;
        for(const m of bots)if(isEnemy(b,m)&&m.alive&&Math.hypot(b.x-m.x,b.z-m.z)<11)hear(m,b,2.1);
      }
    }
    const wasWalking=b.walking;
    b.think-=dt;b.shot-=dt;b.swingT=Math.max(0,(b.swingT||0)-dt);b.walking=false;
    if(breach?.phase==='prep'){
      b.walking=false;b.crouch=false;
      b.yaw=turnToward(b.yaw,breach.sideOf(b.team)===0?0:Math.PI,5*dt);
      return;
    }
    const isPro=skill===skills.pro;
    const isHell=skill===skills.hell||isPro;
    const turnSpeed=(5.2+(1-skill.response)*5.8)*(isPro?1.20:1);
    const breachAvail=breach?.available(b);
    const canDoBreach=(breachAvail==='plant'||breachAvail==='defuse')&&(!breach.action||breach.action.actor===b);
    if(canDoBreach&&botWantsBreach(b,breachAvail)){
      // Hold crouch & plant/defuse only when no immediate visible enemy interrupts (or time is critical).
      b.enemy=null;b.fireTarget=null;b.fireShots=0;b.path=[];
      b.walking=false;b.crouch=true;
      const aimTarget=breach.bomb.position||breach.site;
      b.yaw=turnToward(b.yaw,angleTo(b,aimTarget),turnSpeed*dt);
      return;
    }
    if(breach?.action?.actor===b){b.crouch=false;b.think=0;}
    const meleeNow=isMelee(wNow.id);
    if(knifeMode||meleeNow){
      resolveBotStrike(b);
      if(state.phase!=='playing')return;
    }
    // Soft separation so teammates do not clump or body-block the player.
    let sepX=0,sepZ=0;
    for(const u of units){
      if(u===b||!u.alive||Math.abs(u.y-b.y)>1.4)continue;
      const dx=b.x-u.x,dz=b.z-u.z,d=Math.hypot(dx,dz);
      const minD=(knifeMode||meleeNow)&&isEnemy(b,u)?.86:(u===p?1.35:1.05);
      if(d<minD){
        const push=(minD-d)/minD;
        if(d>1e-4){sepX+=dx/d*push;sepZ+=dz/d*push;}
        else{const ang=b.id*2.1;sepX+=Math.cos(ang)*push;sepZ+=Math.sin(ang)*push;}
      }
    }
    if(sepX||sepZ){const mag=Math.hypot(sepX,sepZ);move(b,sepX/mag*Math.min(1,mag)*1.4*dt,sepZ/mag*Math.min(1,mag)*1.4*dt);}
    const reloadingNow=b.reloadUntil>clock;
    // Tactical breach smoke usage: attackers smoke defender holds when entering A; defenders smoke bomb to defuse
    if(breach&&breach.phase==='live'&&!reloadingNow&&b.inventory[3]?.ammo>0&&b.shot<=0&&world.smokeTargets){
      const {bomb,site,attack}=breach;
      let smokeGoal=null;
      if(b.team===attack&&bomb.status==='carried'&&Math.hypot(b.x-site.x,b.z-site.z)<14&&Math.hypot(b.x-site.x,b.z-site.z)>4.2){
        const targets=world.smokeTargets.attack;
        smokeGoal=targets[(b.id+breach.number)%targets.length];
      }else if(b.team!==attack&&bomb.status==='planted'&&Math.hypot(b.x-bomb.position.x,b.z-bomb.position.z)<9.5){
        smokeGoal=bomb.position;
      }
      if(smokeGoal){
        b.inventory[3].ammo=0;b.shot=Math.max(b.shot,.55);
        const y0=b.y+eyeHeight(b)-.13,y1=(smokeGoal.y??0)+.2,flight=1.15;
        const throwVec=new T.Vector3((smokeGoal.x-b.x)/1.12,(y1-y0+6*flight*flight)/flight-3.2,(smokeGoal.z-b.z)/1.12);
        const spd=clamp(throwVec.length(),2.8,13.2);
        toss(b,throwVec.normalize(),spd);
      }
    }
    // Solo respawns can reuse the same actor object. Forget the old target
    // and reacquire it normally once spawn protection has ended.
    if(isSolo() && b.enemy?.shield>0){b.enemy=null;b.think=0;}
    if(b.enemy?.alive&&b.enemy.shield>0)b.think=Math.min(b.think,.06);
    if(b.report&&clock>=b.report.at){
      const point=b.report.point;
      if(!b.enemy&&point.t>(b.lastSeen?.t??-1)&&point.t>(b.lastHeard?.t??-1)){
        b.lastHeard=point;b.alertYaw=angleTo(b,point);b.alertUntil=clock+1.1;b.think=0;
      }
      b.report=null;
    }
    if(b.trade){
      const t=b.trade;
      if(clock>=t.until||b.hp<38||reloadingNow||b.peek||!wNow.ammo||
         (breach&&(breach.bomb.carrier===b||breach.bomb.status==='planted')))b.trade=null;
      else if(!t.active&&clock>=t.at){
        t.active=true;b.think=0;b.alertYaw=angleTo(b,t.point);b.alertUntil=t.until;
        if((b.lastSeen?.t??-1)<=t.point.t)b.lastSeen=null;
      }
    }
    if(b.think<=0){
      b.think=skill.response*(isPro?.61:isHell?.72:.75)+Math.random()*(isPro?.07:isHell?.11:.18);
      let bestFoe=null,bestScore=-Infinity;
      for(const e of enemies){
        if(isSolo()&&(e.shield>0 || (b.lastRespawnAt>=0 && b.shield>0)))continue;
        const dx=e.x-b.x,dz=e.z-b.z,r=Math.hypot(dx,dz);
        if(r>skill.sight)continue;
        const front=(-Math.sin(b.yaw)*dx-Math.cos(b.yaw)*dz)/Math.max(.01,r);
        const aware=front>Math.cos(skill.fov*.5)||r<((e.quiet||e.crouch)?1.35:8);
        if(!aware||(!visible(b,e)&&!(!reloadingNow&&b.crouch&&visible(b,e,true))))continue;
        let sc=52-r;
        if(e.shield>0)sc-=65;
        if(e.hp<42)sc+=14;
        if(e===b.enemy)sc+=10;
        if(b.trade?.active&&e.id===b.trade.id)sc+=18;
        if(e===b.lastAttacker&&clock-b.hurtAt<3.5)sc+=22;
        if(!isSolo()&&b.role==='wingman'&&p.alive&&Math.hypot(e.x-p.x,e.z-p.z)<15)sc+=16;
        if(sc>bestScore){bestScore=sc;bestFoe=e;}
      }
      b.enemy=bestFoe;
      if(bestFoe){
        b.trade=null;
        b.lastSeen={x:bestFoe.x,y:bestFoe.y,z:bestFoe.z,t:clock};
        // Share target intel with nearby teammates.
        for(const mate of bots){
          if(isAlly(b,mate)&&mate.alive&&!mate.enemy&&Math.hypot(mate.x-b.x,mate.z-b.z)<14){
            reportContact(mate,bestFoe);
          }
        }
        // Seek cover if low HP or reloading under fire.
        if(!(knifeMode||meleeNow)&&(b.hp<38||b.reloadUntil>clock)&&clock>b.coverUntil){
          const cov=navigator.findCover(b.x,b.z,bestFoe.x,bestFoe.y,bestFoe.z,wallDistance,8.5,b.y);
          if(cov){b.path=navigator.route(b.x,b.z,cov.x,cov.z,b.y,cov.y);b.coverUntil=clock+2.4;}
        }
      }else{
        // Out of combat: switch back to primary and do proactive tactical reload.
        if(!(knifeMode||meleeNow)){
          const prim=b.inventory[0];
          const safeToReload=!b.lastSeen||clock-b.lastSeen.t>2.2;
          // Keep a loaded sidearm ready for a re-peek until the rifle can be serviced.
          if(b.slot===1&&!reloadingNow&&(prim.ammo>0||(safeToReload&&(!breach||prim.reserve>0)))){
            b.slot=0;b.burst=newBurst();
          }
          const gun=active(b);
          if(safeToReload&&gun.ammo<Math.ceil(gun.max*.42)){
            startBotReload(b);
          }
        }
        // Finish a retreat, but don't leave cover to chase the last contact mid-reload.
        if(b.peek||(!breach&&b.reloadUntil>clock&&clock>=b.coverUntil&&b.lastSeen&&clock-b.lastSeen.t<5)){
          b.path=[];
        }
        // Check the surroundings before leaving a safe solo respawn.
        else if(clock>b.coverUntil && !(isSolo() && b.lastRespawnAt>=0 && clock-b.lastRespawnAt<2.5)){
          const dest=pickBotDest(b);
          if(dest)b.path=navigator.route(b.x,b.z,dest.x,dest.z,b.y,dest.y??null);
          if(b.lastHeard&&clock-(b.lastHeard.t||0)>4.8)b.lastHeard=null;
        }
      }
    }
    const reloading=b.reloadUntil>clock;
    let hasSight=b.enemy?.alive&&visible(b,b.enemy);
    if(!hasSight&&!reloading&&b.crouch&&b.enemy?.alive&&visible(b,b.enemy,true)){
      b.crouch=false;hasSight=true;
    }
    if(b.peek&&advancePeek(b,dt,hasSight,turnSpeed))return;
    if(hasSight){
      const foe=b.enemy;
      b.lastSeen={x:foe.x,y:foe.y,z:foe.z,t:clock};
      const range=Math.hypot(b.x-foe.x,b.z-foe.z);
      const aimYaw=angleTo(b,foe);
      const previousAimError=Math.abs(wrapAngle(b.yaw-aimYaw));
      // Commit a thrust at windup. A slash can track until the last 90 ms.
      if(knifeMode&&b.strike&&b.strike.yaw==null&&b.strike.at-clock<=.09)b.strike.yaw=b.yaw;
      b.yaw=b.strike?.yaw??turnToward(b.yaw,aimYaw,turnSpeed*((knifeMode||meleeNow)?1.35:1)*dt);
      const aligned=Math.abs(wrapAngle(b.yaw-aimYaw))<((knifeMode||meleeNow)?.48:BOT_FIRE_ALIGNMENT);
      const w=active(b),def=arsenal[w.id];
      if(knifeMode||meleeNow){
        b.crouch=false;
        if(clock>=b.strafeAt){b.strafeDir*=-1;b.strafeAt=clock+.42+Math.random()*.7;}
        const speed=(4.85+skill.strafe*.65)*def.speed*(b.strike?.40:clock<b.overextendedUntil?.62:b.tag>0?.65:1);
        const fwdX=-Math.sin(b.yaw),fwdZ=-Math.cos(b.yaw);
        const sideX=Math.cos(b.yaw)*b.strafeDir,sideZ=-Math.sin(b.yaw)*b.strafeDir;
        // Sometimes offer an opening at the edge of reach, then step back in.
        // Decide from distance and readiness alone, without reading player input.
        if(knifeMode&&!b.strike&&b.shot<=0&&clock>=b.feintReady&&range>def.heavyReach&&range<def.heavyReach+.65){
          b.feintReady=clock+2.4;
          if(Math.random()<.12+skill.strafe*.32)b.feintUntil=clock+.16;
        }
        const feint=clock<b.feintUntil;
        const baitBack=feint||(!b.strike&&b.shot>.16&&range<def.reach*1.2);
        const lungeIn=range>(def.heavyReach*.78)&&!baitBack;
        const strafeW=(knifeMode&&b.strike?.heavy)?0:(.45+skill.strafe*.85)*(range<4.5?1.15:.65);
        let mx=sideX*speed*strafeW*.65,mz=sideZ*speed*strafeW*.65;
        if(lungeIn){mx+=fwdX*speed;mz+=fwdZ*speed;}
        else if(baitBack){mx-=fwdX*speed*.62;mz-=fwdZ*speed*.62;}
        const mLen=Math.hypot(mx,mz);
        if(mLen>speed){mx=mx/mLen*speed;mz=mz/mLen*speed;}
        const oldX=b.x,oldZ=b.z;
        move(b,mx*dt,mz*dt);
        const moved=Math.hypot(b.x-oldX,b.z-oldZ);
        b.walking=moved>dt*.2;
        if(moved<dt*.12){b.strafeDir*=-1;b.strafeAt=clock+.35;}
        if(aligned&&!feint&&!b.strike&&b.shot<=0&&foe.shield<=0&&Math.abs(b.y-foe.y)<=.75){
          const lightKill=foe.hp<=def.lightDmg-(knifeMode?Math.min(foe.armor,def.lightDmg*(1-def.armor)):0);
          const wantHeavy=range<=def.heavyReach&&!lightKill&&Math.random()<(.42+skill.head*.65);
          const atkReach=wantHeavy?def.heavyReach:def.reach;
          if(range<=atkReach){
            const windup=wantHeavy?.22+skill.response*.22:.11+skill.response*.17;
            b.strike={foe,heavy:wantHeavy,windup,at:clock+windup,yaw:knifeMode&&wantHeavy?b.yaw:null};
            b.shot=windup+(wantHeavy?def.heavyCd:def.lightCd)+skill.response*(.28+Math.random()*.42);
          }
        }
        return;
      }
      if(b.fireTarget!==foe){
        const isRepeek=clock<(b.repeekUntil||0);
        b.repeekUntil=0;
        const preAimed=(!wasWalking||isRepeek)&&previousAimError<BOT_FIRE_ALIGNMENT;
        b.fireTarget=foe;
        b.fireShots=0;
        b.fireAt=clock+(.075+skill.response*.31)*(preAimed?.56:1);
        b.swingUntil=0;b.swingStopUntil=0;b.swingGoal=0;b.swingTraveled=0;b.swingKind='';
        // Mix Valorant corner peeks: Wide Swing (45%), Tight Peek (35%), Jiggle -> Re-peek (20% on high skill).
        if((wasWalking||isRepeek)&&!reloading&&!b.crouch&&w.id!=='awm'&&range>4.0&&range<28&&skill.strafe>=.28&&w.ammo>0){
          const peekStarted=startCornerPeek(b,foe,aimYaw,w,range,isPro,isHell,isRepeek);
          if(peekStarted==='jiggle')return;
        }
      }
      // A fast detection should still leave time to settle after a large turn.
      if(!aligned)b.fireAt=Math.max(b.fireAt,clock+BOT_AIM_SETTLE);
      // The sniper reacquires its scope after a bolt cycle or after losing sight.
      const foeAirborne=foe===p?!grounded:foe.fall>0;
      const foeSpeed=Math.hypot(foe.vx||0,foe.vz||0);
      const sniper=w.id==='awm';
      const settling=def.scopeSettle&&w.ammo>0&&!reloading&&aligned&&b.shot<=0;
      if(settling){
        if(b.scopeTarget!==foe){b.scopeTarget=foe;b.scopeSince=clock;}
      }else b.scopeTarget=null;
      const scopeWait=def.scopeSettle?(def.scopeSettle+skill.response*(sniperMode?(isPro?.32:.48):isPro?.47:isHell?.78:.65)+(foeAirborne?(isPro?.055:.09):0)+(foeSpeed>2.5?(isPro?.018:.04):0)):0;
      const scopeReady=!settling||clock-b.scopeSince+1e-8>=scopeWait;
      const pref=botWeaponRange(w.id);
      const wantCrouch=(sniper&&range>13)||(range>16&&b.burst.count>=2&&skill.strafe<.65);
      b.crouch=reloading||(wantCrouch&&visibleCrouched(b,foe));
      const wideSwinging=clock<(b.swingUntil||0)&&!reloading&&!b.crouch&&!sniper;
      let moveSpd=0;
      // If retreating to cover while low HP or reloading, follow cover path while still facing threat.
      if((b.hp<38||reloading)&&b.path.length&&clock<b.coverUntil){
        const q=b.path[0],dx=q.x-b.x,dz=q.z-b.z,dist=Math.hypot(dx,dz);
        if(dist<.18)b.path.shift();
        else{const spd=dt*(b.tag>0?.55:1)*(b.crouch?.55:1)*4.35*def.speed;move(b,dx/dist*Math.min(spd,dist),dz/dist*Math.min(spd,dist));b.walking=true;moveSpd=spd/Math.max(1e-4,dt);}
      }else{
        // Counter-strafe to steady aim before AWM shots and (on high skill / post-peek) rifle/Deagle bursts,
        // using player-like acceleration/braking inertia so corner peeks visibly snap to a dead stop before firing.
        const postSwingStop=!wideSwinging&&((b.swingStopUntil||0)>clock||(b.swingUntil>0&&clock<b.swingUntil+.16))&&w.id!=='mp5';
        const steadySniper=sniper&&!reloading&&aligned&&(settling||b.shot<=.22)&&w.ammo>0;
        const steadyRifle=!wideSwinging&&!sniper&&w.id!=='mp5'&&!reloading&&aligned&&foe.shield<=0&&w.ammo>0&&(postSwingStop||(skill.strafe>=.60&&b.shot<=(isPro?.11:isHell?.10:.085)));
        const steadyAim=steadySniper||steadyRifle;
        if(!wideSwinging&&clock>=b.strafeAt){b.strafeDir*=-1;b.strafeAt=clock+(isPro?.36:isHell?.45:.55)+Math.random()*(isPro?.52:isHell?.68:.95);}
        const activeDir=wideSwinging?(b.swingDir||b.strafeDir):b.strafeDir;
        const swingBase=b.swingSpd||(w.id==='mp5'?(3.95+skill.strafe*.70):(5.20+skill.strafe*.30));
        const strafeSpd=steadyAim?0:(wideSwinging?swingBase:(1.55+skill.strafe*2.35))*def.speed*(b.crouch?.45:1)*(b.tag>0?.55:1);
        let mx=Math.cos(b.yaw)*activeDir*strafeSpd,mz=-Math.sin(b.yaw)*activeDir*strafeSpd;
        const fwdX=-Math.sin(b.yaw),fwdZ=-Math.cos(b.yaw);
        if(!steadyAim&&!wideSwinging){
          if(range<pref.min&&!inSpawnZone(b)){mx-=fwdX*2.2;mz-=fwdZ*2.2;}
          else if(range>pref.max&&!sniper){mx+=fwdX*2.45;mz+=fwdZ*2.45;}
          // Fan out laterally when a teammate is right ahead so 8v8 lanes spread into firing lines instead of stacking.
          if(friendlyInLine(b,foe.x,foe.z,range,4.0,.52)){mx+=Math.cos(b.yaw)*activeDir*2.2;mz+=-Math.sin(b.yaw)*activeDir*2.2;}
        }
        // Strictly cap combat lateral speed below player max ground speed (5.75*def.speed) so bots never overspeed-peek.
        const maxCombatSpd=(wideSwinging?(w.id==='mp5'?5.00:5.55):4.35)*def.speed*(b.crouch?.45:1)*(b.tag>0?.55:1);
        const goalMag=Math.hypot(mx,mz);
        if(goalMag>maxCombatSpd){mx=mx/goalMag*maxCombatSpd;mz=mz/goalMag*maxCombatSpd;}
        // Smooth horizontal acceleration & counter-strafe braking matching player physics.
        const curVx=b.vx||0,curVz=b.vz||0;
        const dvx=mx-curVx,dvz=mz-curVz,dv=Math.hypot(dvx,dvz);
        const countering=goalMag>.1&&(curVx*mx+curVz*mz)<-.5;
        const accel=steadyAim||countering?92:wideSwinging?54:goalMag>.1?44:48;
        const ratio=dv?Math.min(1,accel*dt/dv):0;
        let stepVx=curVx+dvx*ratio,stepVz=curVz+dvz*ratio;
        const oldX=b.x,oldZ=b.z;
        const finishSwing=()=>{
          const settle=isPro?.055:isHell?.065:.075;
          b.swingUntil=0;b.swingGoal=0;b.swingTraveled=0;b.swingSpd=0;
          b.swingStopUntil=clock+.17;
          b.fireAt=Math.min(b.fireAt,clock+settle);
          b.shot=Math.min(b.shot,settle);
        };
        if(wideSwinging&&b.y>.2){
          const probeX=b.x+stepVx*Math.max(dt,.06),probeZ=b.z+stepVz*Math.max(dt,.06);
          if(Math.abs(treadHeight(probeX,probeZ,treadGrid,b.y+STEP)-b.y)>.35){finishSwing();stepVx=0;stepVz=0;}
        }
        move(b,stepVx*dt,stepVz*dt);
        const moved=Math.hypot(b.x-oldX,b.z-oldZ);
        moveSpd=dt>1e-5?moved/dt:0;
        b.walking=moveSpd>.35;
        if(wideSwinging){
          b.swingTraveled=(b.swingTraveled||0)+moved;
          if((b.swingGoal>0&&b.swingTraveled>=b.swingGoal)||moved<dt*1.0)finishSwing();
        }
        else if(!wideSwinging&&!steadyAim&&moved<dt*.15&&strafeSpd>.2){b.strafeDir*=-1;b.strafeAt=clock+.5;}
      }
      if(!reloading&&b.slot===0&&sniper&&range<9.5&&b.shot>.65&&foe.shield<=0&&b.inventory[1]?.ammo>0){
        b.slot=1;b.burst=newBurst();b.shot=.28;sfx('equip','deagle',b);
        return;
      }
      // Only hold fire if a teammate is literally point-blank in front of the barrel (bullets pass through teammates; prevents 8v8 lane deadlock).
      if(!reloading&&aligned&&clock>=b.fireAt&&scopeReady&&b.shot<=0&&foe.shield<=0&&!friendlyInLine(b,foe.x,foe.z,range,1.35,.28)){
        if(w.ammo>0){
          const shotIdx=b.fireShots||0;
          const airPenalty=foeAirborne?(sniper?(isPro?.24:.36):(isPro?.16:.24)):0;
          const moveErr=foeSpeed*(sniper?(isPro?.0016:.0026):(isPro?.0010:.0016));
          const flinchErr=(b.flinch||0)*(isPro?.020:.038);
          const airLagY=foeAirborne&&foe===p?-jumpVel*.06:0;
          // Opening shots dial in onto torso before escalating headshot pressure; strafing and hit-flinch disrupt head lock.
          const shotRamp=isPro?(shotIdx===0?.65:shotIdx===1?.92:1):isHell?(shotIdx===0?.48:shotIdx===1?.82:1):(shotIdx===0?.34:shotIdx===1?.72:1);
          const moveHeadScale=(foeAirborne?(isPro?.58:.45):1)/(1+foeSpeed*(isPro?.055:isHell?.072:.09));
          const flinchHeadScale=b.flinch>0?Math.max(isPro?.48:isHell?.38:.28,1-b.flinch*(isPro?1.3:isHell?1.6:2.0)):1;
          // Suppress head-locking when the bot itself is moving above the precision deadzone (no running head-locks).
          const selfMoveRatio=Math.max(0,(moveSpd-1.45)/(3.4*def.speed));
          const selfMoveHeadScale=(wideSwinging||moveSpd>2.1)?.15:clamp(1-selfMoveRatio*.85,.15,1);
          let aimHead=headshotMode||Math.random()<skill.head*shotRamp*moveHeadScale*flinchHeadScale*selfMoveHeadScale;
          const botEyeY=b.y+eyeHeight(b);
          const headTargetY=foe.y+airLagY+(foe.crouch?1.06:1.63);
          const bodyTargetY=foe.y+airLagY+(foe.crouch?.72:(sniper?1.24:1.15));
          let targetY=aimHead?headTargetY:bodyTargetY;
          // Cover-aware vertical aim: if low cover/window sill blocks torso shots, lift aim to the exposed upper chest or head.
          if(!clearPointSight(b,botEyeY,foe,targetY)){
            if(headshotMode)return;
            if(!aimHead){
              const upperChestY=foe.y+airLagY+(foe.crouch?1.00:1.40);
              if(clearPointSight(b,botEyeY,foe,upperChestY))targetY=upperChestY;
              else if(clearPointSight(b,botEyeY,foe,headTargetY)){targetY=headTargetY;aimHead=true;}
            }else{
              const fallbackChestY=foe.y+airLagY+(foe.crouch?1.00:1.33);
              if(clearPointSight(b,botEyeY,foe,fallbackChestY)){targetY=fallbackChestY;aimHead=false;}
            }
          }
          const aimPitch=Math.atan2(targetY-botEyeY,Math.hypot(foe.x-b.x,foe.z-b.z));
          const sniperScale=sniper?(isPro?.54:.64):1;
          const firstShotScale=shotIdx===0?(isPro?1.02:1.16):1;
          const distScale=isPro?(.62+Math.min(range,36)/61):isHell?(.68+Math.min(range,36)/52):(.72+Math.min(range,36)/44);
          const errRad=(skill.miss*(b.crouch?.78:1)*.052*sniperScale*firstShotScale+airPenalty*.045+moveErr+flinchErr)*distScale;
          const aimErrX=(Math.random()-.5)*2*errRad,aimErrY=(Math.random()-.5)*1.7*errRad;
          const botMoveSpeed=moveSpd;
          const botAds=w.id!=='mp5'&&!wideSwinging&&moveSpd<2.2;
          const spread=firingCone(def,b.burst,{speed:botMoveSpeed,grounded:!b.fall,crouch:b.crouch,scoped:!!def.scopeSettle,ads:botAds});
          const offset=spreadOffset(spread);
          const recoilPitch=b.burst.pitch*(headshotMode?(isPro?.35:isHell?.45:.58):(aimHead?(isPro?.72:isHell?.84:1):(isPro?.74:.72)));
          rot.set(aimPitch+recoilPitch+offset.y+aimErrY,b.yaw+b.burst.yaw+offset.x+aimErrX,0,'YXZ');
          dir.set(0,0,-1).applyEuler(rot);w.ammo--;shot(b,dir,w.id);recordShot(b.burst,def,clock,botAds,b.crouch);
          b.fireShots=shotIdx+1;
          b.burstLeft=(b.burstLeft||3)-1;
          const autoGun=['ak47','m4a1','mp5'].includes(w.id);
          if(autoGun&&b.burstLeft<=0){
            if(headshotMode){
              b.burstLeft=isHell?2:(Math.random()<.55?1:2);
              b.shot=def.interval+(isPro?.07:isHell?.11:.15)+skill.response*(isPro?.18:isHell?.24:.30);
            }else{
              b.burstLeft=isHell?(3+Math.floor(Math.random()*2)):(3+Math.floor(Math.random()*3));
              b.shot=def.interval+(isPro?.08:isHell?.13:.16)+skill.response*(isPro?.22:isHell?.30:.38);
            }
            // Between rifle bursts, occasionally wide-step laterally to break the opponent's crosshair placement.
            if(foe.alive&&w.ammo>0&&range>6&&range<32&&duckBack(b,foe))return;
            if(w.id!=='mp5'&&skill.strafe>=.60&&!b.crouch&&range>4.5&&range<24){
              const reSwingChance=(b.style==='aggressive'||b.style==='roamer')?.52:.40;
              if(Math.random()<reSwingChance){
                const pick=pickWideSwingDir(b,aimYaw,true,.85);
                if(pick){
                  const goal=clamp(.75+Math.random()*.55,.65,Math.max(.65,pick.clearance-.18));
                  const spd=5.15+skill.strafe*.25;
                  const estDur=goal/Math.max(2.4,spd*def.speed);
                  b.swingDir=pick.dir;b.strafeDir=pick.dir;b.swingKind='reposition';
                  b.swingGoal=goal;b.swingTraveled=0;b.swingSpd=spd;
                  b.swingUntil=clock+estDur+.18;b.swingStopUntil=0;
                  b.strafeAt=b.swingUntil+.30+Math.random()*.35;
                  b.shot=Math.max(b.shot,estDur+(isPro?.055:isHell?.065:.075));
                }
              }
            }
          }else{
            b.shot=def.interval+skill.response*(autoGun?(isPro?.05:isHell?.09:.14):(isPro?.12:isHell?.20:.26))*(.5+Math.random()*(isHell?.65:.7));
          }
        }else if(b.slot===0&&(range<13.5||(breach&&!w.reserve))&&b.inventory[1]?.ammo>0){
          // Quick switch to Desert Eagle in close-quarters when primary runs dry!
          b.slot=1;b.burst=newBurst();b.shot=.32;sfx('equip','deagle',b);
        }else if(b.slot===1&&b.inventory[0].ammo>0){
          b.slot=0;b.burst=newBurst();b.shot=.32;sfx('equip',active(b).id,b);
        }else if(startBotReload(b)){
          const cov=navigator.findCover(b.x,b.z,foe.x,foe.y,foe.z,wallDistance,8,b.y);
          if(cov){b.path=navigator.route(b.x,b.z,cov.x,cov.z,b.y,cov.y);b.coverUntil=clock+def.reload;}
        }
      }
      return;
    }
    b.scopeTarget=null;b.fireTarget=null;b.fireShots=0;b.swingUntil=0;
    // Tactical grenade toward enemy last-known cover when they break line of sight.
    if(!(knifeMode||meleeNow)&&!breach&&!headshotMode&&!reloading&&b.lastSeen&&clock-b.lastSeen.t>.35&&clock-b.lastSeen.t<2.4&&b.nadeReady<clock&&b.inventory[3]?.ammo){
      const range=Math.hypot(b.x-b.lastSeen.x,b.z-b.lastSeen.z);
      const mateNear=units.some(u=>u.alive&&isAlly(b,u)&&Math.hypot(u.x-b.lastSeen.x,u.z-b.lastSeen.z)<5.5);
      if(range>6.5&&range<16.5&&!mateNear){
        b.inventory[3].ammo=0;b.nadeReady=Infinity;b.shot=Math.max(b.shot,.55);
        toss(b,new T.Vector3(b.lastSeen.x-b.x,2.9,b.lastSeen.z-b.z).normalize());
      }
    }
    const holdCrouch=b.role==='sniper'&&b.holdPos?.isSniper&&Math.hypot(b.x-b.holdPos.x,b.z-b.holdPos.z)<1.6&&(
      eye.set(b.x,b.y+1.07,b.z),aim.set(-Math.sin(b.yaw),0,-Math.cos(b.yaw)),wallDistance(eye,aim,6)>=5.8
    );
    b.crouch=reloading||holdCrouch;
    if(!b.path.length){
      // Hold angle / scan toward last seen or alert direction instead of staring at a wall.
      if(b.lastSeen&&clock-b.lastSeen.t<3.8)b.yaw=turnToward(b.yaw,angleTo(b,b.lastSeen),turnSpeed*.75*dt);
      else if(b.alertYaw!==null&&clock<b.alertUntil)b.yaw=turnToward(b.yaw,b.alertYaw,turnSpeed*.85*dt);
      else if(breach)b.yaw=turnToward(b.yaw,angleTo(b,b.team===breach.attack?breach.site:world.routes[b.x>0?1:0][1]),dt*3);
      else if(b.role==='sniper')b.yaw=turnToward(b.yaw,b.holdPos?.yaw??(b.team===0?0:Math.PI),3.5*dt);
      if(clock>=b.stuckAt){
        const holdingSniper=b.role==='sniper'&&b.holdPos&&!inSpawnZone(b)&&Math.hypot(b.x-b.holdPos.x,b.z-b.holdPos.z)<2.0;
        if(!holdingSniper&&Math.hypot(b.x-b.stuckPos.x,b.z-b.stuckPos.z)<.28){
          b.lane=((b.lane+2)%3)-1;b.holdPos=null;b.ventUsed=false;b.think=0;
        }
        b.stuckPos={x:b.x,z:b.z};b.stuckAt=clock+.75;
      }
      return;
    }
    // Stuck recovery check.
    if(clock>=b.stuckAt){
      if(Math.hypot(b.x-b.stuckPos.x,b.z-b.stuckPos.z)<.28){
        b.lane=((b.lane+2)%3)-1;b.holdPos=null;b.path=[];b.think=0;
      }
      b.stuckPos={x:b.x,z:b.z};b.stuckAt=clock+.65;
    }
    let remaining=dt*(b.tag>0?.55:1)*((knifeMode||meleeNow)?(5.05+(b.id%3)*.20):(b.crouch?2.25:b.role==='flanker'?4.85:4.30+(b.id%3)*.18))*arsenal[wNow.id].speed;
    while(remaining>0 && b.path.length){
      const q=b.path[0], dx=q.x-b.x,dz=q.z-b.z,dist=Math.hypot(dx,dz);
      if(dist<.12){b.path.shift();continue;}
      const step=Math.min(remaining,dist);
      const lookTarget=(b.lastSeen&&clock-b.lastSeen.t<2.8)?angleTo(b,b.lastSeen):(b.alertYaw!==null&&clock<b.alertUntil)?b.alertYaw:angleTo(b,q);
      b.yaw=turnToward(b.yaw,lookTarget,turnSpeed*.75*dt);
      move(b,dx/dist*step,dz/dist*step);
      b.walking=true;remaining-=step;
      if(dist<=step+.02)b.path.shift();
    }
    }finally{
      if(dt>1e-5){b.vx=(b.x-startX)/dt;b.vz=(b.z-startZ)/dt;}
    }
  }
  function clearKeys(){fireTap=altTap=false;for(const k in keys)keys[k]=false;}
  function clearRoundEffects(){
    pendingStrike=null;
    for(const g of grenades)scene.remove(g.m);grenades.length=0;
    for(const t of tracerPool){t.m.visible=false;t.left=0;}
    for(const e of effects)scene.remove(e.m);effects.length=0;world.fx.reset();
    smoke?.clear();
    if(bombMarker)bombMarker.visible=false;
  }
  function clearScene(){
    animate?.dispose();animate=null;if(ownsBots)bots.length=0;if(!network)units.length=1;
    clearRoundEffects();
  }
  function dispose(){
    clearScene();
    for(const t of tracerPool)t.m.removeFromParent();
    tracerGeo.dispose();tracerMaterial.dispose();
    nadeGeo.dispose();nadeMat.dispose();
    if(bombMarker){
      bombMarker.traverse(n=>{n.geometry?.dispose();n.material?.dispose();});
      bombMarker.removeFromParent();
      smoke.dispose();
    }
  }
  function nextBreachRound(){
    clearKeys();clearRoundEffects();spectator=null;c4BeepIn=0;
    state.spectating='';
    breachPlan=Math.floor(Math.random()*3);
    if(breach.number===breach.half)breach.attack=1-breach.attack;
    const attackers=units.filter(a=>a.team===breach.attack);
    // Rotate C4 carrier fairly, preferring the player on round 1 when attacking
    const carrier=attackers[(breach.number)%attackers.length]||attackers[0];
    breach.reset(carrier);
    for(const actor of units){actor.streak=0;respawn(actor,true);}
    for(const team of [0,1]){
      const members=units.filter(a=>a.team===team);
      let quota=breach.smoke[team];
      if(quota>0&&members.includes(p)){p.inventory[3].ammo=1;quota--;}
      for(const a of members){if(quota<=0)break;if(a!==p&&!a.inventory[3].ammo){a.inventory[3].ammo=1;quota--;}}
    }
    state.score=breach.score;state.remaining=breach.remaining;
    state.grounded=true;state.sprinting=false;firstBlood=true;
    world.setBreachVisuals?.({planted:false,prep:true,fuseRatio:1});
    view.setTeam(p.team);
    animate?.(clock,true);
    emit('breachEvent',{type:'prep',number:breach.number,attack:breach.attack,changedSides:breach.changedSides,isAttack:p.team===breach.attack,carrier:carrier?.name||''});
    hud();
  }
  function showBreachSpectator(cycle=false){
    if(spectator?.alive&&!cycle)return spectator;
    const mates=bots.filter(a=>a.alive&&a.team===p.team);
    spectator=mates.length?mates[(mates.indexOf(spectator)+1)%mates.length]:null;
    return spectator;
  }
  function breachCamera(){
    const mate=showBreachSpectator();
    if(mate){
      camera.position.set(mate.x,mate.y+eyeHeight(mate),mate.z);
      camera.rotation.set(0,mate.yaw,0,'YXZ');
    }else{
      camera.position.set(p.x,p.y+1.6,p.z);
      camera.rotation.set(-Math.PI*.49,p.yaw,0,'YXZ');
    }
    camera.fov=baseFov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    state.spectating=mate?.name??'';
  }
  function botWantsBreach(actor,kind){
    // Don't blindly plant/defuse mid-gunfight unless time is critical.
    if(kind==='defuse'&&breach.remaining<=breachRules.defuse+2.8)return true;
    if(kind==='plant'&&breach.remaining<=breachRules.plant+7.0)return true;
    if(kind!=='plant'&&kind!=='defuse')return false;
    const committed=breach.action?.actor===actor&&breach.progress>=.50;
    const maxDist=committed?(kind==='plant'?4.5:6.0):(kind==='plant'?9.2:12.0);
    for(const u of units){
      if(u.alive&&isEnemy(actor,u)&&Math.hypot(u.x-actor.x,u.z-actor.z)<maxDist&&visible(actor,u))return false;
    }
    return true;
  }
  function updateBreach(dt){
    const previousStatus=breach.bomb.status;
    const events=breach.tick(dt,units,(actor,kind)=>actor===p?(keys.interact&&grounded):botWantsBreach(actor,kind));
    state.remaining=breach.remaining;
    const {bomb}=breach;
    if(bomb.status!==previousStatus)for(const b of bots){b.think=0;b.coverUntil=0;b.trade=null;b.peek=null;}
    for(const ev of events){
      if(ev.type==='prepTick')sfx('prepTick','',p,{volume:.48});
      else if(ev.type==='live'){
        sfx('roundStart','',p,{volume:.76});
        emit('breachEvent',{type:'live',number:breach.number,attack:breach.attack,changedSides:breach.changedSides,isAttack:p.team===breach.attack});
      }else if(ev.type==='pickup'){
        if(ev.actor===p)sfx('gunMagIn','',p,{volume:.62});
        emit('breachEvent',{type:'pickup',actor:ev.actor.name,isPlayer:ev.actor===p});
      }else if(ev.type==='plantStart'||ev.type==='plantKey'){
        sfx('c4Key','',ev.position,{volume:.70});
      }else if(ev.type==='planted'){
        c4BeepIn=.08;
        sfx('c4Planted','',ev.position,{volume:1.05});
        for(const b of bots){b.think=0;b.coverUntil=0;b.lastHeard={x:ev.position.x,y:ev.position.y??0,z:ev.position.z,t:clock};}
        emit('breachEvent',{type:'planted',actor:ev.actor.name});
      }else if(ev.type==='defuseStart'){
        sfx('c4DefuseStart','',ev.position,{volume:.92});
        // Nearby attackers hear the defuse click and rush to contest!
        for(const b of bots){
          if(b.alive&&b.team===breach.attack&&Math.hypot(b.x-ev.position.x,b.z-ev.position.z)<20){
            b.lastHeard={x:ev.position.x,y:ev.position.y??0,z:ev.position.z,t:clock};
            b.think=0;b.coverUntil=0;
          }
        }
      }else if(ev.type==='defused'){
        sfx('c4Defused','',ev.position,{volume:1.05});
      }else if(ev.type==='detonated'){
        const bp=ev.position;
        for(const [ox,oy,oz] of [[0,.3,0],[1.4,.9,.8],[-1.3,.8,-.9],[.5,1.6,-1.1]]){
          world.fx.explode(new T.Vector3(bp.x+ox,bp.y+oy,bp.z+oz));
        }
        shake=Math.min(.095,shake+.08);
        sfx('c4Explode','',bp,{volume:1.55});
      }else if(ev.type==='settled'){
        sfx(ev.winner===p.team?'roundWin':'roundLoss','',p,{volume:.85});
        emit('breachEvent',{type:'settled',winner:ev.winner,reason:ev.reason,isWin:ev.winner===p.team});
      }
    }
    if(bombMarker){
      bombMarker.visible=!!bomb.position&&breach.result?.reason!=='detonated';
      if(bombMarker.visible){
        const {x,y,z}=bomb.position;
        bombMarker.position.set(x,y+.09,z);
        if(bomb.status==='planted'){
          const rem=breach.remaining;
          c4BeepIn-=dt;
          if(c4BeepIn<=0&&breach.phase==='live'){
            sfx('c4Beep','',bomb.position,{volume:.95});
            c4BeepIn=rem>14?.98:rem>8?.58:rem>4?.30:rem>1.8?.17:.10;
          }
          const rate=rem>14?6:rem>8?11:rem>4?18:28;
          const pulse=.5+.5*Math.sin(clock*rate);
          bombLedMat.color.setHex(0xff3828);
          bombLedMat.emissive.setHex(0xff2818);
          bombLedMat.emissiveIntensity=.4+2.6*pulse;
          bombRingMat.color.setHex(0xff4c3b);
          bombRingMat.opacity=.30+.50*pulse;
        }else{
          bombLedMat.color.setHex(0xf2bc59);
          bombLedMat.emissive.setHex(0xe8a435);
          bombLedMat.emissiveIntensity=.6+.6*Math.sin(clock*5);
          bombRingMat.color.setHex(0xf2bc59);
          bombRingMat.opacity=.45+.25*Math.sin(clock*4);
        }
      }
    }
    world.setBreachVisuals?.({
      planted:bomb.status==='planted'&&breach.phase==='live',
      prep:breach.phase==='prep',
      fuseRatio:bomb.status==='planted'?clamp(breach.remaining/breachRules.fuse,0,1):1
    });
    for(const team of [0,1]){
      const aliveMates=units.filter(a=>a.team===team&&a.alive);
      let held=aliveMates.reduce((n,a)=>n+(a.inventory[3].ammo?1:0),0);
      while(held<breach.smoke[team]){
        const next=aliveMates.find(a=>!a.inventory[3].ammo);
        if(!next)break;
        next.inventory[3].ammo=1;held++;
      }
    }
    if(breach.phase==='between'){
      clearKeys();state.aiming=false;
      if(breach.score[breach.result.winner]>=state.target)finish();
      else hud();
    }
  }
  // 1v1 spawns a single bot, so pinning its loadout turns the duel into a focused practice rep.
  // TDM keeps the rotating mix because respawn() derives sniper/flanker/rifle roles from primary.
  function duelBotPrimary(pref){
    if(pref==='mirror')return primary;
    if(primaries.includes(pref))return pref;
    return primaries[Math.floor(Math.random()*primaries.length)];
  }
  function start(opts={}){
    clearKeys();clearScene();
    p.team=opts.team===1?1:0;state.team=p.team;
    state.mode=Object.hasOwn(matchRules,opts.mode)?opts.mode:'tdm';
    if(state.mode==='breach'&&(network||!world.site))state.mode='tdm';
    const rules=matchRules[state.mode];
    const solo=isSolo();
    let size;
    if(solo){
      const count=Number(opts.players ?? opts.size);
      size=rules.playerChoices.includes(count)?count:rules.players;
      currentParticipants=size;
    }else if(state.mode==='breach'){
      size=breachRules.sizes.includes(opts.size)?opts.size:rules.size;
      currentParticipants=size*2;
    }else if(state.mode==='pistol'){
      size=rules.sizes.includes(opts.size)?opts.size:rules.size;
      currentParticipants=size*2;
    }else if(state.mode==='tdm'||state.mode==='sniper'||state.mode==='headshot'){
      size=[3,4,6,8].includes(opts.size)?opts.size:rules.size;
      currentParticipants=size*2;
    }else{
      size=rules.size;
      currentParticipants=size*2;
    }
    state.target=network&&Number.isInteger(opts.goal)&&opts.goal>0?opts.goal:(rules.goals.includes(opts.goal)?opts.goal:rules.goal);
    breach=state.mode==='breach'?createBreachRound(world.site,state.target,size):null;
    state.breach=breach;state.spectating='';
    if(breach)breach.attack=1;
    knifeMode=state.mode==='knife';sniperMode=state.mode==='sniper';pistolMode=state.mode==='pistol';gunGameMode=state.mode==='gunGame';ffaMode=state.mode==='ffa';headshotMode=state.mode==='headshot';
    // 狙击对决把主武器钉在 AWM 上；爆破模式尊重玩家所选主武器与近战刀！
    primary=sniperMode?sniperPrimary:primaries.includes(opts.primary)?opts.primary:'ak47';
    melee=melees.includes(opts.melee)?opts.melee:'nepal';
    currentDiff=skills[opts.diff]?opts.diff:'normal';
    skill=skills[currentDiff];
    debugMatch=Boolean(opts.debug);
    matchId=opts.matchId||(globalThis.crypto?.randomUUID?.()||('m_'+Date.now()+'_'+Math.random().toString(36).slice(2,8)));
    startDate=opts.startDate||localDateKey();
    participated=false;maxDeficit=0;weaponKills={};recentFfaSpawns=[];recentDeathSpots=[];spawnRetryLogged=false;spawnRetryAnomalies=0;respawnLog=[];
    state.finalResult=null;
    rivals=createRivalTracker(isRivalMode(state.mode)&&!network);
    const legacyNames=['北辰','回声','夜航','长风','白鲸','赤隼','远山','银翼','苍鹭','天狼','灰狐','海燕','青锋','岩雀','信标'];
    const duelBot=size===1?duelBotPrimary(opts.botPrimary):null;
    const squadOrder=breach?['ak47','m4a1','awm','mp5','ak47']:['ak47','m4a1','mp5','ak47','awm','m4a1','mp5','awm'];
    currentRoster=[];
    if(!network){
      if(isRivalMode(state.mode)){
        const botCount=solo?(currentParticipants-1):(size*2-1);
        const roster=(Array.isArray(opts.roster)&&opts.roster.length===botCount)?opts.roster.map(r=>({...r})):pickBotRoster(botCount);
        currentRoster=roster.map(r=>({...r}));
        for(let i=1;i<=botCount;i++){
          const persona=roster[i-1];
          const team=solo?0:(Number.isInteger(persona.team)?persona.team:(i<size?p.team:1-p.team));
          currentRoster[i-1].team=team;
          const slot=solo?(i-1):(team===p.team?i-1:i-size);
          const botPrimary=pistolMode?'deagle':gunGameMode?GUN_GAME_TIERS[0].weapon:squadOrder[Math.abs(slot)%squadOrder.length];
          const b={id:i,botId:persona.botId,isBot:true,name:persona.name,icon:persona.icon,style:persona.style,team,primary:botPrimary,melee:melees[(i+1)%melees.length]};
          bots.push(b);units.push(b);
        }
      }else{
        for(let i=1;i<size*2;i++){
          const team=i<size?p.team:1-p.team;
          const slot=i<size?i-1:i-size;
          const b={id:i,isBot:true,name:legacyNames[i-1],team,primary:sniperMode?sniperPrimary:(duelBot||squadOrder[slot%squadOrder.length]),melee:melees[(i+1)%melees.length]};
          bots.push(b);units.push(b);
        }
      }
    }else if(network.host&&Array.isArray(opts.bots)){
      let idx=0;
      for(let team=0;team<2;team++){
        const count=clamp(Math.floor(Number(opts.bots[team])||0),0,6);
        for(let slot=0;slot<count;slot++){
          const b={id:100+idx,isBot:true,name:'AI·'+legacyNames[idx%legacyNames.length],team,primary:sniperMode?sniperPrimary:squadOrder[slot%squadOrder.length],melee:melees[(idx+1)%melees.length]};
          bots.push(b);units.push(b);idx++;
        }
      }
    }
    animate=network?null:createSquad(scene,bots,knifeMode,solo);state.phase='playing';state.score=network?.round.score??[0,0];
    currentDuration=matchDuration(state.mode,network?Math.max(1,Math.ceil(units.length/2)):size);
    state.remaining=currentDuration;firstBlood=true;
    attempts=hits=clock=0;
    const initialUnits=network?(network.host?[p,...bots]:[p]):units;
    for(const a of initialUnits){
      a.kills=a.headshots=a.deaths=a.streak=a.bestStreak=a.score=a.reachedScoreAt=a.tier=a.tierKills=a.tierTotal=a.tierStartAt=a.respawnCount=a.quickDeaths=0;
      a.cleared=false;a.clearSec=null;a.tierDurations=[];a.lastRespawnAt=-99;a.lastRespawnZone=null;a.lastSpawnLog=null;a.spawnRetryCount=0;a.spawnRetryAnomalyLogged=false;a.zeroKillDeathStreak=0;a.maxZeroKillDeathStreak=0;a.finalTierAnnounced=false;a.lastAttacker=null;a.ammoRefillIn=0;
    }
    if(breach){nextBreachRound();return;}
    const initReserved=new Set();
    for(const a of initialUnits)respawn(a,true,initReserved);
    view.setTeam(p.team);state.grounded=true;state.sprinting=false;animate?.(0,true);hud();
  }
  function pause(){if(state.phase==='playing'){state.phase='paused';clearKeys();state.aiming=false;hud();}}
  function resume(){if(state.phase==='paused'){state.phase='playing';hud();}}
  const inSpawnZone=a=>{
    if(isSolo())return false;
    if(breach)return breach.phase==='prep';
    const [z0=20,z1=-20]=world.ai?.spawnZoneZ||[];
    return a.team===0?a.z>z0:a.z<z1;
  };
  function input(action,value){
    if(action==='sound'){sound=!!value;return;}
    if(action==='fov'){baseFov=clamp(Number(value)||78,65,100);return;}
    if(action==='primary'&&primaries.includes(value)){
      if(sniperMode&&value!==sniperPrimary)return null;
      if(pistolMode||gunGameMode)return null;
      primary=value;
      if(!knifeMode&&p.alive&&inSpawnZone(p)){
        if(p.inventory[0]?.id===primary){if(p.slot!==0)useSlot(0);return 'now';}
        pendingStrike=null;
        p.inventory[0]=loadout(primary,melee,state.mode)[0];p.burst=newBurst();p.slot=0;restoreZoom=0;state.zoom=0;state.aiming=false;loadTimer=0;shotTimer=.25;view.equip(primary);hud();return 'now';
      }return 'respawn';
    }
    if(action==='melee'&&melees.includes(value)){
      melee=value;
      const mSlot=meleeSlotFor(state.mode);
      if(p.alive&&inSpawnZone(p)&&mSlot>=0&&p.inventory[mSlot]){
        const ggWeapon=gunGameMode?GUN_GAME_TIERS[p.tier||0]?.weapon:null;
        p.inventory[mSlot]=loadout(primary,melee,state.mode,ggWeapon)[mSlot];
        useSlot(mSlot,true);
        return 'now';
      }return 'respawn';
    }
    if(action==='botPrimary'){
      if(network||state.mode!=='duel'||(state.phase!=='playing'&&state.phase!=='paused'))return null;
      const id=duelBotPrimary(value);
      let pending=false;
      // A living bot finishes the duel with the gun in its hands; the swap lands on its next respawn.
      for(const b of bots){b.primary=id;if(b.alive&&active(b).id!==id)pending=true;}
      return {id,pending};
    }
    if(action==='sprint')return;
    if(state.phase!=='playing')return;
    if(value&&['forward','back','left','right','walk','crouch','jump','fire','aim','reload','slot','last','wheelQuick','cycle','interact'].includes(action)){
      participated=true;
    }
    if(breach){
      if(!p.alive&&(action==='interact'||action==='fire')&&value){showBreachSpectator(true);breachCamera();hud();return;}
      if(breach.phase==='between')return;
    }
    if(action==='slot'){
      const mSlot=meleeSlotFor(state.mode);
      if(p.alive&&active(p).id==='blackwave'&&(value===p.slot||value===2)){
        view.flourish?.();return;
      }
      if(value===2&&!p.inventory[2]&&mSlot===1&&p.inventory[1]){useSlot(1);return;}
      useSlot(value);return;
    }
    if(action==='last'){if(p.inventory.length>1)useSlot(lastSlot);return;}
    if(action==='wheelQuick'){
      if(!p.alive)return;
      if(p.inventory.length<=1){
        if(isMelee(active(p).id)){
          if(value<0||active(p).id==='blackwave'){
            view.flourish?.();
            if(!timedMeleeContacts[active(p).id])sfx('equip',active(p).id);
          }else if(value>0){
            view.inspect?.();
          }
        }
        return;
      }
      const mSlot=meleeSlotFor(state.mode);
      const sideSlot=(p.inventory[1]&&!isMelee(p.inventory[1].id))?1:-1;
      const utilSlot=(p.inventory[3]&&p.inventory[3].ammo>0)?3:-1;
      if(value<0){
        if(p.slot===mSlot){
          view.flourish?.();
          if(!timedMeleeContacts[active(p).id])sfx('equip',active(p).id);
        }else if(p.slot===0){
          if(mSlot>=0&&p.inventory[mSlot])useSlot(mSlot);
        }else{
          useSlot(0);
        }
      }else if(value>0){
        if(p.slot===mSlot){
          useSlot(0);
        }else if(p.slot===0){
          if(sideSlot>=0)useSlot(sideSlot);
        }else if(p.slot===sideSlot){
          if(utilSlot>=0)useSlot(utilSlot);
        }
      }
      return;
    }
    if(action==='cycle'){if(p.inventory.length<=1)return;for(let i=1;i<=p.inventory.length;i++){const n=(p.slot+Math.sign(value)*i+p.inventory.length*2)%p.inventory.length;if(n!==3||p.inventory[3]?.ammo){useSlot(n);break;}}return;}
    const down=!!value;
    if(action==='jump'&&down&&!keys.jump&&grounded&&p.alive){sfx('jump',active(p).id);jumpVel=keys.crouch?8.4:7.1;grounded=false;}
    if(action==='fire'&&down&&!keys.fire){if(p.alive)fireTap=true;semiLatch=false;}
    if(action==='aim'&&down&&!keys.aim){if(p.alive)altTap=true;}
    if(action==='fire'&&!down)semiLatch=false;
    if(action==='aim'&&down&&!keys.aim&&p.alive&&active(p).id==='awm'&&!loadTimer){if(restoreZoom){restoreZoom=0;}else{state.zoom=(state.zoom+1)%3;scopeTime=clock;sfx('scope','awm');}}
    if(action==='reload'&&down){if(p.alive&&timedMeleeContacts[active(p).id])view.fidget?.();else reload();}keys[action]=down;
  }
  function look(dx,dy){
    if(state.phase!=='playing'||!p.alive)return;
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
    if(dx!==0||dy!==0)participated=true;
    let sens=.00205;
    if(state.zoom){
      const ratio=Math.tan(camera.fov*Math.PI/360)/Math.tan(baseFov*Math.PI/360);
      sens*=clamp(ratio*1.05,.14,.75);
    }else if(state.aiming)sens=.00136;
    p.yaw=wrapAngle(p.yaw-dx*sens);pitch=clamp(pitch-dy*sens,-1.38,1.38);
    lookSwayX=clamp(lookSwayX+dx*.00028,-.035,.035);
    lookSwayY=clamp(lookSwayY+dy*.00022,-.028,.028);
  }
  function update(dt){
    if(state.phase!=='playing')return;
    dt=clamp(dt,0,.08);clock+=dt;
    if(breach?.phase==='between'){
      breach.remaining=Math.max(0,breach.remaining-dt);
      state.remaining=breach.remaining;
      smoke.update(dt);
      if(shake>0)shake*=Math.exp(-dt*10);
      if(p.alive)cameraAt(dt);else breachCamera();
      animate?.(clock,true,p.alive?null:spectator);
      if(!breach.remaining)nextBreachRound();
      else if((hudTimer-=dt)<=0){hudTimer=.1;hud();}
      return;
    }
    if(!breach)state.remaining=Math.max(0,state.remaining-dt);
    const managed=network?(network.host?[p,...bots]:[p]):units;
    const respawnReserved=new Set();
    for(const a of managed){
      a.shield=Math.max(0,a.shield-dt);a.radarT=Math.max(0,a.radarT-dt);a.tag=Math.max(0,a.tag-dt);a.flinch=Math.max(0,(a.flinch||0)-dt);
      if(pistolMode&&a.alive){
        const cw=a.inventory[0];
        if(cw&&!isMelee(cw.id)&&cw.ammo===0&&cw.reserve===0){
          if(!(a.ammoRefillIn>0))a.ammoRefillIn=2.0;
          else{
            a.ammoRefillIn=Math.max(0,a.ammoRefillIn-dt);
            if(a.ammoRefillIn===0)cw.reserve=arsenal[cw.id].reserve;
          }
        }else a.ammoRefillIn=0;
      }
      if(!a.alive){
        a.deathT=(a.deathT??0)+dt;
        if(!breach){a.respawn-=dt;if(a.respawn<=0)respawn(a,false,respawnReserved);}
      }
    }
    if(p.alive)advancePlayer(dt);else if(!breach){
      deadCam.set(p.x,p.y+2.7,p.z+.3);
      camera.position.lerp(deadCam,Math.min(1,dt*3));
      if(p.lastAttacker&&p.lastAttacker!==p)camera.lookAt(p.lastAttacker.x,p.lastAttacker.y+1.25,p.lastAttacker.z);
    }
    updateGrenades(dt);
    if(breach)smoke.update(dt);
    if(ownsBots)for(const b of bots){if(state.phase==='playing'&&b.alive)advanceBot(b,dt);}
    if(breach){
      if(!p.alive)breachCamera();
      updateBreach(dt);
    }
    animate?.(clock,true,p.alive?null:spectator);
    const swayDecay=Math.exp(-dt*12);
    view.update(dt,{alive:p.alive,moving:p.alive&&p.walking,sprinting:state.sprinting,crouching:p.crouch,grounded,vy:jumpVel,aiming:state.aiming,reloading:loadTimer>0,swayX:lookSwayX,swayY:lookSwayY,strafe:Number(!!keys.right)-Number(!!keys.left),yaw:p.yaw});
    lookSwayX*=swayDecay;lookSwayY*=swayDecay;
    for(const t of tracerPool){if(t.left>0){t.left-=dt;if(t.left<=0)t.m.visible=false;}}
    for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.left-=dt;if(e.left<=0){scene.remove(e.m);effects.splice(i,1);}}
    if(!network&&!breach&&state.phase==='playing'){
      if(gunGameMode){
        if(units.some(u=>u.cleared))finish('goal');
        else if(state.remaining===0)finish('timeout');
      }else if(isSolo()){
        if(units.some(u=>(u.score||0)>=state.target))finish('goal');
        else if(state.remaining===0)finish('timeout');
      }else{
        if(state.score[0]>=state.target||state.score[1]>=state.target)finish('goal');
        else if(state.remaining===0)finish('timeout');
      }
    }
    hudTimer-=dt;if(hudTimer<=0&&state.phase==='playing'){hudTimer=.1;hud();}
  }
  function warmup(){
    const warmScene=new T.Scene();
    const dummy={id:99,team:0,x:0,y:0,z:0,yaw:0,alive:true,deathT:0,walking:false,crouch:false};
    const warmAnim=createSquad(warmScene,[dummy]);warmAnim(0,true);
    warmScene.add(new T.Mesh(nadeGeo,nadeMat),new T.Mesh(tracerGeo,tracerMaterial));
    return {scene:warmScene,dispose(){
      warmAnim.dispose();
      warmScene.clear();
    }};
  }
  function obscured(point){
    if(!breach)return false;
    aim.subVectors(point,camera.position);
    const distance=aim.length();
    return distance>0&&smoke.blocks(camera.position,aim.multiplyScalar(1/distance),distance);
  }
  return {state,start,pause,resume,input,look,update,warmup,finish,clearKeys,clearScene,dispose,hud,obscured,
    grenadePositions:()=>grenades.map(g=>g.m.position.toArray())};
}
