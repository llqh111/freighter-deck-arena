import assert from 'node:assert/strict';
import * as T from '../three.module.js';
import {createBreachRound, breachRules} from '../breach-round.js';
import {buildBreachWorld} from '../breach-world.js';
import {createMatch} from '../match.js';

const dt = 1 / 60;
const world = buildBreachWorld();
const actor = (team, x = 0, z = world.site.z) => ({team, x, y: 0, z, alive: true});
const attacker = actor(1);
const mate = actor(1, 5, world.site.z); // start outside auto-pickup radius so drop is observable
const defender = actor(0);
const units = [attacker, mate, defender];
const tick = (round, seconds, acting) => {
  for (let i = 0; i < Math.round(seconds / dt) && round.phase === 'live'; i++) {
    round.tick(dt, units, a => a === acting);
  }
};
const rules = () => {
  units.forEach(a => a.alive = true);
  attacker.x = 0; attacker.z = world.site.z;
  mate.x = 5; mate.z = world.site.z;
  defender.x = 0; defender.z = world.site.z;
  const round = createBreachRound(world.site);
  round.attack = 1;
  round.reset(attacker);
  assert.equal(round.phase, 'prep');
  for (let i = 0; i < Math.ceil((breachRules.prep + .1) / dt) && round.phase === 'prep'; i++) {
    round.tick(dt, units, () => false);
  }
  assert.equal(round.phase, 'live');
  return round;
};

{
  const round = rules();
  attacker.alive = false;
  tick(round, .1);
  assert.equal(round.bomb.status, 'dropped');
  assert.equal(round.available(defender), null);
  // Mate steps onto dropped bomb -> auto-pickup
  mate.x = 0; mate.z = world.site.z;
  tick(round, .1);
  assert.equal(round.bomb.carrier, mate);
  tick(round, 1, mate);
  assert.ok(round.progress > 0);
  tick(round, .1);
  assert.equal(round.progress, 0);
  tick(round, breachRules.plant + .1, mate);
  assert.equal(round.bomb.status, 'planted');
  assert.ok(round.remaining > breachRules.fuse - .2);
  mate.alive = false;
  tick(round, 1);
  assert.equal(round.phase, 'live', '下包后进攻方全灭仍在打');
  tick(round, breachRules.defuse + .1, defender);
  assert.equal(round.result.reason, 'defused');
  assert.deepEqual(round.score, [1, 0]);
}
{
  const round = rules();
  tick(round, breachRules.plant + .1, attacker);
  attacker.alive = mate.alive = false;
  tick(round, 1);
  assert.equal(round.phase, 'live', '下包后等待引爆');
  tick(round, breachRules.fuse + .1);
  assert.equal(round.result.reason, 'detonated');
  assert.deepEqual(round.score, [0, 1]);
}
{
  const round = rules();
  tick(round, breachRules.duration + .1);
  assert.equal(round.result.reason, 'timeout');
  assert.deepEqual(round.score, [1, 0]);
}
for (const [dead, reason, winner] of [
  [[attacker, mate], 'attackers-eliminated', 0],
  [[defender], 'defenders-eliminated', 1]
]) {
  const round = rules();
  dead.forEach(a => a.alive = false);
  tick(round, .1);
  assert.equal(round.result.reason, reason);
  assert.equal(round.result.winner, winner);
}

const noop = new Proxy({}, {get: () => () => {}});
const make = (emit = () => {}) => {
  const scene = new T.Scene();
  const match = createMatch({
    scene, camera: new T.PerspectiveCamera(),
    world: {...world, fx: noop}, view: noop, emit
  });
  match.start({mode: 'breach', team: 0, primary: 'awm', melee: 'nepal'});
  return {scene, match, state: match.state};
};
const run = (match, seconds) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) match.update(dt);
};
const finishPrep = match => {
  for (let i = 0; i < 300 && match.state.breach.phase === 'prep'; i++) match.update(dt);
  assert.equal(match.state.breach.phase, 'live');
};
function quietBots(actors) {
  for (const bot of actors) Object.assign(bot, {think: 999, shot: 999, stuckAt: Infinity, path: [], enemy: null});
}
function walkTo(match, x, z) {
  const p = match.state.player;
  const turn = Math.atan2(p.x - x, p.z - z) - p.yaw;
  match.look(-Math.atan2(Math.sin(turn), Math.cos(turn)) / .00205, 0);
  match.input('forward', true);
  for (let i = 0; i < 420 && Math.hypot(p.x - x, p.z - z) > .24; i++) match.update(dt);
  match.input('forward', false);
  run(match, .25);
  assert.ok(Math.hypot(p.x - x, p.z - z) < .45, `路线目标 (${x},${z}) 可到达，实际 (${p.x},${p.z})`);
}

let seed = 29651;
Math.random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
{
  // Verify 3v3 mode option (6 players, 1 smoke per team, non-overlapping spawns)
  {
    const {match: m3, state: s3} = make();
    m3.start({mode: 'breach', team: 0, size: 3, primary: 'm4a1', melee: 'knife'});
    const all3 = [s3.player, ...s3.actors];
    assert.equal(all3.length, 6);
    assert.equal(s3.breach.size, 3);
    assert.equal(s3.breach.smokeQuota, 1);
    for (const team of [0, 1]) {
      assert.equal(all3.filter(a => a.team === team).reduce((sum, a) => sum + a.inventory[3].ammo, 0), 1);
    }
  }
  seed = 29651;
  const {match, state} = make();
  const all = [state.player, ...state.actors];
  assert.equal(all.length, 10);
  // Verify all 5 teammates spawn without overlapping
  for (const team of [0, 1]) {
    const members = all.filter(a => a.team === team);
    assert.equal(members.length, 5);
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        assert.ok(Math.hypot(members[i].x - members[j].x, members[i].z - members[j].z) >= 2.0, '5v5 出生点不应重叠');
      }
    }
  }
  // Loadout is unlocked in release breach mode & swaps live during prep phase
  assert.equal(state.player.inventory[0].id, 'awm');
  assert.equal(state.player.inventory[2].id, 'nepal');
  assert.equal(match.input('primary', 'ak47'), 'now');
  assert.equal(match.input('melee', 'm9'), 'now');
  assert.equal(state.player.inventory[0].id, 'ak47');
  assert.equal(state.player.inventory[2].id, 'm9');
  for (const team of [0, 1]) assert.equal(all.filter(a => a.team === team).reduce((sum, a) => sum + a.inventory[3].ammo, 0), state.breach.smokeQuota);
  const sides = [];
  let plantedByBot = false, prevRound = 0, deadThisRound = false;
  for (let i = 0; i < 7 * 110 * 60 && state.phase !== 'ended'; i++) {
    if (i === 180) match.input('left', true);
    if (i === 242) { match.input('left', false); match.input('forward', true); }
    if (i === 392) match.input('forward', false);
    const {number, attack, bomb} = state.breach;
    if (number !== prevRound) {
      sides.push(attack);
      deadThisRound = false;
      prevRound = number;
      assert.ok(all.every(a => a.alive && a.hp === 100 && a.inventory[0].ammo === a.inventory[0].max), '回合重置');
    }
    if (attack !== state.team && bomb.status === 'planted') plantedByBot = true;
    if (deadThisRound) assert.equal(state.player.alive, false, '同回合不能复活');
    if (!state.player.alive) deadThisRound = true;
    match.update(dt);
  }
  assert.equal(state.phase, 'ended');
  assert.equal(Math.max(...state.score), 4);
  assert.deepEqual(sides.slice(0, 4), [1, 1, 1, 0]);
  assert.ok(sides.slice(3).every(team => team === 0));
  assert.ok(plantedByBot, '完整实战中 Bot 下包');
  console.log('5v5 完整对局', state.score.join(':'), state.breach.history.map(r => r.reason).join(', '));
  match.start({mode: 'breach', team: 1});
  assert.equal(state.breach.bomb.carrier, state.player);
  assert.equal(state.breach.number, 1);
  assert.deepEqual(state.score, [0, 0]);
  assert.equal(state.player.deaths, 0);
}

{
  const {match, state} = make();
  match.start({mode: 'breach', team: 1});
  finishPrep(match);
  const {player, actors, breach} = state;
  const mates = actors.filter(a => a.team === player.team);
  quietBots(actors);
  player.alive = false;
  player.hp = 0;
  match.update(dt);
  assert.equal(breach.bomb.status, 'dropped');
  assert.equal(state.spectating, mates[0].name);
  match.input('interact', true);
  match.input('interact', false);
  assert.equal(state.spectating, mates[1].name);
  Object.assign(mates[0], breach.bomb.position);
  match.update(dt);
  assert.equal(breach.bomb.carrier, mates[0]);
  const defenders = actors.filter(a => a.team !== player.team);
  for (const d of defenders) Object.assign(d, {x: 13, z: 18, think: 999, shot: 999, enemy: null, path: []});
  Object.assign(mates[0], {x: 0, z: breach.site.z});
  run(match, breachRules.plant + .25);
  assert.equal(player.alive, false);
  assert.equal(breach.bomb.status, 'planted');
  for (const mate of mates) mate.alive = false;
  Object.assign(defenders[0], breach.bomb.position, {path: [], enemy: null});
  run(match, breachRules.defuse + .25);
  assert.equal(breach.result.reason, 'defused');
  assert.deepEqual(state.score, [1, 0]);
  run(match, breachRules.intermission + .2);
  assert.equal(player.alive, true);
  assert.equal(player.inventory[3].ammo, 1);
  console.log('Bot 接手掉包、下包、拆包及阵亡观战通过');
}

for (const direction of [-1, 1]) {
  const {match, state} = make();
  match.start({mode: 'breach', team: 1, primary: 'm4a1'});
  finishPrep(match);
  quietBots(state.actors);
  const lane = direction * 8.2;
  walkTo(match, lane, -17);
  walkTo(match, lane, -4);
  if (direction === 1) {
    // Use the middle connector to transfer to the other lane and back.
    walkTo(match, -lane, -4);
    walkTo(match, lane, -4);
  }
  walkTo(match, lane, 5);
  walkTo(match, 0, 5);
  walkTo(match, 0, world.site.z);
  match.input('interact', true);
  run(match, breachRules.plant + .15);
  match.input('interact', false);
  assert.equal(state.breach.bomb.status, 'planted', '玩家长按交互完成下包');
}
console.log('玩家沿两侧进 A，走通中路横转并长按交互下包');

{
  const {match, state} = make();
  finishPrep(match);
  const {player, actors, breach} = state;
  quietBots(actors);
  Object.assign(breach.bomb.carrier, {x: 0, z: world.site.z});
  run(match, breachRules.plant + .15);
  assert.equal(breach.bomb.status, 'planted');
  quietBots(actors);
  for (const bot of actors) {
    if (bot.team === breach.attack) bot.alive = false;
    else Object.assign(bot, {x: 12, z: 18});
  }
  Object.assign(player, breach.bomb.position);
  match.input('interact', true);
  run(match, 2);
  assert.ok(breach.progress > .4);
  match.input('interact', false);
  run(match, .1);
  assert.equal(breach.progress, 0);
  match.input('interact', true);
  run(match, breachRules.defuse + .15);
  assert.equal(breach.result.reason, 'defused');
  assert.deepEqual(state.score, [1, 0]);
  console.log('玩家松手中断并重新长按完成拆包');
}

{
  const {match, state} = make();
  match.start({mode: 'breach', team: 0, primary: 'm4a1', melee: 'knife'});
  finishPrep(match);
  const {player, actors} = state;
  const opponent = actors.find(a => a.team === 1);
  quietBots(actors);
  for (const bot of actors) Object.assign(bot, {x: 12, z: 18});
  Object.assign(player, {x: -8, z: -14, yaw: Math.PI});
  match.input('slot', 3);
  run(match, .35);
  match.input('fire', true);
  run(match, .1);
  match.input('fire', false);
  assert.equal(match.grenadePositions().length, 1);
  assert.equal(state.breach.smoke[player.team], state.breach.smokeQuota - 1);
  assert.equal(player.inventory[3].ammo, 0);
  run(match, 1.8);
  assert.equal(match.grenadePositions().length, 0);
  assert.equal(player.slot, 0);
  assert.ok(actors.every(a => a.hp === 100), '烟雾弹不造成伤害');
  Object.assign(opponent, {x: -8, z: 8, yaw: 0, enemy: player, shot: 0});
  run(match, .2);
  assert.ok(match.obscured(new T.Vector3(opponent.x, 1.6, opponent.z)), '玩家到目标的视线穿烟');
  assert.equal(state.aimName, '', '烟后不显示瞄准目标');
  assert.equal(player.hp, 100, '对面 Bot 隔烟不打已锁定目标');
  Object.assign(player, {x: -8, z: -1, yaw: Math.PI});
  quietBots(actors);
  Object.assign(opponent, {x: -8, z: 6, crouch: false, enemy: null, shot: 999});
  match.look(0, 8);
  match.input('aim', true);
  run(match, .2);
  assert.ok(match.obscured(new T.Vector3(opponent.x, 1.6, opponent.z)));
  match.input('fire', true);
  run(match, .8);
  match.input('fire', false);
  assert.ok(opponent.hp < 100, '玩家盲射可以穿烟 ' + JSON.stringify({hp: opponent.hp, shots: state.attempts}));
  run(match, 13.5);
  assert.equal(match.obscured(new T.Vector3(-8, 1.6, 8)), false);
  console.log('烟雾弹：限制一颗、投掷生效、遮挡视线、子弹穿过、到期散去');
}
console.log('爆破检查通过');
