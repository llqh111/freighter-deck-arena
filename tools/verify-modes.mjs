// 模式体检：无头跑一遍各对局模式，断言装备锁定、槽位映射与规则数值。
// 用法：node tools/verify-modes.mjs
import * as T from '../three.module.js';
import {buildWorld} from '../world.js';
import {createMatch} from '../match.js';
import {meleeSlotFor} from '../arsenal.js?v=31';

// buildWorld() 不传 scene 走 headless 分支：只构碰撞体不建网格，Node 下可用。
// headless 世界没有 fx，按 duel-server 的做法补一个空特效桩。
const scene = new T.Scene();
const fx = new Proxy({reset() {}}, {get: (target, key) => (key in target ? target[key] : () => {})});
const world = {...buildWorld(), fx};
const camera = new T.PerspectiveCamera(78, 1, .05, 400);
const view = new Proxy({}, {get: () => () => {}});
const make = emit => createMatch({scene, camera, world, view, emit});

const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };

// === 狙击对决：真人与电脑同枪，副武器与手雷保留 ===
const log = [];
const sniper = make((type, data) => log.push([type, data]));
sniper.start({mode: 'sniper', team: 0, size: 6, goal: 30, diff: 'normal', primary: 'ak47', melee: 'karambit'});
const s = sniper.state;
const inv = s.inventory;

check(s.mode === 'sniper', '狙击对决 state.mode 应为 sniper，实际 ' + s.mode);
check(s.target === 30, '狙击对决目标击杀应为 30，实际 ' + s.target);
check(s.remaining === 600, '6v6 狙击对决时长应为 600s，实际 ' + s.remaining);
check(inv.length === 4, '玩家应有 4 个槽位，实际 ' + inv.length);
check(inv[0].id === 'awm', '玩家主武器应为 awm，实际 ' + inv[0].id);
check(inv[1].id === 'deagle', '副武器应为 deagle，实际 ' + inv[1].id);
check(inv[2].id === 'karambit', '近战应为 karambit，实际 ' + inv[2].id);
check(inv[3].id === 'he', '手雷槽应为 he，实际 ' + inv[3].id);
check(sniper.input('primary', 'ak47') === null, '狙击对决下换 AK 应被拒绝');

const actors = s.actors || [];
check(actors.length === 11, '6v6 应有 11 个电脑，实际 ' + actors.length);
for (const b of actors) {
  if (b.inventory[0].id !== 'awm') fail.push('电脑 ' + b.name + ' 主武器不是 awm：' + b.inventory[0].id);
  if (b.role !== 'sniper') fail.push('电脑 ' + b.name + ' 角色不是 sniper：' + b.role);
}

// 跑 20 秒对局（1200 tick）：移动 + 开火 + 开镜 + 切枪，检查运行期不炸
let ticks = 0;
try {
  for (let i = 0; i < 1200; i++) {
    sniper.input('forward', i % 60 < 30);
    sniper.input('fire', i % 40 === 0);
    sniper.input('aim', i % 97 === 0);
    sniper.input('slot', i % 300 === 0 ? 1 : 0);
    sniper.look(Math.sin(i * .05) * 3, Math.cos(i * .03) * 1.2);
    sniper.update(1 / 60);
    ticks++;
    if (s.phase !== 'playing') break;
  }
} catch (e) {
  fail.push('对局循环抛异常：' + e.message);
}

// === 团队竞技回归：主武器仍由玩家决定，电脑保持混编 ===
const tdm = make(() => {});
tdm.start({mode: 'tdm', team: 0, size: 6, goal: 50, diff: 'normal', primary: 'ak47', melee: 'nepal'});
check(tdm.state.inventory[0].id === 'ak47', 'TDM 主武器应保持玩家所选的 ak47');
check(tdm.state.inventory.length === 4, 'TDM 应为 4 槽');
check((tdm.state.actors || []).some(b => b.primary !== 'awm'), 'TDM 电脑应保持混编武器');

// === 刀战回归：单槽纯近战 ===
const knife = make(() => {});
knife.start({mode: 'knife', team: 0, goal: 15, diff: 'normal', primary: 'ak47', melee: 'malay'});
check(knife.state.inventory.length === 1 && knife.state.inventory[0].id === 'malay', '刀战应为单槽纯近战');
check(meleeSlotFor('sniper') === 2 && meleeSlotFor('tdm') === 2 && meleeSlotFor('headshot') === 2 && meleeSlotFor('knife') === 0 && meleeSlotFor('pistol') === 1 && meleeSlotFor('gunGame') === 1, 'meleeSlotFor 映射不对');

// === 爆头模式：3 槽（主枪/沙鹰/近战刀）、禁用手雷、仅爆头造成伤害 ===
const hsEvents = [];
const hs = make((type, data) => hsEvents.push([type, data]));
hs.start({mode: 'headshot', team: 0, size: 6, goal: 30, diff: 'normal', primary: 'ak47', melee: 'butterfly'});
const hss = hs.state;
const hsInv = hss.inventory;

check(hss.mode === 'headshot', '爆头模式 state.mode 应为 headshot，实际 ' + hss.mode);
check(hss.target === 30, '爆头模式目标击杀应为 30，实际 ' + hss.target);
check(hss.remaining === 600, '6v6 爆头模式时长应为 600s，实际 ' + hss.remaining);
check(hsInv.length === 3, '爆头模式玩家应有 3 个槽位（无手雷），实际 ' + hsInv.length);
check(hsInv[0].id === 'ak47' && hsInv[1].id === 'deagle' && hsInv[2].id === 'butterfly', '爆头模式槽位应为主武器/沙鹰/近战刀');
check(!hsInv.some(w => w.id === 'he'), '爆头模式玩家不应携带手雷');
for (const b of (hss.actors || [])) {
  if (b.inventory.length !== 3 || b.inventory.some(w => w.id === 'he')) {
    fail.push('爆头模式电脑 ' + b.name + ' 不应携带手雷');
  }
}

// 切刀与禁雷槽测试
hs.input('slot', 2);
check(hss.slot === 2 && hss.weapon === 'butterfly', '爆头模式应支持 3 键切刀');
hs.input('slot', 3);
check(hss.slot === 2 && hss.weapon === 'butterfly', '爆头模式按 4 键（手雷槽）应无效');
hs.input('slot', 0);
check(hss.slot === 0 && hss.weapon === 'ak47', '爆头模式切回主武器应成功');

// 确定性伤害验证：打身体 0 伤害，打头造成爆头伤害
{
  const enemy = (hss.actors || []).find(b => b.team !== hss.player.team);
  for (const b of (hss.actors || [])) { if (b !== enemy) { b.alive = false; b.respawn = 999; } }
  // 先等待拔枪硬直结束
  for (let i = 0; i < 30; i++) { hss.player.alive = true; hss.player.hp = 100; enemy.alive = true; enemy.think = 999; hs.update(1 / 60); }
  // 将玩家与目标摆在开阔甲板（距离 3m，确保首发射击散射远小于头部半径）且清空出生保护
  const resetPose = () => {
    hss.player.x = 0; hss.player.y = 0; hss.player.z = 3; hss.player.yaw = 0; hss.player.vx = 0; hss.player.vz = 0; hss.player.shield = 0; hss.player.alive = true; hss.player.hp = 100;
    enemy.x = 0; enemy.y = 0; enemy.z = 0; enemy.yaw = Math.PI; enemy.vx = 0; enemy.vz = 0; enemy.shield = 0; enemy.alive = true; enemy.hp = 100; enemy.armor = 100; enemy.crouch = false; enemy.think = 999; enemy.enemy = null;
  };
  resetPose();
  hs.look(0, 90); // 向下压枪瞄准身体
  hsEvents.length = 0;
  hs.input('fire', true);
  hs.update(1 / 60);
  hs.input('fire', false);
  check(enemy.hp === 100 && enemy.armor === 100, '爆头模式打身体应为 0 伤害，实际 hp=' + enemy.hp + ' armor=' + enemy.armor);
  check(!hsEvents.some(([t]) => t === 'hit'), '爆头模式打身体不应触发命中提示');

  // 抬回准星水平瞄准头部（eyeHeight=1.63 与 headY=1.63 齐平）再开一枪
  for (let i = 0; i < 20; i++) { resetPose(); hs.update(1 / 60); }
  resetPose();
  hs.look(0, -90); // 回到水平
  hsEvents.length = 0;
  hs.input('fire', true);
  hs.update(1 / 60);
  hs.input('fire', false);
  check(enemy.hp < 100, '爆头模式打头应造成伤害，实际 hp=' + enemy.hp);
  check(hsEvents.some(([t, d]) => t === 'hit' && d.head === true), '爆头模式打头应触发爆头命中事件');
}

// 跑 25 秒爆头模式无头对战：检查无手雷、无非爆头击杀、电脑能正常产生爆头击杀
const hsSim = make((type, data) => {
  if (type === 'feed' && !data.head) fail.push('爆头模式出现了非爆头击杀：' + JSON.stringify(data));
});
hsSim.start({mode: 'headshot', team: 0, size: 6, goal: 30, diff: 'normal', primary: 'ak47', melee: 'nepal'});
let hsTicks = 0;
try {
  for (let i = 0; i < 1500; i++) {
    hsSim.update(1 / 60);
    if (hsSim.grenadePositions().length > 0) fail.push('爆头模式中出现了手雷');
    hsTicks++;
    if (hsSim.state.phase !== 'playing') break;
  }
} catch (e) {
  fail.push('爆头模式模拟抛异常：' + e.message);
}
check(hsSim.state.score[0] + hsSim.state.score[1] > 0, '爆头模式 25 秒模拟内电脑应能产生爆头击杀，实际比分 ' + hsSim.state.score.join(':'));
console.log('爆头模式：' + hsTicks + ' tick · 阶段 ' + hsSim.state.phase + ' · 比分 ' + hsSim.state.score.join(':') + ' · 槽位 ' + hsInv.map(w => w.id).join('/'));

console.log('狙击对决：' + ticks + ' tick · 阶段 ' + s.phase + ' · 比分 ' + s.score.join(':') + ' · 弹药 ' + s.ammo + '/' + s.reserve + ' · ' + s.weapon);

// 滚轮快捷切枪检查：上滑切刀/再上滑检视；下滑主→手枪→道具→无效；道具/手枪上滑1次主武器、2次切刀
let flourishCount = 0;
const wqView = {update(){},setTeam(){},equip(){},reload(){},shoot(){},meleeContact(){},flourish(){flourishCount++;},fidget(){},inspect(){}};
const wq = createMatch({scene: new T.Scene(), camera: new T.PerspectiveCamera(), world, view: wqView, emit(){}});
wq.start({mode: 'tdm', size: 3, goal: 20, diff: 'normal', primary: 'ak47', melee: 'butterfly'});
check(wq.state.weapon === 'ak47', 'TDM 开局应手持主武器 ak47');
wq.input('wheelQuick', -1);
check(wq.state.weapon === 'butterfly', '主武器上滑应切出近战，实际为 ' + wq.state.weapon);
wq.input('wheelQuick', -1);
check(wq.state.weapon === 'butterfly' && flourishCount === 1, '持刀再上滑应触发原检视/转刀');
wq.input('wheelQuick', 1);
check(wq.state.weapon === 'ak47', '持刀下滑应切回主武器 ak47，实际为 ' + wq.state.weapon);
wq.input('wheelQuick', 1);
check(wq.state.weapon === 'deagle', '主武器下滑应切出手枪 deagle，实际为 ' + wq.state.weapon);
wq.input('wheelQuick', 1);
check(wq.state.weapon === 'he', '手枪下滑应切出道具 he，实际为 ' + wq.state.weapon);
wq.input('wheelQuick', 1);
check(wq.state.weapon === 'he', '道具继续下滑应无效，仍保持 he，实际为 ' + wq.state.weapon);
wq.input('wheelQuick', -1);
check(wq.state.weapon === 'ak47', '道具上滑一次应切回主武器 ak47，实际为 ' + wq.state.weapon);
wq.input('wheelQuick', -1);
check(wq.state.weapon === 'butterfly', '道具上滑两次应切出刀 butterfly，实际为 ' + wq.state.weapon);
// 从手枪上滑一次主武器、两次切刀
wq.input('slot', 1);
check(wq.state.weapon === 'deagle', '切到手枪位');
wq.input('wheelQuick', -1);
check(wq.state.weapon === 'ak47', '手枪上滑一次应切回主武器 ak47，实际为 ' + wq.state.weapon);
wq.input('wheelQuick', -1);
check(wq.state.weapon === 'butterfly', '手枪上滑两次应切出刀 butterfly，实际为 ' + wq.state.weapon);
// 无道具时（如爆头模式禁雷）：主武器下滑切手枪，再下滑无效
const wqNoUtil = make();
wqNoUtil.start({mode: 'headshot', size: 3, goal: 20, diff: 'normal', primary: 'ak47', melee: 'butterfly'});
wqNoUtil.input('wheelQuick', 1);
check(wqNoUtil.state.weapon === 'deagle', '无道具模式主武器下滑应切手枪');
wqNoUtil.input('wheelQuick', 1);
check(wqNoUtil.state.weapon === 'deagle', '无道具模式手枪继续下滑应无效');
wqNoUtil.input('wheelQuick', -1);
check(wqNoUtil.state.weapon === 'ak47', '无道具模式手枪上滑一次应回主武器');
wqNoUtil.input('wheelQuick', -1);
check(wqNoUtil.state.weapon === 'butterfly', '无道具模式手枪上滑两次应切刀');
// 手枪战边界
const wqPistol = make();
wqPistol.start({mode: 'pistol', size: 3, goal: 20, diff: 'normal', melee: 'butterfly'});
wqPistol.input('wheelQuick', -1);
check(wqPistol.state.weapon === 'butterfly', '手枪战滚轮向上应切刀');
wqPistol.input('wheelQuick', 1);
check(wqPistol.state.weapon === 'deagle', '手枪战滚轮向下应切出手枪');
wqPistol.input('wheelQuick', 1);
check(wqPistol.state.weapon === 'deagle', '手枪战手持手枪时滚轮向下应保持手枪而不误切刀');

if (fail.length) {
  console.log('\n失败 ' + fail.length + ' 项：');
  for (const f of fail) console.log(' - ' + f);
  process.exit(1);
}
console.log('全部检查通过');
