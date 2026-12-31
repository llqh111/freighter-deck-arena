import {matchRules, isSoloMode} from './match-rules.js?v=27';
import {maps,mapOrder} from './maps.js?v=12';
import {AK_CHAMPIONS_2021_FINISH,AK_EXO_FINISH,AK_PRISM_FINISH,M4_CHAMPIONS_FINISH,M4_GHOST_FINISH,M4_PRIMORDIUM_FINISH,M4_RECON_FINISH} from './rifle-finishes.js?v=5';

export const names={ak47:'AK-47',m4a1:'M4A1',awm:'AWM',mp5:'MP5',deagle:'沙漠之鹰',knife:'军刀',nepal:'尼泊尔军刀',malay:'马来剑',butterfly:'蝴蝶刀',karambit:'爪刀',m9:'M9 · 舰卫',kunai:'紫金苦无',blackwave:'黑波之刃',he:'手雷'};
export const teams=['保卫者','潜伏者'];
export const mapNames=Object.fromEntries(Object.entries(maps).map(([id,map])=>[id,map.name]));
export const modeNames={tdm:'团队竞技',headshot:'爆头模式',sniper:'狙击对决',duel:'单挑 1v1',knife:'3v3 刀战',pistol:'手枪战',ffa:'个人竞技 FFA',gunGame:'武器进阶',breach:'单点爆破'};
export const diffNames={easy:'简单',normal:'普通',hard:'困难',hell:'地狱',pro:'魔王'};
export const modeCategories=[
  {label:'团队对抗',modes:[['tdm','团队竞技'],['headshot','爆头模式'],['sniper','狙击对决'],['knife','3v3 刀战'],['pistol','手枪战']]},
  {label:'个人对抗',modes:[['duel','单挑 1v1'],['ffa','个人竞技 FFA'],['gunGame','武器进阶']]},
  {label:'回合目标',modes:[['breach','单点爆破']]}
];
const profiles={ak47:['突击步枪','30 发','全自动'],m4a1:['突击步枪','30 发','全自动'],awm:['狙击步枪','5 发','双倍率'],mp5:['冲锋枪','35 发','全自动']};
const meleeProfiles={nepal:['反曲弯刀','重击高伤','甩刀手感'],malay:['波浪短剑','超远直刺','极速轻击'],knife:['制式军刀','经典均衡','轻快切刀'],butterfly:['CS 战术蝶刀','曲刃双柄','F/R 无限转刀'],karambit:['钩形短刃','反握快切','连点 F / Y 续转（新版）· R 反向双转'],m9:['锯背固定刃','交替横斩 · 重击直刺','F / Y 双面检视 · R 掌旋续转'],kunai:['镂空紫金苦无','交叠持刀 · 掌前旋转','F / Y 连转检视 · R 续转'],blackwave:['银月双刃','交叉旋刃 · 交替斩','F / Y 甩链 · R 续转']};
const silhouettes={
  ak47:'M3 13h12l5-4h28v2h14v2h24v3H55l-5 3-2 9-6-3 2-8h-5l-4 8-5-2 3-7h-9L5 23H3z',
  m4a1:'M3 12h14v2l6-4h11V6h13v4h23v2h16v3H65l-13 2-1 10-6-1-1-9h-6l-4 8-5-2 2-7H20L6 21H3z',
  awm:'M3 15h20l8-4h9V8h-7V5h20v3h-7v3h15v2h26v3H59l-5 2-3 8h-3l3-10H39l-4 7h-5l1-6H21L5 22H3z',
  mp5:'M8 14h14l6-5h26l4 2h10v4H55l-2 3-1 8-6 2-1-4 3-8h-9l-4 9-5-2 3-8H22l-12 5z',
  deagle:'M20 10h45v5l-7 2H41l-8 10-7-2 5-11H20z',
  knife:'M9 16h22l4-6h3l-1 4 38-6-8 8-28 4-4-2H10z',
  m9:'M7 14h25l2-5h4l1 4h7l2-3 3 3 3-3 3 3 3-3 3 3 4-2h8l13 7-14 5H39l-1 6h-4l-2-7H7z M48 17l2 3h12l3-3z',
  blackwave:'M5 9l8-3 17 1 6-4 33 6-33 6-6-4-17 1z M39 7l15 2-15 2z M87 23l-8 3-17-1-6 4-33-6 33-6 6 4 17-1z M53 21l-15 2 15 2z',
  kunai:'M3 16l11-4 9 1 8-3 6 2 10-4 20 2 20 6-20 6-20 2-10-4-6 2-8-3-9 1z M35 16a3 3 0 1 0 6 0 3 3 0 0 0-6 0z M47 16l5 2 12-2-12-2z',
  nepal:'M8 18l17-4 4-4 4 2c10-6 23-7 45-2-9 9-20 15-34 14-7-1-12-3-16-2l-4 3-16-2z',
  malay:'M8 15h17l3-6 4 2 7-3 7 4 7-4 7 4 8-3 10 3-10 5-8-2-7 4-7-4-7 4-7-3-4 2-3-5H8z',
  butterfly:'M4 5Q21 11 40 10L45 12L42 15Q18 16 3 10ZM10 9L10 11Q19 13 28 13L28 11.5Q19 11 10 9Z M4 19Q22 21 42 16L46 19Q29 26 4 25ZM10 21L10 23Q22 23 30 21L30 19.5Q19 21.5 10 21Z M44 11L49 10Q63 12 72 9Q80 10 88 7Q82 16 68 17Q55 17 47 20L44 17Z',
  karambit:'M9 18a7 7 0 1 1 14 0c9-4 18-7 29-6 13-6 25-5 35 0-13 0-20 4-24 9-5 5-12 6-18 2l-22 3c-4 5-14 5-14-8zm4 0a3.6 3.6 0 1 0 7.2 0 3.6 3.6 0 1 0-7.2 0z',
  he:'M35 9h15l4 6-1 8-6 4H35l-5-5v-8z M38 4h14l7 11-3 1-6-9H38z'};
export const weaponIcon=id=>'<svg aria-hidden="true" viewBox="0 0 90 32"><path fill="currentColor" d="'+(silhouettes[id]||'')+'"/></svg>';
export function choices(selected){
  return '<div class="weapons">'+Object.entries(profiles).map(([id,[type,ammo,mode]])=>'<button class="weaponCard" data-weapon="'+id+'" aria-pressed="'+(selected===id)+'"><small>'+type+'</small>'+weaponIcon(id)+'<b>'+names[id]+'</b><span>'+ammo+' · '+mode+'</span></button>').join('')+'</div>';
}
export function meleeChoices(selected){
  return '<div class="weapons meleeGrid">'+Object.entries(meleeProfiles).map(([id,[type,stat,feel]])=>'<button class="weaponCard" data-melee="'+id+'" aria-pressed="'+(selected===id)+'"><small>'+type+'</small>'+weaponIcon(id)+'<b>'+names[id]+'</b><span>'+stat+' · '+feel+'</span></button>').join('')+'</div>';
}
export const hiddenDiff=['pro','魔王'];
export const groups={
  map:['地图',mapOrder.map(id=>[id,mapNames[id]])],
  mode:['对局模式',[['tdm','团队竞技'],['headshot','爆头模式'],['sniper','狙击对决'],['knife','3v3 刀战'],['pistol','手枪战'],['duel','单挑 1v1'],['ffa','个人竞技 FFA'],['gunGame','武器进阶'],['breach','单点爆破']]],
  team:['阵营',[[0,'保卫者'],[1,'潜伏者']]],
  size:['队伍规模',[[3,'3v3'],[4,'4v4'],[6,'6v6'],[8,'8v8']]],
  pistolSize:['手枪战规模',matchRules.pistol.sizes.map(s=>[s,s+'v'+s])],
  ffaPlayers:['个人竞技人数',matchRules.ffa.playerChoices.map(n=>[n,n+' 人'])],
  gunGamePlayers:['武器进阶人数',matchRules.gunGame.playerChoices.map(n=>[n,n+' 人'])],
  breachSize:['爆破人数',[[3,'3v3'],[5,'5v5']]],
  goal:['团队竞技目标击杀',matchRules.tdm.goals.map(goal=>[goal,String(goal)])],
  headshotGoal:['爆头模式目标击杀',matchRules.headshot.goals.map(goal=>[goal,String(goal)])],
  sniperGoal:['狙击对决目标击杀',matchRules.sniper.goals.map(goal=>[goal,String(goal)])],
  knifeGoal:['刀战目标击杀',matchRules.knife.goals.map(goal=>[goal,String(goal)])],
  pistolGoal:['手枪战目标击杀',matchRules.pistol.goals.map(goal=>[goal,String(goal)])],
  ffaGoal:['个人竞技目标分',matchRules.ffa.goals.map(goal=>[goal,String(goal)])],
  breachGoal:['爆破目标胜局',matchRules.breach.goals.map(goal=>[goal,'先赢 '+goal+' 局'])],
  diff:['电脑难度',[['easy','简单'],['normal','普通'],['hard','困难'],['hell','地狱']]],
  botPrimary:['电脑武器（1v1）',[['mirror','跟随玩家'],['random','每局随机'],['ak47',names.ak47],['m4a1',names.m4a1],['awm',names.awm],['mp5',names.mp5]]],
  tod:['光照',[['day','白天'],['dusk','黄昏']]],
  quality:['画质',[['low','流畅'],['medium','均衡'],['high','极致']]],
  wheel:['滚轮模式',[['val','快捷（上切刀 / 下枪·道具）'],['cycle','顺序循环']]],
  butterflyStyle:['蝴蝶刀动作',[['fan','新版 · 掌旋'],['classic','旧版 · 经典']]],
  butterflyFinish:['蝴蝶刀涂装',[['steel','冷钢'],['freehand','自由之手'],['emerald','伽玛多普勒 · 绿宝石'],['marble','渐变大理石']]],
  m9Style:['M9 动作',[['video','新版 · 翻腕亮刃'],['classic','原版 · 掌旋']]],
  m9Finish:['M9 涂装',[['fade','原厂'],['blue','蓝 · 深海'],['green','绿 · 翡翠'],['red','红 · 绯晶']]],
  kunaiFinish:['苦无涂装',[['prime','紫金 · 尊享'],['jade','青莲 · 翡翠'],['crimson','绯红 · 赤晶']]],
  karambitStyle:['爪刀动作',[['classic','原版 · 翻面'],['ring','新版 · 指环亮刃']]],
  karambitFinish:['爪刀涂装',[['default','原厂'],['fade','渐变之色'],['skin3','深海流蓝'],['skin4','霓虹粉紫'],['emerald','伽马多普勒']]],
  akFinish:['AK-47 涂装',[[AK_CHAMPIONS_2021_FINISH,'2021 全球冠军赛'],[AK_EXO_FINISH,'EX.O · 全息破坏者'],['rgx','RGX 11z Pro · 赛博'],['gaia','盖亚的复仇'],[AK_PRISM_FINISH,'极昼 · 棱镜'],['default','经典原厂']]],
  m4Finish:['M4A1 涂装',[[M4_PRIMORDIUM_FINISH,'原初 · 幻影'],[M4_RECON_FINISH,'侦察行动 · 幻影'],['nocturnum','夜曲 · 幽冥'],[M4_CHAMPIONS_FINISH,'2024 全球冠军赛'],[M4_GHOST_FINISH,'夜巡 · 鬼面'],['default','经典原厂']]],
  awmFinish:['AWM 涂装',[['imperium','帝国 · 翠玉金龙'],['ion','离子武器 · 蓝曜'],['reaver','掠夺印象 · 暗影'],['forsaken','弃王遗恨 · 鎏金'],['default','经典原厂']]],
  mp5Finish:['MP5 涂装',[['sol','光之哨兵 · 幽灵'],['overdrive','异星霸主 · 超限'],['bubblegum','泡泡糖死亡之愿'],['default','经典原厂']]],
  deagleFinish:['沙鹰涂装',[['singularity','奇点 · 虚空'],['ion','离子武器 · 蓝曜'],['default','经典原厂']]]
};
export function modeSelectorMarkup(selectedMode, collapsible = false){
  const inner = modeCategories.map(cat=>'<div class="modeGroup"><span class="modeGroupLabel">'+cat.label+'</span><div class="modeGroupBtns">'+cat.modes.map(([v,label])=>'<button type="button" data-pref="mode" data-value="'+v+'" aria-pressed="'+(selectedMode===v)+'">'+label+'</button>').join('')+'</div></div>').join('');
  if(!collapsible)return '<fieldset class="choice modeGrouped"><legend>对局模式</legend>'+inner+'</fieldset>';
  return '<div class="modeGrouped" id="lobbyModeGroups">'+inner+'</div>';
}
export function selectors(settings,keys){return keys.map(key=>{if(key==='mode')return modeSelectorMarkup(settings.mode,false);const [title,opts]=groups[key];return '<fieldset class="choice"><legend>'+title+'</legend>'+opts.map(([v,label])=>'<button data-pref="'+key+'" data-value="'+v+'" aria-pressed="'+(settings[key]===v)+'">'+label+'</button>').join('')+'</fieldset>';}).join('');}
function playerCell(a){
  const ai=a.isBot?'<span class="aiTag">电脑</span>':'';
  const nem=a.isNemesis?'<span class="nemesisTag">宿敌</span>':'';
  const dead=!a.alive?' · 阵亡':'';
  return a.name+ai+nem+dead;
}
export function board(state){
  const rows=state.scoreboard||[];
  if(state.solo||isSoloMode(state.mode)){
    const gunGame=state.mode==='gunGame';
    const sorted=[...rows].sort((a,b)=>(a.rank??99)-(b.rank??99)||(b.score??0)-(a.score??0)||(a.deaths??0)-(b.deaths??0));
    return '<div class="teamTables soloTableWrap"><table class="soloTable"><caption>'+(gunGame?'武器进阶排行':'个人竞技排行')+'</caption><thead><tr><th>名次</th><th>选手</th><th>'+(gunGame?'阶段':'得分')+'</th><th>击杀</th><th>死亡</th><th>爆头</th></tr></thead><tbody>'+sorted.map(a=>'<tr class="'+(a.isPlayer?'myRow':'')+'"><td>#'+(a.rank??'—')+'</td><td>'+playerCell(a)+'</td><td>'+(gunGame?('第 '+(a.tier??1)+' 阶 ('+(a.score??0)+'/10)'):(a.score??0))+'</td><td>'+a.kills+'</td><td>'+a.deaths+'</td><td>'+a.headshots+'</td></tr>').join('')+'</tbody></table></div>';
  }
  const labels=state.breach?['蓝队','红队']:teams;
  return '<div class="teamTables">'+labels.map((label,i)=>'<table><caption>'+label+'　'+state.score[i]+'</caption><thead><tr><th>队员</th><th>击杀</th><th>死亡</th><th>爆头</th></tr></thead><tbody>'+rows.filter(a=>a.team===i).sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths).map(a=>'<tr class="'+(a.isPlayer?'myRow':'')+'"><td>'+playerCell(a)+'</td><td>'+a.kills+'</td><td>'+a.deaths+'</td><td>'+a.headshots+'</td></tr>').join('')+'</tbody></table>').join('')+'</div>';
}
