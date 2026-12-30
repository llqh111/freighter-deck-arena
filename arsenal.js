// Distances are scene units, times in seconds. Each inventory owns its ammunition.
export const primaries=['ak47','m4a1','awm','mp5'];
import {bayonetDrawTime} from './bayonet-timing.js?v=3';
import {kunaiDrawTime} from './kunai-timing.js?v=1';
export const melees=['knife','nepal','malay','butterfly','karambit','m9','kunai','blackwave'];
export const isMelee=id=>melees.includes(id);
const gun=(mag,reserve,reload,rpm,damage,head,armor,power,base,moving,bloom,recoil,speed=1)=>({
  mag,reserve,reload,interval:60/rpm,damage,head,armor,power,base,moving,bloom,recoil,speed
});
const blade=(speed,armor,lightDmg,heavyDmg,lightCd,heavyCd,reach,heavyReach,drawCd)=>({
  mag:0,reserve:0,speed,armor,melee:true,lightDmg,heavyDmg,lightCd,heavyCd,reach,heavyReach,drawCd
});
// Balance pass 2026-11-26
// 步枪分家：M4 爆头 4.0->3.4（打护甲头 91.8 留 8.2 血不杀，无甲仍一枪），射速 660->600 收窄 TTK 差
// 冲锋枪补身位：MP5 伤害 25->28、穿甲 .60->.65（6 枪 375ms），speed 显式写 1.06（原先漏参走默认 1）
// 副武器降速：沙鹰 speed 1->.97（原先与 MP5 同为漏参默认值，是全场最快）
// 近战修阈值：军刀重击 105->120 一刀杀、移速 1.12、拔刀 .10；马来剑重击距离 2.42->2.30；
//             蝴蝶刀轻击 59/.38 两刀杀、重击 116->108（原 99.76 会留 0.24 血，HUD 显示"1 血"像 bug）
export const arsenal={
  ak47:gun(30,90,2.45,570,40,4,.80,1.2,.0026,.085,.0056,.011,.93),
  m4a1:gun(30,90,2.3,600,36,3.4,.75,1,.0021,.074,.0045,.0085,.95),
  awm:{...gun(5,20,3.4,42,115,2.2,.97,2,.072,.12,0,.028,.84),scopeSettle:.15},
  mp5:gun(35,140,1.75,840,30,4.0,.68,.6,.0032,.022,.0038,.006,1.06),
  deagle:gun(7,35,2,260,54,3.8,.8,1,.0032,.069,.014,.023,.97),
  knife:blade(1.12,.84,54,120,.37,.86,2.05,2.10,.10),
  nepal:blade(1.10,.90,68,135,.43,.90,2.20,2.26,.11),
  malay:blade(1.12,.88,52,118,.29,.80,2.35,2.38,.10),
  butterfly:blade(1.12,.86,59,118,.38,.82,2.10,2.14,.20),
  karambit:blade(1.12,.87,58,117,.39,.86,2.08,2.12,.16),
  m9:blade(1.11,.85,60,122,.39,.86,2.08,2.16,bayonetDrawTime),
  kunai:blade(1.13,.87,58,120,.35,.80,2.04,2.12,kunaiDrawTime),
  blackwave:blade(1.13,.87,58,120,.35,.80,2.04,2.12,kunaiDrawTime),
  he:{mag:1,reserve:0,speed:1,armor:.75}
};
// 远距离伤害衰减：只给 MP5 与沙鹰，步枪与 AWM 不衰减
export const falloff={
  mp5:{from:16,to:30,floor:.76},
  deagle:{from:18,to:32,floor:.85}
};
// 穿透伤害配置（参考 CS2 / 无畏契约）：
// - maxTargets: 单发子弹最多可连续命中的敌人数（超出后弹头停止）
// - bodyKeep:   每穿透一名敌人后的伤害保留系数（累乘，第 k 名目标额外乘以 bodyKeep^(k-1)）
// - maxWalls:   最多可穿透的可穿透掩体（木箱/木板）层数
// - wallKeep:   每穿透一层可穿透掩体后的伤害保留系数
// 关键满甲阈值校验：
//   AWM:    躯干 111.6 → 二号目标躯干 100.4（一穿二！）→ 三号目标躯干 90.4（残血不死）/ 爆头 198.8（一穿三！）
//           打腿 87.0 → 78.3 不秒；穿 1 层木箱躯干 75.9 不秒、爆头 166.9 秒杀（穿箱双爆头 150.2 仍一穿二）
//   AK-47:  爆头 128.0 → 二号目标爆头 102.4（双爆头一穿二！）；躯干 32.0 → 25.6
//   Deagle: 爆头 164.2 → 二号目标爆头 118.2（32m 最远仍 100.5，双爆头一穿二！）；躯干 43.2 → 31.1
//   M4A1:   爆头 91.8 → 66.1（满甲不秒，残血/压枪可穿人补杀）；躯干 27.0 → 19.4
//   MP5:    不可穿箱（maxWalls: 0）；轻度穿人 0.50（躯干 20.4 → 10.2）
export const penetration={
  awm:{maxTargets:3,bodyKeep:.90,maxWalls:2,wallKeep:.68},
  ak47:{maxTargets:2,bodyKeep:.80,maxWalls:1,wallKeep:.54},
  deagle:{maxTargets:2,bodyKeep:.72,maxWalls:1,wallKeep:.50},
  m4a1:{maxTargets:2,bodyKeep:.72,maxWalls:1,wallKeep:.48},
  mp5:{maxTargets:2,bodyKeep:.50,maxWalls:0,wallKeep:0}
};
// 狙击对决：副武器与手雷照常随身，但主武器由真人和电脑统一锁成 AWM，双方完全对等。
export const sniperPrimary='awm';
export function loadout(primary,melee='nepal',mode='tdm',gunGameWeapon=null){
  const m=melees.includes(melee)?melee:'nepal';
  let ids;
  if(mode==='knife')ids=[m];
  else if(mode==='pistol')ids=['deagle',m];
  else if(mode==='headshot')ids=[primary,'deagle',m];
  else if(mode==='gunGame'){
    const gg=arsenal[gunGameWeapon]?gunGameWeapon:'mp5';
    ids=isMelee(gg)?[gg]:[gg,m];
  }
  else ids=[mode==='sniper'?sniperPrimary:primary,'deagle',m,'he'];
  return ids.map(id=>({id,ammo:arsenal[id].mag,max:arsenal[id].mag,reserve:arsenal[id].reserve}));
}
// 近战所在的槽位索引：刀战 0，手枪战/武器进阶（1-5 阶）1，其余 [主/副/近战/手雷] 为 2。
export function meleeSlotFor(mode){
  if(mode==='knife')return 0;
  if(mode==='pistol'||mode==='gunGame')return 1;
  return 2;
}
export const skills={
  easy:{response:.65,miss:.88,sight:31,fov:1.60,head:.07,strafe:.13},
  normal:{response:.42,miss:.61,sight:43,fov:1.85,head:.12,strafe:.30},
  hard:{response:.24,miss:.38,sight:55,fov:2.05,head:.26,strafe:.60},
  hell:{response:.15,miss:.19,sight:70,fov:2.20,head:.42,strafe:.86},
  pro:{response:.088,miss:.105,sight:82,fov:2.38,head:.60,strafe:.97}
};
