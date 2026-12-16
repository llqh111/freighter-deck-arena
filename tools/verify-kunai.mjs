import assert from 'node:assert/strict';
import {createBayonetMotion} from '../bayonet-motion.js';
import {kunaiMotionProfile} from '../kunai-motion.js';

for (const fps of [24, 30, 60, 120, 144]) {
  const cues = [];
  const motion = createBayonetMotion(cue => cues.push(cue), kunaiMotionProfile);
  const step = frames => {
    for (let i = 0; i < frames; i++) motion.update(1 / fps);
  };
  motion.equip();
  step(fps);
  const guard = motion.position.clone();
  motion.inspect();
  step(10 * fps);
  assert.ok(motion.position.distanceTo(guard) < 1e-5);

  // A burst should extend the turn without closing the hand or accumulating
  // a long backlog of animations once the player stops tapping.
  cues.length = 0;
  motion.fidget();
  for (let i = 0; i < 3 * fps; i++) {
    if (i % Math.round(.13 * fps) === 0) motion.fidget();
    const before = motion.spin.clone();
    step(1);
    if (i > fps * .25) {
      assert.ok(motion.fingerOpen > .96);
      assert.ok(before.angleTo(motion.spin) * fps > 12, 'spin stalled while chaining');
    }
  }
  assert.ok(!cues.includes('kunaiCatch'));
  step(fps);
  assert.equal(cues.filter(cue => cue === 'kunaiCatch').length, 1);

  for (const kind of ['light', 'heavy']) {
    motion.fidget();
    step(Math.round(.25 * fps));
    motion.fidget();
    motion.attack(kind);
    step(Math.ceil(fps * kunaiMotionProfile.contactTime[kind]));
    assert.ok(!motion.fidget(), 'fidget interrupted a pending contact');
    motion.contact('wall');
    step(1);
    assert.ok(motion.impact > 0);
    step(fps);
    assert.ok(motion.position.distanceTo(guard) < 1e-4);
  }
  motion.holster();
  step(fps);
  assert.equal(motion.visible, false);
  console.log(`[PASS] Kunai handling at ${fps} fps`);
}
