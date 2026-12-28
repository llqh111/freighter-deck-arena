import assert from 'node:assert/strict';
import {createKarambitMotion, karambitContactTime, KARAMBIT_INSPECT_CONFIG} from '../karambit-motion.js';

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
  assert.deepEqual(events,['clawPull','clawCatch']);
  const grip=motion.wristQuat.clone(),rest=motion.pose.slice(0,3);
  events.length=0;
  KARAMBIT_INSPECT_CONFIG.loopMode='loop';
  motion.inspect();step(4);
  assert.ok(state().cycles>0);
  assert.deepEqual(events,['clawLift','clawGrip',...Array(2).fill(
    ['clawFlip','clawReverse','clawSweep','clawRoll']).flat()]);
  KARAMBIT_INSPECT_CONFIG.loopMode='single';
  step(2);
  assert.equal(state().state,'idle');
  assert.equal(events.at(-1),'clawCatch');
  assert.ok(grip.angleTo(motion.wristQuat)<1e-6);
  assert.ok(rest.every((v,i)=>Math.abs(motion.pose[i]-v)<1e-7));

  events.length=0;
  motion.spin();step(.13);motion.spin();step(.25);motion.spin();
  let angle=motion.pose[6];
  for(let i=0;i<Math.floor(.32*fps);i++){
    motion.update(1/fps);
    assert.ok(motion.pose[6]>angle,'queued spin reversed');
    angle=motion.pose[6];
  }
  step(.4);
  assert.deepEqual(events,['clawFlip','clawFlip','clawFlip','clawCatch']);
  assert.equal(state().state,'idle');
  for(const [kind,cue] of [['light','clawLightAir'],['light','clawBackCut'],['heavy','clawHeavyAir']]){
    motion.inspect();step(1.64);
    const wrist=motion.wristQuat.clone();
    events.length=0;
    motion.attack(kind);
    assert.ok(wrist.angleTo(motion.wristQuat)<1e-6);
    step(karambitContactTime[kind]+.02);
    assert.deepEqual(events,[cue]);
    motion.contact('air');step(.85);
    assert.deepEqual(events,kind==='heavy'?[cue,'clawReturn','clawCatch']:[cue]);
    assert.equal(state().state,'idle');
  }

  // Classic F repeats the opening turn, including taps during the return arc.
  for(const cadence of [.11,.19,.22,.26]) {
    events.length=0;
    motion.inspect();
    for(let i=0;i<3*fps;i++){
      if(i && i%Math.round(cadence*fps)===0)motion.inspect();
      const before=motion.pose[6];
      step(1/fps);
      if(i>fps*.12)assert.ok(motion.pose[6]>before && (motion.pose[6]-before)*fps<55);
    }
    assert.deepEqual(events,Array(10).fill('clawLift'));
    step(3.5);
    assert.equal(events.filter(c=>c==='clawGrip').length,1);
    assert.equal(events.filter(c=>c==='clawCatch').length,1);
    assert.equal(state().state,'idle');
  }
  for(const at of [.32,.42,.81,1.21,1.33,1.87,2.37,2.58]){
    motion.inspect();step(at);
    const wrist=motion.wristQuat.clone(),blade=motion.spinQuat.clone();
    events.length=0;
    motion.inspect();
    assert.ok(wrist.angleTo(motion.wristQuat)<1e-6 && blade.angleTo(motion.spinQuat)<1e-6);
    for(let i=0;i<Math.ceil(fps*.3);i++){
      const angle=motion.pose[6];
      step(1/fps);
      const speed=(motion.pose[6]-angle)*fps;
      assert.ok(speed>=-1e-6 && speed<55,'F restart reversed or jumped');
    }
    assert.equal(events[0],'clawLift');
    motion.attack('light');motion.contact('air');step(.6);
    assert.equal(state().state,'idle');
  }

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
  console.log(fps,'fps: both styles, 7 wraps in 3s, 8 re-entries, catch, release, 16 interrupts, holster and R passed');
}
