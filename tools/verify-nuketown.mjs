import * as T from '../three.module.js';
import {buildNuketownWorld} from '../nuketown-world.js';
import {createMatch} from '../match.js';

const PLAYER_RADIUS = 0.32;
const PLAYER_HEIGHT = 1.74;
const STEP = 0.22;

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function isFiniteNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function footprint(x, z, s, r = PLAYER_RADIUS) {
  const yaw = s.yaw || 0, c = Math.cos(yaw), n = Math.sin(yaw);
  const dx = x - s.x, dz = z - s.z;
  const ex = Math.max(0, Math.abs(dx * c - dz * n) - s.w / 2);
  const ez = Math.max(0, Math.abs(dx * n + dz * c) - s.d / 2);
  return ex * ex + ez * ez < r * r;
}

function overlapsSolid(x, z, y, s, r = PLAYER_RADIUS) {
  return s.bottom < y + PLAYER_HEIGHT && s.top > y + 0.001 && footprint(x, z, s, r);
}

function makeStubs() {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(78, 1, 0.05, 140);
  const fx = new Proxy({reset() {}}, {get: (t, k) => (k in t ? t[k] : () => {})});
  const view = new Proxy({}, {get: () => () => {}});
  return {scene, camera, fx, view};
}

function inBounds(x, z, bounds, margin = 0) {
  return x >= bounds.minX + margin && x <= bounds.maxX - margin && z >= bounds.minZ + margin && z <= bounds.maxZ - margin;
}

const world = buildNuketownWorld();
assert(world.id === 'nuketown', `id must be nuketown, got ${world.id}`);
assert(world.bounds.minX < world.bounds.maxX && world.bounds.minZ < world.bounds.maxZ, 'bounds invalid');
for (const k of ['minX', 'maxX', 'minZ', 'maxZ']) assert(isFiniteNum(world.bounds[k]), `bounds.${k} not finite`);

assert(Array.isArray(world.solids) && world.solids.length > 80, 'solids too few for a full map');
world.solids.forEach((s, i) => {
  for (const k of ['x', 'z', 'w', 'd', 'bottom', 'top']) assert(isFiniteNum(s[k]), `solids[${i}].${k} not finite`);
  assert(s.w > 0 && s.d > 0 && s.bottom < s.top, `solids[${i}] invalid size`);
});

assert(world.spawns.length === 2, 'spawns must be [team0, team1]');
for (let team = 0; team < 2; team++) {
  assert(world.spawns[team].length >= 8, `team ${team} needs >= 8 spawns`);
  world.spawns[team].forEach((sp, i) => {
    const y = sp.y ?? 0;
    assert(isFiniteNum(sp.x) && isFiniteNum(sp.z) && isFiniteNum(y), `spawn ${team}/${i} not finite`);
    assert(inBounds(sp.x, sp.z, world.bounds, PLAYER_RADIUS), `spawn ${team}/${i} outside bounds`);
    const hit = world.solids.find(s => overlapsSolid(sp.x, sp.z, y, s));
    assert(!hit, `spawn ${team}/${i} collides at (${hit?.x}, ${hit?.z})`);
    for (let j = i + 1; j < world.spawns[team].length; j++) {
      const other = world.spawns[team][j];
      assert(Math.hypot(sp.x - other.x, sp.z - other.z) >= 0.90, `team ${team} spawns ${i} and ${j} overlap`);
    }
  });
}

assert(world.ffaSpawns.length >= 12, 'ffaSpawns < 12');
world.ffaSpawns.forEach((sp, i) => {
  const y = sp.y ?? 0;
  assert(inBounds(sp.x, sp.z, world.bounds, PLAYER_RADIUS), `ffa ${i} outside bounds`);
  const hit = world.solids.find(s => overlapsSolid(sp.x, sp.z, y, s));
  assert(!hit, `ffa ${i} collides`);
});

assert(world.vents.length >= 2, 'vents < 2');
world.vents.forEach((v, i) => {
  for (const end of ['entry', 'exit']) {
    const pt = v[end];
    assert(inBounds(pt.x, pt.z, world.bounds), `vent ${i}.${end} outside`);
    const hit = world.solids.find(s => overlapsSolid(pt.x, pt.z, pt.y ?? 0, s, 0.01));
    assert(!hit, `vent ${i}.${end} embedded in solid`);
  }
});

assert(world.ai.lanes.length === 3 && world.ai.lanes.every(isFiniteNum), 'ai.lanes invalid');
assert(world.ai.snipers.length === 2, 'ai.snipers missing');
for (let team = 0; team < 2; team++) {
  assert(world.ai.snipers[team].length >= 2, `snipers ${team} < 2`);
  world.ai.snipers[team].forEach((pt, i) => {
    assert(inBounds(pt.x, pt.z, world.bounds), `sniper ${team}/${i} outside`);
    const hit = world.solids.find(s => overlapsSolid(pt.x, pt.z, pt.y ?? 0, s));
    assert(!hit, `sniper ${team}/${i} collides`);
  });
}
console.log(`[PASS] headless interface solids=${world.solids.length} spawns=[${world.spawns[0].length},${world.spawns[1].length}] ffa=${world.ffaSpawns.length} vents=${world.vents.length}`);

function walk(start, yaw, seconds = 2.6) {
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit() {}});
  match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0});
  const p = match.state.player;
  for (const b of match.state.actors) Object.assign(b, {alive: false, respawn: 999});
  Object.assign(p, {...start, yaw, vx: 0, vz: 0, shield: 99});
  match.input('forward', true);
  match.input('sprint', true);
  let maxY = p.y;
  for (let t = 0; t < seconds * 60; t++) {
    match.update(1 / 60);
    if (p.y > maxY) maxY = p.y;
  }
  match.dispose();
  return {x: p.x, y: p.y, z: p.z, maxY};
}

const P = world.params;
for (const team of [0, 1]) {
  for (const sp of world.spawns[team]) {
    const moved = walk(sp, sp.yaw, 1.6);
    const dist = Math.hypot(moved.x - sp.x, moved.z - sp.z);
    assert(dist > 2.2, `team ${team} spawn (${sp.x},${sp.z}) could not leave spawn, moved ${dist.toFixed(2)}`);
  }
}
console.log('[PASS] all 16 team spawns can walk forward into the map');

const gStair = walk({x: world.houses.green.stairX, y: 0, z: world.houses.green.stairStart - 0.45}, Math.PI, 3.2);
assert(gStair.maxY >= P.upperTop - 0.02, `green interior stairs failed maxY=${gStair.maxY}`);
const yStair = walk({x: world.houses.yellow.stairX, y: 0, z: world.houses.yellow.stairStart + 0.45}, 0, 3.2);
assert(yStair.maxY >= P.upperTop - 0.02, `yellow interior stairs failed maxY=${yStair.maxY}`);
const gExtZ = world.houses.green.extZ;
const yExtZ = world.houses.yellow.extZ;
const gExt = walk({x: 12.7, y: 0, z: gExtZ}, Math.PI / 2, 3.2);
assert(gExt.maxY >= P.upperTop - 0.02, `green exterior stairs failed maxY=${gExt.maxY}`);
const yExt = walk({x: -12.7, y: 0, z: yExtZ}, -Math.PI / 2, 3.2);
assert(yExt.maxY >= P.upperTop - 0.02, `yellow exterior stairs failed maxY=${yExt.maxY}`);
console.log('[PASS] interior and exterior stairs reach 2F without jumping');

const gDoor = walk({x: world.houses.green.cx, y: 0, z: world.houses.green.frontZ + 1.4}, 0, 1.8);
assert(gDoor.z < world.houses.green.frontZ - 1.0, 'green front door blocked');
const yDoor = walk({x: world.houses.yellow.cx, y: 0, z: world.houses.yellow.frontZ - 1.4}, Math.PI, 1.8);
assert(yDoor.z > world.houses.yellow.frontZ + 1.0, 'yellow front door blocked');
const gGar = walk({x: world.houses.green.gcx, y: 0, z: world.houses.green.gcz}, -Math.PI / 2, 2.0);
assert(gGar.x > P.houses.green.x0 + 1.0, `green garage-to-house blocked x=${gGar.x}`);
const mid = walk({x: -6.6, y: 0, z: 6.8}, 0, 2.4);
assert(mid.z < 0, 'mid lane blocked');
console.log('[PASS] front doors, garage connector, and mid lane are walkable');

function garageOpeningClear(house, outerX) {
  const gcz = (house.garage.z0 + house.garage.z1) * 0.5;
  const samples = [-0.9, -0.45, 0, 0.45, 0.9];
  for (const dz of samples) {
    const hit = world.solids.find(s => overlapsSolid(outerX, gcz + dz, 0, s, 0.12));
    assert(!hit, `garage opening at x=${outerX} z=${(gcz + dz).toFixed(2)} blocked by solid at (${hit?.x}, ${hit?.z})`);
  }
  const jambZ = gcz + 1.70;
  const jamb = world.solids.find(s => overlapsSolid(outerX, jambZ, 0, s, 0.08));
  assert(jamb, `garage jamb missing beside opening at x=${outerX} z=${jambZ.toFixed(2)}`);
}

garageOpeningClear(P.houses.green, P.houses.green.garage.x0);
garageOpeningClear(P.houses.yellow, P.houses.yellow.garage.x1);

const gGarIn = walk({x: P.houses.green.garage.x0 - 1.7, y: 0, z: world.houses.green.gcz}, -Math.PI / 2, 1.8);
assert(gGarIn.x > P.houses.green.garage.x0 + 1.15, `green exterior garage opening blocked, x=${gGarIn.x.toFixed(2)}`);
const gGarOut = walk({x: world.houses.green.gcx, y: 0, z: world.houses.green.gcz}, Math.PI / 2, 1.8);
assert(gGarOut.x < P.houses.green.garage.x0 - 0.85, `green garage cannot exit to side yard, x=${gGarOut.x.toFixed(2)}`);
const yGarIn = walk({x: P.houses.yellow.garage.x1 + 1.7, y: 0, z: world.houses.yellow.gcz}, Math.PI / 2, 1.8);
assert(yGarIn.x < P.houses.yellow.garage.x1 - 1.15, `yellow exterior garage opening blocked, x=${yGarIn.x.toFixed(2)}`);
const yGarOut = walk({x: world.houses.yellow.gcx, y: 0, z: world.houses.yellow.gcz}, -Math.PI / 2, 1.8);
assert(yGarOut.x > P.houses.yellow.garage.x1 + 0.85, `yellow garage cannot exit to side yard, x=${yGarOut.x.toFixed(2)}`);
console.log('[PASS] both house exterior garage openings are walkable in the real engine');

const elevatedProps = world.solids.filter(s => s.style === 'prop' && s.bottom >= P.upperTop - 0.02);
assert(elevatedProps.length >= 1, 'expected an upper-floor mannequin prop');
for (const prop of elevatedProps) {
  const supported = world.solids.some(s =>
    s.walkSurface && Math.abs(s.top - prop.bottom) <= 0.03 &&
    prop.x >= s.x - s.w * 0.5 + 0.12 && prop.x <= s.x + s.w * 0.5 - 0.12 &&
    prop.z >= s.z - s.d * 0.5 + 0.12 && prop.z <= s.z + s.d * 0.5 - 0.12
  );
  assert(supported, `elevated prop at (${prop.x}, ${prop.z}, ${prop.bottom}) has no balcony/floor support`);
}
console.log('[PASS] elevated mannequin stands on actual balcony support');

function tread(x, z, maxTop) {
  let h = 0;
  for (const s of world.solids) if (s.walkSurface && s.top <= maxTop && s.top > h && footprint(x, z, s, 0.08)) h = s.top;
  return h;
}
function blocked(x, z, y) {
  if (!inBounds(x, z, world.bounds, PLAYER_RADIUS)) return true;
  return world.solids.some(s => overlapsSolid(x, z, y, s));
}
function reachable(sx, sz, sy, tx, tz, ty) {
  const step = 0.50;
  const key = (x, z, y) => `${Math.round(x / step)},${Math.round(z / step)},${y.toFixed(2)}`;
  const q = [[sx, sz, sy]];
  const seen = new Set([key(sx, sz, sy)]);
  const dirs = [[step, 0], [-step, 0], [0, step], [0, -step]];
  while (q.length) {
    const [x, z, y] = q.pop();
    if (Math.hypot(x - tx, z - tz) < 1.1 && Math.abs(y - ty) <= STEP + 0.05) return true;
    for (const [dx, dz] of dirs) {
      const nx = x + dx, nz = z + dz;
      const floor = Math.max(0, tread(nx, nz, y + STEP));
      if (floor + 0.001 < y - 0.55) continue;
      const ny = floor > y - 0.01 ? floor : y;
      if (ny > y + STEP + 0.001) continue;
      if (blocked(nx, nz, ny) && !(floor > y && !blocked(nx, nz, floor))) continue;
      const stand = blocked(nx, nz, ny) ? floor : ny;
      if (blocked(nx, nz, stand)) continue;
      const k = key(nx, nz, stand);
      if (seen.has(k)) continue;
      seen.add(k);
      q.push([nx, nz, stand]);
    }
  }
  return false;
}

const groundPoints = [
  ['green backyard', 0, -22.4, 0],
  ['yellow backyard', 0, 22.4, 0],
  ['cul-de-sac', 0, 6.6, 0],
  ['green garage', world.houses.green.gcx, world.houses.green.gcz, 0],
  ['yellow garage', world.houses.yellow.gcx, world.houses.yellow.gcz, 0],
  ['west parking', -13.5, 2.4, 0],
];
for (const [name, x, z, y] of groundPoints) {
  assert(reachable(world.spawns[0][0].x, world.spawns[0][0].z, 0, x, z, y), `team0 cannot reach ${name}`);
  assert(reachable(world.spawns[1][0].x, world.spawns[1][0].z, 0, x, z, y), `team1 cannot reach ${name}`);
}
assert(!world.solids.some(s => overlapsSolid(2.0, -12.0, P.upperTop, s)), 'green 2F point blocked');
assert(!world.solids.some(s => overlapsSolid(-2.0, 12.0, P.upperTop, s)), 'yellow 2F point blocked');
const g2 = walk({x: world.houses.green.stairX, y: P.upperTop, z: world.houses.green.stairEnd + 0.4}, Math.PI, 1.4);
assert(g2.y >= P.upperTop - 0.05, 'green 2F walk fell off floor');
const y2 = walk({x: world.houses.yellow.stairX, y: P.upperTop, z: world.houses.yellow.stairEnd - 0.4}, 0, 1.4);
assert(y2.y >= P.upperTop - 0.05, 'yellow 2F walk fell off floor');
console.log('[PASS] both teams can path to backyards, garages, mid, parking; 2F floors stay walkable after stairs');

function botReach(start, dest, team) {
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit() {}});
  match.start({mode: 'tdm', size: 3, goal: 80, diff: 'easy', team: 0});
  const bot = match.state.actors.find(b => b.team === team);
  for (const b of match.state.actors) if (b !== bot) Object.assign(b, {alive: false, respawn: 999});
  Object.assign(match.state.player, {alive: false, respawn: 999});
  Object.assign(bot, {
    ...start, yaw: 0, hp: 100, shield: 99, alive: true, think: 0, path: [],
    holdPos: {...dest}, holdUntil: 999, role: 'rifler', lastSeen: null, lastHeard: null,
  });
  let minDist = Infinity;
  for (let t = 0; t < 60 * 18; t++) {
    bot.shield = 99;
    bot.holdPos = {...dest};
    bot.holdUntil = 999;
    bot.lastSeen = null;
    bot.lastHeard = null;
    match.update(1 / 60);
    minDist = Math.min(minDist, Math.hypot(bot.x - dest.x, bot.z - dest.z) + Math.abs(bot.y - dest.y));
  }
  const end = {x: bot.x, y: bot.y, z: bot.z, minDist};
  match.dispose();
  return end;
}

const g2Dest = {x: 2.0, y: P.upperTop, z: -12.0};
const y2Dest = {x: -2.0, y: P.upperTop, z: 12.0};
const gBot = botReach(world.spawns[1][0], g2Dest, 1);
assert(gBot.minDist < 1.6, `team1 bot cannot path spawn to green 2F, minDist=${gBot.minDist.toFixed(2)} end=${gBot.x.toFixed(2)},${gBot.y.toFixed(2)},${gBot.z.toFixed(2)}`);
const yBot = botReach(world.spawns[0][0], y2Dest, 0);
assert(yBot.minDist < 1.6, `team0 bot cannot path spawn to yellow 2F, minDist=${yBot.minDist.toFixed(2)} end=${yBot.x.toFixed(2)},${yBot.y.toFixed(2)},${yBot.z.toFixed(2)}`);
const gExtBot = botReach({x: 12.7, y: 0, z: gExtZ}, {x: 3.8, y: P.upperTop, z: world.houses.green.extZ - 0.4}, 1);
assert(gExtBot.minDist < 1.8, `team1 bot cannot enter green 2F from exterior stairs, minDist=${gExtBot.minDist.toFixed(2)}`);
const yExtBot = botReach({x: -12.7, y: 0, z: yExtZ}, {x: -3.8, y: P.upperTop, z: world.houses.yellow.extZ + 0.4}, 0);
assert(yExtBot.minDist < 1.8, `team0 bot cannot enter yellow 2F from exterior stairs, minDist=${yExtBot.minDist.toFixed(2)}`);
console.log('[PASS] AI can path from both spawns and exterior stairs onto both 2F floors');

for (const size of [3, 4, 6, 8]) {
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit() {}});
  match.start({mode: 'tdm', size, goal: 20, diff: 'normal', team: size === 4 ? 1 : 0});
  const units = [match.state.player, ...match.state.actors];
  assert(units.length === size * 2, `${size}v${size} unit count`);
  let ticks = 0;
  const maxTicks = 60 * 70;
  const visitors = {green2F: 0, yellow2F: 0, mid: 0};
  while (match.state.phase === 'playing' && ticks < maxTicks) {
    match.update(1 / 60);
    ticks++;
    for (const u of units) {
      assert(Number.isFinite(u.x) && Number.isFinite(u.y) && Number.isFinite(u.z), `${size}v${size} NaN`);
      if (!u.alive) continue;
      if (u.y >= 2.6 && u.z < -9) visitors.green2F++;
      if (u.y >= 2.6 && u.z > 9) visitors.yellow2F++;
      if (Math.abs(u.z) < 8 && u.y < 0.4) visitors.mid++;
    }
  }
  const [s0, s1] = match.state.score;
  console.log(`[PASS] ${size}v${size} score=${s0}-${s1} phase=${match.state.phase} t=${(ticks / 60).toFixed(1)}s midTicks=${visitors.mid} g2F=${visitors.green2F} y2F=${visitors.yellow2F}`);
  assert(s0 + s1 > 0, `${size}v${size} produced no kills`);
  match.dispose();
}

{
  const prevDoc = globalThis.document;
  const floorDraws = [];
  globalThis.document = {
    createElement(tag) {
      if (tag === 'canvas') {
        const ctx = new Proxy({}, {
          get: (_, k) => {
            if (k === 'canvas') return canvasObj;
            if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({addColorStop() {}});
            if (k === 'arc') return (...args) => { floorDraws.push({op: 'arc', args}); };
            if (k === 'ellipse') return (...args) => { floorDraws.push({op: 'ellipse', args}); };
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
  let vis = null;
  try {
    const scene = new T.Scene();
    vis = buildNuketownWorld(scene);
    assert(vis.menuCamera && vis.setTime && vis.setQuality && vis.update && vis.dispose && vis.fx, 'render branch missing camera/fx/lifecycle');
    vis.setTime('dusk');
    vis.setQuality('low');
    vis.update(0.016, 0.016);
    let meshes = 0;
    scene.traverse(o => { if (o.isMesh) meshes++; });
    assert(meshes > 8, `render branch produced too few meshes: ${meshes}`);

    const dx = vis.bounds.maxX - vis.bounds.minX, dz = vis.bounds.maxZ - vis.bounds.minZ;
    const sx = 1024 / dx, sz = 1024 / dz;
    const circles = floorDraws.filter(d => d.op === 'ellipse' || d.op === 'arc');
    assert(circles.length >= 2, 'town floor missing cul-de-sac/sidewalk circles');
    for (const draw of circles) {
      if (draw.op === 'arc') {
        const radiusPx = draw.args[2];
        const worldRx = radiusPx / sx, worldRz = radiusPx / sz;
        assert(Math.abs(worldRx - worldRz) < 0.05, `floor arc stretched in world space rx=${worldRx.toFixed(2)} rz=${worldRz.toFixed(2)}`);
      } else {
        const worldRx = draw.args[2] / sx, worldRz = draw.args[3] / sz;
        assert(Math.abs(worldRx - worldRz) < 0.05, `floor ellipse is not a world-space circle rx=${worldRx.toFixed(2)} rz=${worldRz.toFixed(2)}`);
      }
    }
    const sidewalk = circles.find(d => {
      const rx = d.op === 'ellipse' ? d.args[2] / sx : d.args[2] / sx;
      return Math.abs(rx - P.sidewalkR) < 0.08;
    });
    const cul = circles.find(d => {
      const rx = d.op === 'ellipse' ? d.args[2] / sx : d.args[2] / sx;
      return Math.abs(rx - P.culDeSacR) < 0.08;
    });
    assert(sidewalk && cul, 'floor circles must keep original sidewalkR/culDeSacR world radii');
    console.log('[PASS] town floor cul-de-sac and sidewalk are world-space circles');

    const fakeDoors = [];
    const rolled = [];
    const mat4 = new T.Matrix4(), pos = new T.Vector3(), quat = new T.Quaternion(), scl = new T.Vector3();
    scene.traverse(o => {
      if (!o.isInstancedMesh) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, mat4);
        mat4.decompose(pos, quat, scl);
        for (const [outerX, gcz] of [
          [P.houses.green.garage.x0, vis.houses.green.gcz],
          [P.houses.yellow.garage.x1, vis.houses.yellow.gcz],
        ]) {
          if (Math.abs(pos.x - outerX) > 0.22 || Math.abs(pos.z - gcz) > 0.35) continue;
          if (scl.y > 1.6 && scl.z > 2.2 && pos.y < 1.7) fakeDoors.push({x: pos.x, y: pos.y, z: pos.z, h: scl.y, d: scl.z});
          if (scl.y < 0.45 && scl.z > 2.0 && pos.y > 2.05) rolled.push({x: pos.x, y: pos.y, z: pos.z});
        }
      }
    });
    assert(fakeDoors.length === 0, `garage opening still painted as a full door: ${JSON.stringify(fakeDoors)}`);
    assert(rolled.length >= 2, 'both garages need a visible rolled-up/open door slab above the opening');
    console.log('[PASS] garage openings show rolled-up doors rather than full closed panels');
    console.log(`[PASS] visual builder meshes=${meshes} menuCamera=${JSON.stringify(vis.menuCamera.pos)}`);
  } finally {
    vis?.dispose();
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
}

console.log('\nALL NUKETOWN AUDITS PASSED');
