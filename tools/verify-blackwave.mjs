import assert from 'node:assert/strict';
import * as T from '../three.module.js';
import {createWaveMotion} from '../blackwave-motion.js';
import {kunaiContactTime} from '../kunai-timing.js';
import {createMatch} from '../match.js';
import {buildWorld} from '../world.js';

for(const fps of [24,30,60,120,144]){
  const cues=[];
  const motion=createWaveMotion(name=>cues.push(name));
  const dt=1/fps;
  function step(n){
    for(let i=0;i<n;i++){
      motion.update(dt);
      assert.ok(motion.pose.every(hand=>hand.every(Number.isFinite)));
    }
  }
  motion.equip();
  for(let j=0;j<3;j++){
    step(Math.round(.11*fps));
    assert.equal(motion.redraw(),false);
    assert.equal(motion.action,'draw');
  }
  step(fps);
  assert.deepEqual(cues,['waveDraw','waveCatch']);
  const rest=motion.pose.map(hand=>hand.slice());
  for(const prior of ['idle','inspect','fidget']){
    if(prior!=='idle'){motion[prior]();step(Math.round(.34*fps));}
    cues.length=0;
    assert.equal(motion.redraw(),true);
    step(Math.round(.19*fps));
    const angles=motion.pose.map(hand=>hand[4]);
    step(1);
    const speed=motion.pose.map((hand,i)=>(hand[4]-angles[i])*fps);
    assert.ok(speed[0]<-12&&speed[1]>12,'both blades must spin on reselect');
    step(fps);
    assert.deepEqual(motion.pose,rest);
    assert.deepEqual(cues,['waveDraw','waveCatch']);
  }
  cues.length=0;
  motion.inspect();step(6*fps);
  assert.deepEqual(motion.pose,rest);
  assert.equal(cues.filter(c=>c==='waveSpin').length,15);
  assert.deepEqual(cues.slice(-2),['waveDraw','waveCatch']);

  cues.length=0;
  for(let j=0;j<3*fps;j++){
    if(j%Math.round(fps*.13)===0)motion.fidget();
    const before=motion.pose[1][4];
    step(1);
    if(j>fps*.28)assert.ok((motion.pose[1][4]-before)*fps>16,'wheel stalled');
  }
  assert.ok(!cues.includes('waveCatch'));
  step(fps);
  assert.deepEqual(motion.pose,rest);
  assert.equal(cues.filter(c=>c==='waveCatch').length,1);

  for(const kind of ['light','heavy']){
    for(const elapsed of [.13,.7,3.8,4.5]){
      motion.equip();
      if(elapsed>.2)motion.inspect();
      step(Math.ceil(elapsed*fps));
      const start=motion.pose.map(hand=>hand.slice());
      motion.attack(kind,dt);step(1);
      for(let i=0;i<2;i++){
        assert.deepEqual(motion.pose[i].slice(0,4),start[i].slice(0,4));
        assert.ok(Math.abs(Math.sin((motion.pose[i][4]-start[i][4])/2))<1e-6);
      }
      step(Math.ceil(fps*kunaiContactTime[kind]));
      assert.equal(motion.redraw(),false);
      assert.equal(motion.inspect(),false);
      assert.equal(motion.fidget(),false);
      motion.contact('wall');step(1);
      assert.equal(motion.time,kunaiContactTime[kind]);
      assert.ok(Math.abs(motion.camKick)>0);
      assert.equal(motion.pose[1][10],1);
      step(1);
      assert.equal(motion.fidget(),true);
      motion.holster();const n=cues.length;step(fps);
      assert.equal(motion.visible,false);
      assert.equal(cues.length,n);
    }
  }
  console.log('PASS blackwave motion',fps,'fps');
}

// Exercise the actual draw lock, delayed air contacts and slot cancellation.
const fx=new Proxy({}, {get:()=>()=>{}});
const world={...buildWorld(),fx};
for(const mode of ['knife','tdm']){
  const events=[];
  const gestures=[];
  let tick=0;
  const view=new Proxy({}, {get:(_,name)=>(arg)=>{
    if(['equip','flourish','inspect','fidget'].includes(name))gestures.push(name);
    if(name==='shoot'||name==='meleeContact')events.push([name,arg,tick]);
  }});
  const match=createMatch({scene:new T.Scene(),camera:new T.PerspectiveCamera(78,1,.05,400),world,view});
  match.start({mode,team:0,goal:15,size:3,diff:'normal',primary:'ak47',melee:'blackwave'});
  const slot=mode==='tdm'?2:0;
  assert.equal(match.state.inventory[slot].id,'blackwave');
  gestures.length=0;
  match.input('wheelQuick',-1);
  match.input('wheelQuick',-1);
  match.input('slot',2);
  if(mode==='knife')match.input('wheelQuick',1);
  assert.deepEqual(gestures,mode==='knife'?Array(4).fill('flourish'):['equip','flourish','flourish']);
  const advance=n=>{for(let i=0;i<n;i++){tick++;match.update(1/60);}};
  advance(15);
  for(const key of ['fire','aim']){
    match.input(key,true);advance(1);match.input(key,false);advance(52);
  }
  assert.deepEqual(events.map(e=>e[0]),['shoot','meleeContact','shoot','meleeContact']);
  assert.equal(events[1][2]-events[0][2],Math.ceil(60*kunaiContactTime.light));
  assert.equal(events[3][2]-events[2][2],Math.ceil(60*kunaiContactTime.heavy));
  if(mode==='tdm'){
    match.input('fire',true);advance(1);match.input('fire',false);
    match.input('slot',0);advance(15);
    assert.equal(events.length,5);
  }
  console.log('PASS blackwave match',mode,events);
}
