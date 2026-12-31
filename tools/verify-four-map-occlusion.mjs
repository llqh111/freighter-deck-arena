import * as T from '../three.module.js';
import {createMatch} from '../match.js';
import {buildNuketownWorld, NUKE_PARAMS} from '../nuketown-world.js';
import {buildShootHouseWorld} from '../shoot-house-world.js';
import {buildCoconutWorld, COCONUT_PARAMS} from '../coconut-world.js';
import {buildDesertTdWorld} from '../desert-td-world.js';

// Engine-matching occlusion rays. Uses world.solids with the same yaw local
// transform as match.js collider()/wallDistance()/clearSight(). Shared engine
// exports are left unchanged.

const PLAYER_RADIUS = 0.32;
const PLAYER_HEIGHT = 1.74;
const EYE = 1.60;

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function makeSight(world) {
  const colliders = world.solids.map(s => {
    const yaw = s.yaw || 0, c = Math.cos(yaw), n = Math.sin(yaw);
    const hx = Math.abs(c) * s.w / 2 + Math.abs(n) * s.d / 2;
    const hz = Math.abs(n) * s.w / 2 + Math.abs(c) * s.d / 2;
    return {
      ...s, c, n,
      minX: s.x - hx, maxX: s.x + hx, minZ: s.z - hz, maxZ: s.z + hz,
      box: new T.Box3(new T.Vector3(-s.w / 2, s.bottom, -s.d / 2), new T.Vector3(s.w / 2, s.top, s.d / 2)),
    };
  });
  const localRay = new T.Ray();
  const tmp = new T.Vector3();
  function wallDistance(origin, direction, max, anyHit = false) {
    let dist = max;
    const ox = origin.x, oy = origin.y, oz = origin.z;
    const dx = direction.x, dy = direction.y, dz = direction.z;
    const ex = ox + dx * max, ey = oy + dy * max, ez = oz + dz * max;
    const rMinX = ox < ex ? ox : ex, rMaxX = ox > ex ? ox : ex;
    const rMinY = oy < ey ? oy : ey, rMaxY = oy > ey ? oy : ey;
    const rMinZ = oz < ez ? oz : ez, rMaxZ = oz > ez ? oz : ez;
    if (anyHit && dy < -0.0001) {
      const g = -oy / dy;
      if (g < dist) return g;
    }
    for (const s of colliders) {
      if (s.maxX < rMinX || s.minX > rMaxX || s.maxZ < rMinZ || s.minZ > rMaxZ || s.top < rMinY || s.bottom > rMaxY) continue;
      const x = ox - s.x, z = oz - s.z;
      localRay.origin.set(x * s.c - z * s.n, oy, x * s.n + z * s.c);
      localRay.direction.set(dx * s.c - dz * s.n, dy, dx * s.n + dz * s.c);
      if (!localRay.intersectBox(s.box, tmp)) continue;
      const distance = localRay.origin.distanceTo(tmp);
      if (distance >= dist) continue;
      if (anyHit) return distance;
      dist = distance;
    }
    if (dy < -0.0001 && -oy / dy < dist) dist = -oy / dy;
    return dist;
  }
  function clearSight(origin, direction, distance) {
    return wallDistance(origin, direction, distance - 0.02, true) >= distance - 0.02;
  }
  function ray(a, b) {
    const origin = new T.Vector3(a.x, a.y, a.z);
    const dir = new T.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
    const dist = dir.length();
    assert(dist > 1e-4, 'degenerate ray');
    dir.multiplyScalar(1 / dist);
    return {
      clear: clearSight(origin, dir, dist),
      hit: wallDistance(origin, dir, dist),
      dist,
    };
  }
  return {ray, clearSight, wallDistance};
}

function footprint(x, z, s, r = PLAYER_RADIUS) {
  const yaw = s.yaw || 0, c = Math.cos(yaw), n = Math.sin(yaw);
  const dx = x - s.x, dz = z - s.z;
  const ex = Math.max(0, Math.abs(dx * c - dz * n) - s.w / 2);
  const ez = Math.max(0, Math.abs(dx * n + dz * c) - s.d / 2);
  return ex * ex + ez * ez < r * r;
}

function overlapsSolid(x, z, y, s) {
  return s.bottom < y + PLAYER_HEIGHT && s.top > y + 0.001 && footprint(x, z, s);
}

function assertSpawnsClear(world, id) {
  assert(world.spawns?.length === 2, `${id} missing spawns`);
  for (let team = 0; team < 2; team++) {
    assert(world.spawns[team].length >= 8, `${id} team ${team} needs >=8 spawns`);
    world.spawns[team].forEach((sp, i) => {
      const hit = world.solids.find(s => overlapsSolid(sp.x, sp.z, sp.y ?? 0, s));
      assert(!hit, `${id} spawn ${team}/${i} overlaps solid at (${hit?.x}, ${hit?.z})`);
    });
  }
}

function makeStubs() {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(78, 1, 0.05, 140);
  const fx = new Proxy({reset() {}}, {get: (t, k) => (k in t ? t[k] : () => {})});
  const view = new Proxy({}, {get: () => () => {}});
  return {scene, camera, fx, view};
}

function walk(world, start, yaw, seconds, pred) {
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit() {}});
  match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0});
  const p = match.state.player;
  for (const b of match.state.actors) Object.assign(b, {alive: false, respawn: 999});
  Object.assign(p, {...start, yaw, vx: 0, vz: 0, shield: 99});
  match.input('forward', true);
  let maxY = p.y;
  const ticks = Math.round(seconds * 60);
  for (let t = 0; t < ticks; t++) {
    match.update(1 / 60);
    if (p.y > maxY) maxY = p.y;
    if (pred?.(p)) break;
  }
  const end = {x: p.x, y: p.y, z: p.z, maxY};
  match.dispose();
  return end;
}

function expectBlocked(sight, a, b, label) {
  const r = sight.ray(a, b);
  assert(!r.clear, `${label} should be blocked, hit=${r.hit.toFixed(3)} dist=${r.dist.toFixed(3)}`);
}

function expectClear(sight, a, b, label) {
  const r = sight.ray(a, b);
  assert(r.clear, `${label} should stay open, hit=${r.hit.toFixed(3)} dist=${r.dist.toFixed(3)}`);
}

const nuke = buildNuketownWorld();
const nukeSight = makeSight(nuke);
assertSpawnsClear(nuke, 'nuketown');

const nukeWindows = [
  ['green front win1', -5.625, -9.55],
  ['green front win2', 4.425, -9.55],
  ['green back win1', -5.625, -19.85],
  ['green back win2', 4.425, -19.85],
  ['yellow front win1', -4.425, 9.55],
  ['yellow front win2', 5.625, 9.55],
  ['yellow back win1', -4.425, 19.85],
  ['yellow back win2', 5.625, 19.85],
];
for (const [name, x, z] of nukeWindows) {
  expectBlocked(nukeSight, {x, y: EYE, z: z - 0.7}, {x, y: EYE, z: z + 0.7}, `nuketown ${name} center mullion`);
  expectClear(nukeSight, {x: x + 0.32, y: EYE, z: z - 0.7}, {x: x + 0.32, y: EYE, z: z + 0.7}, `nuketown ${name} open pane`);
}
expectBlocked(
  nukeSight,
  {x: -7.20, y: EYE, z: -9.55 - 0.7},
  {x: -7.20, y: EYE, z: -9.55 + 0.7},
  'nuketown adjacent masonry wall',
);
expectClear(
  nukeSight,
  {x: (NUKE_PARAMS.houses.green.x0 + NUKE_PARAMS.houses.green.x1) * 0.5, y: EYE, z: NUKE_PARAMS.houses.green.z1 + 0.9},
  {x: (NUKE_PARAMS.houses.green.x0 + NUKE_PARAMS.houses.green.x1) * 0.5, y: EYE, z: NUKE_PARAMS.houses.green.z1 - 0.9},
  'nuketown green front door opening',
);
const gGarZ = (NUKE_PARAMS.houses.green.garage.z0 + NUKE_PARAMS.houses.green.garage.z1) * 0.5;
const yGarZ = (NUKE_PARAMS.houses.yellow.garage.z0 + NUKE_PARAMS.houses.yellow.garage.z1) * 0.5;
expectClear(
  nukeSight,
  {x: NUKE_PARAMS.houses.green.garage.x0 - 0.9, y: EYE, z: gGarZ},
  {x: NUKE_PARAMS.houses.green.garage.x0 + 0.6, y: EYE, z: gGarZ},
  'nuketown green garage opening at eye height',
);
expectClear(
  nukeSight,
  {x: NUKE_PARAMS.houses.yellow.garage.x1 + 0.9, y: EYE, z: yGarZ},
  {x: NUKE_PARAMS.houses.yellow.garage.x1 - 0.6, y: EYE, z: yGarZ},
  'nuketown yellow garage opening at eye height',
);
expectBlocked(
  nukeSight,
  {x: NUKE_PARAMS.houses.green.garage.x0 - 0.9, y: 2.30, z: gGarZ},
  {x: NUKE_PARAMS.houses.green.garage.x0 + 0.6, y: 2.30, z: gGarZ},
  'nuketown green garage rolled-up header',
);
expectBlocked(
  nukeSight,
  {x: NUKE_PARAMS.houses.yellow.garage.x1 + 0.9, y: 2.30, z: yGarZ},
  {x: NUKE_PARAMS.houses.yellow.garage.x1 - 0.6, y: 2.30, z: yGarZ},
  'nuketown yellow garage rolled-up header',
);
const gPorchZ = NUKE_PARAMS.houses.green.z1 + 0.85;
const gCx = (NUKE_PARAMS.houses.green.x0 + NUKE_PARAMS.houses.green.x1) * 0.5;
expectBlocked(
  nukeSight,
  {x: gCx - 1.6, y: 2.42, z: gPorchZ},
  {x: gCx + 1.6, y: 2.42, z: gPorchZ},
  'nuketown green porch canopy',
);
expectClear(
  nukeSight,
  {x: gCx, y: EYE, z: NUKE_PARAMS.houses.green.z1 + 1.5},
  {x: gCx, y: EYE, z: NUKE_PARAMS.houses.green.z1 - 0.8},
  'nuketown porch underside / front door at eye height',
);
expectBlocked(
  nukeSight,
  {x: -10.6 - 0.5, y: 1.78, z: -16.4},
  {x: -10.6 + 0.5, y: 1.78, z: -16.4},
  'nuketown mannequin head',
);
expectBlocked(
  nukeSight,
  {x: -5.625, y: NUKE_PARAMS.upperTop + EYE, z: -9.55 - 0.7},
  {x: -5.625, y: NUKE_PARAMS.upperTop + EYE, z: -9.55 + 0.7},
  'nuketown green 2F front window center mullion',
);
console.log('[PASS] nuketown window mullions, garage header, porch canopy, mannequin head; panes/doors/garage eye-height stay open');

const gGarIn = walk(nuke, {x: NUKE_PARAMS.houses.green.garage.x0 - 1.7, y: 0, z: nuke.houses.green.gcz}, -Math.PI / 2, 1.8);
assert(gGarIn.x > NUKE_PARAMS.houses.green.garage.x0 + 1.15, `green garage opening blocked after occlusion repair, x=${gGarIn.x.toFixed(2)}`);
const yGarIn = walk(nuke, {x: NUKE_PARAMS.houses.yellow.garage.x1 + 1.7, y: 0, z: nuke.houses.yellow.gcz}, Math.PI / 2, 1.8);
assert(yGarIn.x < NUKE_PARAMS.houses.yellow.garage.x1 - 1.15, `yellow garage opening blocked after occlusion repair, x=${yGarIn.x.toFixed(2)}`);
const gStair = walk(nuke, {x: nuke.houses.green.stairX, y: 0, z: nuke.houses.green.stairStart - 0.45}, Math.PI, 3.2);
assert(gStair.maxY >= NUKE_PARAMS.upperTop - 0.02, `green interior stairs failed maxY=${gStair.maxY}`);
console.log('[PASS] nuketown garage openings and interior stairs remain walkable');

const sh = buildShootHouseWorld();
const shSight = makeSight(sh);
assertSpawnsClear(sh, 'shoot-house');
const cars = [
  [-8.7, -1.4, 0.55, 4.2],
  [-6.4, -4.6, -0.7, 3.8],
  [-10.3, -5.8, 0.25, 3.6],
];
for (const [x, z, yaw] of cars) {
  const dirX = Math.cos(yaw), dirZ = -Math.sin(yaw);
  expectBlocked(
    shSight,
    {x: x - dirX * 1.6, y: 1.35, z: z - dirZ * 1.6},
    {x: x + dirX * 1.6, y: 1.35, z: z + dirZ * 1.6},
    `shoot-house wreck cabin at (${x},${z}) y=1.35`,
  );
  expectBlocked(
    shSight,
    {x: x - dirX * 1.6, y: 1.20, z: z - dirZ * 1.6},
    {x: x + dirX * 1.6, y: 1.20, z: z + dirZ * 1.6},
    `shoot-house wreck body at (${x},${z}) y=1.20`,
  );
}
expectBlocked(
  shSight,
  {x: -8.15 - 1.4, y: 2.4, z: 1.55},
  {x: -8.15 + 1.4, y: 2.4, z: 1.55},
  'shoot-house heli fuselage',
);
// Thin overhead rotor blades sit at y=3.55 and are documented non-cover.
expectClear(
  shSight,
  {x: -8.15 - 3.4, y: 3.55, z: 1.55},
  {x: -8.15 + 3.4, y: 3.55, z: 1.55},
  'shoot-house heli rotor exception remains non-cover',
);
expectClear(
  shSight,
  {x: 0.0, y: EYE, z: 15.4},
  {x: 0.0, y: EYE, z: 4.2},
  'shoot-house central mid sightline',
);
console.log('[PASS] shoot-house cabin roofs block y=1.35; body still blocks y=1.20; heli rotors stay documented non-cover');

const southOffice = walk(sh, {x: -9.3, y: 0, z: 7.35}, -Math.PI / 2, 5, q => q.x > -0.15 && q.y > 2.7);
assert(southOffice.maxY >= 2.86 && southOffice.y >= 2.86, `south office stair failed y=${southOffice.y.toFixed(2)} maxY=${southOffice.maxY.toFixed(2)}`);
const northOffice = walk(sh, {x: 12.0, y: 0, z: 10.85}, Math.PI / 2, 5, q => q.x < 2.9 && q.y > 2.7);
assert(northOffice.maxY >= 2.86 && northOffice.y >= 2.86, `north office stair failed y=${northOffice.y.toFixed(2)} maxY=${northOffice.maxY.toFixed(2)}`);
console.log('[PASS] shoot-house office stairs remain walkable');

const coco = buildCoconutWorld();
const cocoSight = makeSight(coco);
assertSpawnsClear(coco, 'coconut');
expectBlocked(
  cocoSight,
  {x: 1.60, y: 4.26, z: -11.20},
  {x: 1.60, y: 4.26, z: -12.05},
  'coconut north terrace rail',
);
expectBlocked(
  cocoSight,
  {x: -1.60, y: 4.26, z: 11.20},
  {x: -1.60, y: 4.26, z: 12.05},
  'coconut south terrace rail',
);
expectBlocked(
  cocoSight,
  {x: 1.60, y: 3.50, z: -11.20},
  {x: 1.60, y: 3.50, z: -12.05},
  'coconut north parapet below rail',
);
expectClear(
  cocoSight,
  {x: 1.60, y: 4.48, z: -11.20},
  {x: 1.60, y: 4.48, z: -12.05},
  'coconut terrace sight over the thin rail',
);
expectBlocked(
  cocoSight,
  {x: -12.38 - 0.6, y: 1.32, z: 6.95},
  {x: -12.38 + 0.6, y: 1.32, z: 6.95},
  'coconut decorative backed door still blocked by wall',
);
expectClear(
  cocoSight,
  {x: 0.65, y: EYE, z: -3.5},
  {x: -0.65, y: EYE, z: 3.5},
  'coconut 1F opposing window sightline',
);
expectClear(
  cocoSight,
  {x: -4.5, y: COCONUT_PARAMS.upperTop + EYE, z: -2.6 + 0.8},
  {x: -4.5, y: COCONUT_PARAMS.upperTop + EYE, z: -2.6 - 0.8},
  'coconut 2F south window pane',
);
console.log('[PASS] coconut terrace rails block; parapet/backed door stay solid; intended window openings stay open');

const cocoStair = walk(coco, {x: -6.2, y: 0, z: -10.66}, -Math.PI / 2, 2.8, u => u.x >= 0.5 && u.y >= COCONUT_PARAMS.upperTop - 0.02);
assert(cocoStair.maxY >= COCONUT_PARAMS.upperTop - 0.02 && cocoStair.x >= 0.5, `coconut north stairs failed x=${cocoStair.x.toFixed(2)} maxY=${cocoStair.maxY.toFixed(2)}`);
console.log('[PASS] coconut mansion stairs remain walkable');

const desert = buildDesertTdWorld();
const desertSight = makeSight(desert);
assertSpawnsClear(desert, 'desert-td');
expectBlocked(
  desertSight,
  {x: -15.02, y: EYE, z: -7.95},
  {x: -15.02, y: EYE, z: -7.25},
  'desert-td projected stone pier grazing ray',
);
expectBlocked(
  desertSight,
  {x: -15.40, y: EYE, z: -7.6},
  {x: -14.70, y: EYE, z: -7.6},
  'desert-td pier backing wall',
);
expectClear(
  desertSight,
  {x: -14.40, y: EYE, z: -7.95},
  {x: -14.40, y: EYE, z: -7.25},
  'desert-td main lane beside pier',
);
expectBlocked(
  desertSight,
  {x: -17.40, y: EYE, z: -0.40},
  {x: -17.40, y: EYE, z: 0.40},
  'desert-td west boundary column grazing ray',
);
expectClear(
  desertSight,
  {x: -16.30, y: 2.52 + EYE, z: -7.5},
  {x: -16.30, y: 2.52 + EYE, z: 7.5},
  'desert-td side-bridge walk lane',
);
console.log('[PASS] desert-td stone pier and west boundary columns block grazing rays; lanes stay open');

const desertLane = walk(desert, {x: -11.1, y: 0, z: 14.5}, 0, 7.2, u => u.z <= -14.0);
assert(desertLane.z <= -14.0 && desertLane.maxY < 0.05, `desert-td main lane walk failed z=${desertLane.z.toFixed(2)}`);
console.log('[PASS] desert-td main lane remains walkable');

console.log('ALL FOUR-MAP OCCLUSION AUDITS PASSED');
console.log('Documented exceptions: shoot-house heli rotor blades; coconut shutters/awnings/trim and backed fake doors; nuketown unframed side/garage windows; distant boundary scenery that is already backed by walls.');
