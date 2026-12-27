import assert from 'node:assert/strict';
import {createBayonetMotion} from '../bayonet-motion.js';
import {bayonetContactTime} from '../bayonet-timing.js';

for (const fps of [24, 30, 60, 120, 144]) {
  const cues = [];
  const motion = createBayonetMotion(kind => cues.push(kind));
  const guard = motion.rotation.clone();
  const step = seconds => {
    for (let i = 0; i < Math.ceil(seconds * fps); i++) motion.update(1 / fps);
  };
  const atRest = () => {
    assert.ok(motion.position.length() < 1e-4);
    assert.ok(motion.rotation.angleTo(guard) < 1e-4);
    assert.ok(Math.abs(motion.spin.w) > .99999);
    assert.ok(Math.abs(motion.fingerOpen) < 1e-4);
  };

  // Cold draw, a full switch away, then a switch back during holster.
  for (const away of [0, .3, .07]) {
    if (away) {
      motion.holster();
      step(away);
    }
    cues.length = 0;
    motion.equip();
    step(.18);
    assert.ok(motion.fingerOpen > .9 && Math.abs(motion.spin.y) > .9);
    step(.12);
    assert.deepEqual(cues, ['m9Unsheath', 'm9Flip']);
    step(.7);
    assert.deepEqual(cues, ['m9Unsheath', 'm9Flip', 'm9Catch']);
    atRest();
  }

  // Switching away mid-roll must cancel its catch.
  motion.reset();
  motion.equip();
  step(.17);
  motion.holster();
  cues.length = 0;
  step(.4);
  assert.deepEqual(cues, []);

  // An attack during the draw replaces the scheduled catch with an early grip.
  motion.equip();
  step(.21);
  cues.length = 0;
  motion.attack('light');
  step(bayonetContactTime.light);
  motion.contact('miss');
  step(1);
  assert.deepEqual(cues, ['m9Catch', 'm9LightAir']);
  atRest();

  // Both variants show the reverse face and return to a closed grip.
  for (const extraRoll of [false, true]) {
    cues.length = 0;
    motion.inspect();
    step(.7);
    assert.equal(cues.includes('m9Catch'), extraRoll);
    assert.ok(motion.position.z > .03);
    step(1.04);
    assert.ok(Math.abs(motion.spin.z) > .96);
    assert.equal(cues.filter(c => c === 'm9Seat').length, 1);
    step(1.5);
    atRest();
  }

  cues.length = 0;
  motion.fidget();
  for (let i = 0; i < 3 * fps; i++) {
    if (i % Math.round(.13 * fps) === 0) motion.fidget();
    const before = motion.spin.clone();
    motion.update(1 / fps);
    if (i > fps * .25) {
      assert.ok(motion.fingerOpen > .95);
      const speed = before.angleTo(motion.spin) * fps;
      assert.ok(speed > 17 && speed < 22, 'discontinuity at palm roll seam');
    }
  }
  assert.ok(!cues.includes('m9Catch'));
  step(1.2);
  assert.equal(cues.filter(c => c === 'm9Catch').length, 1);
  atRest();

  for (const kind of ['light', 'heavy']) {
    motion.inspect();
    step(.58);
    cues.length = 0;
    motion.attack(kind, 1 / fps);
    motion.update(1 / fps);
    assert.deepEqual(cues, [], 'air cue fired on the input tick');
    step(bayonetContactTime[kind]);
    assert.ok(!motion.inspect() && !motion.fidget());
    motion.contact('wall');
    motion.update(1 / fps);
    assert.ok(motion.impact > 0);
    step(1);
    assert.deepEqual(cues, [kind === 'heavy' ? 'm9HeavyAir' : 'm9LightAir']);
    atRest();
  }
  motion.fidget();
  step(.22);
  motion.fidget();
  cues.length = 0;
  motion.holster();
  step(.3);
  assert.equal(motion.visible, false);
  assert.deepEqual(cues, []);
  motion.setM9Style('video');
  const videoRest=motion.position.clone(), videoGrip=motion.rotation.clone();
  const checkGrip=()=>{
    assert.ok(motion.position.distanceTo(videoRest)<1e-4);
    assert.ok(motion.rotation.angleTo(videoGrip)<1e-4);
    assert.ok(Math.abs(motion.spin.w)>.99999);
  };
  cues.length=0;
  motion.equip();step(.32);
  assert.ok(motion.fingerOpen>.8);
  assert.deepEqual(cues,['m9Pull']);
  step(.65);checkGrip();
  assert.deepEqual(cues,['m9Pull','m9Clamp']);

  // The grip stays closed while the wrist shows the front, back and front again.
  cues.length=0;
  motion.inspect();step(1.1);
  const front=motion.rotation.clone();
  assert.ok(motion.fingerOpen<=0 && motion.support>.95);
  step(1.8);
  assert.ok(motion.rotation.angleTo(front)>2.6);
  assert.ok(Math.abs(motion.spin.w)>.99999);
  step(1.65);
  assert.ok(motion.rotation.angleTo(front)<.20);
  step(1.65);checkGrip();
  assert.deepEqual(cues,[]);
  motion.inspect();step(.18);
  assert.ok(!motion.inspect());
  step(.44);assert.equal(motion.inspect(),true);
  step(6.2);checkGrip();
  motion.equip();step(.22);cues.length=0;
  for(const [kind,air] of [['light','m9SwipeAir'],['light','m9ReturnAir'],['heavy','m9SweepAir']]){
    motion.attack(kind);step(bayonetContactTime[kind]);
    assert.ok(!motion.inspect());
    motion.contact('miss');step(.48);
    assert.deepEqual(cues,[air]);
    cues.length=0;
  }
  step(.65);checkGrip();
  motion.equip();step(.21);motion.holster();step(.5);
  assert.deepEqual(cues,['m9Pull']);
  motion.setM9Style('classic');
  atRest();
  console.log('[PASS] M9 handling at ' + fps + ' fps');
}
