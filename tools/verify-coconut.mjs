import * as T from '../three.module.js';
import {buildCoconutWorld, COCONUT_PARAMS} from '../coconut-world.js';
import {createMatch} from '../match.js';

const PLAYER_RADIUS = 0.32;
const PLAYER_HEIGHT = 1.74;
const STEP = 0.22;
const STEP_DT = 1 / 60;

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function isFiniteNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function inBounds(x, z, b, margin = 0) {
  return x >= b.minX + margin && x <= b.maxX - margin && z >= b.minZ + margin && z <= b.maxZ - margin;
}

function footprint(x, z, s, r = PLAYER_RADIUS) {
  const yaw = s.yaw || 0;
  const c = Math.cos(yaw), n = Math.sin(yaw);
  const dx = x - s.x, dz = z - s.z;
  const ex = Math.max(0, Math.abs(dx * c - dz * n) - s.w / 2);
  const ez = Math.max(0, Math.abs(dx * n + dz * c) - s.d / 2);
  return ex * ex + ez * ez < r * r;
}

function overlapsSolid(x, z, y, s, r = PLAYER_RADIUS) {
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

// Replicate match.js multi-layer navigation graph to verify full connectivity
function buildNavGraph(world) {
  const {minX, maxX, minZ, maxZ} = world.bounds;
  const step = 0.9;
  const cols = Math.floor((maxX - minX) / step);
  const rows = Math.floor((maxZ - minZ) / step);
  const colliders = world.solids.map(s => {
    const yaw = s.yaw || 0;
    return {...s, c: Math.cos(yaw), n: Math.sin(yaw)};
  });
  const treads = colliders.filter(s => s.walkSurface);
  const fp = (x, z, s) => {
    const dx = x - s.x, dz = z - s.z;
    const ex = Math.max(0, Math.abs(dx * s.c - dz * s.n) - s.w / 2);
    const ez = Math.max(0, Math.abs(dx * s.n + dz * s.c) - s.d / 2);
    return ex * ex + ez * ez < PLAYER_RADIUS * PLAYER_RADIUS;
  };
  const clear = (x, z, h) =>
    inBounds(x, z, world.bounds, PLAYER_RADIUS) &&
    !colliders.some(s => s.bottom < h + PLAYER_HEIGHT && s.top > h + 0.001 && fp(x, z, s));
  const treadH = (x, z, maxTop) => {
    let h = 0;
    for (const s of treads) if (s.top <= maxTop && s.top > h && fp(x, z, s)) h = s.top;
    return h;
  };

  const cellNodes = Array.from({length: cols * rows}, () => []);
  const nodeX = [], nodeZ = [], nodeH = [], nodeCell = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = minX + (c + 0.5) * step;
      const cz = minZ + (r + 0.5) * step;
      const candidates = [0];
      for (const s of treads) if (fp(cx, cz, s)) candidates.push(s.top);
      candidates.sort((a, b) => a - b);
      let last = -999;
      for (const h of candidates) {
        if (h - last < 0.03) continue;
        last = h;
        if (clear(cx, cz, h)) {
          const id = nodeX.length;
          nodeX.push(cx); nodeZ.push(cz); nodeH.push(h); nodeCell.push(r * cols + c);
          cellNodes[r * cols + c].push(id);
        }
      }
    }
  }
  const n = nodeX.length;
  const links = Array.from({length: n}, () => []);
  const canSegment = (x0, z0, h0, x1, z1, h1, samples) => {
    let prev = h0;
    for (let k = 1; k <= samples; k++) {
      const t = k / samples;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const h = treadH(x, z, prev + STEP);
      if (h > prev + STEP || !clear(x, z, h)) return false;
      prev = h;
    }
    return Math.abs(prev - h1) <= STEP;
  };
  const dirs = [[0, 1], [0, -1], [-1, 0], [1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let at = 0; at < n; at++) {
    const cell = nodeCell[at], c0 = cell % cols, r0 = Math.floor(cell / cols);
    for (const [dc, dr] of dirs) {
      const c1 = c0 + dc, r1 = r0 + dr;
      if (c1 < 0 || c1 >= cols || r1 < 0 || r1 >= rows) continue;
      const nextList = cellNodes[r1 * cols + c1];
      if (!nextList.length) continue;
      if (dc && dr) {
        const s1 = cellNodes[r0 * cols + c1], s2 = cellNodes[r1 * cols + c0];
        if (!s1.some(id => Math.abs(nodeH[id] - nodeH[at]) <= STEP) ||
            !s2.some(id => Math.abs(nodeH[id] - nodeH[at]) <= STEP)) continue;
      }
      const samples = dc && dr ? 8 : 6;
      for (const next of nextList) {
        if (canSegment(nodeX[at], nodeZ[at], nodeH[at], nodeX[next], nodeZ[next], nodeH[next], samples)) {
          links[at].push(next);
        }
      }
    }
  }
  const nearest = (x, z, y) => {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const dh = Math.abs(nodeH[i] - y);
      if (dh > 0.45) continue;
      const d = (nodeX[i] - x) ** 2 + (nodeZ[i] - z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return {id: best, dist: Math.sqrt(bestD)};
  };
  const reachableFrom = (startId) => {
    const vis = new Uint8Array(n);
    const q = [startId];
    vis[startId] = 1;
    let head = 0;
    while (head < q.length) {
      const u = q[head++];
      for (const v of links[u]) {
        if (!vis[v]) { vis[v] = 1; q.push(v); }
      }
    }
    return vis;
  };
  return {n, nodeX, nodeZ, nodeH, links, nearest, reachableFrom};
}

// =========================================================================
// 1. Headless Interface & Structural Audit
// =========================================================================
const world = buildCoconutWorld();
assert(world && world.id === 'coconut', `Expected id='coconut', got ${world?.id}`);
const P = world.params || COCONUT_PARAMS;
const {bounds} = world;
for (const k of ['minX', 'maxX', 'minZ', 'maxZ']) {
  assert(isFiniteNum(bounds[k]), `bounds.${k} must be finite`);
}
assert(bounds.minX < bounds.maxX && bounds.minZ < bounds.maxZ, 'bounds min must be < max');
assert(Array.isArray(world.solids) && world.solids.length > 0, 'solids must be non-empty');
world.solids.forEach((s, i) => {
  for (const k of ['x', 'z', 'w', 'd', 'bottom', 'top']) {
    assert(isFiniteNum(s[k]), `solids[${i}].${k} must be finite`);
  }
  assert(s.w > 0 && s.d > 0 && s.bottom < s.top, `solids[${i}] invalid dimensions`);
});
assert(Array.isArray(world.vents) && world.vents.length === 0, 'coconut must not fabricate fake vents');
assert(Array.isArray(world.ffaSpawns) && world.ffaSpawns.length >= 12, 'coconut ffaSpawns must have >= 12 points');
world.ffaSpawns.forEach((sp, i) => {
  const y = sp.y ?? 0;
  assert(inBounds(sp.x, sp.z, bounds, PLAYER_RADIUS), `coconut ffaSpawns[${i}] out of bounds`);
  const hit = world.solids.find(s => overlapsSolid(sp.x, sp.z, y, s, PLAYER_RADIUS, true));
  assert(!hit, `coconut ffaSpawns[${i}] (${sp.x},${sp.z},y=${y}) overlaps solid at (${hit?.x},${hit?.z})`);
});
assert(world.capabilities?.modes?.includes('tdm'), 'capabilities.modes must include tdm');

// Spawns validation: 2 teams × >=8, in-bounds, no solid collision, non-overlapping
assert(Array.isArray(world.spawns) && world.spawns.length === 2, 'spawns must have 2 teams');
for (let t = 0; t < 2; t++) {
  const list = world.spawns[t];
  assert(list.length >= 8, `Team ${t} spawns must be >= 8, got ${list.length}`);
  for (let i = 0; i < list.length; i++) {
    const sp = list[i];
    const y = sp.y ?? 0;
    assert(isFiniteNum(sp.x) && isFiniteNum(sp.z) && isFiniteNum(y), `spawns[${t}][${i}] non-finite`);
    assert(inBounds(sp.x, sp.z, bounds, PLAYER_RADIUS), `spawns[${t}][${i}] out of bounds`);
    const hit = world.solids.find(s => overlapsSolid(sp.x, sp.z, y, s));
    assert(!hit, `spawns[${t}][${i}] (${sp.x},${sp.z}) overlaps solid at (${hit?.x},${hit?.z})`);
    for (let j = i + 1; j < list.length; j++) {
      const d = Math.hypot(sp.x - list[j].x, sp.z - list[j].z);
      assert(d >= 1.2, `spawns[${t}] indices ${i} and ${j} too close: ${d.toFixed(2)}m`);
    }
  }
}

// AI config validation
assert(Array.isArray(world.ai.lanes) && world.ai.lanes.length === 3, 'ai.lanes must have 3 values');
for (const lx of world.ai.lanes) {
  assert(isFiniteNum(lx) && lx >= bounds.minX && lx <= bounds.maxX, `lane ${lx} out of bounds`);
}
assert(Array.isArray(world.ai.snipers) && world.ai.snipers.length === 2, 'ai.snipers must have 2 teams');
for (let t = 0; t < 2; t++) {
  assert(world.ai.snipers[t].length >= 2, `ai.snipers[${t}] must have >= 2 spots`);
  for (const pt of world.ai.snipers[t]) {
    assert(inBounds(pt.x, pt.z, bounds, PLAYER_RADIUS), `sniper (${pt.x},${pt.z}) out of bounds`);
    const hit = world.solids.find(s => overlapsSolid(pt.x, pt.z, pt.y ?? 0, s));
    assert(!hit, `sniper (${pt.x},${pt.z},y=${pt.y ?? 0}) overlaps solid at (${hit?.x},${hit?.z},top=${hit?.top})`);
  }
}
for (const pt of world.ai.upperAnchors || []) {
  const hit = world.solids.find(s => overlapsSolid(pt.x, pt.z, pt.y ?? 0, s));
  assert(!hit, `upperAnchor (${pt.x},${pt.z},y=${pt.y}) overlaps solid at (${hit?.x},${hit?.z},top=${hit?.top})`);
}
console.log(`[PASS] Headless interface & solid/spawn/AI audit (solids=${world.solids.length}, spawns=[${world.spawns[0].length},${world.spawns[1].length}], vents=${world.vents.length})`);

// =========================================================================
// 2. Sightline & Spawn Safety Audit
// =========================================================================
const hasLOS = makeRayChecker(world);
const crossHalfThreats = [
  {name: 'mid-alley-center', x: 0, y: 1.60, z: 0},
  {name: 'mid-alley-west', x: -8.5, y: 1.60, z: 0},
  {name: 'mid-alley-east', x: 8.5, y: 1.60, z: 0},
  {name: 'west-side-2f-win', x: -13.6, y: P.upperTop + 1.60, z: 0.5},
  {name: 'east-side-2f-win', x: 13.6, y: P.upperTop + 1.60, z: -0.5},
  {name: 'north-mansion-2f-center', x: -0.4, y: P.upperTop + 1.60, z: -3.4},
  {name: 'south-mansion-2f-center', x: 0.4, y: P.upperTop + 1.60, z: 3.4},
  {name: 'north-mansion-1f-win1', x: 0.65, y: 1.60, z: -3.4},
  {name: 'south-mansion-1f-win1', x: -0.65, y: 1.60, z: 3.4},
];
let spawnLeaks = 0;
for (let team = 0; team < 2; team++) {
  for (let i = 0; i < world.spawns[team].length; i++) {
    const sp = world.spawns[team][i];
    const spEye = {x: sp.x, y: (sp.y ?? 0) + 1.60, z: sp.z};
    for (const tp of crossHalfThreats) {
      if (hasLOS(tp, spEye)) {
        console.error(`[SPAWN LEAK] team=${team} spawn[${i}] (${sp.x},${sp.z}) visible from ${tp.name}`);
        spawnLeaks++;
      }
    }
    for (const opp of world.spawns[1 - team]) {
      if (hasLOS({x: opp.x, y: (opp.y ?? 0) + 1.60, z: opp.z}, spEye)) {
        console.error(`[SPAWN-TO-SPAWN LEAK] team=${team} spawn[${i}] sees opposing spawn (${opp.x},${opp.z})`);
        spawnLeaks++;
      }
    }
  }
}
assert(spawnLeaks === 0, `Found ${spawnLeaks} spawn sightline leaks!`);

// Iconic sightlines MUST be open (room.png, upstairs-window.png, 2F cross-alley)
assert(
  hasLOS({x: 0.65, y: 1.60, z: -3.5}, {x: -0.65, y: 1.60, z: 3.5}),
  'North 1F window must see South 1F window diagonally across central alley (room.png)!'
);
assert(
  hasLOS({x: -13.6, y: P.upperTop + 1.60, z: 0.5}, {x: 13.6, y: P.upperTop + 1.60, z: -0.5}),
  'West Side Room 2F sniper window must see East Side Room 2F sniper window down central alley (upstairs-window.png)!'
);
assert(
  hasLOS({x: -0.4, y: P.upperTop + 1.60, z: -3.4}, {x: 0.4, y: P.upperTop + 1.60, z: 3.4}),
  'North 2F center window must see South 2F center window!'
);
// Vertical occlusion: 2F floor blocks shooting down into 1F
assert(
  !hasLOS({x: 1.0, y: P.upperTop + 1.60, z: -5.0}, {x: 1.0, y: 1.40, z: -5.0}),
  'North Mansion 2F floor slab must block shooting through floor to 1F!'
);
assert(
  !hasLOS({x: -14.5, y: P.upperTop + 1.60, z: 0.5}, {x: -14.5, y: 1.40, z: 0.5}),
  'West Side Room 2F floor slab must block shooting through floor to 1F!'
);
// Window sill crouch protection
assert(
  !hasLOS({x: -13.6, y: P.upperTop + 0.85, z: 0.5}, {x: 13.6, y: P.upperTop + 1.40, z: -0.5}),
  'West Side Room 2F window sill must shield crouched player!'
);
console.log('[PASS] Spawn safety (0/16 leaks), iconic window sightlines, and 2F floor occlusion verified');

// =========================================================================
// 3. Multi-Layer NavGraph Reachability Audit
// =========================================================================
const nav = buildNavGraph(world);
const startNode = nav.nearest(world.spawns[0][0].x, world.spawns[0][0].z, 0);
assert(startNode.id >= 0 && startNode.dist < 1.0, 'Team 0 spawn[0] not on nav graph');
const vis = nav.reachableFrom(startNode.id);

const keyPoints = [
  ...world.spawns[0].map((sp, i) => ({label: `T0-spawn[${i}]`, x: sp.x, y: sp.y ?? 0, z: sp.z})),
  ...world.spawns[1].map((sp, i) => ({label: `T1-spawn[${i}]`, x: sp.x, y: sp.y ?? 0, z: sp.z})),
  ...world.ai.snipers[0].map((sp, i) => ({label: `T0-sniper[${i}]`, x: sp.x, y: sp.y ?? 0, z: sp.z})),
  ...world.ai.snipers[1].map((sp, i) => ({label: `T1-sniper[${i}]`, x: sp.x, y: sp.y ?? 0, z: sp.z})),
  ...world.ai.upperAnchors.map((sp, i) => ({label: `upperAnchor[${i}]`, x: sp.x, y: sp.y ?? 0, z: sp.z})),
  {label: 'NW-pavilion-center', x: -14.6, y: 0, z: -12.6},
  {label: 'SE-pavilion-center', x: 14.6, y: 0, z: 12.6},
  {label: 'Central-alley-mid', x: 0, y: 0, z: 0},
  {label: 'North-mansion-1F-room', x: 1.5, y: 0, z: -4.8},
  {label: 'South-mansion-1F-room', x: -1.5, y: 0, z: 4.8},
  {label: 'North-mansion-2F-terrace', x: 1.6, y: P.upperTop, z: -9.6},
  {label: 'South-mansion-2F-terrace', x: -1.6, y: P.upperTop, z: 9.6},
  {label: 'West-side-room-1F', x: -14.6, y: 0, z: 4.0},
  {label: 'East-side-room-1F', x: 14.6, y: 0, z: -4.0},
  {label: 'West-side-room-2F', x: -14.6, y: P.upperTop, z: 0.5},
  {label: 'East-side-room-2F', x: 14.6, y: P.upperTop, z: -0.5},
];
for (const pt of keyPoints) {
  const near = nav.nearest(pt.x, pt.z, pt.y);
  assert(near.id >= 0 && near.dist < 1.2, `Key point ${pt.label} (${pt.x},${pt.y},${pt.z}) missing nav node (dist=${near.dist.toFixed(2)})`);
  assert(vis[near.id] === 1, `Key point ${pt.label} (${pt.x},${pt.y},${pt.z}) is UNREACHABLE from Team 0 spawn!`);
}
const upperNodes = nav.nodeH.filter(h => h >= P.upperTop - 0.1).length;
console.log(`[PASS] Multi-layer navgraph connectivity: all ${keyPoints.length} key points reachable (total nodes=${nav.n}, 2F nodes=${upperNodes})`);

// =========================================================================
// 4. Physical Player Traversal Tests (No Jump Required!)
// =========================================================================
{
  const {scene, camera, fx, view} = makeStubs();
  const match = createMatch({scene, camera, world: {...world, fx}, view, emit: () => {}});
  match.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0});
  const p = match.state.player;
  for (const b of match.state.actors) Object.assign(b, {alive: false, respawn: 999});

  const walkTest = (label, start, yaw, ticks, checkFn) => {
    Object.assign(p, {x: start.x, y: start.y, z: start.z, yaw, vx: 0, vz: 0, shield: 99});
    match.input('forward', true);
    match.input('sprint', true);
    let maxY = start.y;
    for (let t = 0; t < ticks; t++) {
      match.update(STEP_DT);
      if (p.y > maxY) maxY = p.y;
    }
    match.input('forward', false);
    match.input('sprint', false);
    checkFn(p, maxY);
    console.log(`[PASS] Walk test ${label}: ended at (${p.x.toFixed(2)}, y=${p.y.toFixed(2)}, ${p.z.toFixed(2)}), maxY=${maxY.toFixed(2)}`);
  };

  // (A) North Mansion wooden staircase 1F -> 2F terrace (walking East, yaw = -Math.PI/2)
  walkTest('North Mansion stairs 1F->2F', {x: -6.2, y: 0, z: -10.66}, -Math.PI / 2, 160, (u, maxY) => {
    assert(maxY >= P.upperTop - 0.02 && u.x >= 0.5, `North stairs failed: x=${u.x.toFixed(2)}, maxY=${maxY.toFixed(2)}`);
  });
  // (B) South Mansion wooden staircase 1F -> 2F terrace (walking West, yaw = +Math.PI/2)
  walkTest('South Mansion stairs 1F->2F', {x: 6.2, y: 0, z: 10.66}, Math.PI / 2, 160, (u, maxY) => {
    assert(maxY >= P.upperTop - 0.02 && u.x <= -0.5, `South stairs failed: x=${u.x.toFixed(2)}, maxY=${maxY.toFixed(2)}`);
  });
  // (C) West Side Room wooden staircase 1F -> 2F sniper gallery (walking North, yaw = 0)
  walkTest('West Side Room stairs 1F->2F', {x: -17.5, y: 0, z: 8.5}, 0, 160, (u, maxY) => {
    assert(maxY >= P.upperTop - 0.02 && u.z <= 1.8, `West side stairs failed: z=${u.z.toFixed(2)}, maxY=${maxY.toFixed(2)}`);
  });
  // (D) East Side Room wooden staircase 1F -> 2F sniper gallery (walking South, yaw = Math.PI)
  walkTest('East Side Room stairs 1F->2F', {x: 17.5, y: 0, z: -8.5}, Math.PI, 160, (u, maxY) => {
    assert(maxY >= P.upperTop - 0.02 && u.z >= -1.8, `East side stairs failed: z=${u.z.toFixed(2)}, maxY=${maxY.toFixed(2)}`);
  });
  // (E) West Side Room 1F South->North pass-through
  walkTest('West Side Room 1F pass-through', {x: -14.6, y: 0, z: 10.6}, 0, 200, (u) => {
    assert(u.z <= -2.2 && u.y < 0.05, `West side room pass-through failed: z=${u.z.toFixed(2)}, y=${u.y.toFixed(2)}`);
  });
  // (F) NW Pavilion straight N->S walk-through
  walkTest('NW Pavilion N->S archways', {x: -14.6, y: 0, z: -17.0}, Math.PI, 140, (u) => {
    assert(u.z >= -8.0 && u.y < 0.05, `NW pavilion walk-through failed: z=${u.z.toFixed(2)}`);
  });
  // (G) Ceiling jump clamp inside North Mansion 1F
  Object.assign(p, {x: 1.5, y: 0, z: -5.0, yaw: 0, vx: 0, vz: 0, shield: 99});
  match.input('jump', true);
  let maxHeadY = PLAYER_HEIGHT;
  for (let t = 0; t < 60; t++) {
    match.update(STEP_DT);
    maxHeadY = Math.max(maxHeadY, p.y + PLAYER_HEIGHT);
  }
  match.input('jump', false);
  assert(maxHeadY <= P.upperBot + 0.02 && p.y === 0, `1F jump clipped ceiling: maxHeadY=${maxHeadY.toFixed(2)} > ${P.upperBot}`);
  console.log(`[PASS] 1F ceiling jump clamp verified (maxHeadY=${maxHeadY.toFixed(2)}m <= ${P.upperBot}m)`);
  match.dispose();
}

// =========================================================================
// 5. Multi-Scale TDM Simulation Audit (3v3, 4v4, 6v6, 8v8 × 3 seeds = 12 matches)
// =========================================================================
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const origRandom = Math.random;
const reportRows = [];
for (const size of [3, 4, 6, 8]) {
  for (let run = 0; run < 3; run++) {
    const seed = 201000 + size * 100 + run * 17;
    Math.random = seededRandom(seed);
    const teamChoice = run % 2; // alternate team 0 & team 1
    const {scene, camera, fx, view} = makeStubs();
    const events = [];
    const match = createMatch({
      scene,
      camera,
      world: {...world, fx},
      view,
      emit: (ev, payload) => {
        if (ev === 'kill') events.push(payload);
      },
    });
    match.start({mode: 'tdm', size, goal: 30, diff: 'normal', team: teamChoice});
    const allUnits = [match.state.player, ...match.state.actors];
    assert(allUnits.length === size * 2, `Expected ${size * 2} units in ${size}v${size}`);

    let ticks = 0;
    const maxTicks = 300 * 60;
    let firstKillSec = null;
    const laneSamples = {west: 0, center: 0, east: 0};
    const upperVisitors = new Set();
    let quickSpawnDeaths = 0;
    let totalDeaths = 0;
    const lastAliveTick = new Map();
    const spawnTick = new Map();
    for (const u of allUnits) {
      lastAliveTick.set(u.id, true);
      spawnTick.set(u.id, 0);
    }

    const startWall = performance.now();
    while (match.state.phase !== 'ended' && ticks < maxTicks) {
      match.update(STEP_DT);
      ticks++;
      if (firstKillSec === null && (match.state.score[0] > 0 || match.state.score[1] > 0)) {
        firstKillSec = +(ticks * STEP_DT).toFixed(2);
      }
      if (ticks % 30 === 0) {
        for (const u of allUnits) {
          for (const k of ['x', 'y', 'z', 'yaw']) {
            assert(Number.isFinite(u[k]), `Non-finite ${k} for unit ${u.id} at tick ${ticks}`);
          }
          assert(inBounds(u.x, u.z, bounds, -0.05), `Unit ${u.id} out of bounds (${u.x.toFixed(2)}, ${u.z.toFixed(2)})`);
          if (u.alive && Math.abs(u.z) < 16) {
            if (u.x < -7.0) laneSamples.west++;
            else if (u.x > 7.0) laneSamples.east++;
            else laneSamples.center++;
          }
          if (u.alive && u.y >= P.upperTop - 0.15) upperVisitors.add(u.id);
        }
      }
      for (const u of allUnits) {
        const wasAlive = lastAliveTick.get(u.id);
        if (wasAlive && !u.alive) {
          totalDeaths++;
          const lifeSec = (ticks - (spawnTick.get(u.id) ?? 0)) * STEP_DT;
          if (lifeSec <= 2.0) quickSpawnDeaths++;
        } else if (!wasAlive && u.alive) {
          spawnTick.set(u.id, ticks);
        }
        lastAliveTick.set(u.id, u.alive);
      }
    }
    const wallMs = Math.round(performance.now() - startWall);
    assert(match.state.phase === 'ended', `${size}v${size} seed=${seed} did not finish within 240s, score=${JSON.stringify(match.state.score)}`);
    const [s0, s1] = match.state.score;
    assert(s0 > 0 && s1 > 0, `${size}v${size} seed=${seed} one-sided 0 score: ${s0}-${s1}`);

    const totalLane = Math.max(1, laneSamples.west + laneSamples.center + laneSamples.east);
    reportRows.push({
      mode: `${size}v${size}`,
      seed,
      playerTeam: teamChoice,
      score: `${s0}-${s1}`,
      simSec: +(ticks * STEP_DT).toFixed(1),
      firstKillSec,
      upperBotCount: upperVisitors.size,
      quickDeathRate: +((quickSpawnDeaths / Math.max(1, totalDeaths)) * 100).toFixed(1),
      lanesPct: `${Math.round(laneSamples.west / totalLane * 100)}/${Math.round(laneSamples.center / totalLane * 100)}/${Math.round(laneSamples.east / totalLane * 100)}`,
      wallMs,
    });
    match.dispose();
  }
}
Math.random = origRandom;

console.log('\n[PASS] Multi-scale TDM simulation matrix (12/12 matches completed):');
for (const r of reportRows) {
  console.log(
    `  ${r.mode} seed=${r.seed} (team=${r.playerTeam}): score=${r.score}, sim=${r.simSec}s, firstKill=${r.firstKillSec}s, 2F_units=${r.upperBotCount}, death<=2s=${r.quickDeathRate}%, W/C/E=${r.lanesPct}%, wall=${r.wallMs}ms`
  );
}
console.log('\nALL COCONUT ISLAND VERIFICATIONS PASSED!');
