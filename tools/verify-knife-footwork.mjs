import assert from 'node:assert/strict';
import * as T from '../three.module.js';
import {buildAlleyWorld} from '../alley-world.js';
import {createMatch} from '../match.js';

const noop=new Proxy({}, {get:()=>()=>{}});
const match=createMatch({scene:new T.Scene(),camera:new T.PerspectiveCamera(78,1,.05,120),
  world:{...buildAlleyWorld(),fx:noop},view:noop});
function duel(hz,step){
  match.start({mode:'knife',size:3,diff:'normal',team:0,melee:'knife'});
  const {player:p,actors}=match.state;
  const b=actors.find(a=>a.team===1);
  for(const other of actors)if(other!==b)Object.assign(other,{alive:false,respawn:99});
  Object.assign(b,{x:0,y:0,z:-10,yaw:Math.PI,shield:0,think:0,shot:0,strafeDir:1});
  Object.assign(p,{x:0,y:0,z:-8.15,yaw:0,shield:0});
  const tick=()=>match.update(1/hz);
  tick();
  assert(b.strike?.heavy,'expected a committed thrust');
  for(let i=0;i<Math.round(hz*.12);i++)tick();
  if(step)match.input(step,true);
  for(let i=0;i<hz&&b.strike;i++)tick();
  assert(!b.strike,'thrust did not resolve');
  if(step)match.input(step,false);
  assert.equal(p.hp,step?100:0,hz+' Hz '+step);
  if(!step)return;
  match.input('forward',true);
  match.input('aim',true);
  for(let i=0;i<hz*.24&&b.alive;i++){
    match.look((p.yaw-Math.atan2(p.x-b.x,p.z-b.z))/.00205,0);
    tick();
  }
  assert(!b.alive&&p.alive,hz+' Hz counter failed after '+step);
}
function recovery(){
  const swings=[];
  const game=createMatch({scene:new T.Scene(),camera:new T.PerspectiveCamera(78,1,.05,120),
    world:{...buildAlleyWorld(),fx:noop},view:new Proxy({shoot:action=>swings.push(action)},{get:(v,k)=>v[k]??(()=>{})})});
  game.start({mode:'knife',size:3,team:0,melee:'knife'});
  const {player,actors}=game.state;
  for(const actor of actors)Object.assign(actor,{alive:false,respawn:99});
  Object.assign(player,{x:0,y:0,z:-8,yaw:0,shield:0});
  const frames=n=>{for(let i=0;i<n;i++)game.update(1/60);};
  const tap=key=>{game.input(key,true);game.input(key,false);};
  frames(12);
  tap('aim');
  frames(13);
  game.input('right',true);
  frames(7);
  const slowed=player.vx;
  frames(10);
  assert(slowed>0&&slowed<player.vx*.75,'miss should briefly slow movement without rooting');
  game.input('right',false);
  frames(7);
  tap('fire'); // Too early. A withdrawn input must not swing after recovery.
  frames(15);
  assert.deepEqual(swings,['heavy']);
  tap('fire');
  frames(19);
  tap('fire'); // Buffer the next light slash near the end of the first.
  frames(6);
  assert.deepEqual(swings,['heavy','light','light']);
}
const random=Math.random;
try{
  Math.random=()=>.1;
  // Same opening at every frame rate. React 120 ms after the arm starts moving.
  for(const hz of [30,60,144])for(const step of [null,'right','left','back'])duel(hz,step);
  recovery();
  console.log('PASS: stationary hit, both sidesteps, retreat and aimed counters at 30/60/144 Hz');
}finally{Math.random=random;}
