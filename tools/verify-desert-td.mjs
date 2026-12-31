import * as T from '../three.module.js';
import {buildDesertTdWorld, DESERT_TD_PARAMS} from '../desert-td-world.js';
import {buildWorld} from '../world.js';
import {createMatch} from '../match.js';

const PLAYER_RADIUS = 0.32;
const PLAYER_HEIGHT = 1.74;
const STEP_DT = 1 / 60;

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function isFiniteNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function inBounds(x, z, bounds, margin = 0) {
  return (
    x >= bounds.minX + margin &&
    x <= bounds.maxX - margin &&
    z >= bounds.minZ + margin &&
    z <= bounds.maxZ - margin
  );
}

function footprint(x, z, s, r = PLAYER_RADIUS) {
  const yaw = s.yaw || 0;
  const c = Math.cos(yaw);
  const n = Math.sin(yaw);
  const dx = x - s.x;
  const dz = z - s.z;
  const ex = Math.max(0, Math.abs(dx * c - dz * n) - s.w / 2);
  const ez = Math.max(0, Math.abs(dx * n + dz * c) - s.d / 2);
  return ex * ex + ez * ez < r * r;
}

function overlapsSolid(x, z, y, s, r = PLAYER_RADIUS, includeWalkSurface = true) {
  if (!includeWalkSurface && s.walkSurface) return false;
  return s.bottom < y + PLAYER_HEIGHT && s.top > y + 0.001 && footprint(x, z, s, r);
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
  const camera = new T.PerspectiveCamera(78, 1, 0.05, 160);
  const fx = new Proxy({reset() {}}, {get: (t, k) => (k in t ? t[k] : () => {})});
  const view = new Proxy({}, {get: () => () => {}});
  return {scene, camera, fx, view};
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const world = buildDesertTdWorld();
const P = DESERT_TD_PARAMS;
const hasLOS = makeRayChecker(world);

// =========================================================================
// 1. Headless Interface, Bounds, Solids, Spawns (>=8 each), Vents & AI
// =========================================================================
{
  assert(world.id === 'desert-td', `Expected id 'desert-td', got '${world.id}'`);
  const {bounds} = world;
  for (const k of ['minX', 'maxX', 'minZ', 'maxZ']) {
    assert(isFiniteNum(bounds[k]), `bounds.${k} must be finite`);
  }
  assert(bounds.minX < bounds.maxX && bounds.minZ < bounds.maxZ, 'Invalid bounds ordering');

  assert(Array.isArray(world.solids) && world.solids.length > 0, 'solids must be non-empty');
  world.solids.forEach((s, i) => {
    for (const k of ['x', 'z', 'w', 'd', 'bottom', 'top']) {
      assert(isFiniteNum(s[k]), `solids[${i}].${k} non-finite`);
    }
    assert(s.w > 0 && s.d > 0 && s.bottom < s.top, `solids[${i}] invalid dimensions`);
  });

  assert(Array.isArray(world.spawns) && world.spawns.length === 2, 'spawns must have 2 teams');
  for (let team = 0; team < 2; team++) {
    const list = world.spawns[team];
    assert(list.length >= 8, `team ${team} spawns must be >= 8, got ${list.length}`);
    for (let i = 0; i < list.length; i++) {
      const sp = list[i];
      const y = sp.y ?? 0;
      assert(isFiniteNum(sp.x) && isFiniteNum(sp.z) && isFiniteNum(y), `spawns[${team}][${i}] non-finite`);
      assert(inBounds(sp.x, sp.z, bounds, PLAYER_RADIUS), `spawns[${team}][${i}] out of bounds`);
      const hit = world.solids.find(s => overlapsSolid(sp.x, sp.z, y, s, PLAYER_RADIUS, true));
      assert(!hit, `spawns[${team}][${i}] (${sp.x},${sp.z},y=${y}) collides with solid (${hit?.x},${hit?.z},${hit?.bottom}..${hit?.top})`);
      for (let j = i + 1; j < list.length; j++) {
        const d = Math.hypot(sp.x - list[j].x, sp.z - list[j].z);
        assert(d >= 1.5, `spawns[${team}] ${i} and ${j} overlap too closely: ${d.toFixed(2)}m`);
      }
    }
  }

  assert(Array.isArray(world.ffaSpawns) && world.ffaSpawns.length >= 12, 'ffaSpawns must have >= 12 points');
  world.ffaSpawns.forEach((sp, i) => {
    const y = sp.y ?? 0;
    assert(isFiniteNum(sp.x) && isFiniteNum(sp.z) && isFiniteNum(y), `ffaSpawns[${i}] non-finite`);
    assert(inBounds(sp.x, sp.z, bounds, PLAYER_RADIUS), `ffaSpawns[${i}] out of bounds`);
    const hit = world.solids.find(s => overlapsSolid(sp.x, sp.z, y, s, PLAYER_RADIUS, true));
    assert(!hit, `ffaSpawns[${i}] (${sp.x},${sp.z},y=${y}) collides with solid (${hit?.x},${hit?.z},${hit?.bottom}..${hit?.top})`);
  });

  assert(Array.isArray(world.vents) && world.vents.length === 2, 'vents must have 2 real physical secret-corridor entries');
  assert(world.vents[0].entry.z < 0 && world.vents[1].entry.z > 0, 'vents polarity must match vents[0]=team1(-Z), vents[1]=team0(+Z)');
  world.vents.forEach((v, i) => {
    for (const end of ['entry', 'exit']) {
      const pt = v[end];
      assert(inBounds(pt.x, pt.z, bounds, PLAYER_RADIUS), `vents[${i}].${end} out of bounds`);
      const hit = world.solids.find(s => overlapsSolid(pt.x, pt.z, pt.y ?? 0, s, 0.05, false));
      assert(!hit, `vents[${i}].${end} embedded in solid`);
    }
  });

  const {ai} = world;
  assert(Array.isArray(ai.lanes) && ai.lanes.length === 3, 'ai.lanes must have 3 X coordinates');
  ai.lanes.forEach((lx, i) => assert(isFiniteNum(lx) && lx >= bounds.minX && lx <= bounds.maxX, `ai.lanes[${i}] invalid`));
  assert(Array.isArray(ai.snipers) && ai.snipers.length === 2, 'ai.snipers must have 2 teams');
  for (let t = 0; t < 2; t++) {
    assert(ai.snipers[t].length >= 2, `ai.snipers[${t}] must have >= 2 holds`);
    ai.snipers[t].forEach((pt, i) => {
      const y = pt.y ?? 0;
      assert(inBounds(pt.x, pt.z, bounds, PLAYER_RADIUS), `ai.snipers[${t}][${i}] out of bounds`);
      const hit = world.solids.find(s => overlapsSolid(pt.x, pt.z, y, s, PLAYER_RADIUS, true));
      assert(!hit, `ai.snipers[${t}][${i}] (${pt.x},${pt.z},y=${y}) collides with solid (${hit?.x},${hit?.z},${hit?.bottom}..${hit?.top})`);
    });
  }
  assert(Array.isArray(ai.spawnZoneZ) && ai.spawnZoneZ.length === 2, 'ai.spawnZoneZ must have 2 values');
  for (const pt of ai.upperAnchors || []) {
    assert(inBounds(pt.x, pt.z, bounds, PLAYER_RADIUS), `ai.upperAnchor (${pt.x},${pt.z}) out of bounds`);
    const hit = world.solids.find(s => overlapsSolid(pt.x, pt.z, pt.y ?? 0, s, PLAYER_RADIUS, true));
    assert(!hit, `ai.upperAnchor (${pt.x},${pt.z},y=${pt.y}) collides with solid (${hit?.x},${hit?.z},${hit?.bottom}..${hit?.top})`);
  }
  console.log(`[PASS] Interface & geometry contract (solids=${world.solids.length}, spawns=[${world.spawns[0].length},${world.spawns[1].length}], ffaSpawns=${world.ffaSpawns.length}, vents=${world.vents.length})`);
}

// =========================================================================
// 2. Spawn Sightline Safety & Key Tactical Sightlines Audit
// =========================================================================
{
  const threats = [
    {name: 'main-center', x: -12.2, y: 1.60, z: 0},
    {name: 'main-north', x: -12.2, y: 1.60, z: -13.0},
    {name: 'main-south', x: -12.2, y: 1.60, z: 13.0},
    {name: 'side-bridge-mid', x: -16.0, y: P.upperTop + 1.60, z: 1.6},
    {name: 'side-bridge-n', x: -16.0, y: P.upperTop + 1.60, z: -6.8},
    {name: 'side-bridge-s', x: -16.0, y: P.upperTop + 1.60, z: 6.8},
    {name: 'mid-hall-center', x: -1.4, y: P.upperTop + 1.60, z: 0},
    {name: 'mid-hall-n', x: -1.4, y: P.upperTop + 1.60, z: -9.5},
    {name: 'mid-hall-s', x: -1.4, y: P.upperTop + 1.60, z: 9.5},
    {name: 'sub-center', x: 8.2, y: 1.60, z: 0},
    {name: 'sub-north', x: 8.2, y: 1.60, z: -12.0},
    {name: 'sub-south', x: 8.2, y: 1.60, z: 12.0},
    {name: 'mid-bridge', x: 7.8, y: P.upperTop + 1.60, z: 0},
    {name: 'secret-center', x: 13.8, y: P.upperTop + 1.60, z: 0},
  ];
  let leaks = 0;
  for (let team = 0; team < 2; team++) {
    world.spawns[team].forEach((sp, i) => {
      const eye = {x: sp.x, y: (sp.y ?? 0) + 1.60, z: sp.z};
      for (const t of threats) {
        if (hasLOS(t, eye)) {
          console.error(`[SPAWN LEAK] team=${team} spawn[${i}] (${sp.x},${sp.z}) visible from ${t.name}`);
          leaks++;
        }
      }
      for (const opp of world.spawns[1 - team]) {
        if (hasLOS({x: opp.x, y: (opp.y ?? 0) + 1.60, z: opp.z}, eye)) {
          console.error(`[SPAWN-TO-SPAWN LEAK] team=${team} spawn[${i}] sees opposing spawn`);
          leaks++;
        }
      }
    });
  }
  assert(leaks === 0, `Found ${leaks} spawn sightline leaks!`);

  // Key tactical sightlines
  assert(hasLOS({x: -16.0, y: P.upperTop + 1.60, z: 5.5}, {x: -16.0, y: P.upperTop + 1.60, z: -5.5}), '边桥 must have clear N-S sightline');
  assert(hasLOS({x: -6.0, y: P.upperTop + 1.60, z: 0.0}, {x: -16.0, y: P.upperTop + 1.60, z: 0.0}), '中房西窗 must contest 边桥');
  assert(hasLOS({x: -6.0, y: P.upperTop + 1.60, z: 0.0}, {x: -12.2, y: 1.50, z: 0.0}), '中房西窗 must overlook 主道');
  assert(hasLOS({x: -5.6, y: P.upperTop + 1.60, z: 0.0}, {x: 13.5, y: P.upperTop + 1.60, z: 0.0}), '中房 -> 中央大厅 -> 中桥 -> 密道中 axis must be open');
  assert(hasLOS({x: 7.5, y: 1.60, z: 12.0}, {x: 7.5, y: 1.60, z: -12.0}), '副道 underpass must have clean N-S sightline beneath 1桥/中桥/2桥');
  assert(!hasLOS({x: 7.8, y: P.upperTop + 1.60, z: 0.0}, {x: 7.8, y: 1.40, z: 0.0}), '中桥 slab must block vertical shooting into 副道');
  console.log('[PASS] Spawn safety (0/16 leaks) & key tactical sightlines (边桥/主道/中房西窗/中桥/副道下穿) verified');
}

// =========================================================================
// 3. Player Physical Traversal (NO Jump!) Across All 10 Stairs, Bridges & Lanes
// =========================================================================
{
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit: () => {}});
  match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0});
  const p = match.state.player;
  for (const b of match.state.actors) Object.assign(b, {alive: false, respawn: 999});

  function walkStraight(label, start, yaw, ticksLimit, checkDone) {
    Object.assign(p, {x: start.x, y: start.y ?? 0, z: start.z, yaw, vx: 0, vz: 0, crouch: false, shield: 99});
    match.input('forward', true);
    let maxY = p.y, minY = p.y;
    let ok = false;
    for (let t = 0; t < ticksLimit; t++) {
      match.update(STEP_DT);
      maxY = Math.max(maxY, p.y);
      minY = Math.min(minY, p.y);
      if (checkDone(p, maxY, minY)) { ok = true; break; }
    }
    match.input('forward', false);
    assert(ok, `Traversal '${label}' failed! end=(${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}), maxY=${maxY.toFixed(2)}, minY=${minY.toFixed(2)}`);
  }

  // All 10 staircases + bridges + underpass + end-to-end 密道
  walkStraight('South 边桥梯 -> 边桥 -> North 边桥梯', {x: -16.0, y: 0, z: 14.0}, 0, 440, (u, maxY) => maxY >= P.upperTop - 0.02 && u.z <= -13.6 && u.y <= 0.05);
  walkStraight('North 边桥梯 -> 边桥', {x: -16.0, y: 0, z: -14.0}, Math.PI, 200, (u, maxY) => maxY >= P.upperTop - 0.02 && u.z >= -6.5);
  walkStraight('South 主梯 (主道 -> 中房)', {x: -8.3, y: 0, z: 11.0}, 0, 200, (u, maxY) => maxY >= P.upperTop - 0.02 && u.z <= 4.4);
  walkStraight('North 主梯 (主道 -> 中房)', {x: -8.3, y: 0, z: -11.0}, Math.PI, 200, (u, maxY) => maxY >= P.upperTop - 0.02 && u.z >= -4.4);
  walkStraight('South 横梯 -> 中房中央大厅 -> North 横梯', {x: -1.4, y: 0, z: 16.4}, 0, 520, (u, maxY) => maxY >= P.upperTop - 0.02 && u.z <= -16.0 && u.y <= 0.05);
  walkStraight('North 横梯 -> 中房', {x: -1.4, y: 0, z: -16.4}, Math.PI, 200, (u, maxY) => maxY >= P.upperTop - 0.02 && u.z >= -9.0);
  walkStraight('South 副梯 (副道 -> 中房)', {x: 5.4, y: 0, z: 11.0}, 0, 200, (u, maxY) => maxY >= P.upperTop - 0.02 && u.z <= 4.4);
  walkStraight('North 副梯 (副道 -> 中房)', {x: 5.4, y: 0, z: -11.0}, Math.PI, 200, (u, maxY) => maxY >= P.upperTop - 0.02 && u.z >= -4.4);
  walkStraight('South 密道梯 -> 密道全长 -> North 密道梯', {x: 12.5, y: 0, z: 15.8}, 0, 520, (u, maxY) => maxY >= P.upperTop - 0.02 && u.z <= -15.6 && u.y <= 0.05);
  walkStraight('North 密道梯 -> 密道', {x: 12.5, y: 0, z: -15.8}, Math.PI, 200, (u, maxY) => maxY >= P.upperTop - 0.02 && u.z >= -8.8);
  walkStraight('中房西廊 -> 中央大厅 -> 中桥 -> 密道中', {x: -5.8, y: P.upperTop, z: 0.0}, -Math.PI / 2, 320, (u, _maxY, minY) => u.x >= 13.5 && minY >= P.upperTop - 0.04);
  walkStraight('1桥 (North 中房 -> 密道)', {x: 3.0, y: P.upperTop, z: -4.4}, -Math.PI / 2, 220, (u, _maxY, minY) => u.x >= 13.2 && minY >= P.upperTop - 0.04);
  walkStraight('2桥 (South 中房 -> 密道)', {x: 3.0, y: P.upperTop, z: 4.4}, -Math.PI / 2, 220, (u, _maxY, minY) => u.x >= 13.2 && minY >= P.upperTop - 0.04);
  walkStraight('主道地面南北畅通', {x: -11.1, y: 0, z: 14.5}, 0, 420, (u, maxY) => u.z <= -14.0 && maxY < 0.05);
  walkStraight('副道地面下穿三座桥 (2桥/中桥/1桥)', {x: 7.5, y: 0, z: 14.5}, 0, 420, (u, maxY) => u.z <= -14.0 && maxY < 0.05);

  // Under-bridge ceiling jump clamp
  for (const [label, x, z] of [['中桥下', 7.8, 0.0], ['1桥下', 8.4, -4.6], ['2桥下', 8.4, 4.6]]) {
    Object.assign(p, {x, y: 0, z, vx: 0, vz: 0, crouch: false, shield: 99});
    match.input('jump', true);
    let maxHeadY = PLAYER_HEIGHT;
    for (let t = 0; t < 60; t++) {
      match.update(STEP_DT);
      maxHeadY = Math.max(maxHeadY, p.y + PLAYER_HEIGHT);
    }
    match.input('jump', false);
    assert(maxHeadY <= P.upperBot + 0.02 && p.y === 0, `${label} jump clipped bridge ceiling! maxHeadY=${maxHeadY.toFixed(2)}, ceiling=${P.upperBot}`);
  }

  // All 16 spawn exit headings
  for (const team of [0, 1]) {
    for (const sp of world.spawns[team]) {
      Object.assign(p, {x: sp.x, y: sp.y ?? 0, z: sp.z, yaw: sp.yaw, vx: 0, vz: 0, shield: 99});
      match.input('forward', true);
      for (let t = 0; t < 160; t++) match.update(STEP_DT);
      match.input('forward', false);
      assert(p.x <= -14.2 || p.x >= 0.6, `Team ${team} spawn (${sp.x},${sp.z}) failed to clear spawn shield exit, stopped at x=${p.x.toFixed(2)}`);
    }
  }

  match.dispose();
  console.log('[PASS] Physical traversal: all 10 stairs (no jump), 边桥, 主道, 中房+天井, 中桥/1桥/2桥, 副道 underpass + ceiling clamp, 密道 end-to-end, & 16 spawn exits verified');
}

// =========================================================================
// 4. Bidirectional Vertical Projectile Opacity + Wood Crate Wallbang
// =========================================================================
{
  const origRand = Math.random;
  Math.random = () => 0.5;
  function fireLiveShot(shooterPos, targetPos, weapon = 'ak47') {
    const {scene, camera, fx, view} = makeStubs();
    const hits = [];
    const match = createMatch({
      scene, camera, world: {...world, fx}, view,
      emit: (type, data) => { if (type === 'hit') hits.push(data); },
    });
    match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0, primary: weapon});
    const p = match.state.player;
    const enemy = match.state.actors.find(b => b.team !== p.team);
    for (const b of match.state.actors) if (b !== enemy) Object.assign(b, {alive: false, respawn: 999});
    const sc = Boolean(shooterPos.crouch), tc = Boolean(targetPos.crouch);
    Object.assign(p, {x: shooterPos.x, y: shooterPos.y, z: shooterPos.z, shield: 0, crouch: sc});
    Object.assign(enemy, {x: targetPos.x, y: targetPos.y, z: targetPos.z, hp: 100, armor: 100, shield: 0, crouch: tc, alive: true});
    if (sc) match.input('crouch', true);
    const eyeY = shooterPos.y + (sc ? 1.07 : 1.60);
    const aimY = targetPos.y + (tc ? 0.72 : 1.15);
    const dx = targetPos.x - shooterPos.x, dy = aimY - eyeY, dz = targetPos.z - shooterPos.z;
    p.yaw = Math.atan2(-dx, -dz);
    const targetPitch = Math.atan2(dy, Math.hypot(dx, dz));
    match.look(0, -targetPitch / 0.00205);
    for (let t = 0; t < 12; t++) match.update(STEP_DT);
    Object.assign(p, {x: shooterPos.x, y: shooterPos.y, z: shooterPos.z, shield: 0, crouch: sc});
    Object.assign(enemy, {x: targetPos.x, y: targetPos.y, z: targetPos.z, hp: 100, armor: 100, shield: 0, crouch: tc, alive: true});
    match.input('fire', true);
    match.update(STEP_DT);
    match.input('fire', false);
    const res = {hp: enemy.hp, hits, wall: Boolean(hits[0]?.wall)};
    match.dispose();
    return res;
  }
  try {
    for (const [label, up, dn] of [
      ['中桥 <-> 副道', {x: 7.8, y: P.upperTop, z: 0.0}, {x: 7.8, y: 0, z: 0.1}],
      ['1桥 <-> 副道', {x: 8.6, y: P.upperTop, z: -4.6}, {x: 8.6, y: 0, z: -4.5}],
      ['2桥 <-> 副道', {x: 8.6, y: P.upperTop, z: 4.6}, {x: 8.6, y: 0, z: 4.5}],
    ]) {
      const d = fireLiveShot(up, dn);
      assert(d.hp === 100 && d.hits.length === 0, `${label} downward leaked projectile`);
      const u = fireLiveShot(dn, up);
      assert(u.hp === 100 && u.hits.length === 0, `${label} upward leaked projectile`);
    }
    const wb = fireLiveShot({x: -12.25, y: 0, z: 2.6, crouch: true}, {x: -12.25, y: 0, z: -2.6, crouch: true}, 'ak47');
    assert(wb.hp < 100 && wb.hits.length === 1 && wb.wall, `主道 wood crate must remain wallbangable, got ${JSON.stringify(wb)}`);
  } finally {
    Math.random = origRand;
  }
  console.log('[PASS] Vertical stone deck projectile opacity & penetrable wood crate wallbang verified');
}

// =========================================================================
// 5. AI Flanker Real Physical Secret-Corridor (vents) Continuous Traversal
// =========================================================================
{
  for (const team of [0, 1]) {
    const {scene, camera, fx, view} = makeStubs();
    const match = createMatch({scene, camera, world: {...world, fx}, view, emit: () => {}});
    match.start({mode: 'tdm', size: 4, goal: 50, diff: 'normal', team: 1 - team});
    const flanker = match.state.actors.find(b => b.team === team && b.role === 'flanker');
    assert(flanker, `Missing flanker bot for team ${team}`);
    for (const b of match.state.actors) if (b !== flanker) Object.assign(b, {alive: false, respawn: 999});
    Object.assign(match.state.player, {alive: false, respawn: 999});

    let triggeredOnOwnHalf = false;
    let completed = false;
    let minY = 99, maxY = 0, maxTickDy = 0, prevY = flanker.y;
    for (let t = 0; t < 60 * 30; t++) {
      match.update(STEP_DT);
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
    assert(triggeredOnOwnHalf, `Team ${team} flanker did not trigger own-side 密道 entry`);
    assert(completed, `Team ${team} flanker did not complete full 密道 flank traversal`);
    assert(minY < 0.2 && maxY >= P.upperTop - 0.05 && maxTickDy <= 0.35, `Team ${team} flanker continuous 密道 climb failed: minY=${minY.toFixed(2)}, maxY=${maxY.toFixed(2)}, maxTickDy=${maxTickDy.toFixed(2)}`);
  }
  console.log('[PASS] Both teams AI flanker complete physical 密道 (vents) continuous ground->2F->ground traversal');
}

// =========================================================================
// 6. Three.js 3D Scene Build, Skylight Openness, setTime/setQuality/update/dispose
// =========================================================================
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
    visWorld = buildDesertTdWorld(visScene);
    assert(typeof visWorld.setTime === 'function' && typeof visWorld.setQuality === 'function' && typeof visWorld.update === 'function' && typeof visWorld.dispose === 'function', 'Missing 3D lifecycle methods');
    assert(visWorld.menuCamera && Array.isArray(visWorld.menuCamera.pos) && Array.isArray(visWorld.menuCamera.lookAt), 'Missing menuCamera');
    visWorld.setTime('day');
    visWorld.setTime('dusk');
    visWorld.setTime('day');
    visWorld.setQuality('low');
    visWorld.setQuality('medium');
    visWorld.setQuality('high');
    visWorld.update(1.0, 0.016);

    visScene.updateMatrixWorld(true);
    const meshes = [];
    visScene.traverse(o => { if (o.isMesh && o.geometry.type !== 'SphereGeometry') meshes.push(o); });
    const rc = new T.Raycaster(new T.Vector3(-1.4, P.upperTop + 0.5, 0), new T.Vector3(0, 1, 0), 0.01, 20);
    const skyHits = rc.intersectObjects(meshes, false);
    assert(skyHits.length === 0, `Central skylight 天井 is blocked overhead at y=${skyHits[0]?.point.y.toFixed(2)}`);

    // Repeat 5 build/dispose cycles to ensure zero leaked scene objects
    visWorld.dispose();
    assert(visScene.children.length === 0, `dispose() left ${visScene.children.length} orphaned scene children`);
    for (let k = 0; k < 4; k++) {
      const w = buildDesertTdWorld(visScene);
      w.update(k * 0.5, 0.016);
      w.dispose();
      assert(visScene.children.length === 0, `Cycle ${k + 2}: dispose() left ${visScene.children.length} children`);
    }
    console.log('[PASS] Three.js 3D scene build, skylight 天井 openness, setTime/setQuality/update & 5-cycle clean dispose() verified');
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
}

// =========================================================================
// 7. Multi-Scale, Multi-Seed TDM Simulations:
//    (A) 30-kill suite: 3v3, 4v4, 6v6, 8v8 × 3 seeds each (12 matches, both teams)
//    (B) Real default 50-kill TDM rules: 6v6 & 8v8 + restart verification
//    (C) Transport Ship 6v6 baseline (same 3 seeds, goal=30)
// =========================================================================
function runTdmSim(targetWorld, size, seed, teamChoice = 0, goal = 30, maxSec = 300) {
  const origRand = Math.random;
  Math.random = seededRandom(seed);
  const {scene, camera, fx, view} = makeStubs();
  let firstContactSec = null;
  let quickDeaths2s = 0;
  let totalRespawnDeaths = 0;
  const respawnAt = new Map();

  const match = createMatch({
    scene, camera, world: {...targetWorld, fx}, view,
    emit: (type, data) => {
      if (type === 'feed') {
        if (firstContactSec === null) firstContactSec = ticks * STEP_DT;
        const all = [match.state.player, ...match.state.actors];
        const victim = all.find(u => u.name === data.victim);
        if (victim && respawnAt.has(victim.id)) {
          totalRespawnDeaths++;
          if (ticks * STEP_DT - respawnAt.get(victim.id) <= 2.0) quickDeaths2s++;
        }
      }
    },
  });

  match.start({mode: 'tdm', size, goal, diff: 'normal', team: teamChoice});
  assert(match.state.target === goal, `Expected goal=${goal}, got ${match.state.target}`);
  const allUnits = [match.state.player, ...match.state.actors];
  assert(allUnits.length === size * 2, `Expected ${size * 2} units, got ${allUnits.length}`);

  const zoneTicks = {main: 0, bridge: 0, mid: 0, sub: 0, secret: 0};
  const botMinY = new Map();
  const climbed = new Set();
  const prevAlive = new Map(allUnits.map(u => [u.id, u.alive]));

  let ticks = 0;
  const maxTicks = maxSec * 60;
  try {
    while (match.state.phase === 'playing' && ticks < maxTicks) {
      match.update(STEP_DT);
      ticks++;
      for (const u of allUnits) {
        assert(isFiniteNum(u.x) && isFiniteNum(u.y) && isFiniteNum(u.z) && isFiniteNum(u.yaw), `Non-finite unit state at tick ${ticks}`);
        assert(inBounds(u.x, u.z, targetWorld.bounds, 0.2), `Unit out of bounds at (${u.x.toFixed(2)},${u.z.toFixed(2)})`);
        const wasAlive = prevAlive.get(u.id);
        if (!wasAlive && u.alive) respawnAt.set(u.id, ticks * STEP_DT);
        prevAlive.set(u.id, u.alive);
      }
      for (const b of match.state.actors) {
        if (!b.alive) continue;
        botMinY.set(b.id, Math.min(botMinY.get(b.id) ?? 99, b.y));
        if (b.y >= 2.2 && (botMinY.get(b.id) ?? 99) < 0.2) climbed.add(b.id);
        if (Math.abs(b.z) < 16.0) {
          if (b.x <= -15.0 && b.y >= 2.0) zoneTicks.bridge++;
          else if (b.x <= -9.0) zoneTicks.main++;
          else if (b.x <= 4.6) zoneTicks.mid++;
          else if (b.x <= 11.2) zoneTicks.sub++;
          else zoneTicks.secret++;
        }
      }
    }
    const [s0, s1] = match.state.score;
    assert(match.state.phase === 'ended', `${targetWorld.id} ${size}v${size} goal=${goal} seed=${seed} did not end within ${maxSec}s (score=${s0}-${s1})`);
    assert(s0 > 0 && s1 > 0, `${targetWorld.id} ${size}v${size} goal=${goal} seed=${seed} one team scored 0 (${s0}-${s1})`);
    // Verify clean restart after match end
    match.start({mode: 'tdm', size, goal, diff: 'normal', team: 1 - teamChoice});
    assert(match.state.phase === 'playing' && match.state.score[0] === 0 && match.state.score[1] === 0, `${targetWorld.id} ${size}v${size} restart failed`);
    return {
      score: [s0, s1],
      simSec: +(ticks * STEP_DT).toFixed(1),
      firstContactSec: firstContactSec !== null ? +firstContactSec.toFixed(2) : null,
      quickDeaths2s,
      totalRespawnDeaths,
      climbedCount: climbed.size,
      zoneTicks,
    };
  } finally {
    match.dispose();
    Math.random = origRand;
  }
}

const seeds = [101, 202, 303];
console.log('\n--- (A) 30-Kill Multi-Scale TDM Audit (3v3 / 4v4 / 6v6 / 8v8 × 3 seeds) ---');
for (const size of [3, 4, 6, 8]) {
  const results = seeds.map((s, i) => runTdmSim(world, size, s + size * 17, i % 2, 30, 300));
  const agg = {main: 0, bridge: 0, mid: 0, sub: 0, secret: 0};
  for (const r of results) for (const k of Object.keys(agg)) agg[k] += r.zoneTicks[k];
  const tot = Math.max(1, Object.values(agg).reduce((a, b) => a + b, 0));
  const pct = k => (agg[k] * 100 / tot).toFixed(1) + '%';
  const avgFirst = (results.reduce((a, r) => a + (r.firstContactSec || 0), 0) / results.length).toFixed(2);
  const qDeaths = results.reduce((a, r) => a + r.quickDeaths2s, 0);
  const rDeaths = results.reduce((a, r) => a + r.totalRespawnDeaths, 0);
  const minClimb = Math.min(...results.map(r => r.climbedCount));

  assert(agg.main > 0 && agg.mid > 0 && agg.sub > 0 && agg.secret > 0, `${size}v${size}: All lanes must be active! ${JSON.stringify(agg)}`);
  assert(minClimb >= 1, `${size}v${size}: Bots must climb to upper floors in every seed`);
  console.log(
    `[PASS] desert-td ${size}v${size} goal=30 (3 seeds): scores=${results.map(r => r.score.join('-')).join(', ')} | ` +
    `simSec=${results.map(r => r.simSec + 's').join(', ')} | firstContact=${avgFirst}s | <=2sDeath=${qDeaths}/${rDeaths} | minClimbers=${minClimb} | ` +
    `zones: 主道=${pct('main')} 边桥=${pct('bridge')} 中房=${pct('mid')} 副道=${pct('sub')} 密道=${pct('secret')}`
  );
}

console.log('\n--- (B) Default 50-Kill TDM Rules Audit (6v6 & 8v8, both teams) ---');
for (const [size, teamChoice, seed] of [[6, 0, 501], [6, 1, 502], [8, 0, 801], [8, 1, 802]]) {
  const r = runTdmSim(world, size, seed, teamChoice, 50, 300);
  console.log(`[PASS] desert-td ${size}v${size} goal=50 team=${teamChoice}: score=${r.score.join('-')} in ${r.simSec}s | firstContact=${r.firstContactSec}s | <=2sDeath=${r.quickDeaths2s}/${r.totalRespawnDeaths} | climbers=${r.climbedCount}`);
}

console.log('\n--- (C) Transport Ship 6v6 Baseline Comparison (same 3 seeds, goal=30) ---');
const shipWorld = buildWorld();
const shipRes = seeds.map((s, i) => runTdmSim(shipWorld, 6, s + 6 * 17, i % 2, 30, 300));
const shipFirst = (shipRes.reduce((a, r) => a + (r.firstContactSec || 0), 0) / shipRes.length).toFixed(2);
const shipQ = shipRes.reduce((a, r) => a + r.quickDeaths2s, 0);
const shipR = shipRes.reduce((a, r) => a + r.totalRespawnDeaths, 0);
console.log(`[INFO] ship 6v6 goal=30 baseline: scores=${shipRes.map(r => r.score.join('-')).join(', ')} | firstContact=${shipFirst}s | <=2sDeath=${shipQ}/${shipR}`);

console.log('\nALL DESERT-1 TD VERIFICATION CHECKS PASSED!');
