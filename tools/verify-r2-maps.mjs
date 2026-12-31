// Exercise the current lobby rules and real movement code on both revised maps.
import assert from 'node:assert/strict';
import * as T from '../three.module.js';
import {createMatch} from '../match.js';
import {maps, mapIdsForMode, normalizeMapId} from '../maps.js';
import {matchRules} from '../match-rules.js';

function makeMatch(world) {
  const noop = () => {};
  const fx = new Proxy({reset: noop}, {get: (t, k) => t[k] ?? noop});
  return createMatch({
    scene: new T.Scene(), camera: new T.PerspectiveCamera(78, 1, .05, 400),
    world: {...world, fx}, view: new Proxy({}, {get: () => noop}), emit: noop,
  });
}

function overlaps(p, s) {
  const c = Math.cos(s.yaw || 0), n = Math.sin(s.yaw || 0);
  const dx = p.x - s.x, dz = p.z - s.z;
  const ex = Math.max(0, Math.abs(dx * c - dz * n) - s.w / 2);
  const ez = Math.max(0, Math.abs(dx * n + dz * c) - s.d / 2);
  return s.bottom < p.y + 1.74 && s.top > p.y + .001 && Math.hypot(ex, ez) < .32;
}

const modes = ['tdm', 'sniper', 'headshot', 'knife', 'pistol', 'duel', 'ffa', 'gunGame'];
assert.deepEqual(mapIdsForMode('breach'), ['breach']);
let runs = 0;
for (const id of ['nuketown', 'shoot-house']) {
  const world = maps[id].build();
  assert.equal(normalizeMapId(id, 'breach'), 'breach');
  for (const mode of modes) {
    assert(mapIdsForMode(mode).includes(id));
    assert.equal(normalizeMapId(id, mode), id);
    const rules = matchRules[mode];
    const sizes = rules.playerChoices ?? rules.sizes ??
      (['tdm', 'sniper', 'headshot'].includes(mode) ? [3, 4, 6, 8] : [rules.size]);
    for (const size of sizes) {
      const label = id + '/' + mode + '/' + size;
      const m = makeMatch(world);
      try {
        m.start({map: id, mode, team: 0, size, players: size, goal: rules.goal, diff: 'normal'});
        const state = m.state, units = [state.player, ...state.actors];
        assert.equal(state.map, id, label);
        assert.equal(state.mode, mode, label);
        assert.equal(state.phase, 'playing', label);
        assert.equal(units.length, rules.solo ? size : size * 2, label);
        for (const u of units) {
          assert(u.alive && !world.solids.some(s => overlaps(u, s)), label + ' spawn ' + u.id);
        }
        for (let tick = 0; tick < 600; tick++) {
          m.update(1 / 60);
          if (tick % 30 === 0) for (const u of units) {
            assert([u.x, u.y, u.z, u.yaw].every(Number.isFinite), label);
          }
        }
        console.log('PASS', label, units.length, 'players');
        runs++;
      } finally { m.dispose(); }
    }
  }
}

function walk(world, x, z, yaw, seconds) {
  const m = makeMatch(world);
  try {
    m.start({mode: 'tdm', size: 3, goal: 50, diff: 'easy', team: 0});
    for (const bot of m.state.actors) Object.assign(bot, {alive: false, respawn: 999});
    const p = Object.assign(m.state.player, {x, z, y: 0, yaw, vx: 0, vz: 0, shield: 99});
    m.input('forward', true);
    let maxY = 0;
    for (let tick = 0; tick < seconds * 60; tick++) {
      m.update(1 / 60);
      maxY = Math.max(maxY, p.y);
    }
    return {x: p.x, y: p.y, z: p.z, maxY};
  } finally { m.dispose(); }
}

for (const sign of [-1, 1]) {
  const b = walk(maps['shoot-house'].build(), 0, sign * 21.8, sign > 0 ? 0 : Math.PI, 1.2);
  assert(Math.abs(b.y - .72) < .01, 'gate bench ' + sign);
  const yaw = -1.30, cx = 2.5 - 1.29 * Math.sin(yaw), cz = 2.25 - 1.29 * Math.cos(yaw);
  const x = cx + sign * 3.25 * Math.cos(yaw), z = cz - sign * 3.25 * Math.sin(yaw);
  const a = walk(maps.nuketown.build(), x, z, Math.atan2(x - cx, z - cz), 1.35);
  assert(a.maxY > .53 && (a.z - cz) * sign < -1.3, 'cargo crossing ' + sign);
  console.log('PASS', sign, 'bench', b, 'cargo', a);
}
console.log('PASS', runs, 'mode/size combinations, breach exclusion and bidirectional traversal');
