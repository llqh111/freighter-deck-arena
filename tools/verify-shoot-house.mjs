import * as T from '../three.module.js';
import {buildShootHouseWorld} from '../shoot-house-world.js';
import {createMatch} from '../match.js';

const PLAYER_RADIUS = 0.32;
const PLAYER_HEIGHT = 1.74;

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function isFiniteNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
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

function overlapsSolid(x, z, y, s, r = PLAYER_RADIUS) {
  return s.bottom < y + PLAYER_HEIGHT && s.top > y + 0.001 && footprint(x, z, s, r);
}

function inBounds(x, z, bounds, margin = PLAYER_RADIUS) {
  return x >= bounds.minX + margin && x <= bounds.maxX - margin && z >= bounds.minZ + margin && z <= bounds.maxZ - margin;
}

function makeStubs() {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(78, 1, 0.05, 140);
  const fx = new Proxy({reset() {}}, {get: (t, k) => (k in t ? t[k] : () => {})});
  const view = new Proxy({}, {get: () => () => {}});
  return {scene, camera, fx, view};
}

function validateInterface(world) {
  assert(world?.id === 'shoot-house', 'id must be shoot-house');
  const {bounds} = world;
  for (const k of ['minX', 'maxX', 'minZ', 'maxZ']) assert(isFiniteNum(bounds[k]), `bounds.${k} finite`);
  assert(bounds.minX < bounds.maxX && bounds.minZ < bounds.maxZ, 'bounds order');
  assert(Array.isArray(world.solids) && world.solids.length > 40, 'solids present');
  world.solids.forEach((s, i) => {
    for (const k of ['x', 'z', 'w', 'd', 'bottom', 'top']) assert(isFiniteNum(s[k]), `solids[${i}].${k}`);
    assert(s.w > 0 && s.d > 0 && s.bottom < s.top, `solids[${i}] size`);
  });
  assert(world.spawns?.length === 2, 'two teams');
  for (let team = 0; team < 2; team++) {
    assert(world.spawns[team].length >= 8, `team ${team} needs >=8 spawns`);
    world.spawns[team].forEach((sp, i) => {
      assert(isFiniteNum(sp.x) && isFiniteNum(sp.z) && isFiniteNum(sp.y ?? 0), `spawn ${team}/${i} finite`);
      assert(inBounds(sp.x, sp.z, bounds), `spawn ${team}/${i} in bounds`);
      const hit = world.solids.find(s => overlapsSolid(sp.x, sp.z, sp.y ?? 0, s));
      assert(!hit, `spawn ${team}/${i} hits solid`);
    });
    for (let i = 0; i < world.spawns[team].length; i++) {
      for (let j = i + 1; j < world.spawns[team].length; j++) {
        const a = world.spawns[team][i], b = world.spawns[team][j];
        assert(Math.hypot(a.x - b.x, a.z - b.z) >= 0.70, `team ${team} spawns ${i}/${j} overlap`);
      }
    }
  }
  assert(world.ffaSpawns.length >= 12, 'ffaSpawns >= 12 for shared interface');
  world.ffaSpawns.forEach((sp, i) => {
    assert(inBounds(sp.x, sp.z, bounds), `ffa ${i} bounds`);
    assert(!world.solids.find(s => overlapsSolid(sp.x, sp.z, sp.y ?? 0, s)), `ffa ${i} hits solid`);
  });
  assert(world.vents.length >= 2, 'vents >= 2 real flank routes');
  world.vents.forEach((v, i) => {
    for (const end of ['entry', 'exit']) {
      const pt = v[end];
      assert(inBounds(pt.x, pt.z, bounds, 0), `vent ${i} ${end} bounds`);
      assert(!world.solids.find(s => overlapsSolid(pt.x, pt.z, 0, s, 0.01)), `vent ${i} ${end} in wall`);
    }
  });
  assert(world.ai.lanes.length === 3 && world.ai.lanes.every(isFiniteNum), '3 lanes');
  assert(world.ai.snipers.length === 2, 'snipers teams');
  world.ai.snipers.forEach((pts, team) => {
    assert(pts.length >= 2, `snipers ${team}`);
    pts.forEach((pt, i) => {
      assert(inBounds(pt.x, pt.z, bounds, 0), `sniper ${team}/${i} bounds`);
      assert(!world.solids.find(s => overlapsSolid(pt.x, pt.z, pt.y ?? 0, s)), `sniper ${team}/${i} hits solid`);
    });
  });
}

function walk(match, player, seconds, pred) {
  match.input('forward', true);
  let maxY = player.y;
  const ticks = Math.round(seconds * 60);
  for (let t = 0; t < ticks; t++) {
    match.update(1 / 60);
    if (player.y > maxY) maxY = player.y;
    if (pred?.(player)) break;
  }
  match.input('forward', false);
  return maxY;
}

function simulate(world, size, goal, seconds) {
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit() {}});
  match.start({mode: 'tdm', size, goal, diff: 'normal', team: 0});
  const ticks = Math.round(seconds * 60);
  for (let t = 0; t < ticks && match.state.phase === 'playing'; t++) {
    match.update(1 / 60);
    if (t % 60 === 0) {
      for (const u of [match.state.player, ...match.state.actors]) {
        for (const k of ['x', 'y', 'z', 'yaw']) {
          assert(Number.isFinite(u[k]), `${size}v${size} non-finite ${k}`);
        }
      }
    }
  }
  return {phase: match.state.phase, score: [...match.state.score], actors: match.state.actors.length};
}

const world = buildShootHouseWorld();
validateInterface(world);
console.log(`[PASS] headless interface solids=${world.solids.length} spawns=[${world.spawns[0].length},${world.spawns[1].length}]`);

{
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit() {}});
  match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0});
  const p = match.state.player;
  for (const b of match.state.actors) Object.assign(b, {alive: false, respawn: 999});

  Object.assign(p, {x: -9.3, y: 0, z: 7.35, yaw: -Math.PI / 2, vx: 0, vz: 0, shield: 99});
  const southY = walk(match, p, 4, q => q.x > -2.0 && q.y > 2.7);
  assert(southY >= 2.86 && p.x > -2.1, `south office stair failed y=${southY.toFixed(2)} x=${p.x.toFixed(2)}`);
  console.log(`[PASS] south courtyard stair -> office 2F y=${southY.toFixed(2)}`);

  Object.assign(p, {x: 12.0, y: 0, z: 10.85, yaw: Math.PI / 2, vx: 0, vz: 0, shield: 99});
  const northY = walk(match, p, 4, q => q.x < 4.6 && q.y > 2.7);
  assert(northY >= 2.86 && p.x < 4.7, `north office stair failed y=${northY.toFixed(2)} x=${p.x.toFixed(2)}`);
  console.log(`[PASS] north container stair -> office 2F y=${northY.toFixed(2)}`);

  Object.assign(p, {x: 0.05, y: 0, z: 4.2, yaw: Math.PI, vx: 0, vz: 0, shield: 99});
  walk(match, p, 3.2, q => q.z > 13.5);
  assert(p.z > 13.4 && p.y < 0.05, `underpass walk failed z=${p.z.toFixed(2)} y=${p.y.toFixed(2)}`);
  console.log(`[PASS] underpass west->east z=${p.z.toFixed(2)}`);

  Object.assign(p, {x: 0.05, y: 0, z: 15.4, yaw: 0, vx: 0, vz: 0, shield: 99});
  walk(match, p, 4.0, q => q.z < 4.0);
  assert(p.z < 4.2 && Math.abs(p.x) < 1.7, `center lane walk failed z=${p.z.toFixed(2)} x=${p.x.toFixed(2)}`);
  console.log(`[PASS] center lane through underpass to Center z=${p.z.toFixed(2)}`);
}

{
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit() {}});
  match.start({mode: 'tdm', size: 6, goal: 40, diff: 'normal', team: 1});
  let officeVisitors = 0;
  let underpassVisitors = 0;
  for (let t = 0; t < 60 * 28; t++) {
    match.update(1 / 60);
    for (const b of match.state.actors) {
      if (b.y >= 2.7 && b.x > -2.6 && b.x < 5.3 && b.z > 5.7 && b.z < 12.5) officeVisitors++;
      if (b.y < 0.2 && Math.abs(b.x) < 1.5 && b.z > 5.7 && b.z < 12.5) underpassVisitors++;
    }
  }
  console.log(`[INFO] 28s AI samples office=${officeVisitors} underpass=${underpassVisitors}`);
  assert(underpassVisitors >= 1, 'AI must be able to occupy the underpass');
}

{
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit() {}});
  match.start({mode: 'tdm', size: 6, goal: 40, diff: 'easy', team: 0});
  for (const b of match.state.actors) if (b.id !== 2) Object.assign(b, {alive: false, respawn: 999});
  Object.assign(match.state.player, {alive: false, respawn: 999});
  const bot = match.state.actors.find(b => b.id === 2);
  Object.assign(bot, {x: -4.6, z: 19.15, y: 0, alive: true});
  let maxY = 0;
  for (let t = 0; t < 60 * 16; t++) {
    bot.holdPos = {x: 2.7, z: 9.4, y: 2.88};
    bot.holdUntil = 999;
    bot.enemy = null;
    bot.lastSeen = null;
    match.update(1 / 60);
    if (bot.y > maxY) maxY = bot.y;
  }
  assert(maxY >= 2.86, `AI failed to climb from Alpha spawn to office, maxY=${maxY.toFixed(2)}`);
  console.log(`[PASS] AI path Alpha spawn -> office 2F maxY=${maxY.toFixed(2)}`);
}

for (const size of [3, 4, 6, 8]) {
  const result = simulate(world, size, 6, 40);
  assert(result.actors === size * 2 - 1, `${size}v${size} actor count`);
  console.log(`[PASS] ${size}v${size} 40s finite sim phase=${result.phase} score=${result.score.join('-')}`);
}

console.log('Shoot House map verification passed.');
