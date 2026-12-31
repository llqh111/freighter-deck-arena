// 枪械穿透与一穿二 / 穿箱物理自动化验收测试
// 用法：node tools/verify-penetration.mjs
import * as T from '../three.module.js';
import {createMatch} from '../match.js';

function assert(cond, msg) {
  if (!cond) throw new Error('FAIL: ' + msg);
}

function makeTestWorld(extraSolids = []) {
  const solids = extraSolids.map(s => ({
    x: s.x, z: s.z, w: s.w, d: s.d,
    bottom: s.bottom ?? 0, top: s.top ?? 2.4,
    yaw: s.yaw ?? 0,
    material: s.material ?? 'metal',
    penetrable: s.penetrable
  }));
  return {
    id: 'pen-test',
    bounds: {minX: -20, maxX: 20, minZ: -35, maxZ: 35},
    solids,
    spawns: [
      [{x: 0, z: 0, yaw: 0}],
      [{x: 0, z: -8, yaw: Math.PI}, {x: 0, z: -12, yaw: Math.PI}, {x: 0, z: -16, yaw: Math.PI}]
    ],
    fx: {reset() {}, impact() {}, headshot() {}, wound() {}, muzzle() {}, eject() {}, explode() {}}
  };
}

function runScenario({primary, slot = 0, aimY, targets, solids = [], scoped = false}) {
  const world = makeTestWorld(solids);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(78, 1, 0.05, 120);
  const view = new Proxy({}, {get: () => () => {}});
  const events = [];
  const match = createMatch({
    scene, camera, world, view,
    emit: (type, data) => events.push({type, data})
  });
  match.start({mode: 'tdm', team: 0, size: Math.max(3, targets.length), goal: 50, diff: 'easy', primary});

  const p = match.state.player;
  p.x = 0; p.y = 0; p.z = 0; p.yaw = 0; p.shield = 0;
  p.vx = 0; p.vz = 0;
  if (slot !== 0) match.input('slot', slot);

  // Align enemy bots in a straight line along -Z, freeze them out of shield & away from interfering
  const enemies = match.state.actors.filter(b => b.team === 1);
  const allies = match.state.actors.filter(b => b.team === 0);
  // Dead harness actors must not respawn during the 20 settling ticks.
  for (const a of allies) { a.x = 18; a.z = 30; a.shield = 0; a.alive = false; a.respawn = 999; }
  enemies.forEach((b, i) => {
    b.shield = 0; b.crouch = false;
    if (i < targets.length) {
      b.alive = true;
      b.hp = targets[i].hp ?? 100;
      b.armor = targets[i].armor ?? 100;
      b.x = targets[i].x ?? 0;
      b.y = targets[i].y ?? 0;
      b.z = targets[i].z;
      b.yaw = Math.PI;
    } else {
      b.alive = false; b.respawn = 999;
      b.x = -18; b.z = 30;
    }
  });

  // Let initial equip/draw timer settle before aiming & firing
  const settleTicks = scoped ? 14 : 20;
  if (scoped) match.input('aim', true);
  for (let i = 0; i < settleTicks; i++) {
    for (let j = 0; j < targets.length; j++) {
      enemies[j].x = targets[j].x ?? 0; enemies[j].y = targets[j].y ?? 0; enemies[j].z = targets[j].z; enemies[j].shield = 0;
    }
    match.update(1 / 60);
  }

  // Aim precisely at (0, aimY, targets[0].z) from eye (0, 1.60, 0)
  const dist0 = Math.abs(targets[0].z);
  const desiredPitch = Math.atan2(aimY - 1.60, dist0);
  if (scoped) {
    const sens = match.state.zoom === 1 ? 0.00205 * Math.min(0.75, Math.max(0.14, (Math.tan(T.MathUtils.degToRad(15)) / Math.tan(T.MathUtils.degToRad(39))) * 1.05)) : 0.00205;
    match.look(0, -desiredPitch / sens);
  } else {
    match.look(0, -desiredPitch / 0.00205);
  }

  // Re-pin target positions right before firing
  for (let j = 0; j < targets.length; j++) {
    enemies[j].x = targets[j].x ?? 0;
    enemies[j].y = targets[j].y ?? 0;
    enemies[j].z = targets[j].z;
    enemies[j].shield = 0;
    enemies[j].hp = targets[j].hp ?? 100;
    enemies[j].armor = targets[j].armor ?? 100;
  }

  // Fire exactly one shot
  match.input('fire', true);
  match.update(1 / 60);
  match.input('fire', false);

  const result = {
    enemies: targets.map((_, i) => ({
      name: enemies[i].name,
      alive: enemies[i].alive,
      hp: Number(enemies[i].hp.toFixed(2)),
      armor: Number(enemies[i].armor.toFixed(2))
    })),
    feeds: events.filter(e => e.type === 'feed').map(e => e.data),
    hits: events.filter(e => e.type === 'hit').map(e => e.data),
    playerHits: match.state.hits,
    playerAttempts: match.state.attempts,
    accuracy: match.state.accuracy
  };
  match.dispose();
  return result;
}

// 1. AWM Body -> Body full armor: 一穿二!
{
  const r = runScenario({primary: 'awm', aimY: 1.25, scoped: true, targets: [{z: -10}, {z: -14}]});
  assert(!r.enemies[0].alive && !r.enemies[1].alive, `AWM 躯干一穿二失败: ${JSON.stringify(r.enemies)}`);
  assert(r.feeds.length === 2 && r.feeds[1].collateral === 2 && r.feeds[1].pierce, `AWM 一穿二击杀播报异常: ${JSON.stringify(r.feeds)}`);
  assert(r.hits.length === 1 && r.hits[0].collateral === 2, `AWM 一穿二合并命中事件异常: ${JSON.stringify(r.hits)}`);
  assert(r.playerHits === 1 && r.playerAttempts === 1 && r.accuracy === 100, `一穿二命中率不应超过100%: ${r.playerHits}/${r.playerAttempts} (${r.accuracy}%)`);
  console.log('[PASS] AWM 满甲躯干一穿二 (collateral=2, accuracy=100%)');
}

// 2. AWM Body -> Body -> Body full armor: kills 1 & 2, 3rd survives (~9.6 HP)
{
  const r = runScenario({primary: 'awm', aimY: 1.25, scoped: true, targets: [{z: -10}, {z: -14}, {z: -18}]});
  assert(!r.enemies[0].alive && !r.enemies[1].alive && r.enemies[2].alive, `AWM 三人躯干穿透预期第3人残血存活: ${JSON.stringify(r.enemies)}`);
  assert(r.enemies[2].hp > 8 && r.enemies[2].hp < 12, `AWM 三号躯干剩余血量偏离预期 (~9.6): ${r.enemies[2].hp}`);
  console.log(`[PASS] AWM 三人躯干穿透: 前 2 击杀, 第 3 人残血 ${r.enemies[2].hp} HP`);
}

// 3. AWM Head -> Head -> Head full armor: 一穿三!
{
  const r = runScenario({primary: 'awm', aimY: 1.60, scoped: true, targets: [{z: -10}, {z: -14}, {z: -18}]});
  assert(r.enemies.every(e => !e.alive), `AWM 爆头一穿三失败: ${JSON.stringify(r.enemies)}`);
  assert(r.feeds.length === 3 && r.feeds[2].collateral === 3, `AWM 一穿三播报异常: ${JSON.stringify(r.feeds)}`);
  assert(r.hits.length === 1 && r.hits[0].collateral === 3, `AWM 一穿三合并事件异常: ${JSON.stringify(r.hits)}`);
  console.log('[PASS] AWM 满甲爆头一穿三 (collateral=3)');
}

// 4. AWM Limb -> Limb: neither dies from full HP
{
  const r = runScenario({primary: 'awm', aimY: 0.55, scoped: true, targets: [{z: -10}, {z: -11.5}]});
  assert(r.enemies[0].alive && r.enemies[1].alive, `AWM 打腿不应一枪毙命或一穿二: ${JSON.stringify(r.enemies)}`);
  assert(r.enemies[0].hp < 20 && r.enemies[1].hp < 26 && r.enemies[1].hp > 18, `AWM 打腿穿透伤害偏离预期 (~13 / ~21.7 HP): ${JSON.stringify(r.enemies)}`);
  console.log(`[PASS] AWM 打腿不秒杀 (1号剩 ${r.enemies[0].hp} HP, 2号剩 ${r.enemies[1].hp} HP)`);
}

// 5. AWM through 1 wood crate: body tags without 1-shot; double head kills both!
{
  const crate = [{x: 0, z: -6, w: 2, d: 1.2, bottom: 0, top: 2.2, material: 'wood'}];
  const rBody = runScenario({primary: 'awm', aimY: 1.25, scoped: true, targets: [{z: -10}, {z: -14}], solids: crate});
  assert(rBody.enemies[0].alive && rBody.enemies[1].alive, `AWM 穿箱打躯干不应一枪秒满血: ${JSON.stringify(rBody.enemies)}`);
  assert(rBody.enemies[0].hp < 30 && rBody.enemies[1].hp < 36, `AWM 穿箱打躯干伤害偏低: ${JSON.stringify(rBody.enemies)}`);
  const rHead = runScenario({primary: 'awm', aimY: 1.60, scoped: true, targets: [{z: -10}, {z: -14}], solids: crate});
  assert(!rHead.enemies[0].alive && !rHead.enemies[1].alive, `AWM 穿箱双爆头应一穿二: ${JSON.stringify(rHead.enemies)}`);
  assert(rHead.hits[0].wall && rHead.hits[0].collateral === 2, `AWM 穿箱一穿二标记异常: ${JSON.stringify(rHead.hits)}`);
  console.log(`[PASS] AWM 穿 1 层木箱: 躯干重残 (${rBody.enemies[0].hp}/${rBody.enemies[1].hp} HP), 双爆头一穿二`);
}

// 6. AWM through 2 wood crates headshot kills; solid metal blocks completely
{
  const crates2 = [
    {x: 0, z: -4, w: 2, d: 1.0, bottom: 0, top: 2.2, material: 'wood'},
    {x: 0, z: -7, w: 2, d: 1.0, bottom: 0, top: 2.2, material: 'wood'}
  ];
  const r2 = runScenario({primary: 'awm', aimY: 1.60, scoped: true, targets: [{z: -11}], solids: crates2});
  assert(!r2.enemies[0].alive && r2.feeds[0].wall, `AWM 穿 2 层木箱爆头应击杀: ${JSON.stringify(r2.enemies)}`);
  const metal = [{x: 0, z: -6, w: 2, d: 1.0, bottom: 0, top: 2.4, material: 'metal'}];
  const rMetal = runScenario({primary: 'awm', aimY: 1.60, scoped: true, targets: [{z: -10}], solids: metal});
  assert(rMetal.enemies[0].alive && rMetal.enemies[0].hp === 100, `AWM 不应穿透实心铁墙: ${JSON.stringify(rMetal.enemies)}`);
  console.log('[PASS] AWM 穿 2 层木箱爆头必杀 / 实心铁墙完全阻挡');
}

// 7. AK-47 & Deagle double headshot collateral!
{
  const rAk = runScenario({primary: 'ak47', aimY: 1.60, targets: [{z: -9}, {z: -12}]});
  assert(!rAk.enemies[0].alive && !rAk.enemies[1].alive && rAk.hits[0].collateral === 2, `AK-47 双爆头一穿二失败: ${JSON.stringify(rAk)}`);
  const rDg = runScenario({primary: 'ak47', slot: 1, aimY: 1.60, targets: [{z: -9}, {z: -12}]});
  assert(!rDg.enemies[0].alive && !rDg.enemies[1].alive && rDg.hits[0].collateral === 2, `沙鹰双爆头一穿二失败: ${JSON.stringify(rDg)}`);
  console.log('[PASS] AK-47 & 沙漠之鹰满甲双爆头一穿二 (collateral=2)');
}

// 8. M4A1 & MP5 penetration boundaries
{
  const rM4 = runScenario({primary: 'm4a1', aimY: 1.60, targets: [{z: -9, hp: 100}, {z: -12, hp: 60}]});
  assert(rM4.enemies[0].alive && !rM4.enemies[1].alive && rM4.feeds[0].pierce && !rM4.feeds[0].collateral, `M4A1 穿人补杀残血目标失败: ${JSON.stringify(rM4)}`);
  const crate = [{x: 0, z: -6, w: 2, d: 1.0, bottom: 0, top: 2.2, material: 'wood'}];
  const rMp5Wall = runScenario({primary: 'mp5', aimY: 1.25, targets: [{z: -10}], solids: crate});
  assert(rMp5Wall.enemies[0].hp === 100, `MP5 不应穿透木箱: ${JSON.stringify(rMp5Wall.enemies)}`);
  const rMp5Body = runScenario({primary: 'mp5', aimY: 1.25, targets: [{z: -8}, {z: -11}]});
  assert(rMp5Body.enemies[0].hp < 82 && rMp5Body.enemies[1].hp < 92 && rMp5Body.enemies[1].hp > 85, `MP5 轻度穿人伤害异常: ${JSON.stringify(rMp5Body.enemies)}`);
  console.log(`[PASS] M4A1 穿透残血补杀 / MP5 不可穿箱且轻穿 (${rMp5Body.enemies[0].hp}/${rMp5Body.enemies[1].hp} HP)`);
}

console.log('\nALL PENETRATION CHECKS PASSED');
