import assert from 'node:assert/strict';
import {createKarambitMotion, karambitContactTime} from '../karambit-motion.js';

for (const fps of [24,30,60,120,144]) {
  const events=[];
  const motion=createKarambitMotion(name=>events.push(name));
  const state=()=>motion.getDebugState();
  function step(seconds){
    for(let i=0;i<Math.round(seconds*fps);i++){
      motion.update(1/fps);
      assert.ok(motion.pose.every(Number.isFinite));
      assert.ok(motion.pivotPos.length()<1e-7);
      assert.ok(motion.fingers.every(f=>f>=0&&f<=1));
    }
  }
  motion.draw();
  step(1);
  assert.equal(state().style,'classic');
  // A single press (including a held key) starts the continuous classic figure.
  // The 32-frame lead-in plays once. The next 100 frames repeat at 54 Hz.
  events.length=0;
  motion.inspect();
  for(let i=0;i<6*fps;i++){
    const [x,y,z,,,,angle]=motion.pose;
    step(1/fps);
    const travel=Math.hypot(motion.pose[0]-x,motion.pose[1]-y,motion.pose[2]-z);
    assert.ok(travel*fps<3.1,'classic wrist jump at '+i+' / '+fps);
    assert.ok(Math.abs(motion.pose[6]-angle)*fps<55,'classic spin jump at '+i+' / '+fps);
  }
  assert.equal(state().cycles,2);
  const pass=['karambitSpin','karambitFlick','karambitRing','karambitSpin','karambitRing','karambitRing'];
  assert.deepEqual(events,['karambitFlick','karambitRing',...pass,...pass,...pass]);
  motion.inspect();step(.5);
  assert.equal(state().state,'idle');

  // F/Y toggle the classic inspection, including re-entry during the catch.
  for(let i=0;i<10;i++){
    const wrist=motion.wristQuat.clone(),blade=motion.spinQuat.clone();
    motion.inspect();
    assert.ok(wrist.angleTo(motion.wristQuat)<1e-6 && blade.angleTo(motion.spinQuat)<1e-6);
    step(.14);
    assert.equal(state().state,i%2?'inspectOutro':'inspectLoop');
  }
  step(.5);
  assert.equal(state().state,'idle');
  for(const at of [.04,.32,.61,1.15,1.65,2.44,2.48]){
    for(const kind of ['light','heavy']){
      motion.reset();motion.inspect();step(at);
      const wrist=motion.wristQuat.clone(),blade=motion.spinQuat.clone();
      motion.attack(kind);
      assert.ok(wrist.angleTo(motion.wristQuat)<1e-6 && blade.angleTo(motion.spinQuat)<1e-6);
      step(karambitContactTime[kind]+.04);
      assert.equal(state().state,'attack');
      assert.ok(!motion.inspect());
      motion.contact('wall');step(.8);
      assert.equal(state().state,'idle');
    }
  }
  motion.inspect();step(1.5);motion.holster();step(.5);
  assert.equal(state().state,'holster');
  motion.reset();
  motion.inspect();step(1.5);
  motion.inspect();step(.5);
  assert.equal(state().state,'idle');

  motion.setStyle('ring');
  events.length=0;
  motion.draw();step(1);
  assert.deepEqual(events,['ringDraw','ringGrip']);
  events.length=0;
  motion.inspect();step(1.6);
  assert.equal(state().cycles,0);
  assert.equal(state().unwrappedSpinDeg,360);
  assert.ok(motion.fingers[1]<.05);
  step(3.1);
  assert.equal(state().state,'idle');
  assert.deepEqual(events,['ringLift','ringFlick','ringClose','ringOut','ringCatch']);

  // One full turn every 11 source frames while tapping inspect. No R input.
  events.length=0;
  motion.inspect();
  for(let i=0;i<fps*3;i++){
    if(i && i%Math.round(fps*.14)===0)motion.inspect();
    const angle=motion.pose[6];
    step(1/fps);
    if(i>fps*.34){
      const delta=motion.pose[6]-angle;
      assert.ok(delta>0 && delta*fps<55,'rotation reversed or jumped at '+i+' / '+fps);
    }
  }
  const cycles=state().cycles;
  assert.equal(cycles,7);
  assert.ok(!events.includes('ringClose'));
  assert.equal(events.filter(c=>c==='ringTurn').length,cycles);
  motion.inspect(); // queue exactly one last turn before letting go.
  step(1.1);
  assert.equal(state().cycles,cycles+1);
  assert.equal(events.filter(c=>c==='ringClose').length,1);
  step(3.9);
  assert.equal(state().state,'idle');

  // Tap on either side of the catch, including the old 1/240 s
  // derivative window. Land exactly on the input, then resume full frames.
  for(const at of [.61,.68,.697,.699,.705,.83,1.82,2.64]){
    motion.reset();events.length=0;motion.inspect();
    const frames=Math.floor(at*fps);
    step(frames/fps);
    if(at>frames/fps)motion.update(at-frames/fps);
    const start=motion.pose[6];
    motion.inspect();
    assert.ok(Math.abs(motion.pose[6]-start)<1e-6,'tap reset the accumulated turn');
    for(let i=0;i<Math.floor(fps*.30);i++){
      const [x,y,z,,,,angle]=motion.pose;
      step(1/fps);
      const speed=(motion.pose[6]-angle)*fps;
      assert.ok(speed>0 && speed<32,'late tap reversed or spiked at '+at+' / '+fps);
      const arm=Math.hypot(motion.pose[0]-x,motion.pose[1]-y,motion.pose[2]-z);
      assert.ok(arm*fps<1.75,'showcase re-entry snapped at '+at+' / '+fps);
    }
    step(1.3);
    assert.equal(events.filter(c=>c==='ringTurn').length,Number(at<.7));
    assert.equal(events.filter(c=>c==='ringClose').length,at>23/30 ? 2 : 1);
    step(3.4);
    assert.equal(state().state,'idle');
  }

  for(const at of [.07,.30,.48,.68,1.7,3.69,4.05,4.4]){
    for(const kind of ['light','heavy']){
      motion.reset();
      motion.inspect();step(at);
      const wrist=motion.wristQuat.clone(),blade=motion.spinQuat.clone();
      motion.attack(kind);
      assert.ok(wrist.angleTo(motion.wristQuat)<1e-6 && blade.angleTo(motion.spinQuat)<1e-6);
      step(karambitContactTime[kind]+.04);
      assert.equal(state().state,'attack');
      assert.ok(!motion.inspect());
      motion.contact('wall');step(1/fps);
      assert.equal(events.at(-1),'karambitCut');
      step(.8);
      assert.equal(state().state,'idle');
    }
  }
  motion.inspect();step(.45);motion.holster();step(.5);
  assert.equal(state().state,'holster');
  motion.reset();motion.spin();step(.6);
  assert.equal(state().state,'idle');
  console.log(fps,'fps: classic 2 wraps in 6s, ring 7 wraps in 3s, re-entries, release, 30 interrupts, holster and R passed');
}
