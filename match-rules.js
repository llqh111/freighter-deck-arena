import {breachRules} from './breach-round.js';

export const GUN_GAME_TIERS = [
  {tier: 1, weapon: 'mp5', kills: 2, total: 2, label: 'MP5'},
  {tier: 2, weapon: 'm4a1', kills: 2, total: 4, label: 'M4A1'},
  {tier: 3, weapon: 'ak47', kills: 2, total: 6, label: 'AK-47'},
  {tier: 4, weapon: 'awm', kills: 1, total: 7, label: 'AWM'},
  {tier: 5, weapon: 'deagle', kills: 2, total: 9, label: '沙漠之鹰'},
  {tier: 6, weapon: 'knife', kills: 1, total: 10, label: '制式军刀'}
];

export const matchRules = {
  breach: breachRules,
  duel: {size: 1, goals: [10], goal: 10},
  tdm: {size: 6, goals: [30, 50, 100], goal: 50},
  // 爆头模式：仅命中头部造成伤害，保留主武器/沙鹰/近战刀（可切刀），禁用手雷。
  headshot: {size: 6, goals: [20, 30, 50], goal: 30},
  // 狙击对决：规则与团队竞技一致（人数 / 目标击杀 / 难度），但全场只发放 AWM。
  // 目标击杀下调一档，因为 AWM 拉栓 1.43s，节奏天然比步枪慢。
  sniper: {size: 6, goals: [20, 30, 50], goal: 30},
  knife: {size: 3, goals: [15, 25, 30], goal: 15},
  pistol: {solo: false, size: 4, sizes: [3, 4, 6], goals: [20, 30, 50], goal: 30, duration: 300},
  ffa: {solo: true, players: 8, playerChoices: [6, 8, 10], goals: [10, 15, 20], goal: 15, duration: 300},
  gunGame: {solo: true, players: 8, playerChoices: [6, 8, 10], goals: [10], goal: 10, duration: 300, tiers: GUN_GAME_TIERS}
};

export function matchDuration(mode, size) {
  if (mode === 'breach') return breachRules.duration;
  if (mode === 'ffa' || mode === 'gunGame' || mode === 'pistol') return 300;
  return mode === 'duel' || mode === 'knife' || size === 3 ? 300 : 600;
}

// 狙击对决与爆头模式沿用团队竞技的人数档位与时长规则。
export const isSquadMode = mode => mode === 'tdm' || mode === 'sniper' || mode === 'pistol' || mode === 'headshot';
export const isSoloMode = mode => mode === 'ffa' || mode === 'gunGame';
export const isTeamMode = mode => !isSoloMode(mode);
export const isRivalMode = mode => mode === 'tdm' || mode === 'pistol' || mode === 'ffa' || mode === 'gunGame' || mode === 'headshot';
