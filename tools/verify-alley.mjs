import * as T from '../three.module.js';
import {buildAlleyWorld} from '../alley-world.js';
import {createMatch} from '../match.js';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function makeRayChecker(world) {
  const colliders = world.solids.map(s => {
    const yaw = s.yaw || 0;
    return {
      ...s,
      c: Math.cos(yaw),
      n: Math.sin(yaw),
      box: new T.Box3(new T.Vector3(-s.w / 2, s.bottom, -s.d / 2), new T.Vector3(s.w / 2, s.top, s.d / 2)),
    };
  });
  const localRay = new T.Ray();
  const tmp = new T.Vector3();
  return function hasLOS(a, b) {
    const origin = new T.Vector3(a.x, a.y, a.z);
    const dir = new T.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
    const dist = dir.length();
    if (dist < 1e-4) return true;
    dir.multiplyScalar(1 / dist);
    for (const s of colliders) {
      const dx = origin.x - s.x, dz = origin.z - s.z;
      localRay.origin.set(dx * s.c - dz * s.n, origin.y, dx * s.n + dz * s.c);
      localRay.direction.set(dir.x * s.c - dir.z * s.n, dir.y, dir.x * s.n + dir.z * s.c);
      const hit = localRay.intersectBox(s.box, tmp);
      if (hit && localRay.origin.distanceTo(hit) < dist - 0.05) return false;
    }
    return true;
  };
}

function makeStubs() {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(78, 1, 0.05, 120);
  const fx = new Proxy({reset() {}}, {get: (t, k) => (k in t ? t[k] : () => {})});
  const view = new Proxy({}, {get: () => () => {}});
  return {scene, camera, fx, view};
}

const world = buildAlleyWorld();
const hasLOS = makeRayChecker(world);
const BRIDGE_Y = world.ai.bridgeY;

// Exercise the same bot update and bullet ray used by a real match, at 60 Hz.
{
  const originalRandom = Math.random;
  const frame = 1 / 60;
  const {scene, camera, fx, view} = makeStubs();
  const shots = [];
  let bot, elapsed;
  fx.muzzle = (_, direction) => shots.push({elapsed, yaw: bot.yaw, direction: direction.clone()});
  const botWorld = {...world, fx, ai: {...world.ai, snipers: [...world.ai.snipers]}};
  const match = createMatch({scene, camera, world: botWorld, view});
  function arrange(diff, size = 3, weapon = 'ak47') {
    match.start({mode: 'tdm', size, diff, team: 0});
    const {player, actors} = match.state;
    bot = actors.find(a => a.team === 1 && a.primary === weapon);
    for (const actor of actors) if (actor !== bot) Object.assign(actor, {alive: false, respawn: 99});
    Object.assign(bot, {x: 0, y: 0, z: -6.2, yaw: Math.PI, shield: 0, think: 0, shot: 0});
    Object.assign(player, {x: 0, y: 0, z: 6.5, shield: 0});
    shots.length = 0;
    elapsed = 0;
    return player;
  }
  function tick() {
    elapsed += frame;
    match.update(frame);
  }
  function firstShot() {
    while (!shots.length && elapsed < 1) tick();
    assert(shots.length > 0, 'A bot with a clear target must still fire');
    return shots[0];
  }
  try {
    Math.random = () => .05;
    {
      const target = arrange('normal');
      Object.assign(bot, {x: -1, z: -13, burstLeft: 1});
      Object.assign(target, {x: -1, hp: 1000});
      firstShot();
      let hidden = 0;
      while (elapsed < 2.5 && shots.length < 2) {
        tick();
        if (!hasLOS({...target, y: 1.6}, {...bot, y: 1.6})) {
          hidden++;
          assert(shots.length === 1, 'No shot through the corner');
        }
      }
      assert(hidden >= 12 && shots.length === 2, 'Break sight behind cover and fire again after peeking');
    }
    {
      const player = arrange('hell');
      Object.assign(bot, {hp: 1, armor: 0, think: 99, shot: 99});
      player.yaw = 0;
      const [mate, other] = match.state.actors.filter(a => a !== bot && a.team === 1);
      for (const [a,x] of [[mate,1.5],[other,-2.5]]) {
        Object.assign(a, {x, y: 0, z: -6.2, alive: true, think: 99, shot: 0, shield: 0, yaw: 0});
      }
      for (let i = 0; i < 10; i++) tick();
      match.look(0, 18);
      match.input('fire', true);
      tick();
      match.input('fire', false);
      assert(!bot.alive && mate.trade && !other.trade, 'Only the closest ready teammate should respond');
      assert(Math.hypot(mate.lastHeard.x-player.x,mate.lastHeard.z-player.z) > .5, 'Sound should not provide exact coordinates');
      const clip = mate.inventory[0].ammo;
      for (let i = 0; i < 9; i++) tick();
      assert(!mate.trade.active && mate.inventory[0].ammo === clip, 'Allow time for the callout');
      while (elapsed < 2 && mate.inventory[0].ammo === clip) tick();
      assert(mate.inventory[0].ammo < clip && hasLOS({...mate,y:1.6},{...player,y:1.6}), 'Responder should acquire a clear firing angle');
    }
    {
      const player = arrange('normal');
      player.z = -11.5;
      match.input('walk', true);
      match.input('right', true);
      for (let i = 0; i < 10; i++) tick();
      assert(player.walking && !bot.lastSeen && !bot.lastHeard && !shots.length, 'Silent flank must not reveal the player');
      match.input('walk', false);
      match.input('right', false);
    }
    {
      const patrol = x => {
        match.start({mode: 'knife', size: 3, diff: 'normal', team: 0});
        bot = match.state.actors.find(a => a.team === 1);
        for (const a of match.state.actors) if (a !== bot) Object.assign(a, {alive: false, respawn: 99});
        Object.assign(bot, {x: 0, y: 0, z: -6.2, yaw: Math.PI, shield: 0, think: 0});
        Object.assign(match.state.player, {x, y: 0, z: -12, shield: 0});
        match.input('walk', true);
        for (let i = 0; i < 30; i++) tick();
        match.input('walk', false);
        assert(!bot.lastSeen && !bot.lastHeard && bot.path.length, 'Patrol without contact');
        return JSON.stringify([bot.x, bot.z, bot.path]);
      };
      assert(patrol(-12) === patrol(12), 'An unseen silent player must not steer knife patrols');
    }
    console.log('[PASS] Cover and re-peek, delayed trade, sound uncertainty, silent flanking and knife patrols');
    {
      const target = arrange('normal');
      bot.inventory[0].ammo = 0;
      while (bot.slot === 0 && elapsed < .6) tick();
      assert(bot.slot === 1, 'An empty rifle at close range should trigger a pistol draw');
      target.x = 4.5;
      bot.think = 0;
      tick();
      assert(bot.slot === 1 && !bot.reloadUntil, 'Keep the pistol through a brief loss of sight');
      target.x = 0;
      bot.think = 0;
      firstShot();
      assert(bot.inventory[1].ammo === 6, 'Answer a re-peek with the loaded pistol');
      Object.assign(target, {alive: false, respawn: 99});
      while (elapsed < 3.5) tick();
      assert(bot.slot === 0 && bot.reloadUntil > 0 && !bot.walking, 'Reload the rifle without pushing after contact');
      while (elapsed < 6.5) tick();
      assert(bot.inventory[0].ammo === bot.inventory[0].max, 'Complete rifle recovery');

      match.start({mode: 'pistol', players: 8, diff: 'normal'});
      bot = match.state.actors[0];
      for (const a of [match.state.player, ...match.state.actors]) {
        if (a !== bot) Object.assign(a, {alive: false, respawn: 99});
      }
      const pistol = bot.inventory[0];
      Object.assign(pistol, {ammo: 0, reserve: 3});
      bot.think = 0;
      for (let i = 0; i < 140; i++) tick();
      assert(pistol.ammo === 3 && pistol.reserve === 0, 'Only load remaining pistol rounds');
      pistol.ammo = 0;
      for (let i = 0; i < 110; i++) tick();
      assert(!bot.reloadUntil && !pistol.ammo && !pistol.reserve, 'Wait for pistol resupply');
      for (let i = 0; i < 175; i++) tick();
      assert(pistol.ammo === pistol.max && pistol.reserve === 28, 'Resume after resupply and reload');
      console.log('[PASS] Bot pistol re-peek, rifle recovery and limited pistol resupply');
    }
    arrange('normal');
    const held = firstShot();
    assert(held.elapsed >= .08 && held.elapsed <= .15, 'A bot already holding the angle should fire quickly, with a short reaction');

    for (const [diff, minimum] of [['normal', .18], ['hell', .10]]) {
      arrange(diff);
      bot.yaw += .20;
      const shot = firstShot();
      assert(shot.elapsed >= minimum && shot.elapsed <= minimum + .10, `${diff}: a fresh contact off the held angle should have a first-shot reaction`);
    }

    const flankingPlayer = arrange('hell');
    flankingPlayer.z = -11.5;
    let steadySince = null;
    while (!shots.length && elapsed < 1) {
      tick();
      const targetYaw = Math.atan2(bot.x - flankingPlayer.x, bot.z - flankingPlayer.z);
      const error = bot.yaw - targetYaw;
      if (Math.abs(Math.atan2(Math.sin(error), Math.cos(error))) > .08) steadySince = null;
      else steadySince ??= elapsed;
    }
    assert(shots.length && steadySince !== null && elapsed - steadySince >= .048,
      'Bot must finish turning and hold aim briefly before firing at a target behind it');
    const {direction, yaw} = shots[0];
    const rayYaw = Math.atan2(-direction.x, -direction.z);
    assert(Math.abs(Math.atan2(Math.sin(rayYaw - yaw), Math.cos(rayYaw - yaw))) < .02,
      'The first bullet should leave in the direction the bot is aiming, with normal weapon spread');

    const peekingPlayer = arrange('hell');
    firstShot();
    peekingPlayer.x = 4.5;
    Object.assign(peekingPlayer, {alive: true, hp: 100, armor: 100});
    Object.assign(bot, {shot: 0, think: .75, enemy: peekingPlayer});
    shots.length = 0;
    tick();
    assert(!shots.length && peekingPlayer.hp === 100, 'The stone corner should block the shot');
    peekingPlayer.x = 0;
    const peekTime = elapsed;
    assert(bot.fireShots === 0, 'Breaking sight must reset the bot opening-shot ramp');
    assert(firstShot().elapsed - peekTime >= .05, 'Re-peeking after breaking sight must restore a reaction delay');
    assert(bot.fireShots === 1, 'Firing should advance the bot engagement shot counter');

    // Hit-flinch & opening-shot headshot fairness on Hell
    {
      let seed = 1337;
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 2 ** 32;
      };
      let firstHits = 0, firstHeads = 0;
      const trials = 80;
      for (let i = 0; i < trials; i++) {
        const strafer = arrange('hell');
        Object.assign(bot, {yaw: Math.PI + .22, walking: true});
        Object.assign(strafer, {x: .3, z: 7.2, vx: -4.8, vz: 0});
        match.input('left', true);
        firstShot();
        match.input('left', false);
        const taken = strafer.damageTaken?.get(bot);
        if (taken?.hits > 0) firstHits++;
        if (taken?.parts?.head?.hits > 0) firstHeads++;
      }
      assert(firstHits >= Math.floor(trials * .45),
        `Hell AI opening shots should still apply strong pressure (got ${firstHits}/${trials} hits)`);
      assert(firstHeads <= Math.floor(trials * .18),
        `Hell AI should not instant-headshot peeking strafers on bullet #1 (got ${firstHeads}/${trials} HS)`);

      const duelist = arrange('hell');
      Object.assign(bot, {x: 0, z: -6.2, yaw: Math.PI, think: 99, shot: 99});
      Object.assign(duelist, {x: 0, z: 6.5, yaw: 0});
      for (let t = 0; t < 10; t++) tick(); // finish weapon draw cooldown
      match.look(0, 18);
      match.input('fire', true);
      tick();
      match.input('fire', false);
      assert(bot.hp < 100 && bot.flinch > 0, 'Damaging a bot must apply temporary aim flinch');
      const peakFlinch = bot.flinch;
      for (let t = 0; t < 25; t++) tick();
      assert(bot.flinch < peakFlinch, 'Bot aim flinch must decay over time');

      // Hidden pro (Demon Lord) difficulty: sharper opening pressure than hell while still obeying first-shot reaction
      seed = 2026;
      let proHeads = 0, proHits = 0;
      for (let i = 0; i < trials; i++) {
        const strafer = arrange('pro');
        Object.assign(bot, {yaw: Math.PI + .22, walking: true});
        Object.assign(strafer, {x: .3, z: 7.2, vx: -4.8, vz: 0});
        match.input('left', true);
        const s = firstShot();
        match.input('left', false);
        assert(s.elapsed >= .08, `pro: fresh contact must still respect reaction window (got ${s.elapsed})`);
        const taken = strafer.damageTaken?.get(bot);
        if (taken?.hits > 0) proHits++;
        if (taken?.parts?.head?.hits > 0) proHeads++;
      }
      assert(proHits >= firstHits && proHeads > firstHeads,
        `Hidden pro tier should apply stronger opening pressure than hell (pro=${proHits}/${proHeads} vs hell=${firstHits}/${firstHeads})`);
      Math.random = () => .05;
    }

    const oldSpot = world.ai.snipers[1][0];
    for (const alternatives of [world.ai.snipers[1], [oldSpot]]) {
      botWorld.ai.snipers[1] = alternatives;
      const hiddenPlayer = arrange('normal', 6, 'awm');
      Object.assign(hiddenPlayer, {alive: false, respawn: 99});
      Object.assign(bot, oldSpot);
      tick();
      assert(bot.holdPos?.z === oldSpot.z, 'Sniper should first use the configured underpass hold');
      const expires = bot.holdUntil;
      while (elapsed < expires + 2) tick();
      assert(Math.hypot(bot.x - oldSpot.x, bot.z - oldSpot.z) > 2,
        'An idle sniper should leave its old hold after the timer expires, even without another hold');
      assert(Boolean(bot.holdPos?.isSniper) === (alternatives.length > 1),
        'An idle sniper should choose a reachable hold or fall back to lane movement');
    }
  } finally {
    Math.random = originalRandom;
    match.dispose();
  }
  console.log('[PASS] Bot first-shot reaction, turn alignment, re-peek and timed sniper rotation');
}

// 1. Spawn Sightline Safety Audit
const threatPoints = [
  {name: 'bridge-center', x: 0, y: BRIDGE_Y + 1.60, z: 0},
  {name: 'bridge-east', x: 2.5, y: BRIDGE_Y + 1.60, z: 0},
  {name: 'bridge-west', x: -2.5, y: BRIDGE_Y + 1.60, z: 0},
  {name: 'lane1-mid', x: -13.6, y: 1.60, z: 0},
  {name: 'lane3-mid', x: 13.4, y: 1.60, z: 0},
  {name: 'lane3-north', x: 13.4, y: 1.60, z: -11.0},
  {name: 'lane3-south', x: 13.4, y: 1.60, z: 11.0},
  {name: 'lane1-north', x: -13.6, y: 1.60, z: -11.0},
  {name: 'lane1-south', x: -13.6, y: 1.60, z: 11.0},
  {name: 'mid-underpass', x: 0, y: 1.60, z: 0},
];
let spawnLeaks = 0;
for (let team = 0; team < 2; team++) {
  world.spawns[team].forEach((sp, idx) => {
    const spEye = {x: sp.x, y: (sp.y ?? 0) + 1.60, z: sp.z};
    for (const tp of threatPoints) {
      if (hasLOS(tp, spEye)) {
        console.error(`[SPAWN LEAK] team=${team} spawn[${idx}] (${sp.x},${sp.z}) visible from ${tp.name} (${tp.x},${tp.y},${tp.z})`);
        spawnLeaks++;
      }
    }
  });
}
assert(spawnLeaks === 0, `Found ${spawnLeaks} spawn sightline leaks!`);
console.log('[PASS] Spawn safety audit: 0/16 spawns exposed to horizontal bridge, 1道, 2道 mid doors, 3道, or underpass');

{
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view});
  for (const team of [0, 1]) {
    const ownDirection = team === 0 ? 1 : -1;
    for (const spawn of world.spawns[team]) {
      match.start({mode: 'tdm', size: 3, team});
      const p = match.state.player;
      const side = Math.sign(spawn.x);
      Object.assign(p, spawn, {shield: 99});
      assert(ownDirection * Math.cos(p.yaw) > 0, 'Spawn must face into the map');
      match.input('forward', true);
      for (let tick = 0; tick < 180 && side * p.x < 9.1; tick++) match.update(1 / 60);
      assert(side * p.x >= 9.1 && Math.abs(p.z) < Math.abs(spawn.z), 'Spawn heading must reach the courtyard corner');
      p.yaw = team === 0 ? 0 : Math.PI;
      for (let tick = 0; tick < 100 && ownDirection * p.z > 12.4; tick++) match.update(1 / 60);
      assert(ownDirection * p.z <= 12.4, 'The selected courtyard exit must be reachable on foot');
    }
    const p = match.state.player;
    match.input('forward', false);
    Object.assign(p, {alive: false, respawn: 2.5});
    for (let tick = 0; tick < 149; tick++) match.update(1 / 60);
    assert(!p.alive, 'TDM player must remain dead during the respawn delay');
    match.update(1 / 60);
    match.update(1 / 60);
    assert(p.alive && p.shield > 0 && world.spawns[team].some(spawn =>
      p.x === spawn.x && p.z === spawn.z && p.yaw === spawn.yaw),
      'TDM player must respawn with protection and the selected courtyard heading');
  }
  match.dispose();
  console.log('[PASS] All 16 spawn headings lead to walkable turns through both exits of each courtyard');
  console.log('[PASS] TDM respawn delay, courtyard heading and protection for both teams');
}

// 2. Horizontal Bridge & Mid Doors Tactical Audit
const bridgeEye = {x: 0, y: BRIDGE_Y + 1.60, z: 0};
const bridgeEdgeN = {x: 0.2, y: BRIDGE_Y + 1.60, z: -2.0};
const bridgeEdgeS = {x: 0.2, y: BRIDGE_Y + 1.60, z: 2.0};
assert(!hasLOS(bridgeEye, {x: -13.6, y: 1.4, z: 7}), 'Horizontal bridge should NOT watch 1道 deep!');
assert(!hasLOS(bridgeEye, {x: 13.4, y: 1.4, z: -7}), 'Horizontal bridge should NOT watch 3道 deep!');
assert(hasLOS(bridgeEdgeN, {x: 0, y: 1.4, z: -6.5}), 'Horizontal bridge north parapet should contest North 2道!');
assert(hasLOS(bridgeEdgeS, {x: 0, y: 1.4, z: 6.5}), 'Horizontal bridge south parapet should contest South 2道!');
assert(hasLOS({x: 0, y: 1.60, z: 11.5}, {x: 0, y: 1.60, z: -11.5}), '2道 Mid Double Doors should have clean North-South under-bridge sniper line!');
assert(!hasLOS({x: 0, y: BRIDGE_Y + 1.60, z: 0}, {x: 0, y: 1.4, z: 0}), 'Bridge deck should shield underpass from directly above!');
const doorSolids = world.solids.filter(s => s.style === 'door');
assert(doorSolids.length === 2 && doorSolids.every(s => s.material === 'wood'), `Expected 2 penetrable wooden door leaves on 1道, got ${doorSolids.length}`);
console.log(`[PASS] Horizontal bridge tactical balance, 2道 underpass sightlines & iconic 1道 ajar double wood door (${doorSolids.length} leaves) verified`);

// 3. Player Physical Traversal:
//    (A) East <-> West ACROSS Horizontal Bridge (no jump!)
//    (B) North <-> South UNDER Horizontal Bridge along 2道 (y = 0)
//    (C) North <-> South through iconic 1道 ajar double wood door (z = -6.6)
{
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit: () => {}});
  match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0});
  const p = match.state.player;

  // (A) Walk East from 1道 (-12.5, 0, 1.05) -> UP horizontal bridge -> DOWN to 3道 (+12.5, 0, 1.05)
  p.x = -12.5; p.y = 0; p.z = 1.05; p.yaw = -Math.PI / 2; p.shield = 99;
  let maxY = 0, bridgeCrossTicks = 0;
  match.input('forward', true);
  match.input('sprint', true);
  for (let t = 0; t < 360; t++) {
    match.update(1 / 60);
    bridgeCrossTicks++;
    if (p.y > maxY) maxY = p.y;
    if (p.x >= 12.2) break;
  }
  match.input('forward', false);
  match.input('sprint', false);
  for (let t = 0; t < 25; t++) match.update(1 / 60);
  assert(maxY >= BRIDGE_Y - 0.02, `Player failed to climb horizontal bridge smoothly without jumping! maxY=${maxY}`);
  assert(p.x >= 11.8 && p.y <= 0.05, `Player failed to descend East bridge ramp cleanly! x=${p.x.toFixed(2)}, y=${p.y.toFixed(2)}`);
  console.log(`[PASS] Player 1道→横桥(y=${maxY.toFixed(2)}m)→3道 (no jump): ${(bridgeCrossTicks / 60).toFixed(2)}s`);

  // (B) Walk North along 2道 (0, 0, 12.2) UNDER the horizontal bridge to (0, 0, -12.2)
  p.x = 0; p.y = 0; p.z = 12.2; p.yaw = 0; p.shield = 99;
  let underBridgePassed = false, maxUnderY = 0, midTicks = 0;
  match.input('forward', true);
  match.input('sprint', true);
  for (let t = 0; t < 360; t++) {
    match.update(1 / 60);
    midTicks++;
    if (Math.abs(p.z) < 2.0) {
      underBridgePassed = true;
      if (p.y > maxUnderY) maxUnderY = p.y;
    }
    if (p.z <= -12.0) break;
  }
  match.input('forward', false);
  match.input('sprint', false);
  assert(underBridgePassed && p.z <= -11.8 && maxUnderY < 0.05, `Player failed 2道 under-bridge traversal! z=${p.z.toFixed(2)}, maxUnderY=${maxUnderY}`);
  console.log(`[PASS] Player 2道桥下南北直穿 (y=${maxUnderY.toFixed(2)}m): ${(midTicks / 60).toFixed(2)}s`);

  for (const z of [-2.34, 2.34]) {
    for (const [x, ceiling] of [[0, 2.23], [-2.02, 1.92], [2.02, 1.92]]) {
      match.start({mode: 'tdm', size: 3, goal: 50, team: 0});
      Object.assign(p, {x, y: 0, z, shield: 99});
      match.input('jump', true);
      let maxHeadY = 1.74;
      for (let tick = 0; tick < 60; tick++) {
        match.update(1 / 60);
        maxHeadY = Math.max(maxHeadY, p.y + 1.74);
      }
      assert(Math.abs(maxHeadY - ceiling) < 0.01 && p.y === 0,
        `Jump at bridge mouth (${x}, ${z}) must hit the visible stone at y=${ceiling}, got ${maxHeadY}`);
    }
  }
  console.log('[PASS] Jumps beneath both bridge mouths stop at the visible stone and land on the lower route');

  // (C) Walk North through iconic 1道 ajar double wood door at z = -6.6
  p.x = -13.9; p.y = 0; p.z = -3.0; p.yaw = 0; p.shield = 99;
  match.input('forward', true);
  match.input('sprint', true);
  for (let t = 0; t < 180; t++) {
    match.update(1 / 60);
    if (p.z <= -10.0) break;
  }
  match.input('forward', false);
  match.input('sprint', false);
  assert(p.z <= -9.8, `Player failed to walk cleanly through 1道 double wood door! z=${p.z.toFixed(2)}`);
  console.log(`[PASS] Player 1道半开木门通行验证: z=-3.0 → ${p.z.toFixed(2)}`);
}

// 4. Multi-Scale TDM Simulation Audit (3v3, 4v4, 6v6, 8v8)
const sizes = [3, 4, 6, 8];
for (const size of sizes) {
  const {scene, camera, fx, view} = makeStubs();
  const killsByZone = {lane1: 0, lane2: 0, lane3: 0, bridge: 0, underpass: 0};
  const match = createMatch({
    scene, camera, world: {...world, fx}, view,
    emit: (type, data) => {
      if (type === 'feed') {
        const all = [match.state.player, ...match.state.actors];
        const killer = all.find(u => u.name === data.killer);
        if (killer) {
          if (killer.x < -10.4) killsByZone.lane1++;
          else if (killer.x > 10.4) killsByZone.lane3++;
          else killsByZone.lane2++;
          if (killer.y >= 2.0) killsByZone.bridge++;
          else if (Math.abs(killer.x) <= 3.2 && Math.abs(killer.z) <= 2.6 && killer.y < 0.4) killsByZone.underpass++;
        }
      }
    }
  });
  match.start({mode: 'tdm', size, goal: 30, diff: 'normal', team: 0});
  const allUnits = [match.state.player, ...match.state.actors];
  const blueCount = allUnits.filter(u => u.team === 0).length;
  const redCount = allUnits.filter(u => u.team === 1).length;
  assert(allUnits.length === size * 2 && blueCount === size && redCount === size,
    `Expected ${size}v${size} (${size * 2} total), got ${blueCount}v${redCount}`);

  let bridgeBotTicks = 0, underpassBotTicks = 0, lane1Ticks = 0, lane2Ticks = 0, lane3Ticks = 0;
  const bridgeVisitors = new Set(), underpassVisitors = new Set();

  let ticks = 0;
  const simLimit = 60 * 90;
  while (match.state.phase === 'playing' && ticks < simLimit) {
    match.update(1 / 60);
    ticks++;
    for (const b of match.state.actors) {
      if (!b.alive) continue;
      if (Math.abs(b.z) < 13.8) {
        if (b.x < -10.4) lane1Ticks++;
        else if (b.x > 10.4) lane3Ticks++;
        else if (Math.abs(b.x) <= 3.5) lane2Ticks++;
      }
      if (b.y >= 2.0 && Math.abs(b.x) <= 3.6) {
        bridgeBotTicks++;
        bridgeVisitors.add(b.id);
      }
      if (Math.abs(b.x) <= 3.0 && Math.abs(b.z) <= 2.5 && b.y < 0.4) {
        underpassBotTicks++;
        underpassVisitors.add(b.id);
      }
    }
  }
  const totalMain = Math.max(1, lane1Ticks + lane2Ticks + lane3Ticks);
  const pct = n => (n * 100 / totalMain).toFixed(1) + '%';

  console.log(
    `[PASS] ${size}v${size} (${allUnits.length}p): score=${match.state.score.join('-')} in ${(ticks / 60).toFixed(1)}s | ` +
    `3-lane 1道=${pct(lane1Ticks)} 2道=${pct(lane2Ticks)} 3道=${pct(lane3Ticks)} | ` +
    `bridgeBots=${bridgeVisitors.size} (${bridgeBotTicks}t) underpassBots=${underpassVisitors.size} (${underpassBotTicks}t) | ` +
    `kills=${JSON.stringify(killsByZone)}`
  );

  assert(lane1Ticks > 0 && lane2Ticks > 0 && lane3Ticks > 0, `${size}v${size}: All 3 lanes must be active!`);
  assert(bridgeVisitors.size >= 1, `${size}v${size}: Bots must actively traverse the horizontal bridge!`);
  assert(underpassVisitors.size >= 1, `${size}v${size}: Bots must actively traverse the 2道 underpass beneath the bridge!`);
}

// 5. Visual-vs-Collider Parity for Doors, Door Jambs, Corner Pilasters, Pillars & Coping
{
  const blockedPairs = [
    // Spawn courtyard open wooden doors (all 4 archways, both leaves)
    ['South-West archway inner door', {x: -7.8, y: 1.5, z: 14.52}, {x: -8.9, y: 1.5, z: 14.52}],
    ['South-West archway outer door', {x: -11.3, y: 1.5, z: 14.52}, {x: -12.5, y: 1.5, z: 14.52}],
    ['South-East archway inner door', {x: 7.8, y: 1.5, z: 14.52}, {x: 8.9, y: 1.5, z: 14.52}],
    ['South-East archway outer door', {x: 11.3, y: 1.5, z: 14.52}, {x: 12.5, y: 1.5, z: 14.52}],
    ['North-West archway inner door', {x: -7.8, y: 1.5, z: -14.52}, {x: -8.9, y: 1.5, z: -14.52}],
    ['North-West archway outer door', {x: -11.3, y: 1.5, z: -14.52}, {x: -12.5, y: 1.5, z: -14.52}],
    ['North-East archway inner door', {x: 7.8, y: 1.5, z: -14.52}, {x: 8.9, y: 1.5, z: -14.52}],
    ['North-East archway outer door', {x: 11.3, y: 1.5, z: -14.52}, {x: 12.5, y: 1.5, z: -14.52}],
    // 2道 mid doorway corner stone pilasters (all 4 corners)
    ['2道 NW mid corner pilaster', {x: -2.96, y: 1.6, z: -11.4}, {x: -2.96, y: 1.6, z: -9.6}],
    ['2道 NE mid corner pilaster', {x: 2.96, y: 1.6, z: -11.4}, {x: 2.96, y: 1.6, z: -9.6}],
    ['2道 SW mid corner pilaster', {x: -2.96, y: 1.6, z: 11.4}, {x: -2.96, y: 1.6, z: 9.6}],
    ['2道 SE mid corner pilaster', {x: 2.96, y: 1.6, z: 11.4}, {x: 2.96, y: 1.6, z: 9.6}],
    // 1道 double door timber jambs
    ['1道 door west jamb', {x: -16.04, y: 1.6, z: -5.5}, {x: -16.04, y: 1.6, z: -7.5}],
    ['1道 door east jamb', {x: -11.76, y: 1.6, z: -5.5}, {x: -11.76, y: 1.6, z: -7.5}],
    // 1道 west arcade stone pillars & 3道 east awning timber posts
    ['1道 arcade stone pillar', {x: -14.92, y: 1.6, z: -2.2}, {x: -14.92, y: 1.6, z: -0.6}],
    ['3道 awning timber post', {x: 14.58, y: 1.6, z: -4.2}, {x: 14.58, y: 1.6, z: -2.8}],
    // Bridge parapet cap & 3道 low wall cap
    ['Bridge parapet stone cap', {x: 1.9, y: BRIDGE_Y + 0.88, z: 1.5}, {x: 1.9, y: BRIDGE_Y + 0.88, z: 3.1}],
    ['3道 low wall stone cap', {x: 15.85, y: 1.21, z: -2.0}, {x: 15.85, y: 1.21, z: 2.0}],
  ];
  for (const [label, a, b] of blockedPairs) {
    assert(!hasLOS(a, b), `Alley parity failure: ${label} must block LOS!`);
  }
  console.log(`[PASS] Alley solid-parity audit: ${blockedPairs.length}/${blockedPairs.length} doors, jambs, corner pilasters, pillars & caps block LOS`);
}

console.log('\nALL HORIZONTAL-BRIDGE ALLEY AUDITS PASSED!');
