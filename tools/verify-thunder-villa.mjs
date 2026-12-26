import * as T from '../three.module.js';
import {buildThunderVillaWorld} from '../thunder-villa-world.js';
import {buildWorld} from '../world.js';
import {buildPyramidWorld} from '../pyramid-world.js';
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
  const camera = new T.PerspectiveCamera(78, 1, 0.05, 140);
  const fx = new Proxy({reset() {}}, {get: (t, k) => (k in t ? t[k] : () => {})});
  const view = new Proxy({}, {get: () => () => {}});
  return {scene, camera, fx, view};
}

const world = buildThunderVillaWorld();
const hasLOS = makeRayChecker(world);
const P = world.params;

// 1. Spawn Sightline Safety Audit (0 exposed spawns from opposing spawns, span roof, 2F windows, or courtyards)
const threatPoints = [
  {name: 'span-center', x: 0, y: P.ridgeTop + 1.60, z: 0},
  {name: 'span-west', x: -5.0, y: P.ridgeTop + 1.60, z: 0},
  {name: 'span-east', x: 5.0, y: P.ridgeTop + 1.60, z: 0},
  {name: 'west-2f-south-win1', x: -13.8, y: P.upperTop + 1.60, z: 5.5},
  {name: 'west-2f-south-win2', x: -9.6, y: P.upperTop + 1.60, z: 5.5},
  {name: 'west-2f-north-win1', x: -13.6, y: P.upperTop + 1.60, z: -4.5},
  {name: 'west-2f-north-win2', x: -9.6, y: P.upperTop + 1.60, z: -4.5},
  {name: 'east-2f-north-win1', x: 13.8, y: P.upperTop + 1.60, z: -5.5},
  {name: 'east-2f-north-win2', x: 9.6, y: P.upperTop + 1.60, z: -5.5},
  {name: 'east-2f-south-win1', x: 13.6, y: P.upperTop + 1.60, z: 4.5},
  {name: 'east-2f-south-win2', x: 9.6, y: P.upperTop + 1.60, z: 4.5},
  {name: 'underpass-west', x: -5.2, y: 1.60, z: 1.6},
  {name: 'underpass-east', x: 5.2, y: 1.60, z: -1.6},
  {name: 'mid-south-yard', x: 0, y: 1.60, z: 10.5},
  {name: 'mid-north-yard', x: 0, y: 1.60, z: -10.5},
];
let spawnLeaks = 0;
for (let team = 0; team < 2; team++) {
  assert(world.spawns[team].length === 8, `Team ${team} must have 8 spawns, got ${world.spawns[team].length}`);
  world.spawns[team].forEach((sp, idx) => {
    const spEye = {x: sp.x, y: (sp.y ?? 0) + 1.60, z: sp.z};
    for (const tp of threatPoints) {
      if (hasLOS(tp, spEye)) {
        console.error(`[SPAWN LEAK] team=${team} spawn[${idx}] (${sp.x},${sp.z}) visible from ${tp.name}`);
        spawnLeaks++;
      }
    }
    for (const opp of world.spawns[1 - team]) {
      if (hasLOS({x: opp.x, y: (opp.y ?? 0) + 1.60, z: opp.z}, spEye)) {
        console.error(`[SPAWN-TO-SPAWN LEAK] team=${team} spawn[${idx}] sees opposing spawn (${opp.x},${opp.z})`);
        spawnLeaks++;
      }
    }
  });
}
assert(spawnLeaks === 0, `Found ${spawnLeaks} spawn sightline leaks!`);
console.log('[PASS] Spawn safety audit: 0/16 spawns exposed to opposing spawns, 2F windows, span roof, or underpass');

// 2. Vertical Separation, Window Sightlines, Floor/Roof Occlusion
assert(
  hasLOS({x: -8.5, y: P.upperTop + 1.60, z: 0}, {x: 8.5, y: P.upperTop + 1.60, z: 0}),
  'West 2F open window must have direct sightline to East 2F open window across central span roof!'
);
assert(
  !hasLOS({x: 0, y: P.ridgeTop + 1.60, z: 0}, {x: 0, y: 1.40, z: 0}),
  'Central span roof must block vertical shooting into underpass directly underneath!'
);
assert(
  !hasLOS({x: -11.5, y: P.upperTop + 1.60, z: 0}, {x: -11.5, y: 1.40, z: 0}),
  'West house 2F floor slab must block shooting through floor into 1F!'
);
assert(
  !hasLOS({x: 11.5, y: P.upperTop + 1.60, z: 0}, {x: 11.5, y: 1.40, z: 0}),
  'East house 2F floor slab must block shooting through floor into 1F!'
);
assert(
  hasLOS({x: -9.6, y: P.upperTop + 1.60, z: 5.5}, {x: -9.0, y: 1.50, z: 11.5}),
  'West 2F South window must overlook South courtyard!'
);
assert(
  hasLOS({x: 9.6, y: P.upperTop + 1.60, z: -5.5}, {x: 9.0, y: 1.50, z: -11.5}),
  'East 2F North window must overlook North courtyard!'
);
assert(
  !hasLOS({x: -9.6, y: P.upperTop + 0.88, z: 5.5}, {x: -9.0, y: 1.20, z: 11.5}),
  'West 2F South window sill must shield crouched player from courtyard!'
);
console.log('[PASS] Vertical occlusion (2F floors & span roof) and window sightlines verified');

// 3. Player Physical Traversal & Ceiling/Floor Collision Tests (No Jump Required for Ramps/Stairs!)
{
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit: () => {}});
  match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0});
  const p = match.state.player;
  for (const b of match.state.actors) Object.assign(b, {alive: false, respawn: 999});

  // (A) Climb South courtyard wooden ramp onto central span roof WITHOUT jumping
  Object.assign(p, {x: 4.4, y: 0, z: 8.4, yaw: 0, vx: 0, vz: 0, shield: 99});
  let maxY = 0;
  match.input('forward', true);
  match.input('sprint', true);
  for (let t = 0; t < 180; t++) {
    match.update(1 / 60);
    if (p.y > maxY) maxY = p.y;
    if (p.z <= 0.0) break;
  }
  match.input('forward', false);
  match.input('sprint', false);
  assert(maxY >= P.ridgeTop - 0.05 && Math.abs(p.z) < 0.8, `South ramp climb failed: maxY=${maxY.toFixed(2)}, z=${p.z.toFixed(2)}`);
  console.log(`[PASS] South ramp -> central span roof (no jump): reached y=${maxY.toFixed(2)}m`);

  // (B) Climb North courtyard wooden ramp onto central span roof WITHOUT jumping
  Object.assign(p, {x: -4.4, y: 0, z: -8.4, yaw: Math.PI, vx: 0, vz: 0, shield: 99});
  maxY = 0;
  match.input('forward', true);
  match.input('sprint', true);
  for (let t = 0; t < 180; t++) {
    match.update(1 / 60);
    if (p.y > maxY) maxY = p.y;
    if (p.z >= 0.0) break;
  }
  match.input('forward', false);
  match.input('sprint', false);
  assert(maxY >= P.ridgeTop - 0.05 && Math.abs(p.z) < 0.8, `North ramp climb failed: maxY=${maxY.toFixed(2)}, z=${p.z.toFixed(2)}`);
  console.log(`[PASS] North ramp -> central span roof (no jump): reached y=${maxY.toFixed(2)}m`);

  // (C) Walk straight from West 2F through shuttered open window across span roof into East 2F (no jump!)
  Object.assign(p, {x: -9.5, y: P.upperTop, z: 0.0, yaw: -Math.PI / 2, vx: 0, vz: 0, shield: 99});
  let minCrossY = 99;
  match.input('forward', true);
  match.input('sprint', true);
  for (let t = 0; t < 240; t++) {
    match.update(1 / 60);
    if (p.y < minCrossY) minCrossY = p.y;
    if (p.x >= 9.5) break;
  }
  match.input('forward', false);
  match.input('sprint', false);
  assert(p.x >= 9.2 && minCrossY >= P.upperTop - 0.05, `West 2F -> span roof -> East 2F failed: x=${p.x.toFixed(2)}, minY=${minCrossY.toFixed(2)}`);
  console.log(`[PASS] West 2F open window -> span roof -> East 2F walk-through verified (minY=${minCrossY.toFixed(2)}m)`);

  // (D) Climb West House interior wooden staircase 1F -> 2F WITHOUT jumping
  Object.assign(p, {x: -17.14, y: 0, z: 4.4, yaw: 0, vx: 0, vz: 0, shield: 99});
  maxY = 0;
  match.input('forward', true);
  match.input('sprint', true);
  for (let t = 0; t < 180; t++) {
    match.update(1 / 60);
    if (p.y > maxY) maxY = p.y;
    if (p.z <= -3.2) break;
  }
  match.input('forward', false);
  match.input('sprint', false);
  assert(maxY >= P.upperTop - 0.02 && p.z <= -2.8, `West indoor stairs climb failed: maxY=${maxY.toFixed(2)}, z=${p.z.toFixed(2)}`);
  console.log(`[PASS] West House interior wooden stairs 1F -> 2F (no jump): reached y=${maxY.toFixed(2)}m`);

  // (E) Climb East House interior wooden staircase 1F -> 2F WITHOUT jumping
  Object.assign(p, {x: 17.14, y: 0, z: -4.4, yaw: Math.PI, vx: 0, vz: 0, shield: 99});
  maxY = 0;
  match.input('forward', true);
  match.input('sprint', true);
  for (let t = 0; t < 180; t++) {
    match.update(1 / 60);
    if (p.y > maxY) maxY = p.y;
    if (p.z >= 3.2) break;
  }
  match.input('forward', false);
  match.input('sprint', false);
  assert(maxY >= P.upperTop - 0.02 && p.z >= 2.8, `East indoor stairs climb failed: maxY=${maxY.toFixed(2)}, z=${p.z.toFixed(2)}`);
  console.log(`[PASS] East House interior wooden stairs 1F -> 2F (no jump): reached y=${maxY.toFixed(2)}m`);

  // (F) Underpass ground-level traversal & jump ceiling collision (cannot clip onto span roof from below!)
  Object.assign(p, {x: -5.2, y: 0, z: 3.5, yaw: 0, vx: 0, vz: 0, shield: 99});
  match.input('forward', true);
  for (let t = 0; t < 120; t++) {
    match.update(1 / 60);
    if (p.z <= 0.1) break;
  }
  match.input('forward', false);
  assert(p.z <= 0.3 && p.y < 0.05, `Failed to enter underpass at ground level: z=${p.z.toFixed(2)}, y=${p.y.toFixed(2)}`);
  // Jump directly beneath the central span underside (eave/upper ceiling)
  Object.assign(p, {x: -4.5, y: 0, z: 0.8, vx: 0, vz: 0});
  match.input('jump', true);
  let maxHeadY = 1.74;
  for (let t = 0; t < 60; t++) {
    match.update(1 / 60);
    maxHeadY = Math.max(maxHeadY, p.y + 1.74);
  }
  match.input('jump', false);
  assert(maxHeadY <= P.upperBot + 0.02 && p.y === 0, `Underpass jump clipped ceiling! maxHeadY=${maxHeadY.toFixed(2)}, ceiling=${P.upperBot}`);
  console.log(`[PASS] Underpass ground traversal & ceiling jump clamp (maxHeadY=${maxHeadY.toFixed(2)}m <= ${P.upperBot}m) verified`);

  // (G) All 16 spawn exits & respawn delay / protection check
  for (const team of [0, 1]) {
    for (const sp of world.spawns[team]) {
      Object.assign(p, {x: sp.x, y: sp.y ?? 0, z: sp.z, yaw: sp.yaw, vx: 0, vz: 0, shield: 99});
      match.input('forward', true);
      for (let t = 0; t < 150; t++) match.update(1 / 60);
      match.input('forward', false);
      assert(Math.abs(p.x) >= 10.5, `Team ${team} spawn (${sp.x},${sp.z}) heading failed to clear shield wall, stopped at x=${p.x.toFixed(2)}`);
    }
  }
  match.dispose();
  console.log('[PASS] All 16 spawn exits clear shield wall smoothly');
}

// 4. Multi-Scale TDM Simulation Audit (3v3, 4v4, 6v6, 8v8) + Team Swap + Restart + AI Floor Transitions
for (const size of [3, 4, 6, 8]) {
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit: () => {}});
  const teamChoice = size === 4 ? 1 : 0; // verify both team=0 and team=1!
  match.start({mode: 'tdm', size, goal: 25, diff: 'normal', team: teamChoice});
  const allUnits = [match.state.player, ...match.state.actors];
  assert(allUnits.length === size * 2, `Expected ${size * 2} total units in ${size}v${size}, got ${allUnits.length}`);

  const upperVisitors = new Set();
  const west2FVisitors = new Set();
  const east2FVisitors = new Set();
  const spanRoofVisitors = new Set();
  const underpassVisitors = new Set();
  const climbedFromGround = new Set();
  const botMinY = new Map();
  const botMaxY = new Map();

  let ticks = 0;
  const maxTicks = 60 * 110;
  while (match.state.phase === 'playing' && ticks < maxTicks) {
    match.update(1 / 60);
    ticks++;
    for (const b of match.state.actors) {
      if (!b.alive) continue;
      botMinY.set(b.id, Math.min(botMinY.get(b.id) ?? 99, b.y));
      botMaxY.set(b.id, Math.max(botMaxY.get(b.id) ?? 0, b.y));
      if (b.y >= 2.2) {
        upperVisitors.add(b.id);
        if (b.x < -7.0) west2FVisitors.add(b.id);
        else if (b.x > 7.0) east2FVisitors.add(b.id);
        else spanRoofVisitors.add(b.id);
        if ((botMinY.get(b.id) ?? 99) < 0.2) climbedFromGround.add(b.id);
      }
      if (Math.abs(b.x) < 6.8 && Math.abs(b.z) < 2.1 && b.y < 0.4) {
        underpassVisitors.add(b.id);
      }
    }
  }
  const [s0, s1] = match.state.score;
  console.log(
    `[PASS] ${size}v${size} (team=${teamChoice}): score=${s0}-${s1} phase=${match.state.phase} in ${(ticks / 60).toFixed(1)}s | ` +
    `AI floor transitions=${climbedFromGround.size} (upper=${upperVisitors.size}, west2F=${west2FVisitors.size}, spanRoof=${spanRoofVisitors.size}, east2F=${east2FVisitors.size}, underpass=${underpassVisitors.size})`
  );
  assert(s0 > 0 && s1 > 0, `${size}v${size}: Both teams must score kills, got ${s0}-${s1}`);
  assert(climbedFromGround.size >= 1, `${size}v${size}: Bots must climb from ground to upper floor!`);
  assert(spanRoofVisitors.size >= 1, `${size}v${size}: Bots must visit the central span roof!`);
  assert(underpassVisitors.size >= 1, `${size}v${size}: Bots must traverse the lower underpass!`);

  // Verify clean restart after match end/stop
  match.start({mode: 'tdm', size, goal: 30, diff: 'normal', team: 1 - teamChoice});
  assert(match.state.phase === 'playing' && match.state.score[0] === 0 && match.state.score[1] === 0, `${size}v${size} restart failed!`);
  match.dispose();
}

// 5. Mode Compatibility on Thunder Villa (sniper, duel, knife)
for (const cfg of [
  {mode: 'sniper', size: 4, goal: 20},
  {mode: 'duel', size: 1, goal: 10},
  {mode: 'knife', size: 3, goal: 15},
]) {
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit: () => {}});
  match.start({...cfg, diff: 'normal', team: 0});
  for (let t = 0; t < 300 && match.state.phase === 'playing'; t++) match.update(1 / 60);
  assert(Number.isFinite(match.state.player.x) && Number.isFinite(match.state.player.y), `${cfg.mode} produced NaN!`);
  match.dispose();
  console.log(`[PASS] Mode '${cfg.mode}' runs cleanly on Thunder Villa`);
}

// 6. Focused Regression: Real Projectile Opacity on Floor Decks & Long Crossing (Both Directions) + Wood Cover Preservation
{
  const originalRandom = Math.random;
  Math.random = () => 0.5;
  function fireLiveShot(targetWorld, shooterPos, targetPos, weapon = 'ak47') {
    const {scene, camera, fx, view} = makeStubs();
    const hits = [];
    const match = createMatch({
      scene, camera, world: {...targetWorld, fx}, view,
      emit: (type, data) => { if (type === 'hit') hits.push(data); },
    });
    match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0, primary: weapon});
    const p = match.state.player;
    const enemy = match.state.actors.find(b => b.team !== p.team);
    for (const b of match.state.actors) {
      if (b !== enemy) Object.assign(b, {alive: false, respawn: 999});
    }
    const shooterCrouch = Boolean(shooterPos.crouch);
    const targetCrouch = Boolean(targetPos.crouch);
    Object.assign(p, {x: shooterPos.x, y: shooterPos.y, z: shooterPos.z, shield: 0, crouch: shooterCrouch});
    Object.assign(enemy, {x: targetPos.x, y: targetPos.y, z: targetPos.z, hp: 100, armor: 100, shield: 0, crouch: targetCrouch, alive: true});
    if (shooterCrouch) match.input('crouch', true);

    const eyeY = shooterPos.y + (shooterCrouch ? 1.07 : 1.60);
    const aimY = targetPos.y + (targetCrouch ? 0.72 : 1.15);
    const dx = targetPos.x - shooterPos.x;
    const dy = aimY - eyeY;
    const dz = targetPos.z - shooterPos.z;
    p.yaw = Math.atan2(-dx, -dz);
    const targetPitch = Math.atan2(dy, Math.hypot(dx, dz));
    match.look(0, -targetPitch / 0.00205);

    for (let t = 0; t < 12; t++) match.update(1 / 60);
    Object.assign(p, {x: shooterPos.x, y: shooterPos.y, z: shooterPos.z, shield: 0, crouch: shooterCrouch});
    Object.assign(enemy, {x: targetPos.x, y: targetPos.y, z: targetPos.z, hp: 100, armor: 100, shield: 0, crouch: targetCrouch, alive: true});

    match.input('fire', true);
    match.update(1 / 60);
    match.input('fire', false);
    const res = {hp: enemy.hp, hits, wall: Boolean(hits[0]?.wall)};
    match.dispose();
    return res;
  }

  try {
    const opaquePairs = [
      ['West 2F main deck <-> 1F', {x: -10.5, y: P.upperTop, z: -0.5}, {x: -11.5, y: 0, z: -2.0}],
      ['West 2F stair landing <-> 1F', {x: -17.1, y: P.upperTop, z: -3.2}, {x: -17.1, y: 0, z: -4.0}],
      ['East 2F main deck <-> 1F', {x: 10.5, y: P.upperTop, z: 0.5}, {x: 11.5, y: 0, z: 2.0}],
      ['East 2F stair landing <-> 1F', {x: 17.1, y: P.upperTop, z: 3.2}, {x: 17.1, y: 0, z: 4.0}],
      ['Span south eave <-> underpass', {x: 2.0, y: P.eaveTop, z: 1.65}, {x: 2.0, y: 0, z: 1.45}],
      ['Span north eave <-> underpass', {x: -2.0, y: P.eaveTop, z: -1.65}, {x: -2.0, y: 0, z: -1.45}],
      ['Span south wood slope <-> underpass', {x: 2.0, y: P.upperTop, z: 0.80}, {x: 2.0, y: 0, z: 0.70}],
      ['Span north wood slope <-> underpass', {x: -2.0, y: P.upperTop, z: -0.80}, {x: -2.0, y: 0, z: -0.70}],
      ['Span stone ridge <-> underpass', {x: 2.0, y: P.ridgeTop, z: 0.0}, {x: 2.0, y: 0, z: 0.10}],
    ];
    for (const [label, upper, lower] of opaquePairs) {
      const down = fireLiveShot(world, upper, lower);
      assert(down.hp === 100 && down.hits.length === 0, `${label} (downward) leaked projectile: hp=${down.hp}, hits=${down.hits.length}`);
      const up = fireLiveShot(world, lower, upper);
      assert(up.hp === 100 && up.hits.length === 0, `${label} (upward) leaked projectile: hp=${up.hp}, hits=${up.hits.length}`);
    }

    // Penetrable wood controls on Thunder Villa
    const crateShot = fireLiveShot(
      world,
      {x: 8.4, y: 0, z: 6.2, crouch: true},
      {x: 8.4, y: 0, z: 10.6, crouch: true}
    );
    assert(crateShot.hp < 100 && crateShot.hits.length === 1 && crateShot.wall, `Thunder Villa wooden crate must remain wallbangable, got ${JSON.stringify(crateShot)}`);

    const underpassWoodWallShot = fireLiveShot(
      world,
      {x: 2.0, y: 0, z: 4.2},
      {x: 2.0, y: 0, z: 0.2}
    );
    assert(underpassWoodWallShot.hp < 100 && underpassWoodWallShot.hits.length === 1 && underpassWoodWallShot.wall, `Thunder Villa underpass wooden wall must remain wallbangable, got ${JSON.stringify(underpassWoodWallShot)}`);

    // Generic wood behavior control on existing map (ship)
    const shipWorld = buildWorld();
    const shipCrateShot = fireLiveShot(
      shipWorld,
      {x: 3.8, y: 0, z: -7.46, crouch: true},
      {x: 7.8, y: 0, z: -7.46, crouch: true}
    );
    assert(shipCrateShot.hp < 100 && shipCrateShot.hits.length === 1 && shipCrateShot.wall, `Existing ship map wooden crate must remain wallbangable, got ${JSON.stringify(shipCrateShot)}`);
  } finally {
    Math.random = originalRandom;
  }
  console.log('[PASS] Projectile opacity verified bidirectionally for all 2F floor decks & central span segments (wooden crates/walls & ship map still penetrable)');
}

// 7. Focused Regression: Three.js Visual Mesh Openness for Stairwells & Ground Entryways + Exterior Trim Preservation
{
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement(tag) {
      if (tag === 'canvas') {
        const ctx = new Proxy({}, {
          get: (_, k) => {
            if (k === 'canvas') return canvasObj;
            if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({addColorStop() {}});
            return () => {};
          },
          set: () => true,
        });
        const canvasObj = {width: 0, height: 0, getContext: () => ctx};
        return canvasObj;
      }
      return {};
    },
  };
  let visWorld = null;
  try {
    const visScene = new T.Scene();
    visWorld = buildThunderVillaWorld(visScene);
    visScene.updateMatrixWorld(true);
    const meshes = [];
    visScene.traverse(o => { if (o.isMesh && o.geometry.type !== 'SphereGeometry') meshes.push(o); });
    const rc = new T.Raycaster();
    const cast = (origin, dir, far) => {
      rc.set(new T.Vector3(...origin), new T.Vector3(...dir).normalize());
      rc.near = 0.01;
      rc.far = far;
      return rc.intersectObjects(meshes, false);
    };

    // Both stairwells must be visually open vertically above every stair tread (no decorative slab at y=2.79..2.97)
    for (const x of [-18.1, -17.14, -16.2]) {
      for (const z of [-1.7, -0.5, 0.7, 2.0, 3.1]) {
        const stepTop = Math.min(P.stairSteps, Math.max(1, Math.ceil((3.60 - z) / P.stairRun))) * P.stairRise;
        const y0 = stepTop + 0.04;
        const span = 5.5 - y0;
        const upHits = cast([x, y0, z], [0, 1, 0], span);
        assert(upHits.length === 0, `West stairwell blocked visually upward at (${x},${z}): y=${upHits[0]?.point.y.toFixed(2)}`);
        const dnHits = cast([x, 5.5, z], [0, -1, 0], span);
        assert(dnHits.length === 0, `West stairwell blocked visually downward at (${x},${z}): y=${dnHits[0]?.point.y.toFixed(2)}`);
      }
    }
    for (const x of [16.2, 17.14, 18.1]) {
      for (const z of [-3.1, -2.0, -0.7, 0.5, 1.7]) {
        const stepTop = Math.min(P.stairSteps, Math.max(1, Math.ceil((z + 3.60) / P.stairRun))) * P.stairRise;
        const y0 = stepTop + 0.04;
        const span = 5.5 - y0;
        const upHits = cast([x, y0, z], [0, 1, 0], span);
        assert(upHits.length === 0, `East stairwell blocked visually upward at (${x},${z}): y=${upHits[0]?.point.y.toFixed(2)}`);
        const dnHits = cast([x, 5.5, z], [0, -1, 0], span);
        assert(dnHits.length === 0, `East stairwell blocked visually downward at (${x},${z}): y=${dnHits[0]?.point.y.toFixed(2)}`);
      }
    }
    // Eye-level diagonal sightlines along both stair climbs must be unobstructed
    const westClimbVec = [0, P.upperTop, -5.76];
    const westClimbDist = Math.hypot(...westClimbVec) - 0.2;
    assert(cast([-17.14, 1.78, 3.5], westClimbVec, westClimbDist).length === 0, 'West stairwell eye-level climb line hit a visual mesh!');
    const eastClimbVec = [0, P.upperTop, 5.76];
    const eastClimbDist = Math.hypot(...eastClimbVec) - 0.2;
    assert(cast([17.14, 1.78, -3.5], eastClimbVec, eastClimbDist).length === 0, 'East stairwell eye-level climb line hit a visual mesh!');

    // All 6 ground entryways must have zero intrusive decorative stone plinths across walkable span
    const doorways = [
      ['West near door', [-11.0, -10.2, -9.4].map(x => [x, 7.2]), [0, 0, -1], 2.6],
      ['West far door', [-13.6, -12.8, -12.0].map(x => [x, -6.2]), [0, 0, 1], 2.6],
      ['West inner door', [-0.8, 0.0, 0.8].map(z => [-6.0, z]), [-1, 0, 0], 2.4],
      ['East near door', [9.4, 10.2, 11.0].map(x => [x, -7.2]), [0, 0, 1], 2.6],
      ['East far door', [12.0, 12.8, 13.6].map(x => [x, 6.2]), [0, 0, -1], 2.6],
      ['East inner door', [-0.8, 0.0, 0.8].map(z => [6.0, z]), [1, 0, 0], 2.4],
    ];
    for (const [label, pts, dir, dist] of doorways) {
      for (const [x, z] of pts) {
        for (const y of [0.25, 0.42, 1.20, 2.00]) {
          const hits = cast([x, y, z], dir, dist);
          assert(hits.length === 0, `${label} visually obstructed at (${x},${y},${z}): hit=(${hits[0]?.point.x.toFixed(2)},${hits[0]?.point.y.toFixed(2)},${hits[0]?.point.z.toFixed(2)})`);
        }
      }
    }

    // Exterior art preservation: plinth & 2F belt course still present on exterior solid wall faces
    const westPlinth = cast([-14.0, 0.24, 7.5], [0, 0, -1], 1.25);
    assert(westPlinth.length > 0 && Math.abs(westPlinth[0].point.z - 6.29) < 0.02, `West exterior plinth missing or shifted: ${westPlinth[0]?.point.z}`);
    const westBelt = cast([-14.0, 2.78, 7.5], [0, 0, -1], 1.25);
    assert(westBelt.length > 0 && Math.abs(westBelt[0].point.z - 6.30) < 0.02, `West exterior 2F belt course missing or shifted: ${westBelt[0]?.point.z}`);
    const eastPlinth = cast([14.0, 0.24, -7.5], [0, 0, 1], 1.25);
    assert(eastPlinth.length > 0 && Math.abs(eastPlinth[0].point.z + 6.29) < 0.02, `East exterior plinth missing or shifted: ${eastPlinth[0]?.point.z}`);
    const eastBelt = cast([14.0, 2.78, -7.5], [0, 0, 1], 1.25);
    assert(eastBelt.length > 0 && Math.abs(eastBelt[0].point.z + 6.30) < 0.02, `East exterior 2F belt course missing or shifted: ${eastBelt[0]?.point.z}`);
  } finally {
    visWorld?.dispose();
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
  console.log('[PASS] Three.js visual mesh audit: both stairwells & all 6 ground entryways unobstructed; exterior trim art preserved');
}

// 8. Focused Regression: Side-Specific AI Flanker Entry & Continuous Climb on Thunder Villa + Old-Map Preservation
{
  assert(world.vents[0].entry.z < 0 && world.vents[1].entry.z > 0, `Thunder Villa vents must map vents[0]=team1 (z<0) and vents[1]=team0 (z>0), got ${JSON.stringify(world.vents)}`);

  for (const team of [0, 1]) {
    const {scene, camera, fx, view} = makeStubs();
    const match = createMatch({scene, camera, world: {...world, fx}, view, emit: () => {}});
    match.start({mode: 'tdm', size: 4, goal: 50, diff: 'normal', team: 1 - team});
    const flanker = match.state.actors.find(b => b.team === team && b.role === 'flanker');
    assert(flanker, `Missing flanker bot for team ${team}`);
    for (const b of match.state.actors) {
      if (b !== flanker) Object.assign(b, {alive: false, respawn: 999});
    }
    Object.assign(match.state.player, {alive: false, respawn: 999});

    let triggeredOnOwnHalf = false;
    let completed = false;
    let minY = 99, maxY = 0, maxTickDy = 0, prevY = flanker.y;
    for (let t = 0; t < 60 * 25; t++) {
      match.update(1 / 60);
      minY = Math.min(minY, flanker.y);
      maxY = Math.max(maxY, flanker.y);
      maxTickDy = Math.max(maxTickDy, Math.abs(flanker.y - prevY));
      prevY = flanker.y;
      if (flanker.ventUsed && !triggeredOnOwnHalf) {
        if ((team === 0 && flanker.z > 0) || (team === 1 && flanker.z < 0)) triggeredOnOwnHalf = true;
      }
      if (flanker.ventDone) { completed = true; break; }
    }
    match.dispose();
    assert(triggeredOnOwnHalf, `Team ${team} flanker did not trigger own-side vent entry on Thunder Villa`);
    assert(completed, `Team ${team} flanker did not complete flank route on Thunder Villa`);
    assert(minY < 0.2 && maxY >= P.upperTop - 0.05 && maxTickDy <= 0.35, `Team ${team} flanker continuous floor climb failed: minY=${minY.toFixed(2)}, maxY=${maxY.toFixed(2)}, maxTickDy=${maxTickDy.toFixed(2)}`);
  }

  // Verify old maps keep existing vent polarity and ship flankers still trigger own-side vents
  for (const [name, w] of [['ship', buildWorld()], ['pyramid', buildPyramidWorld()], ['alley', buildAlleyWorld()]]) {
    assert(w.vents[0].entry.z < 0 && w.vents[1].entry.z > 0, `Old map '${name}' vent polarity changed unexpectedly`);
  }
  const shipWorld = buildWorld();
  for (const team of [0, 1]) {
    const {scene, camera, fx, view} = makeStubs();
    const match = createMatch({scene, camera, world: {...shipWorld, fx}, view, emit: () => {}});
    match.start({mode: 'tdm', size: 4, goal: 50, diff: 'normal', team: 1 - team});
    const flanker = match.state.actors.find(b => b.team === team && b.role === 'flanker');
    for (const b of match.state.actors) {
      if (b !== flanker) Object.assign(b, {alive: false, respawn: 999});
    }
    Object.assign(match.state.player, {alive: false, respawn: 999});
    let triggered = false;
    for (let t = 0; t < 60 * 15; t++) {
      match.update(1 / 60);
      if (flanker.ventUsed && ((team === 0 && flanker.z > 0) || (team === 1 && flanker.z < 0))) { triggered = true; break; }
    }
    match.dispose();
    assert(triggered, `Existing ship map team ${team} flanker failed to trigger own-side vent`);
  }
  console.log('[PASS] Side-specific AI flanker entry & continuous floor climb verified for both teams (old maps preserved)');
}

// 9. Focused Regression: Open Wooden Stairwell Rails (Visual Gaps, LOS/Projectile Consistency, & Player/Bot Fall Protection)
{
  const originalRandom = Math.random;
  Math.random = () => 0.5;
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement(tag) {
      if (tag === 'canvas') {
        const ctx = new Proxy({}, {
          get: (_, k) => {
            if (k === 'canvas') return canvasObj;
            if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({addColorStop() {}});
            return () => {};
          },
          set: () => true,
        });
        const canvasObj = {width: 0, height: 0, getContext: () => ctx};
        return canvasObj;
      }
      return {};
    },
  };

  function fireLiveShotRail(shooterPos, targetPos, weapon = 'ak47') {
    const {scene, camera, fx, view} = makeStubs();
    const hits = [];
    const match = createMatch({
      scene, camera, world: {...world, fx}, view,
      emit: (type, data) => { if (type === 'hit') hits.push(data); },
    });
    match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0, primary: weapon});
    const p = match.state.player;
    const enemy = match.state.actors.find(b => b.team !== p.team);
    for (const b of match.state.actors) {
      if (b !== enemy) Object.assign(b, {alive: false, respawn: 999});
    }
    const shooterCrouch = Boolean(shooterPos.crouch);
    const targetCrouch = Boolean(targetPos.crouch);
    Object.assign(p, {x: shooterPos.x, y: shooterPos.y, z: shooterPos.z, shield: 0, crouch: shooterCrouch});
    Object.assign(enemy, {x: targetPos.x, y: targetPos.y, z: targetPos.z, hp: 100, armor: 100, shield: 0, crouch: targetCrouch, alive: true});
    if (shooterCrouch) match.input('crouch', true);

    const eyeY = shooterPos.y + (shooterCrouch ? 1.07 : 1.60);
    const aimY = targetPos.y + (targetCrouch ? 0.72 : 1.15);
    const dx = targetPos.x - shooterPos.x;
    const dy = aimY - eyeY;
    const dz = targetPos.z - shooterPos.z;
    p.yaw = Math.atan2(-dx, -dz);
    const targetPitch = Math.atan2(dy, Math.hypot(dx, dz));
    match.look(0, -targetPitch / 0.00205);

    for (let t = 0; t < 12; t++) match.update(1 / 60);
    Object.assign(p, {x: shooterPos.x, y: shooterPos.y, z: shooterPos.z, shield: 0, crouch: shooterCrouch});
    Object.assign(enemy, {x: targetPos.x, y: targetPos.y, z: targetPos.z, hp: 100, armor: 100, shield: 0, crouch: targetCrouch, alive: true});

    match.input('fire', true);
    match.update(1 / 60);
    match.input('fire', false);
    const res = {hp: enemy.hp, hits, wall: Boolean(hits[0]?.wall)};
    match.dispose();
    return res;
  }

  let visWorld = null;
  try {
    const visScene = new T.Scene();
    visWorld = buildThunderVillaWorld(visScene);
    visScene.updateMatrixWorld(true);
    const meshes = [];
    visScene.traverse(o => { if (o.isMesh && o.geometry.type !== 'SphereGeometry') meshes.push(o); });
    const rc = new T.Raycaster();
    const cast = (origin, target) => {
      const a = new T.Vector3(origin.x, origin.y, origin.z);
      const b = new T.Vector3(target.x, target.y, target.z);
      const d = b.clone().sub(a);
      const len = d.length();
      rc.set(a, d.multiplyScalar(1 / len));
      rc.near = 0.01;
      rc.far = len - 0.02;
      return rc.intersectObjects(meshes, false);
    };

    const railMidY = P.upperTop + 0.42;
    const topBarY = P.upperTop + 0.89;
    for (const sign of [-1, 1]) {
      const sideLabel = sign < 0 ? 'West' : 'East';
      const railX = sign < 0 ? -15.78 : 15.78;
      const endRailZ = sign < 0 ? 3.76 : -3.76;

      // (A) Visual mesh & LOS checks across side rail gaps, balusters, and top handrail
      const sideGapZs = [-0.59, 0.36, 1.25, 2.32, 3.21].map(z => -sign * z);
      for (const gz of sideGapZs) {
        const from = {x: railX - sign * 0.65, y: railMidY, z: gz};
        const to = {x: railX + sign * 0.65, y: railMidY, z: gz};
        const visHits = cast(from, to);
        assert(visHits.length === 0, `${sideLabel} side rail gap at z=${gz.toFixed(2)} visually blocked at (${visHits[0]?.point.x.toFixed(2)},${visHits[0]?.point.y.toFixed(2)})`);
        assert(hasLOS(from, to), `${sideLabel} side rail gap at z=${gz.toFixed(2)} blocked LOS collider`);

        // Top handrail directly above the same gap must occlude visually & in LOS
        const topFrom = {x: from.x, y: topBarY, z: gz};
        const topTo = {x: to.x, y: topBarY, z: gz};
        const topVisHits = cast(topFrom, topTo);
        assert(topVisHits.length > 0 && Math.abs(topVisHits[0].point.x - railX) <= 0.08, `${sideLabel} side top handrail missing visually at z=${gz.toFixed(2)}`);
        assert(!hasLOS(topFrom, topTo), `${sideLabel} side top handrail failed to block LOS at z=${gz.toFixed(2)}`);
      }
      const sidePostZs = [-2.09, -1.068, -0.117, 0.835, 2.738, 3.76].map(z => -sign * z);
      for (const pz of sidePostZs) {
        const from = {x: railX - sign * 0.65, y: railMidY, z: pz};
        const to = {x: railX + sign * 0.65, y: railMidY, z: pz};
        const postHits = cast(from, to);
        assert(postHits.length > 0 && Math.abs(postHits[0].point.x - railX) <= 0.08, `${sideLabel} side wooden post missing visually at z=${pz.toFixed(2)}`);
        assert(!hasLOS(from, to), `${sideLabel} side wooden post failed to block LOS at z=${pz.toFixed(2)}`);
      }

      // (B) Visual mesh & LOS checks across end rail gaps, balusters, and top handrail
      const endGapXs = [-17.86, -17.055, -16.25].map(x => -sign * x);
      for (const gx of endGapXs) {
        const from = {x: gx, y: railMidY, z: endRailZ - sign * 0.65};
        const to = {x: gx, y: railMidY, z: endRailZ + sign * 0.65};
        const visHits = cast(from, to);
        assert(visHits.length === 0, `${sideLabel} end rail gap at x=${gx.toFixed(2)} visually blocked at (${visHits[0]?.point.x.toFixed(2)},${visHits[0]?.point.z.toFixed(2)})`);
        assert(hasLOS(from, to), `${sideLabel} end rail gap at x=${gx.toFixed(2)} blocked LOS collider`);

        const topFrom = {x: gx, y: topBarY, z: from.z};
        const topTo = {x: gx, y: topBarY, z: to.z};
        const topVisHits = cast(topFrom, topTo);
        assert(topVisHits.length > 0 && Math.abs(topVisHits[0].point.z - endRailZ) <= 0.08, `${sideLabel} end top handrail missing visually at x=${gx.toFixed(2)}`);
        assert(!hasLOS(topFrom, topTo), `${sideLabel} end top handrail failed to block LOS at x=${gx.toFixed(2)}`);
      }
      const endPostXs = [-18.33, -17.457, -16.653, -15.78].map(x => -sign * x);
      for (const px of endPostXs) {
        const from = {x: px, y: railMidY, z: endRailZ - sign * 0.65};
        const to = {x: px, y: railMidY, z: endRailZ + sign * 0.65};
        const postHits = cast(from, to);
        assert(postHits.length > 0 && Math.abs(postHits[0].point.z - endRailZ) <= 0.08, `${sideLabel} end wooden post missing visually at x=${px.toFixed(2)}`);
        assert(!hasLOS(from, to), `${sideLabel} end wooden post failed to block LOS at x=${px.toFixed(2)}`);
      }

      // (C) Live downward shots through open gaps vs balusters & top handrail (consistency across visual/LOS/MP5/AK-47)
      const sideGapShooter = {x: -sign * -14.70, y: P.upperTop, z: -sign * 0.36, crouch: true};
      const sideGapTarget = {x: -sign * -17.14, y: 1.62, z: -sign * 0.36};
      const sideGapVis = cast({x: sideGapShooter.x, y: sideGapShooter.y + 1.07, z: sideGapShooter.z}, {x: sideGapTarget.x, y: sideGapTarget.y + 1.15, z: sideGapTarget.z});
      assert(sideGapVis.length === 0, `${sideLabel} downward sightline through side rail gap hit visual mesh`);
      assert(hasLOS({x: sideGapShooter.x, y: sideGapShooter.y + 1.07, z: sideGapShooter.z}, {x: sideGapTarget.x, y: sideGapTarget.y + 1.15, z: sideGapTarget.z}), `${sideLabel} downward LOS through side rail gap blocked`);
      const sideGapMp5 = fireLiveShotRail(sideGapShooter, sideGapTarget, 'mp5');
      assert(sideGapMp5.hp < 100 && sideGapMp5.hits.length === 1 && !sideGapMp5.wall, `${sideLabel} MP5 shot through side rail gap failed: ${JSON.stringify(sideGapMp5)}`);
      const sideGapAk = fireLiveShotRail(sideGapShooter, sideGapTarget, 'ak47');
      assert(sideGapAk.hp < 100 && sideGapAk.hits.length === 1 && !sideGapAk.wall, `${sideLabel} AK-47 shot through side rail gap should be unattenuated: ${JSON.stringify(sideGapAk)}`);

      const sidePostShooter = {x: -sign * -14.70, y: P.upperTop, z: -sign * 0.835, crouch: true};
      const sidePostTarget = {x: -sign * -17.14, y: 1.44, z: -sign * 0.835};
      const sidePostMp5 = fireLiveShotRail(sidePostShooter, sidePostTarget, 'mp5');
      assert(sidePostMp5.hp === 100 && sidePostMp5.hits.length === 0, `${sideLabel} MP5 shot into side baluster should be blocked: ${JSON.stringify(sidePostMp5)}`);
      const sidePostAk = fireLiveShotRail(sidePostShooter, sidePostTarget, 'ak47');
      assert(sidePostAk.hp < 100 && sidePostAk.hits.length === 1 && sidePostAk.wall && sidePostAk.hp > sideGapAk.hp, `${sideLabel} AK-47 shot into side baluster should wallbang with reduced damage: ${JSON.stringify(sidePostAk)} vs gap=${sideGapAk.hp}`);

      const topBarShooter = {x: -sign * -14.70, y: P.upperTop, z: -sign * -0.59};
      const topBarTarget = {x: -sign * -17.14, y: 2.16, z: -sign * -0.59, crouch: true};
      const topBarMp5 = fireLiveShotRail(topBarShooter, topBarTarget, 'mp5');
      assert(topBarMp5.hp === 100 && topBarMp5.hits.length === 0, `${sideLabel} MP5 shot into top handrail should be blocked: ${JSON.stringify(topBarMp5)}`);
      const topBarAk = fireLiveShotRail(topBarShooter, topBarTarget, 'ak47');
      assert(topBarAk.hp < 100 && topBarAk.hits.length === 1 && topBarAk.wall, `${sideLabel} AK-47 shot into top handrail should register wood wallbang: ${JSON.stringify(topBarAk)}`);

      const endGapShooter = {x: -sign * -17.055, y: P.upperTop, z: -sign * 4.80, crouch: true};
      const endGapTarget = {x: -sign * -17.055, y: 1.08, z: -sign * 1.62};
      const endGapVis = cast({x: endGapShooter.x, y: endGapShooter.y + 1.07, z: endGapShooter.z}, {x: endGapTarget.x, y: endGapTarget.y + 1.15, z: endGapTarget.z});
      assert(endGapVis.length === 0, `${sideLabel} downward sightline through end rail gap hit visual mesh`);
      const endGapMp5 = fireLiveShotRail(endGapShooter, endGapTarget, 'mp5');
      assert(endGapMp5.hp < 100 && endGapMp5.hits.length === 1 && !endGapMp5.wall, `${sideLabel} MP5 shot through end rail gap failed: ${JSON.stringify(endGapMp5)}`);

      const endPostShooter = {x: -sign * -17.457, y: P.upperTop, z: -sign * 4.80, crouch: true};
      const endPostTarget = {x: -sign * -17.457, y: 1.08, z: -sign * 1.62};
      const endPostMp5 = fireLiveShotRail(endPostShooter, endPostTarget, 'mp5');
      assert(endPostMp5.hp === 100 && endPostMp5.hits.length === 0, `${sideLabel} MP5 shot into end baluster should be blocked: ${JSON.stringify(endPostMp5)}`);

      // (C2) Exact Codex repro line & adjacent diagonal open-rail gaps (visual === LOS === MP5/AK-47 on both sides)
      // West: crouch eye (-15.39, 3.95, -2.90) -> stair point (-17.14, 1.26, 2.70); East: 180° symmetric
      const codexShooter = {x: -sign * -15.39, y: P.upperTop, z: -sign * -2.90, crouch: true};
      const codexTarget = {x: -sign * -17.14, y: 0.54, z: -sign * 2.70, crouch: true};
      const codexEye = {x: codexShooter.x, y: codexShooter.y + 1.07, z: codexShooter.z};
      const codexAim = {x: codexTarget.x, y: codexTarget.y + 0.72, z: codexTarget.z};
      const codexVis = cast(codexEye, codexAim);
      assert(codexVis.length === 0, `${sideLabel} exact Codex sightline hit visual mesh at (${codexVis[0]?.point.x.toFixed(2)},${codexVis[0]?.point.y.toFixed(2)},${codexVis[0]?.point.z.toFixed(2)})`);
      assert(hasLOS(codexEye, codexAim), `${sideLabel} exact Codex sightline blocked LOS collider`);
      const codexMp5 = fireLiveShotRail(codexShooter, codexTarget, 'mp5');
      assert(codexMp5.hp < 100 && codexMp5.hits.length === 1 && !codexMp5.wall, `${sideLabel} MP5 shot on exact Codex sightline failed: ${JSON.stringify(codexMp5)}`);
      const codexAk = fireLiveShotRail(codexShooter, codexTarget, 'ak47');
      assert(codexAk.hp < 100 && codexAk.hits.length === 1 && !codexAk.wall, `${sideLabel} AK-47 shot on exact Codex sightline failed: ${JSON.stringify(codexAk)}`);

      // Adjacent open-rail bays diagonal visual-vs-LOS parity sweep + live MP5 verification
      const allSideGapZs = [-1.58, -0.59, 0.36, 1.25, 2.32, 3.21].map(z => -sign * z);
      const stairProbeTargets = [
        {x: -sign * -17.14, y: 0.54, z: -sign * 2.70, crouch: true},
        {x: -sign * -17.14, y: 1.08, z: -sign * 1.62, crouch: false},
        {x: -sign * -17.14, y: 1.80, z: -sign * 0.18, crouch: false},
        {x: -sign * -17.14, y: 2.34, z: -sign * -0.90, crouch: false},
      ];
      for (const gz of allSideGapZs) {
        const probeEye = {x: -sign * -14.85, y: P.upperTop + 1.07, z: gz};
        for (const st of stairProbeTargets) {
          const probeAim = {x: st.x, y: st.y + (st.crouch ? 0.72 : 1.15), z: st.z};
          const visClear = cast(probeEye, probeAim).length === 0;
          const losClear = hasLOS(probeEye, probeAim);
          assert(visClear === losClear, `${sideLabel} visual/LOS mismatch from (${probeEye.x.toFixed(2)},${probeEye.y.toFixed(2)},${probeEye.z.toFixed(2)}) to (${probeAim.x.toFixed(2)},${probeAim.y.toFixed(2)},${probeAim.z.toFixed(2)}): visClear=${visClear}, losClear=${losClear}`);
        }
      }
      for (const [adjShooter, adjTarget, label] of [
        [{x: -sign * -14.85, y: P.upperTop, z: -sign * -1.80, crouch: true}, {x: -sign * -17.14, y: 2.16, z: -sign * -0.54, crouch: true}, 'bay-0'],
        [{x: -sign * -14.85, y: P.upperTop, z: -sign * -0.85, crouch: true}, {x: -sign * -17.14, y: 1.44, z: -sign * 0.18}, 'bay-1'],
      ]) {
        const adjEye = {x: adjShooter.x, y: adjShooter.y + 1.07, z: adjShooter.z};
        const adjAim = {x: adjTarget.x, y: adjTarget.y + (adjTarget.crouch ? 0.72 : 1.15), z: adjTarget.z};
        assert(cast(adjEye, adjAim).length === 0, `${sideLabel} adjacent gap ${label} hit visual mesh`);
        assert(hasLOS(adjEye, adjAim), `${sideLabel} adjacent gap ${label} blocked LOS`);
        const adjMp5 = fireLiveShotRail(adjShooter, adjTarget, 'mp5');
        assert(adjMp5.hp < 100 && adjMp5.hits.length === 1 && !adjMp5.wall, `${sideLabel} MP5 shot through adjacent gap ${label} failed: ${JSON.stringify(adjMp5)}`);
      }
    }

    // (D) Normal movement & player fall protection (standing sprint + crouching walk into open gaps, corridor walk, stair descent)
    {
      const {scene, camera, fx, view} = makeStubs();
      const match = createMatch({scene, camera, world: {...world, fx}, view, emit: () => {}});
      match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0});
      const p = match.state.player;
      for (const b of match.state.actors) Object.assign(b, {alive: false, respawn: 999});

      for (const sign of [-1, 1]) {
        const sideLabel = sign < 0 ? 'West' : 'East';
        const railX = sign < 0 ? -15.78 : 15.78;
        const endRailZ = sign < 0 ? 3.76 : -3.76;

        for (const crouch of [false, true]) {
          // Walk/sprint straight into side rail open gap center
          Object.assign(p, {x: railX - sign * 1.05, y: P.upperTop, z: -sign * 0.36, yaw: sign < 0 ? Math.PI / 2 : -Math.PI / 2, vx: 0, vz: 0, shield: 99, crouch});
          match.input('crouch', crouch);
          match.input('sprint', !crouch);
          match.input('forward', true);
          for (let t = 0; t < 90; t++) match.update(1 / 60);
          match.input('forward', false);
          match.input('sprint', false);
          match.input('crouch', false);
          assert(p.y >= P.upperTop - 0.01 && (sign < 0 ? p.x > railX + 0.30 : p.x < railX - 0.30), `${sideLabel} side rail failed fall protection (crouch=${crouch}): x=${p.x.toFixed(2)}, y=${p.y.toFixed(2)}`);

          // Walk/sprint straight into end rail open gap center
          Object.assign(p, {x: -sign * -17.055, y: P.upperTop, z: endRailZ - sign * 1.10, yaw: sign < 0 ? 0 : Math.PI, vx: 0, vz: 0, shield: 99, crouch});
          match.input('crouch', crouch);
          match.input('sprint', !crouch);
          match.input('forward', true);
          for (let t = 0; t < 90; t++) match.update(1 / 60);
          match.input('forward', false);
          match.input('sprint', false);
          match.input('crouch', false);
          assert(p.y >= P.upperTop - 0.01 && (sign < 0 ? p.z > endRailZ + 0.30 : p.z < endRailZ - 0.30), `${sideLabel} end rail failed fall protection (crouch=${crouch}): z=${p.z.toFixed(2)}, y=${p.y.toFixed(2)}`);
        }

        // Normal parallel walk alongside open wooden rail without snagging
        Object.assign(p, {x: railX - sign * 0.72, y: P.upperTop, z: -sign * -2.60, yaw: sign < 0 ? Math.PI : 0, vx: 0, vz: 0, shield: 99, crouch: false});
        match.input('forward', true);
        for (let t = 0; t < 80; t++) match.update(1 / 60);
        match.input('forward', false);
        assert(p.y >= P.upperTop - 0.01 && (sign < 0 ? p.z >= 0.8 : p.z <= -0.8), `${sideLabel} 2F parallel walk along open rail snagged or dropped: z=${p.z.toFixed(2)}, y=${p.y.toFixed(2)}`);

        // Normal stair descent 2F -> 1F through stairwell opening (W forward)
        Object.assign(p, {x: sign < 0 ? -17.14 : 17.14, y: P.upperTop, z: sign < 0 ? -3.0 : 3.0, yaw: sign < 0 ? Math.PI : 0, vx: 0, vz: 0, shield: 99, crouch: false});
        match.input('forward', true);
        match.input('sprint', true);
        for (let t = 0; t < 180; t++) {
          match.update(1 / 60);
          if (sign < 0 ? p.z >= 4.0 : p.z <= -4.0) break;
        }
        match.input('forward', false);
        match.input('sprint', false);
        for (let t = 0; t < 40 && p.y > 0.01; t++) match.update(1 / 60);
        assert(p.y < 0.05 && (sign < 0 ? p.z >= 3.8 : p.z <= -3.8), `${sideLabel} stair descent 2F -> 1F (W) failed: z=${p.z.toFixed(2)}, y=${p.y.toFixed(2)}`);

        // Backpedal stair climb 1F -> 2F (S back) & backpedal stair descent 2F -> 1F (S back)
        Object.assign(p, {x: sign < 0 ? -17.14 : 17.14, y: 0, z: sign < 0 ? 4.4 : -4.4, yaw: sign < 0 ? Math.PI : 0, vx: 0, vz: 0, shield: 99, crouch: false});
        match.input('back', true);
        for (let t = 0; t < 240; t++) {
          match.update(1 / 60);
          if (sign < 0 ? p.z <= -3.0 : p.z >= 3.0) break;
        }
        match.input('back', false);
        assert(p.y >= P.upperTop - 0.02 && (sign < 0 ? p.z <= -2.6 : p.z >= 2.6), `${sideLabel} stair climb 1F -> 2F (S) failed: z=${p.z.toFixed(2)}, y=${p.y.toFixed(2)}`);

        Object.assign(p, {x: sign < 0 ? -17.14 : 17.14, y: P.upperTop, z: sign < 0 ? -3.0 : 3.0, yaw: sign < 0 ? 0 : Math.PI, vx: 0, vz: 0, shield: 99, crouch: false});
        match.input('back', true);
        for (let t = 0; t < 240; t++) {
          match.update(1 / 60);
          if (sign < 0 ? p.z >= 4.0 : p.z <= -4.0) break;
        }
        match.input('back', false);
        for (let t = 0; t < 40 && p.y > 0.01; t++) match.update(1 / 60);
        assert(p.y < 0.05 && (sign < 0 ? p.z >= 3.8 : p.z <= -3.8), `${sideLabel} stair descent 2F -> 1F (S) failed: z=${p.z.toFixed(2)}, y=${p.y.toFixed(2)}`);
      }
      match.dispose();
    }

    // (E) Bot fall protection, open-gap target acquisition on 2F, & stair pathing 1F -> 2F on both houses
    for (const sign of [-1, 1]) {
      const sideLabel = sign < 0 ? 'West' : 'East';
      const {scene, camera, fx, view} = makeStubs();
      const match = createMatch({scene, camera, world: {...world, fx}, view, emit: () => {}});
      match.start({mode: 'tdm', size: 3, goal: 50, diff: 'normal', team: 0});
      const guardBot = match.state.actors.find(b => b.team === 0);
      const stairFoe = match.state.actors.find(b => b.team === 1);
      for (const b of match.state.actors) {
        if (b !== guardBot && b !== stairFoe) Object.assign(b, {alive: false, respawn: 999});
      }
      Object.assign(match.state.player, {alive: false, respawn: 999});
      Object.assign(guardBot, {
        x: -sign * -14.70, y: P.upperTop, z: -sign * 0.36,
        yaw: sign < 0 ? Math.PI / 2 : -Math.PI / 2,
        hp: 100, shield: 99, alive: true, crouch: true, think: 0, path: [],
      });
      Object.assign(stairFoe, {
        x: -sign * -17.14, y: 1.62, z: -sign * 0.36,
        hp: 100, shield: 99, alive: true, crouch: false, think: 99, path: [],
      });
      let spottedThroughGap = false;
      for (let t = 0; t < 120; t++) {
        Object.assign(stairFoe, {x: -sign * -17.14, y: 1.62, z: -sign * 0.36, shield: 99, alive: true, think: 99, path: []});
        guardBot.shield = 99;
        match.update(1 / 60);
        if (guardBot.enemy === stairFoe) spottedThroughGap = true;
        assert(guardBot.y >= P.upperTop - 0.01, `${sideLabel} 2F bot fell through open stairwell rail at tick ${t}: x=${guardBot.x.toFixed(2)}, y=${guardBot.y.toFixed(2)}, z=${guardBot.z.toFixed(2)}`);
      }
      assert(spottedThroughGap, `${sideLabel} 2F bot failed to acquire stairwell target through open wooden rail gap`);

      // Verify bot cleanly routes up & down house interior stairs (1F -> 2F -> 1F)
      Object.assign(stairFoe, {alive: false, respawn: 999});
      Object.assign(guardBot, {
        x: sign < 0 ? -17.14 : 17.14, y: 0, z: sign < 0 ? 4.4 : -4.4,
        yaw: sign < 0 ? 0 : Math.PI, role: 'rifler',
        hp: 100, shield: 99, alive: true, crouch: false, think: 0, path: [], enemy: null,
        lastHeard: null, lastSeen: null, ventUsed: true, ventDone: true,
        holdPos: {x: sign < 0 ? -11.2 : 11.2, y: P.upperTop, z: sign < 0 ? -3.2 : 3.2},
        holdUntil: 999,
      });
      let botReachedUpper = false;
      for (let t = 0; t < 60 * 10; t++) {
        guardBot.shield = 99;
        match.update(1 / 60);
        if (guardBot.y >= P.upperTop - 0.02 && (sign < 0 ? guardBot.x < -7.0 : guardBot.x > 7.0)) {
          botReachedUpper = true;
          break;
        }
      }
      assert(botReachedUpper, `${sideLabel} bot failed to climb interior stairs from 1F to 2F (ended at x=${guardBot.x.toFixed(2)}, y=${guardBot.y.toFixed(2)}, z=${guardBot.z.toFixed(2)})`);

      Object.assign(guardBot, {
        think: 0, path: [],
        holdPos: {x: sign < 0 ? -14.8 : 14.8, y: 0, z: sign < 0 ? 5.2 : -5.2},
        holdUntil: 999,
      });
      let botReturnedGround = false;
      for (let t = 0; t < 60 * 10; t++) {
        guardBot.shield = 99;
        match.update(1 / 60);
        if (guardBot.y < 0.05 && (sign < 0 ? guardBot.z >= 3.6 : guardBot.z <= -3.6)) {
          botReturnedGround = true;
          break;
        }
      }
      match.dispose();
      assert(botReturnedGround, `${sideLabel} bot failed to descend interior stairs from 2F to 1F (ended at x=${guardBot.x.toFixed(2)}, y=${guardBot.y.toFixed(2)}, z=${guardBot.z.toFixed(2)})`);
    }
  } finally {
    visWorld?.dispose();
    Math.random = originalRandom;
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
  console.log('[PASS] Open wooden stairwell rails verified: visual gaps, LOS/projectile consistency, and player/bot fall protection on both houses');
}

// 10. Visual-vs-Collider Parity for Spawn Gate Piers, Door/Window Frames, Sills, Shutters, Underpass Corners & Ramp Posts
{
  const blockedPairs = [
    // Spawn courtyard corner stone gate piers (both sides, outer protrusion x=±11.20)
    ['South-West spawn corner pier', {x: -11.20, y: 1.60, z: 13.5}, {x: -11.20, y: 1.60, z: 16.0}],
    ['South-East spawn corner pier', {x: 11.20, y: 1.60, z: 13.5}, {x: 11.20, y: 1.60, z: 16.0}],
    ['North-West spawn corner pier', {x: -11.20, y: 1.60, z: -13.5}, {x: -11.20, y: 1.60, z: -16.0}],
    ['North-East spawn corner pier', {x: 11.20, y: 1.60, z: -13.5}, {x: 11.20, y: 1.60, z: -16.0}],
    // Doorway timber jambs (1F near/far/inner & 2F partition/span window)
    ['West 1F near door left jamb', {x: -11.55, y: 1.60, z: 5.2}, {x: -11.55, y: 1.60, z: 6.8}],
    ['West 1F inner door jamb', {x: -6.4, y: 1.60, z: 1.15}, {x: -8.0, y: 1.60, z: 1.15}],
    ['East 1F near door right jamb', {x: 11.55, y: 1.60, z: -5.2}, {x: 11.55, y: 1.60, z: -6.8}],
    ['West 2F partition door jamb', {x: -14.15, y: P.upperTop + 1.50, z: 1.1}, {x: -14.15, y: P.upperTop + 1.50, z: 2.5}],
    ['West 2F open window shutter', {x: -6.4, y: P.upperTop + 1.50, z: 1.44}, {x: -7.6, y: P.upperTop + 1.50, z: 1.44}],
    ['East 2F open window shutter', {x: 6.4, y: P.upperTop + 1.50, z: -1.44}, {x: 7.6, y: P.upperTop + 1.50, z: -1.44}],
    // 2F window stone sill blocks crouch eye height (upperTop + 1.07)
    ['West 2F South window stone sill (crouch height)', {x: -9.6, y: P.upperTop + 1.06, z: 5.3}, {x: -9.6, y: P.upperTop + 1.06, z: 6.7}],
    ['East 2F North window stone sill (crouch height)', {x: 9.6, y: P.upperTop + 1.06, z: -5.3}, {x: 9.6, y: P.upperTop + 1.06, z: -6.7}],
    // Sealed underpass corner wall joints (x=±6.90, z=±1.98)
    ['South-East underpass wall corner joint', {x: 6.90, y: 1.50, z: 1.2}, {x: 6.90, y: 1.50, z: 2.8}],
    ['North-West underpass wall corner joint', {x: -6.90, y: 1.50, z: -1.2}, {x: -6.90, y: 1.50, z: -2.8}],
    // Courtyard ramp support posts & dumpster lids
    ['South ramp wooden support post', {x: 3.58, y: 1.20, z: 2.2}, {x: 3.58, y: 1.20, z: 3.5}],
    ['North ramp wooden support post', {x: -3.58, y: 1.20, z: -2.2}, {x: -3.58, y: 1.20, z: -3.5}],
    ['South dumpster lid top edge', {x: 0.45, y: 1.28, z: 2.0}, {x: 0.45, y: 1.28, z: 3.6}],
  ];
  for (const [label, a, b] of blockedPairs) {
    assert(!hasLOS(a, b), `Thunder Villa parity failure: ${label} must block LOS!`);
  }
  // Open air underneath courtyard ramps must NOT have invisible walls
  assert(hasLOS({x: 3.0, y: 0.90, z: 4.5}, {x: 5.8, y: 0.90, z: 4.5}), 'Open air beneath South courtyard ramp must allow LOS!');
  assert(hasLOS({x: -3.0, y: 0.90, z: -4.5}, {x: -5.8, y: 0.90, z: -4.5}), 'Open air beneath North courtyard ramp must allow LOS!');
  console.log(`[PASS] Thunder Villa solid-parity audit: ${blockedPairs.length}/${blockedPairs.length} piers, frames, sills, shutters, corners & posts block LOS; open air under ramps clear`);
}

console.log('\nALL THUNDER VILLA AUDITS PASSED!');
