import {names,teams,mapNames,modeNames,diffNames,groups,hiddenDiff,choices,meleeChoices,selectors,modeSelectorMarkup,board,weaponIcon} from './lobby.js?v=74';
import * as T from './three.module.js';
import {maps,mapOrder} from './maps.js?v=9';
import {createMatch} from './match.js?v=89';
import {createViewModel} from './viewmodel.js?v=126';
import {isMelee,melees} from './arsenal.js?v=44';
import {createDeckAudio} from './deck-audio.js?v=85';
import {loadCrosshair,saveCrosshair,drawViewportCrosshair,studioMarkup,bindCrosshairStudio,parseValorantCode,exportValorantCode} from './crosshair.js?v=16';
import {createDuelClient} from './duel-client.js?v=59';
import {createDuelRoom,invited} from './duel-room.js?v=28';
import {matchRules,matchDuration,isSoloMode,isRivalMode} from './match-rules.js?v=27';
import {breachRules,sideName} from './breach-round.js';
import {loadBinds,resetBinds,assignBind,buildCodeMap,mouseCode,bindLabel,keybindRowsMarkup} from './keybinds.js?v=3';
import {AK_CHAMPIONS_2021_FINISH,AK_EXO_FINISH,AK_PRISM_FINISH,drawRifleBadge,M4_CHAMPIONS_FINISH,M4_GHOST_FINISH,M4_PRIMORDIUM_FINISH,M4_RECON_FINISH} from './rifle-finishes.js?v=5';
import {createCareerStore,formatRatio,localDateKey} from './career.js';
import {createBootController,createFpsAdvisor,createFrameSampler,getFrustrationOffer,selectGoalLine,selectSecondaryAction} from './v12-flow.js?v=3';

const fpsAdvisor = createFpsAdvisor();
const frameSampler = createFrameSampler(60000);
const perfMetrics = globalThis.__DECKFIRE_PERF__ = {
  navStart: 0,
  readyAt: null,
  startClickAt: null,
  lobbyThinkMs: null,
  firstPlayableFrameAt: null,
  firstInputAt: null,
  firstInputPresentedAt: null,
  stageTimings: {mapMs: null, assetsMs: null, readyingMs: null},
  get frameSample(){ return frameSampler.summary(); }
};
let sessionCompletedMatches = 0;
let rematchLocked = false;
const careerStore = createCareerStore();
const isOfflineBuild = Boolean(globalThis.__DECKFIRE_OFFLINE__ || location.protocol === 'file:');
const deckAudio=createDeckAudio();
const $=id=>document.getElementById(id);
const hpBarFill=document.querySelector('.hpbar i'), ammoBox=document.querySelector('.ammoBox');
const hitParts={head:'头部',body:'躯干',limb:'下肢',blast:'爆炸'};
if(isOfflineBuild && $('friendLobby'))$('friendLobby').hidden=true;
function renderDeathReport(target,report){
  target.replaceChildren();
  if(!report)return;
  const number=value=>Number(value.toFixed(1));
  const add=(parent,tag,value,style)=>{
    const element=document.createElement(tag);
    element.textContent=value;
    if(style)element.className=style;
    parent.append(element);
    return element;
  };
  add(target,'strong','交火报告','combatHeading');
  if(report.isNemesis&&report.rival){
    add(target,'p',`宿敌 ${report.rival.name}，本局交手 ${report.rival.playerKills} 比 ${report.rival.botKills}`,'combatNote');
  }
  const cards=add(target,'div','','combatCards');
  if(!report.targets?.length)add(cards,'p','本次生命没有命中敌人','combatNote');
  for(const {name,killer,damage} of report.targets||[]){
    const card=add(cards,'section','',killer?'combatCard combatKiller':'combatCard');
    const title=add(card,'div','','combatTarget');
    add(title,'strong',name);
    add(title,'b',number(damage?.health??0)+' 扣血');
    if(killer){
      add(card,'p','击杀者 · '+(names[report.weapon]||report.weapon)+' · '+hitParts[report.part]+' · 剩余 '+number(report.healthLeft)+' 生命','combatNote');
    }
    if(!damage){
      add(card,'p','未命中','combatNote');
      continue;
    }
    const zones=add(card,'ul','','combatZones');
    for(const [part,label] of Object.entries(hitParts)){
      const zone=damage.parts[part];
      if(!zone)continue;
      const row=add(zones,'li','');
      add(row,'span',label);
      add(row,'span',zone.hits+' 次','combatNote');
      add(row,'b',number(zone.health));
    }
  }
}
let shownDeathReport=null;
function put(id,val){const e=$(id),s=String(val);if(e.textContent!==s)e.textContent=s;}
addEventListener('pointerdown',()=>deckAudio.prime(),{once:true});
addEventListener('keydown',()=>deckAudio.prime(),{once:true});
const canvas=$('viewport'), panel=$('panel'), coarse=matchMedia('(pointer:coarse)').matches;
let renderer,world,match,localMatch,onlineMatch,view, elapsed=0, mode='menu', dialogKind='',lockPending=false, frameDirty=true, lastIdleRender=0;
const DECKFIRE_BASE_RAD=0.00205,VALORANT_YAW_RAD=0.07*Math.PI/180,VALORANT_TO_DECKFIRE=VALORANT_YAW_RAD/DECKFIRE_BASE_RAD;
const valorantToSens=v=>T.MathUtils.clamp(v*VALORANT_TO_DECKFIRE,.005,5);
const sensToValorant=s=>s/VALORANT_TO_DECKFIRE;
const fmtValSens=v=>Number(v.toFixed(3)).toString();
let sensitivity=1, valSensitivity=null, sound=true, draggingMouse=false, touchLook=null, locker=0;
let pointerLockFailed=false, unadjustedSupported=true, lockToken=0, expectedRelease=false, lockFromUnadjusted=false, lockUsedPromise=false, lockRetryRaf=0;
let dialogCleanup=null;
try {
  const savedVal=Number(localStorage.getItem('df-val-sens'));
  if(Number.isFinite(savedVal)&&savedVal>0){
    valSensitivity=T.MathUtils.clamp(savedVal,.01,8);
    sensitivity=valorantToSens(valSensitivity);
  }else{
    const savedSens=Number(localStorage.getItem('df-sensitivity'));
    if(Number.isFinite(savedSens)&&savedSens>0)sensitivity=T.MathUtils.clamp(savedSens,.005,5);
  }
  sound=localStorage.getItem('df-sound')!=='off';
}catch{}
const scene=new T.Scene(), camera=new T.PerspectiveCamera(72,1,.06,550);
const fly=new T.PerspectiveCamera(51,1,.15,550);
const icons={
  sound:'<path d="M11 5 6 9H3v6h3l5 4zM15 8a6 6 0 0 1 0 8m3-10a9 9 0 0 1 0 12"/>',
  mute:'<path d="M11 5 6 9H3v6h3l5 4zM16 9l6 6m0-6-6 6"/>',
  options:'<path d="M3 7h7m4 0h7M3 17h11m4 0h3"/><circle cx="12" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/>'};
function icon(key){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[key]+'</svg>';}
function setSound(){deckAudio.enable(sound && mode==='playing');match?.input('sound',sound);if(!sound)globalThis.speechSynthesis?.cancel();$('sound').innerHTML=icon(sound?'sound':'mute');$('sound').setAttribute('aria-label',sound?'关闭声音':'开启声音');$('sound').setAttribute('aria-pressed',String(sound));try{localStorage.setItem('df-sound',sound?'on':'off');}catch{}}
$('options').innerHTML=icon('options');setSound();
$('sound').onclick=()=>{sound=!sound;setSound();};
function setMode(next){fireFingers.clear();mobileCrouch=false;document.querySelector('[data-touch=crouch]').setAttribute('aria-pressed','false');if(next!=='playing'){lockToken++;lockPending=false;clearTimeout(locker);cancelAnimationFrame(lockRetryRaf);lockRetryRaf=0;fpsAdvisor.resetWindow();globalThis.speechSynthesis?.cancel();}if(next==='menu')$('notice').hidden=true;$('roster').hidden=true;mode=next;frameDirty=true;draggingMouse=false;touchLook=null;deckAudio.enable(sound && next==='playing');document.body.dataset.mode=mode;$('hud').hidden=mode==='menu';$('touch').hidden=!(coarse&&mode==='playing');}
function clearDialogCleanup(){if(dialogCleanup){dialogCleanup();dialogCleanup=null;}}
function showDialog(kind,sub,title,html){
  clearDialogCleanup();
  lockToken++;lockPending=false;clearTimeout(locker);cancelAnimationFrame(lockRetryRaf);lockRetryRaf=0;
  if(document.pointerLockElement===canvas)release();
  dialogKind=kind;panel.dataset.dialog=kind;$('panelSub').textContent=sub;$('panelTitle').textContent=title;$('panelContent').innerHTML=html;
  if(!panel.open)panel.showModal();
}
let crosshairCfg=loadCrosshair();
let crosshairViewport;
function updateCrosshair(){drawViewportCrosshair($('cross'),crosshairCfg,crosshairViewport);}
updateCrosshair();
if(typeof ResizeObserver==='function'){
  // The game viewport keeps its layout size while the HUD or the crosshair is hidden.
  const observer=new ResizeObserver(([entry])=>{
    crosshairViewport=entry.devicePixelContentBoxSize?.[0];
    updateCrosshair();
  });
  try{observer.observe(canvas,{box:'device-pixel-content-box'});}
  catch{observer.observe(canvas);}
}
function watchCrosshairScale(){
  const resolution=matchMedia('(resolution: '+devicePixelRatio+'dppx)');
  resolution.addEventListener('change',()=>{
    updateCrosshair();
    watchCrosshairScale();
  },{once:true});
}
watchCrosshairScale();
let proUnlocked=false;
try{proUnlocked=localStorage.getItem('df-pro-unlocked')==='1';}catch{}
function unlockPro(){if(proUnlocked)return false;proUnlocked=true;try{localStorage.setItem('df-pro-unlocked','1');}catch{}return true;}
const prefs={map:'ship',mode:'tdm',team:0,size:matchRules.tdm.size,pistolSize:matchRules.pistol.size,ffaPlayers:matchRules.ffa.players,gunGamePlayers:matchRules.gunGame.players,breachSize:matchRules.breach.size,goal:matchRules.tdm.goal,headshotGoal:matchRules.headshot.goal,knifeGoal:matchRules.knife.goal,sniperGoal:matchRules.sniper.goal,pistolGoal:matchRules.pistol.goal,ffaGoal:matchRules.ffa.goal,breachGoal:matchRules.breach.goal,diff:'normal',botPrimary:'random',primary:'ak47',melee:'nepal',akFinish:'gaia',m4Finish:M4_CHAMPIONS_FINISH,awmFinish:'reaver',mp5Finish:'overdrive',deagleFinish:'singularity',butterflyStyle:'fan',butterflyFinish:'steel',m9Style:'video',m9Finish:'fade',kunaiFinish:'prime',karambitStyle:'classic',karambitFinish:'default',wheel:'val',tod:'day',quality:coarse?'low':'high',vol:.8,fov:78};
try{const saved=JSON.parse(localStorage.getItem('df-lobby')||'{}');
  if(saved.butterflyFinish==='violet-tide')saved.butterflyFinish='freehand';
  for(const [key,[,opts]] of Object.entries(groups))if(opts.some(([v])=>v===saved[key]))prefs[key]=saved[key];
  if(saved.diff===hiddenDiff[0]&&proUnlocked)prefs.diff=hiddenDiff[0];
  if(['ak47','m4a1','awm','mp5'].includes(saved.primary))prefs.primary=saved.primary;
  if(melees.includes(saved.melee))prefs.melee=saved.melee;
  if(Number.isFinite(saved.vol))prefs.vol=T.MathUtils.clamp(saved.vol,0,1);if(Number.isFinite(saved.fov))prefs.fov=T.MathUtils.clamp(saved.fov,65,100);
}catch{}
const params=new URLSearchParams(location.search);

const localMapInspect=params.get('inspect')==='1'&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const openMode=params.get('mode'),openMap=params.get('map'),openDiff=params.get('diff');
if(openDiff===hiddenDiff[0]){unlockPro();prefs.diff=hiddenDiff[0];}
else if(groups.diff[1].some(([v])=>v===openDiff))prefs.diff=openDiff;
if(Object.hasOwn(maps,openMap)&&openMap!=='breach')prefs.map=openMap;
if(invited)prefs.mode='duel';
else if(Object.hasOwn(matchRules,openMode))prefs.mode=openMode;
const currentMap=()=>prefs.mode==='breach'?maps.breach:(maps[prefs.map]||maps.ship);
function save(){try{localStorage.setItem('df-lobby',JSON.stringify(prefs));}catch{}}
const roundGoal=()=>prefs.mode==='breach'?prefs.breachGoal:prefs.mode==='duel'?matchRules.duel.goal:prefs.mode==='knife'?prefs.knifeGoal:prefs.mode==='sniper'?prefs.sniperGoal:prefs.mode==='headshot'?prefs.headshotGoal:prefs.mode==='pistol'?prefs.pistolGoal:prefs.mode==='ffa'?prefs.ffaGoal:prefs.mode==='gunGame'?matchRules.gunGame.goal:prefs.goal;
const currentPlayersCount=()=>prefs.mode==='ffa'?prefs.ffaPlayers:prefs.mode==='gunGame'?prefs.gunGamePlayers:prefs.mode==='pistol'?prefs.pistolSize:prefs.mode==='breach'?prefs.breachSize:(prefs.mode==='tdm'||prefs.mode==='sniper'||prefs.mode==='headshot')?prefs.size:matchRules[prefs.mode].size;
const clockText=seconds=>[Math.floor(seconds/60),seconds%60].map(v=>String(v).padStart(2,'0')).join(':');
let dailyCollapsed=true;
function renderDailyLobby(){
  const box=$('dailyBox');
  if(!box)return;
  const profile=careerStore.getProfile();
  if(profile.overview.matches<1){box.hidden=true;return;}
  const daily=careerStore.getDailyState(localDateKey());
  box.hidden=false;
  const doneCount=daily.tasks.filter(t=>t.done).length;
  box.innerHTML=
    '<div class="dailyHead"><strong>今日挑战（'+doneCount+'/'+daily.tasks.length+'）</strong><button type="button" class="dailyToggle" id="dailyToggle">'+(dailyCollapsed?'展开 ▾':'收起 ▴')+'</button></div>'+
    (dailyCollapsed?'':'<div class="dailyList">'+daily.tasks.map(t=>
      '<div class="dailyItem'+(t.done?' done':'')+'">'+
        '<div class="dailyItemInfo"><span>'+t.title+'</span><small>'+t.category+' · 进度 '+t.progress+'/'+t.target+' · +'+t.xp+' 经验'+(t.done?' · 已完成':'')+'</small></div>'+
        (!t.done?'<button type="button" class="dailyGo" data-daily-id="'+t.id+'">去挑战</button>':'')+
      '</div>'
    ).join('')+'</div>');
  const toggle=$('dailyToggle');
  toggle.setAttribute('aria-expanded',String(!dailyCollapsed));
  if(toggle)toggle.onclick=()=>{dailyCollapsed=!dailyCollapsed;renderDailyLobby();};
  for(const btn of box.querySelectorAll('[data-daily-id]'))btn.onclick=()=>{
    const id=btn.dataset.dailyId;
    const task=daily.tasks.find(x=>x.id===id);
    if(task?.modeHint){
      prefs.mode=task.modeHint;
      applyPref('mode');
    }else if(id==='two_maps'){
      const todayVisited=careerStore.getProfile().recent.filter(r=>r.startDate===daily.date).map(r=>r.map);
      const nextMap=mapOrder.find(m=>!todayVisited.includes(m));
      if(nextMap){if(prefs.mode==='breach')prefs.mode='tdm';prefs.map=nextMap;applyPref('map');}
    }
    dailyCollapsed=true;renderDailyLobby();
    $('deploy').focus();
  };
}
function summary(){
  const m=currentMap();
  const knife=prefs.mode==='knife',duel=prefs.mode==='duel',sniper=prefs.mode==='sniper',headshot=prefs.mode==='headshot',breach=prefs.mode==='breach',pistol=prefs.mode==='pistol',ffa=prefs.mode==='ffa',gunGame=prefs.mode==='gunGame';
  const solo=isSoloMode(prefs.mode);
  const sz=currentPlayersCount();
  put('modeName',modeNames[prefs.mode]);
  $('viewport').setAttribute('aria-label',m.name+' 3D 游戏画面');
  put('modeDiff',diffNames[prefs.diff]);
  put('mapTitle',m.name);put('mapEng',m.eng);
  const goal=roundGoal();
  const durMin=Math.round(matchDuration(prefs.mode,sz)/60);
  $('modeIntro').textContent=breach?'单命攻防，半场交换阵营。先赢 '+goal+' 回合获胜。'
    :duel?(isOfflineBuild?'单挑电脑':'单挑电脑或局域网好友')+'，先得 '+goal+' 分获胜。'
    :knife?'仅限近战，队伍先得 '+goal+' 分获胜。'
    :sniper?'全场统一 AWM，队伍先得 '+goal+' 分获胜。'
    :headshot?'仅爆头造成伤害，可切刀，禁用手雷，队伍先得 '+goal+' 分获胜。'
    :pistol?'全员使用沙漠之鹰（可切刀），队伍先得 '+goal+' 分获胜。'
    :ffa?'全场都是对手，个人先得 '+goal+' 分获胜。'
    :gunGame?'自动换装（可切刀），率先完成 6 阶共 10 次击杀获胜。'
    :'与队友并肩作战，队伍先得 '+goal+' 分获胜。';
  if($('ruleSummary')){
    $('ruleSummary').textContent=breach?('每回合 '+Math.round(matchDuration(prefs.mode,sz))+' 秒 · 先赢 '+goal+' 回合结束')
      :gunGame?('最多 '+durMin+' 分钟，率先完成 6 阶（共 '+goal+' 次有效击杀）获胜')
      :('最多 '+durMin+' 分钟，先到 '+goal+' 分结束');
  }
  const mapName=document.querySelector('.map-name');if(mapName)mapName.textContent=m.mapTitle;
  const radarLabel=document.querySelector('#radarBox span');if(radarLabel)radarLabel.textContent=m.radarLabel;
  $('statSize').innerHTML=solo?(sz+' <em>人</em>'):(sz+' <em>VS</em> '+sz);
  $('statSize').nextElementSibling.textContent=solo?'各自为战':duel?'单挑人数':'人机对抗';
  $('statGoal').textContent=gunGame?'6 阶':goal;
  $('statGoal').nextElementSibling.textContent=breach?'胜局目标':gunGame?'武器进阶':'目标击杀';
  $('statTime').textContent=clockText(matchDuration(prefs.mode,sz));
  $('statTime').nextElementSibling.textContent=breach?'每回合时限':'最长时间';
  $('mapPick').hidden=breach;
  if($('breachPick')){
    $('breachPick').hidden=!breach;
    for(const btn of $('breachPick').querySelectorAll('[data-pref=breachSize]')){
      btn.setAttribute('aria-pressed',String(Number(btn.dataset.value)===prefs.breachSize));
    }
  }
  $('primaryName').textContent=knife?('纯近战 · '+names[prefs.melee]):sniper?('AWM 锁定 · '+names[prefs.melee]):pistol?('沙漠之鹰 · '+names[prefs.melee]):gunGame?('6 阶自动进阶 · '+names[prefs.melee]):(names[prefs.primary]+' · '+names[prefs.melee]);
  $('openMap').setAttribute('aria-label','查看'+m.mapTitle);
  for(const btn of $('mapPick').querySelectorAll('[data-pref=map]')){
    btn.setAttribute('aria-pressed',String(btn.dataset.value===prefs.map));
  }
  if(!$('deploy').disabled)put('deployLabel',breach?'开始爆破':duel?'开始单挑':knife?'开始刀战':sniper?'开始狙击对决':headshot?'开始爆头模式':pistol?'开始手枪战':ffa?'开始个人竞技':gunGame?'开始武器进阶':'开始对局');
  const prof=careerStore.getProfile();
  $('openCareer').title='个人生涯　'+prof.rank.rank+' Lv.'+prof.rank.level;
  if($('careerRankMini')){
    $('careerRankMini').textContent=prof.rank.rank+' Lv.'+prof.rank.level+(prof.equippedTitleName?' · '+prof.equippedTitleName:'');
  }
  renderDailyLobby();
}
function switchMap(mapId){
  const m=maps[mapId]||maps.ship;
  if(!renderer||world?.id===m.id)return;
  localMatch?.dispose();
  world?.dispose?.();
  scene.clear();
  world=m.build(scene);
  match=localMatch=createMatch({scene,camera,world,view,emit:hudEvent});
  world.setQuality(prefs.quality);world.setTime(prefs.tod);
  view?.syncEnv?.(world.id,prefs.tod);
  deckAudio.setSurface?.(world.id);
  match.input('fov',prefs.fov);
  renderer.shadowMap.needsUpdate=true;
  drawMap($('chart'),null,true);
  put('readyText',m.readyText);
}
function applyPref(key){
  if(key==='map'||key==='mode')switchMap(currentMap().id);
  if(key==='mode')drawMap($('chart'),null,true);
  if(key==='tod'){world?.setTime(prefs.tod);view?.syncEnv?.(world?.id,prefs.tod);}
  if(key==='quality'){world?.setQuality(prefs.quality);if(renderer&&view)resize();}
  if(renderer&&(key==='tod'||key==='quality'))renderer.shadowMap.needsUpdate=true;
  if(key==='fov'){match?.input('fov',prefs.fov);view?.setBayonetFov(prefs.fov);}
  if(key==='vol')deckAudio.setVolume(prefs.vol);
  if(key==='akFinish'){view?.setAkFinish(prefs.akFinish);deckAudio.setAkFinish(prefs.akFinish);}
  if(key==='m4Finish'){view?.setM4Finish(prefs.m4Finish);deckAudio.setM4Finish(prefs.m4Finish);}
  if(key==='awmFinish'){view?.setAwmFinish(prefs.awmFinish);deckAudio.setAwmFinish(prefs.awmFinish);}
  if(key==='mp5Finish'){view?.setMp5Finish(prefs.mp5Finish);deckAudio.setMp5Finish(prefs.mp5Finish);}
  if(key==='deagleFinish'){view?.setDeagleFinish(prefs.deagleFinish);deckAudio.setDeagleFinish(prefs.deagleFinish);}
  if(key==='butterflyStyle')view?.setButterflyStyle(prefs.butterflyStyle);
  if(key==='butterflyFinish')view?.setButterflyFinish(prefs.butterflyFinish);
  if(key==='m9Style')view?.setM9Style(prefs.m9Style);
  if(key==='m9Finish')view?.setM9Finish(prefs.m9Finish);
  if(key==='kunaiFinish')view?.setKunaiFinish(prefs.kunaiFinish);
  if(key==='karambitStyle'){
    view?.setKarambitStyle(prefs.karambitStyle);
    if(karambitDebugEl){karambitDebugEl.remove();karambitDebugEl=kdRefs=null;}
  }
  if(key==='karambitFinish')view?.setKarambitFinish(prefs.karambitFinish);
  if(key==='botPrimary'){
    const swap=match?.input('botPrimary',prefs.botPrimary);
    const line=$('botWeaponState');
    if(line)line.textContent=swap?('电脑现用 '+names[swap.id]+(swap.pending?' · 存活中，下次复活后换枪':' · 已立即换枪')):'对局中切换才会立即生效，当前改动从下一局开始。';
  }
  frameDirty=true;save();summary();
}
// 每个设置项只在对应模式下出现；各模式人数与目标互不覆盖。
const setupOwners={size:['tdm','sniper','headshot'],pistolSize:['pistol'],ffaPlayers:['ffa'],gunGamePlayers:['gunGame'],breachSize:['breach'],goal:['tdm'],headshotGoal:['headshot'],sniperGoal:['sniper'],knifeGoal:['knife'],pistolGoal:['pistol'],ffaGoal:['ffa'],breachGoal:['breach'],botPrimary:['duel']};
function syncSetupLocks(){
  for(const [key,modes] of Object.entries(setupOwners)){
    const group=panel.querySelector('[data-pref='+key+']')?.closest('fieldset');
    if(group)group.hidden=!modes.includes(prefs.mode);
  }
  const mapGroup=panel.querySelector('[data-pref=map]')?.closest('fieldset');
  const breach=prefs.mode==='breach';
  if(mapGroup)mapGroup.hidden=breach;
  const teamGroup=panel.querySelector('[data-pref=team]')?.closest('fieldset');
  if(teamGroup)teamGroup.hidden=isSoloMode(prefs.mode);
  for(const btn of panel.querySelectorAll('[data-pref=team]')){
    const team=Number(btn.dataset.value);
    btn.textContent=breach?sideName[team]+'开局':teams[team];
  }
}
function bindPrefs(container=panel){
  for(const btn of container.querySelectorAll('[data-pref]'))btn.onclick=()=>{
    const key=btn.dataset.pref;prefs[key]=typeof prefs[key]==='number'?Number(btn.dataset.value):btn.dataset.value;
    for(const peer of container.querySelectorAll('[data-pref='+key+']'))peer.setAttribute('aria-pressed',String(peer===btn));applyPref(key);syncSetupLocks();
    if(dialogKind==='modes')closePanel();
  };
  syncSetupLocks();
}
function armory(inGame=false){
  if(inGame){if(mode==='playing')match.pause();setMode('paused');release();}
  const currentMode=inGame?match?.state?.mode:prefs.mode;
  const knife=currentMode==='knife',sniper=currentMode==='sniper',headshot=currentMode==='headshot',breach=currentMode==='breach',pistol=currentMode==='pistol',gunGame=currentMode==='gunGame';
  const note=knife?'当前为 3v3 刀战模式，全场仅使用近战武器。出生区内更换近战立即生效，离开出生区后在下次复活时领取。'
    :sniper?'当前为狙击对决：真人与电脑只能使用相同的枪械，主武器统一 AWM，副武器（沙漠之鹰）与手雷随身配备。近战武器可选，出生区内更换立即生效。'
    :headshot?'当前为爆头模式：仅命中头部才会造成伤害，禁用手雷，主武器、副武器（沙漠之鹰）与近战刀均可自由切换。出生区内更换主武器或近战武器立即生效，离开出生区后在下次复活时领取。'
    :pistol?'当前为手枪战：全场统一沙漠之鹰并配备近战武器（支持 2/3/Q/滚轮切刀），出生区内更换近战立即生效。'
    :gunGame?'当前为武器进阶：系统按阶段自动换装（MP5 → M4A1 → AK-47 → AWM → 沙鹰 → 军刀），1–5 阶随身配备近战武器（支持切刀），下方可更换近战与涂装。'
    :breach?'当前为单点爆破：支持 3v3 / 5v5 切换，可自由携带任意主武器与近战刀，副武器为沙漠之鹰，每队每回合配发 1–2 颗战术烟雾弹（4 号槽）。准备期更换立即生效，开战后在下回合领取。'
    :'副武器和手雷随身配备。出生区内更换主武器或近战武器立即生效，离开出生区后在下次复活时领取。';
  showDialog(inGame?'loadout':'armory','LOADOUT',knife?'选择近战武器（3v3 刀战）':sniper?'狙击对决 · 近战选择':headshot?'爆头模式 · 主武器与近战':pistol?'手枪战 · 近战与涂装':gunGame?'武器进阶 · 近战与涂装':breach?((inGame?match.state.breach?.size:prefs.breachSize)+'v'+(inGame?match.state.breach?.size:prefs.breachSize)+' 单点爆破 · 装备选择'):'选择主武器与近战',
    (pistol?'<div class="sectionTitle">手枪战 · 已锁定主枪</div><div class="weapons"><div class="weaponCard locked" aria-disabled="true"><small>副武器 · 全场同枪</small>'+weaponIcon('deagle')+'<b>沙漠之鹰</b><span>7 发 · 可切近战刀</span></div></div>'
      :gunGame?'<div class="sectionTitle">武器进阶 · 固定 6 阶</div><p class="panelNote">1 阶 MP5 → 2 阶 M4A1 → 3 阶 AK-47 → 4 阶 AWM → 5 阶 沙漠之鹰 → 6 阶 制式军刀（1–5 阶可切近战刀）</p>'
      :(knife?'':sniper
        ?'<div class="sectionTitle">主武器 PRIMARY · 已锁定</div><div class="weapons"><div class="weaponCard locked" aria-disabled="true"><small>狙击步枪 · 真人与电脑统一</small>'+weaponIcon('awm')+'<b>AWM</b><span>5 发 · 双倍率 · 全场同枪</span></div></div>'
        :'<div class="sectionTitle">主武器 PRIMARY</div>'+choices(prefs.primary)))+
      '<div class="sectionTitle">近战武器 MELEE（F / Y 检视 · R 把玩）</div>'+meleeChoices(prefs.melee)+
    selectors(prefs,['butterflyStyle','karambitStyle','m9Style','akFinish','m4Finish','awmFinish','mp5Finish','deagleFinish','butterflyFinish','karambitFinish','m9Finish','kunaiFinish'])+
    '<p class="panelNote">'+note+'</p>'+
    (inGame?'<div class="actions dialogResumeActions"><button id="loadoutResume" type="button" class="primary">返回对局</button><button id="loadoutToPause" type="button" class="secondary">暂停菜单</button></div>':''));
  bindPrefs();
  if(inGame){
    const back=$('loadoutResume');if(back)back.onclick=resume;
    const toPause=$('loadoutToPause');if(toPause)toPause.onclick=pauseUI;
  }
  for(const b of panel.querySelectorAll('[data-weapon]'))b.onclick=()=>{
    if(pistol||gunGame)return;
    prefs.primary=b.dataset.weapon;save();summary();
    for(const p of panel.querySelectorAll('[data-weapon]'))p.setAttribute('aria-pressed',String(p===b));
    if(inGame){const when=match.input('primary',prefs.primary);resume();notify((when==='now'?'已装备 ':breach?'下回合装备 ':'复活后装备 ')+names[prefs.primary]);}
  };
  for(const b of panel.querySelectorAll('[data-melee]'))b.onclick=()=>{
    prefs.melee=b.dataset.melee;save();summary();
    for(const p of panel.querySelectorAll('[data-melee]'))p.setAttribute('aria-pressed',String(p===b));
    if(inGame){const when=match.input('melee',prefs.melee);resume();notify((when==='now'?'已切出 ':breach?'下回合装备 ':'复活后装备 ')+names[prefs.melee]);}
  };
}
function crosshairStudio(){
  const inMatch=mode==='paused';
  showDialog('crosshair','CROSSHAIR STUDIO','准星工坊',studioMarkup()+(inMatch?'<div class="actions dialogResumeActions"><button id="crosshairResume" type="button" class="primary">返回对局</button><button id="crosshairToPause" type="button" class="secondary">返回暂停菜单</button></div>':''));
  panel.scrollTop=0;
  const refresh=bindCrosshairStudio(panel,crosshairCfg,cfg=>{
    crosshairCfg=saveCrosshair(cfg);
    updateCrosshair();
  });
  if(inMatch){
    const back=$('crosshairResume');if(back)back.onclick=resume;
    const toPause=$('crosshairToPause');if(toPause)toPause.onclick=pauseUI;
  }
  window.addEventListener('resize',refresh);
  dialogCleanup=()=>window.removeEventListener('resize',refresh);
}
function mountHiddenDiff(group){
  if(!group||group.querySelector('[data-value='+hiddenDiff[0]+']'))return;
  const btn=document.createElement('button');
  btn.dataset.pref='diff';btn.dataset.value=hiddenDiff[0];
  btn.title='隐藏难度 · 职业哥级 AI';
  btn.textContent=hiddenDiff[1];
  btn.setAttribute('aria-pressed',String(prefs.diff===hiddenDiff[0]));
  group.append(btn);
  btn.onclick=()=>{
    prefs.diff=hiddenDiff[0];
    for(const peer of group.querySelectorAll('button'))peer.setAttribute('aria-pressed',String(peer===btn));
    applyPref('diff');syncSetupLocks();
  };
}
function setup(){
  showDialog('setup','MATCH SETUP','对局配置',selectors(prefs,['map','mode','team','size','pistolSize','ffaPlayers','gunGamePlayers','breachSize','goal','headshotGoal','sniperGoal','knifeGoal','pistolGoal','ffaGoal','breachGoal','diff','botPrimary','tod','quality'])+'<div class="actions"><button id="setupDone" class="primary">完成</button></div>');
  bindPrefs();
  const diffGroup=panel.querySelector('[data-pref=diff]')?.closest('fieldset');
  if(proUnlocked){
    mountHiddenDiff(diffGroup);
  }else{
    const hellBtn=diffGroup?.querySelector('[data-value=hell]');
    if(hellBtn){
      let hellTaps=0,lastTap=0;
      const baseClick=hellBtn.onclick;
      hellBtn.onclick=()=>{
        baseClick?.();
        const now=performance.now();
        hellTaps=(now-lastTap<2600)?hellTaps+1:1;
        lastTap=now;
        if(hellTaps===3)notify('地狱之上似乎还有东西在蠢动…');
        else if(hellTaps>=5){
          unlockPro();
          mountHiddenDiff(diffGroup);
          diffGroup.querySelector('[data-value='+hiddenDiff[0]+']')?.click();
          notify('已唤醒隐藏难度：魔王（职业哥）');
        }
      };
    }
  }
  $('setupDone').onclick=closePanel;
}
function controlRows(){
  if(coarse)return '<p class="panelNote">左侧摇杆移动，右侧拖动转向。暂停菜单可换装或查看战绩。</p>';
  return keybindRowsMarkup(binds)+'<p class="panelNote">点击右侧按钮后按下键盘按键或鼠标侧键（侧键 4 / 侧键 5）即可改键，按 Esc 取消。数字键 1–4 切换武器槽，滚轮快速切枪。</p>';
}
function settings(){
  stopRebind();
  const curVal=valSensitivity??sensToValorant(sensitivity);
  const valSyncHtml='<div class="valSyncBox"><div class="valSyncHead"><label for="valSens"><strong>无畏契约灵敏度同步</strong><small>输入无畏契约游戏内灵敏度，1:1 等距转身</small></label><div class="valSyncControls"><input type="number" id="valSens" min="0.01" max="8" step="0.001" inputmode="decimal" placeholder="如 0.35" value="'+fmtValSens(curVal)+'"><button id="valFovSync" type="button" class="secondary valFovBtn" title="无畏契约 16:9 固定水平 FOV 103° 对应垂直 FOV 70.53°"'+(prefs.fov===71?' aria-pressed="true"':'')+'>同步视野 71°</button></div></div><p class="valSyncMeta" id="valSyncMeta"></p></div>';
  let ranges='';for(const [id,name,min,max,step,value,out] of [['sens','视角灵敏度',.05,3,.01,T.MathUtils.clamp(sensitivity,.05,3),sensitivity.toFixed(3)],['fov','视野',65,100,1,prefs.fov,prefs.fov],['vol','音量',0,1,.05,prefs.vol,prefs.vol]])ranges+='<div class="row"><label for="'+id+'">'+name+'</label><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"><output>'+out+'</output></div>';
  showDialog('settings','CONTROLS','设置与操作',valSyncHtml+ranges+selectors(prefs,['wheel','tod','quality'])+'<div class="row"><span>自定义准星</span><button id="openXhFromSet" class="secondary">打开准星工坊</button></div>'+controlRows()+'<div class="row"><span>游戏声音</span><button id="audioToggle" class="secondary">'+(sound?'开启':'关闭')+'</button></div><p class="panelNote">爪刀模型 <a href="https://sketchfab.com/3d-models/low-poly-karambit-bicagi-9f48d6ee01584347ad54df3526170bd9" target="_blank" rel="noopener">OldTÜRK34</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · 已适配握持与材质</p>'+(mode==='paused'?'<div class="actions dialogResumeActions"><button id="settingsResume" type="button" class="primary">返回对局</button><button id="settingsToPause" type="button" class="secondary">返回暂停菜单</button></div>':''));
  const valInput=$('valSens'),valMeta=$('valSyncMeta'),sensRange=$('sens'),fovRange=$('fov'),valFovBtn=$('valFovSync');
  const updateValMeta=()=>{
    const equiv=valSensitivity??sensToValorant(sensitivity);
    valMeta.innerHTML=(valSensitivity!==null?'已同步无畏契约 <b>':'当前相当于无畏契约 <b>')+equiv.toFixed(3)+'</b> · 游戏内系数 '+sensitivity.toFixed(3)+'（按 0.07°/count 换算）';
  };
  updateValMeta();
  valInput.oninput=()=>{
    const raw=parseFloat(valInput.value);
    if(!Number.isFinite(raw)||raw<=0)return;
    const clampedVal=T.MathUtils.clamp(raw,.01,8);
    valSensitivity=clampedVal;
    sensitivity=valorantToSens(clampedVal);
    sensRange.value=T.MathUtils.clamp(sensitivity,.05,3);
    sensRange.nextElementSibling.value=sensitivity.toFixed(3);
    updateValMeta();
    try{localStorage.setItem('df-val-sens',String(clampedVal));localStorage.setItem('df-sensitivity',String(sensitivity));}catch{}
  };
  valInput.onchange=()=>{
    const raw=parseFloat(valInput.value);
    if(!Number.isFinite(raw)||raw<=0){valInput.value=fmtValSens(valSensitivity??sensToValorant(sensitivity));return;}
    const clampedVal=T.MathUtils.clamp(raw,.01,8);
    valInput.value=fmtValSens(clampedVal);
  };
  valInput.onkeydown=e=>{
    if(e.key==='Enter'){
      e.preventDefault();
      valInput.blur();
      notify('已同步无畏契约灵敏度 '+fmtValSens(valSensitivity??sensToValorant(sensitivity)));
    }
  };
  valFovBtn.onclick=()=>{
    prefs.fov=71;
    fovRange.value='71';
    fovRange.nextElementSibling.value='71';
    applyPref('fov');
    valFovBtn.setAttribute('aria-pressed','true');
    notify('已同步无畏契约视野（垂直 FOV 71° ≈ 16:9 水平 103°）');
  };
  for(const el of panel.querySelectorAll('input[type=range]'))el.oninput=()=>{
    if(el.id==='sens'){
      sensitivity=+el.value;
      valSensitivity=null;
      el.nextElementSibling.value=sensitivity.toFixed(3);
      valInput.value=fmtValSens(sensToValorant(sensitivity));
      updateValMeta();
      try{localStorage.setItem('df-sensitivity',String(sensitivity));localStorage.removeItem('df-val-sens');}catch{}
    }else{
      el.nextElementSibling.value=el.value;
      prefs[el.id]=+el.value;
      applyPref(el.id);
      if(el.id==='fov')valFovBtn.setAttribute('aria-pressed',String(prefs.fov===71));
    }
  };bindPrefs();
  for(const btn of panel.querySelectorAll('.kbBtn'))btn.onclick=e=>{
    e.stopPropagation();
    const act=btn.dataset.bindAction;
    if(rebindAction===act){stopRebind();return;}
    stopRebind();
    rebindAction=act;
    btn.classList.add('listening');
    btn.textContent='请按键 / 侧键…';
  };
  const resetBtn=$('resetBinds');
  if(resetBtn)resetBtn.onclick=()=>{
    stopRebind();binds=resetBinds();codeMap=buildCodeMap(binds);
    for(const b of panel.querySelectorAll('.kbBtn'))b.textContent=bindLabel(binds[b.dataset.bindAction]);
    notify('已恢复默认按键');
  };
  $('openXhFromSet').onclick=crosshairStudio;
  const setResume=$('settingsResume');
  if(setResume)setResume.onclick=resume;
  const setToPause=$('settingsToPause');
  if(setToPause)setToPause.onclick=pauseUI;
  if(location.protocol!=='file:'){
    const download=document.createElement('a');download.className='offline';download.href='./transport-ship.html';download.download='运输船-离线版.html';download.textContent='下载单文件离线版';
    const sticky=$('panelContent').querySelector('.dialogResumeActions');
    if(sticky)sticky.before(download);else $('panelContent').append(download);
  }
  $('audioToggle').onclick=()=>{sound=!sound;setSound();$('audioToggle').textContent=sound?'开启':'关闭';};
}
function openValTrainer(inGame=false){
  if(inGame){if(mode==='playing')match.pause();setMode('paused');release();}
  const curVal=valSensitivity??sensToValorant(sensitivity);
  const curXhCode=exportValorantCode(crosshairCfg);
  const html=
    '<div class="vtSec">'+
      '<div class="vtSecHead"><strong>硬件手感一站式同步</strong><small>灵敏度 · 视野 71° · 无畏准星码</small></div>'+
      '<div class="vtRow"><label for="vtSens">无畏灵敏度</label><input type="number" id="vtSens" min="0.01" max="8" step="0.001" inputmode="decimal" placeholder="如 0.35" value="'+fmtValSens(curVal)+'"><button id="vtFov" type="button" class="secondary vtMiniBtn"'+(prefs.fov===71?' aria-pressed="true"':'')+'>'+(prefs.fov===71?'视野已对齐 71°':'同步视野 71°')+'</button></div>'+
      '<p class="vtHint" id="vtSensHint"></p>'+
      '<div class="vtRow"><label for="vtXhCode">无畏准星码</label><input type="text" id="vtXhCode" placeholder="粘贴无畏契约准星代码 0;s;1;P;..." spellcheck="false" value="'+curXhCode.replace(/"/g,'&quot;')+'"><button id="vtXhApply" type="button" class="secondary vtMiniBtn">导入</button><button id="vtXhStudio" type="button" class="secondary vtMiniBtn">微调</button></div>'+
      '<p class="vtHint" id="vtXhHint">直接粘贴无畏契约导出的准星代码，点「导入」即可 1:1 生效。</p>'+
    '</div>'+
    (inGame?'<div class="actions dialogResumeActions"><button id="vtResume" type="button" class="primary">返回对局</button><button id="vtToPause" type="button" class="secondary">返回暂停菜单</button></div>':'<div class="actions"><button id="vtDone" type="button" class="primary">完成</button></div>');
  showDialog('valTrain','VALORANT SYNC','无畏手感同步',html);
  const sensInput=$('vtSens'),sensHint=$('vtSensHint'),fovBtn=$('vtFov'),xhInput=$('vtXhCode'),xhHint=$('vtXhHint');
  const syncSensHint=()=>{
    const eq=valSensitivity??sensToValorant(sensitivity);
    sensHint.innerHTML='已对齐无畏灵敏度 <b>'+eq.toFixed(3)+'</b>（游戏内系数 '+sensitivity.toFixed(3)+' · 按 0.07°/count 1:1 换算 cm/360）· 当前视野 <b>'+prefs.fov+'°</b>';
  };
  syncSensHint();
  sensInput.oninput=()=>{
    const raw=parseFloat(sensInput.value);
    if(!Number.isFinite(raw)||raw<=0)return;
    const clamped=T.MathUtils.clamp(raw,.01,8);
    valSensitivity=clamped;sensitivity=valorantToSens(clamped);
    try{localStorage.setItem('df-val-sens',String(clamped));localStorage.setItem('df-sensitivity',String(sensitivity));}catch{}
    syncSensHint();
  };
  sensInput.onchange=()=>{
    const raw=parseFloat(sensInput.value);
    sensInput.value=fmtValSens((!Number.isFinite(raw)||raw<=0)?(valSensitivity??sensToValorant(sensitivity)):T.MathUtils.clamp(raw,.01,8));
  };
  sensInput.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();sensInput.blur();notify('已同步无畏契约灵敏度 '+fmtValSens(valSensitivity??sensToValorant(sensitivity)));}
  };
  fovBtn.onclick=()=>{
    prefs.fov=71;applyPref('fov');
    fovBtn.setAttribute('aria-pressed','true');fovBtn.textContent='视野已对齐 71°';
    syncSensHint();
    notify('已同步无畏契约视野（垂直 71° ≈ 16:9 水平 103°）');
  };
  const applyXh=()=>{
    const parsed=parseValorantCode(xhInput.value.trim());
    if(!parsed){xhHint.textContent='准星代码格式无效，请确认是从无畏契约复制的完整代码（以 0; 开头）。';return;}
    crosshairCfg=saveCrosshair(parsed);updateCrosshair();
    xhHint.textContent='已成功导入无畏契约准星并立即生效。';
    notify('已导入无畏契约准星');
  };
  $('vtXhApply').onclick=applyXh;
  xhInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();applyXh();}};
  $('vtXhStudio').onclick=crosshairStudio;
  if(inGame){
    $('vtResume').onclick=resume;
    $('vtToPause').onclick=pauseUI;
  }else if($('vtDone')){
    $('vtDone').onclick=closePanel;
  }
}
function openCareerDialog(activeTab='overview'){
  const p=careerStore.getProfile();
  const ov=p.overview;
  const rk=p.rank;
  const pct=rk.maxLevel?100:Math.round(rk.current/rk.needed*100);
  const tabs=[['overview','总览'],['breakdown','分项与纪录'],['badges','勋章与称号'],['recent','近期战绩']];
  const tabBar='<div class="careerTabs">'+tabs.map(([id,label])=>'<button type="button" data-career-tab="'+id+'" aria-pressed="'+(activeTab===id)+'">'+label+'</button>').join('')+'</div>';
  let body='';
  if(activeTab==='overview'){
    body=
      '<div class="settleCard"><strong>'+rk.rank+' · Lv.'+rk.level+'</strong>'+(p.equippedTitleName?' <span class="aiTag">称号：'+p.equippedTitleName+'</span>':'')+
      '<div class="xpBar"><i style="width:'+pct+'%"></i></div>'+
      '<span class="subNote">累计经验 '+rk.xp+' · '+rk.progressText+'</span></div>'+
      '<div class="careerGrid">'+
        '<div class="careerStat"><small>有效完赛</small><strong>'+ov.matches+'</strong></div>'+
        '<div class="careerStat"><small>胜 / 平 / 负</small><strong>'+ov.wins+' / '+ov.draws+' / '+ov.losses+'</strong></div>'+
        '<div class="careerStat"><small>胜率</small><strong>'+formatRatio(ov.wins,ov.matches,0,true)+'</strong></div>'+
        '<div class="careerStat"><small>击杀 / 阵亡</small><strong>'+ov.kills+' / '+ov.deaths+'</strong></div>'+
        '<div class="careerStat"><small>K/D 比</small><strong>'+formatRatio(ov.kills,ov.deaths,2)+'</strong></div>'+
        '<div class="careerStat"><small>爆头 / 爆头率</small><strong>'+ov.headshots+' ('+formatRatio(ov.headshots,ov.kills,0,true)+')</strong></div>'+
        '<div class="careerStat"><small>最高单命连杀</small><strong>'+ov.bestStreak+'</strong></div>'+
        '<div class="careerStat"><small>团队 MVP 次数</small><strong>'+ov.mvpCount+'</strong></div>'+
      '</div>';
  }else if(activeTab==='breakdown'){
    const modeRows=Object.entries(p.byMode).map(([m,s])=>'<tr><td>'+(modeNames[m]||m)+'</td><td>'+s.matches+'</td><td>'+formatRatio(s.wins,s.matches,0,true)+'</td><td>'+(s.bestRank!=null?('#'+s.bestRank):(s.bestKills+' 杀'))+(s.fastestClearSec!=null?(' · '+s.fastestClearSec+'s'):'')+'</td></tr>').join('');
    const mapRows=Object.entries(p.byMap).map(([m,s])=>'<tr><td>'+(mapNames[m]||m)+'</td><td>'+s.matches+'</td><td>'+s.wins+'</td></tr>').join('');
    const weapRows=Object.entries(p.byWeapon).sort((a,b)=>b[1]-a[1]).map(([w,k])=>'<tr><td>'+(names[w]||w)+'</td><td>'+k+'</td></tr>').join('');
    const recRows=Object.values(p.records).map(r=>'<tr><td>'+(modeNames[r.mode]||r.mode)+' · '+(mapNames[r.map]||r.map)+' · '+(diffNames[r.diff]||r.diff)+' ('+r.participants+'人，目标 '+r.goal+'，'+r.duration+' 秒)</td><td>'+r.maxKills+' 杀 / '+r.maxStreak+' 连杀'+(r.fastestClearSec!=null?' / '+r.fastestClearSec+'s':'')+'</td></tr>').join('');
    body=
      '<div class="sectionTitle">按模式</div><div class="teamTables soloTableWrap"><table><thead><tr><th>模式</th><th>完赛</th><th>胜率</th><th>最佳表现</th></tr></thead><tbody>'+(modeRows||'<tr><td colspan="4">暂无有效战绩</td></tr>')+'</tbody></table></div>'+
      '<div class="sectionTitle">地图熟练度与武器击杀</div><div class="teamTables"><table><thead><tr><th>地图</th><th>完赛</th><th>胜场</th></tr></thead><tbody>'+(mapRows||'<tr><td colspan="3">暂无</td></tr>')+'</tbody></table><table><thead><tr><th>装备</th><th>有效击杀</th></tr></thead><tbody>'+(weapRows||'<tr><td colspan="2">暂无</td></tr>')+'</tbody></table></div>'+
      '<div class="sectionTitle">同条件个人纪录</div><div class="teamTables soloTableWrap"><table><thead><tr><th>配置条件</th><th>纪录</th></tr></thead><tbody>'+(recRows||'<tr><td colspan="2">暂无纪录</td></tr>')+'</tbody></table></div>';
  }else if(activeTab==='badges'){
    body='<div class="badgeGrid">'+p.badges.map(b=>
      '<div class="badgeCard'+(b.unlocked?' unlocked':'')+(b.equipped?' equipped':'')+'">'+
        '<strong>'+b.name+' <small>v'+b.version+'</small></strong>'+
        '<small>'+b.desc+'</small>'+
        '<small>进度：'+b.current+' / '+b.target+(b.unlocked?' · 已解锁':'')+'</small>'+
        (b.unlocked?'<button type="button" class="dailyGo" data-equip-title="'+b.id+'">'+(b.equipped?'已佩戴称号':'佩戴称号')+'</button>':'')+
      '</div>'
    ).join('')+'</div>';
  }else{
    const badgeNames=new Map(p.badges.map(b=>[b.id,b.name]));
    const recentInfo=r=>{
      const when=new Date(r.endedAt);
      const time=Number.isFinite(when.getTime())?when.toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
      const awards=(r.newBadges||[]).map(id=>badgeNames.get(id)).filter(Boolean).join('、');
      return [time,r.participants?r.participants+' 人':'',awards?'新增勋章 '+awards:''].filter(Boolean).join(' · ');
    };
    body='<div class="recentList">'+(p.recent.length?p.recent.map(r=>
      '<div class="recentItem"><small>'+recentInfo(r)+'</small>'+
        '<div class="recentTop"><strong>'+(modeNames[r.mode]||r.mode)+' · '+(mapNames[r.map]||r.map)+' · '+(diffNames[r.diff]||r.diff)+'</strong><span>'+(r.outcome==='win'?'胜利':r.outcome==='draw'?'平局':'失利')+' · '+r.scoreText+'</span></div>'+
        '<small>'+r.kills+' 击杀 / '+r.deaths+' 阵亡 / '+r.headshots+' 爆头 · 经验 +'+r.xp+(r.topRival?' · 宿敌交手 '+r.topRival.name+' '+r.topRival.playerKills+':'+r.topRival.botKills:'')+'</small>'+
      '</div>'
    ).join(''):'<p class="panelNote">暂无近期对局记录</p>')+'</div>';
  }
  const warn=p.storageWarning?'<div class="settleCard warn">'+p.storageWarning+'</div>':'';
  showDialog('career','CAREER RECORD','个人生涯',warn+tabBar+body+'<p class="panelNote">战绩保存在当前浏览器，清除网站数据会丢失。仅有效完赛的本地人机对局计入。</p>');
  for(const btn of panel.querySelectorAll('[data-career-tab]'))btn.onclick=()=>openCareerDialog(btn.dataset.careerTab);
  for(const btn of panel.querySelectorAll('[data-equip-title]'))btn.onclick=()=>{
    const id=btn.dataset.equipTitle;
    careerStore.setTitle(p.equippedTitle===id?'':id);
    summary();
    openCareerDialog('badges');
  };
}
$('mapPick').innerHTML=selectors(prefs,['map']);bindPrefs($('mapPick'));
const breachPick=document.createElement('div');breachPick.id='breachPick';breachPick.innerHTML=selectors(prefs,['breachSize']);$('mapPick').after(breachPick);bindPrefs(breachPick);
$('modePick').onclick=()=>{
  showDialog('modes','GAME MODES','切换模式',modeSelectorMarkup(prefs.mode,true));
  bindPrefs();
  panel.querySelector('[data-pref=mode][aria-pressed=true]')?.focus();
};
$('battleSetup').onclick=setup;$('friendLobby').onclick=()=>duelRoom.open();$('armory').onclick=()=>armory(false);$('openCrosshair').onclick=crosshairStudio;
if($('openValTrain'))$('openValTrain').onclick=()=>openValTrainer(false);
if($('openCareer'))$('openCareer').onclick=()=>openCareerDialog('overview');
summary();
$('controls').onclick=$('options').onclick=settings;
const mapCache=new WeakMap();
function staticMapLayer(target,horizontal){
  const w=target.width,h=target.height,cached=mapCache.get(target),solo=isSoloMode(prefs.mode);
  if(cached&&cached.world===world&&cached.w===w&&cached.h===h&&cached.horizontal===horizontal&&cached.solo===solo)return cached;
  const off=document.createElement('canvas');off.width=w;off.height=h;
  const ctx=off.getContext('2d'),b=world.bounds,m=8,dx=b.maxX-b.minX,dz=b.maxZ-b.minZ;
  const sc=Math.min((w-2*m)/(horizontal?dz:dx),(h-2*m)/(horizontal?dx:dz));
  ctx.save();ctx.translate(w/2,h/2);if(horizontal)ctx.rotate(-Math.PI/2);ctx.scale(sc,sc);
  ctx.fillStyle='#203138';ctx.strokeStyle='#8a9c95';ctx.lineWidth=1/sc;
  ctx.fillRect(-dx/2,-dz/2,dx,dz);ctx.strokeRect(-dx/2,-dz/2,dx,dz);
  const mapStyleColors={blue:'#3c6e91',red:'#9e4e41',mid:'#5e6a73',crate:'#a88456',door:'#704b2a',wall:'#7b878c',building:'#657678',ramp:'#84938b',bridge:'#8f7db8b8'};
  for(const s of world.solids){
    ctx.save();ctx.translate(s.x,s.z);ctx.rotate(-(s.yaw||0));
    ctx.fillStyle=s.style?mapStyleColors[s.style]||'#6d807e':(s.bottom>1.8?'#65757566':s.top<2?'#a5997b':'#6d807e');
    ctx.fillRect(-s.w/2,-s.d/2,s.w,s.d);
    if(s.style==='bridge'){
      ctx.strokeStyle='#d4c5f5';ctx.lineWidth=.20;ctx.strokeRect(-s.w/2,-s.d/2,s.w,s.d);
    }
    ctx.restore();
  }
  if(!solo)for(let t=0;t<2;t++){
    ctx.fillStyle=t?'#ff816e':'#78cbea';const z=world.spawns[t][0].z;
    ctx.fillRect(-dx*.35,z-0.55,dx*.7,1.1);
  }
  for(const {entry,exit} of world.vents||[]){
    const x=exit.x-entry.x,z=exit.z-entry.z,length=Math.hypot(x,z);
    ctx.save();ctx.translate(entry.x,entry.z);ctx.rotate(Math.atan2(z,x));
    ctx.strokeStyle='#f1c675';ctx.fillStyle='#f1c675';ctx.lineWidth=.26;
    ctx.setLineDash([.8,.65]);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(length-.8,0);ctx.stroke();
    ctx.beginPath();ctx.moveTo(length,0);ctx.lineTo(length-1.5,-.82);ctx.lineTo(length-1.5,.82);ctx.closePath();ctx.fill();ctx.restore();
  }
  if(world.site){
    const {x,z,radius}=world.site;
    ctx.fillStyle='#f1c67566';ctx.strokeStyle='#f1c675';ctx.lineWidth=.22;
    ctx.beginPath();ctx.arc(x,z,radius,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.save();ctx.translate(x,z);if(horizontal)ctx.rotate(Math.PI/2);
    ctx.fillStyle='#ffe4a3';ctx.font='bold 2.3px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('A',0,.08);ctx.restore();
  }
  ctx.restore();
  const entry={world,w,h,horizontal,solo,sc,layer:off};mapCache.set(target,entry);return entry;
}
function drawMap(target,state=null,horizontal=false){
  if(!world||!target)return;
  const ctx=target.getContext('2d'),{w,h,sc,layer}=staticMapLayer(target,horizontal);
  ctx.clearRect(0,0,w,h);ctx.drawImage(layer,0,0);
  if(!state)return;
  ctx.save();ctx.translate(w/2,h/2);if(horizontal)ctx.rotate(-Math.PI/2);ctx.scale(sc,sc);
  const breach=state.breach,bomb=breach?.bomb;
  for(const sm of state.smokes||[]){
    ctx.beginPath();ctx.fillStyle='rgba(204,218,224,.44)';ctx.strokeStyle='rgba(235,244,248,.58)';ctx.lineWidth=.16;
    ctx.arc(sm.x,sm.z,sm.r,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  if(bomb?.position&&(bomb.status==='planted'||state.team===breach.attack)){
    if(bomb.status==='planted'){
      const pRing=1.15+.65*(.5+.5*Math.sin(performance.now()*.011));
      ctx.beginPath();ctx.strokeStyle='rgba(255,92,76,.85)';ctx.lineWidth=.22;ctx.arc(bomb.position.x,bomb.position.z,pRing,0,Math.PI*2);ctx.stroke();
    }
    ctx.fillStyle=bomb.status==='planted'?'#ff5e4d':'#ffce64';
    ctx.fillRect(bomb.position.x-.52,bomb.position.z-.52,1.04,1.04);
  }
  for(const a of state.actors){
    if(state.solo){
      if(!a.alive||!(a.radarT>0))continue;
      ctx.beginPath();ctx.fillStyle='#ff8170';ctx.arc(a.x,a.z,.75,0,7);ctx.fill();
      continue;
    }
    if(!a.alive||a.team!==state.team&&!(a.radarT>0))continue;
    ctx.beginPath();ctx.fillStyle=a.team===state.team?'#8ed1ee':'#ff8170';ctx.arc(a.x,a.z,.75,0,7);ctx.fill();
    if(breach&&bomb?.status==='carried'&&bomb.carrier?.id===a.id&&state.team===breach.attack){
      ctx.beginPath();ctx.strokeStyle='#ffd46a';ctx.lineWidth=.24;ctx.arc(a.x,a.z,1.18,0,Math.PI*2);ctx.stroke();
    }
  }
  if(state.alive){const p=state.player;ctx.translate(p.x,p.z);ctx.rotate(-p.yaw);ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,9.5,-Math.PI/2-.52,-Math.PI/2+.52);ctx.closePath();ctx.fillStyle='rgba(255,206,100,.14)';ctx.fill();ctx.beginPath();ctx.moveTo(0,-1.55);ctx.lineTo(.95,.90);ctx.lineTo(0,.55);ctx.lineTo(-.95,.90);ctx.closePath();ctx.fillStyle='#ffce64';ctx.fill();}
  ctx.restore();
}
$('openMap').onclick=()=>{
  if(!world)return;
  const m=currentMap();
  const legend=isSoloMode(prefs.mode)?'<p class="panelNote">个人对抗使用分散出生点，无固定阵营。</p>':
    '<div class="legend"><span style="color:var(--ice)">'+m.legend[0]+'</span><span style="color:var(--red)">'+m.legend[1]+'</span><span style="color:var(--gold)">'+m.legend[2]+'</span></div>';
  showDialog('map','TACTICAL PLAN',m.mapTitle,'<canvas width="760" height="390" class="fullchart" id="fullChart"></canvas>'+legend);
  drawMap($('fullChart'),null,true);
};
function notify(msg){$('notice').hidden=false;$('notice').textContent=msg;clearTimeout(notify.timer);notify.timer=setTimeout(()=>{$('notice').hidden=true;},4200);}
function lock(allowRetry=true){
  if(coarse||mode!=='playing'||panel.open)return;
  if(document.pointerLockElement===canvas&&!expectedRelease)return;
  if(document.pointerLockElement!==canvas)expectedRelease=false;
  if(!canvas.requestPointerLock){
    pointerLockFailed=true;
    notify('拖动鼠标转向，按住左键开火。');
    return;
  }
  const token=++lockToken;
  pointerLockFailed=false;
  lockPending=true;
  lockFromUnadjusted=false;
  lockUsedPromise=false;
  clearTimeout(locker);
  cancelAnimationFrame(lockRetryRaf);lockRetryRaf=0;
  locker=setTimeout(()=>{if(token===lockToken)lockPending=false;},350);
  const stale=()=>token!==lockToken||mode!=='playing'||panel.open;
  const onLocked=()=>{
    if(stale()){
      if(document.pointerLockElement===canvas)release();
      return;
    }
    lockPending=false;clearTimeout(locker);
    pointerLockFailed=false;
  };
  const onError=err=>{
    if(stale())return;
    lockPending=false;clearTimeout(locker);
    const name=err?.name||'';
    const transient=name==='SecurityError'||name==='WrongDocumentError'||name==='AbortError'||name==='InvalidStateError';
    if(transient){
      // Dialog top-layer teardown or brief focus transitions can reject same-tick locks; retry once on next frame while activation is still valid.
      if(allowRetry&&document.pointerLockElement!==canvas&&navigator.userActivation?.isActive){
        lockRetryRaf=requestAnimationFrame(()=>{
          lockRetryRaf=0;
          if(!stale()&&document.pointerLockElement!==canvas&&navigator.userActivation?.isActive)lock(false);
        });
        return;
      }
      if(document.pointerLockElement!==canvas)notify('点击画面锁定鼠标视角');
    }else{
      pointerLockFailed=true;
      notify('无法锁定鼠标，拖动转向，按住左键开火。');
    }
  };
  const tryPlain=()=>{
    if(stale())return;
    lockFromUnadjusted=false;
    try{
      const req=canvas.requestPointerLock();
      if(req&&typeof req.then==='function'){
        lockUsedPromise=true;
        req.then(onLocked,onError);
      }
    }catch(err){onError(err);}
  };
  if(!unadjustedSupported){tryPlain();return;}
  lockFromUnadjusted=true;
  try{
    const req=canvas.requestPointerLock({unadjustedMovement:true});
    if(req&&typeof req.then==='function'){
      lockUsedPromise=true;
      req.then(onLocked,err=>{
        if(stale())return;
        if(err?.name==='NotSupportedError'||err?.name==='TypeError')unadjustedSupported=false;
        // Always fall back to standard pointer lock if unadjustedMovement transiently fails on Windows/Chromium.
        tryPlain();
      });
    }
  }catch(err){
    if(err?.name==='NotSupportedError'||err?.name==='TypeError'||!err?.name)unadjustedSupported=false;
    tryPlain();
  }
}
function release(){
  lockToken++;
  lockPending=false;
  clearTimeout(locker);
  cancelAnimationFrame(lockRetryRaf);lockRetryRaf=0;
  if(document.pointerLockElement){
    expectedRelease=true;
    try{document.exitPointerLock();}catch{expectedRelease=false;}
  }
}
function closePanel(){clearDialogCleanup();stopRebind();if(panel.open)panel.close();dialogKind='';}
function resetFeedback(){clearAnnouncement();clearCombatOverlays();deckAudio.reset();$('feed').replaceChildren();$('notice').hidden=true;}
let firstHintTimer=0, firstHintActive=false;
function dismissFirstHint(){
  if(!firstHintActive)return;
  firstHintActive=false;
  clearTimeout(firstHintTimer);
  if($('firstHint'))$('firstHint').hidden=true;
}
function showFirstHint(){
  const el=$('firstHint');
  if(!el)return;
  el.textContent=coarse?'左摇杆移动 · 右屏拖动瞄准 · 抢先达标获胜':'WASD 移动 · 鼠标瞄准开火 · 抢先达标获胜';
  el.hidden=false;
  firstHintActive=true;
  clearTimeout(firstHintTimer);
  firstHintTimer=setTimeout(dismissFirstHint,4000);
}
function start(extraOpts={}){
  const opts=extraOpts&&extraOpts.type?{}:(extraOpts||{});
  const now=performance.now();
  if(perfMetrics.startClickAt===null){
    perfMetrics.startClickAt=now;
    if(perfMetrics.readyAt!==null)perfMetrics.lobbyThinkMs=Number((now-perfMetrics.readyAt).toFixed(1));
  }
  perfMetrics.firstPlayableFrameAt=null;
  perfMetrics.firstInputAt=null;
  perfMetrics.firstInputPresentedAt=null;
  fpsAdvisor.resetWindow();
  frameSampler.start();
  resetFeedback();closePanel();setMode('playing');
  fireGraceUntil=Math.max(fireGraceUntil,performance.now()+140);
  // Request pointer lock immediately while the click gesture is fresh, before heavy map/match init stalls the main thread.
  canvas.focus({preventScroll:true});lock();
  switchMap(currentMap().id);
  setSound();
  const sz=currentPlayersCount();
  match.start({...prefs,debug:localMapInspect,size:sz,players:sz,goal:roundGoal(),roster:opts.roster||null});
  match.input('fov',prefs.fov);
  if(careerStore.getProfile().overview.matches===0)showFirstHint();
  else dismissFirstHint();
}
function chooseOpponent(){
  if(prefs.mode!=='duel'||isOfflineBuild){start();return;}
  showDialog('duelChoice','1V1','选择对手',
    '<div class="actions"><button id="duelComputer" class="primary">电脑对手</button><button id="duelFriend" class="secondary">局域网好友房</button></div>'+
    selectors(prefs,['botPrimary'])+
    '<p class="panelNote">单挑的电脑只有一人，指定它的武器就能把对局变成专项练习：AWM 练爆头线与卡点，MP5 练近距离拉扯，跟随玩家则是完全镜像的公平枪法对枪。好友房不受此项影响。</p>');
  bindPrefs();
  $('duelComputer').onclick=()=>start();
  $('duelFriend').onclick=()=>duelRoom.open();
}
function botWeapon(){
  if(mode==='playing')match.pause();
  setMode('paused');release();
  showDialog('botWeapon','1V1 DUEL','电脑对手武器',
    selectors(prefs,['botPrimary'])+
    '<p class="panelNote" id="botWeaponState">切换对当前对局立即生效：电脑存活时会在它下次复活后换枪。「跟随玩家」会同步你此刻装备的主武器。</p>'+
    '<p class="panelNote">把电脑钉在一把枪上，就是最省事的专项练习：AWM 练爆头线与卡点反制，MP5 练近距离身法拉扯，AK 练中距离压枪对枪。好友房不受此项影响。</p>'+
    '<div class="actions dialogResumeActions"><button id="botWeaponResume" type="button" class="primary">返回对局</button><button id="botWeaponToPause" type="button" class="secondary">返回暂停菜单</button></div>');
  bindPrefs();
  $('botWeaponResume').onclick=resume;
  $('botWeaponToPause').onclick=pauseUI;
}
function stopOnlineMatch(){
  if(!onlineMatch)return;
  onlineMatch.dispose();
  onlineMatch=null;match=localMatch;
  release();setMode('menu');drawMap($('chart'),null,true);
}
const duelRoom=createDuelRoom({
  show:showDialog,panel,notify,prefs,onDisconnect:stopOnlineMatch,
  onPlayOffline(){start();},
  onPacket(packet){
    if(packet.type==='started'){
      const serverMap=packet.map||'ship';
      if(world?.id!==serverMap)switchMap(serverMap);
      localMatch.clearScene();resetFeedback();
      onlineMatch=createDuelClient({scene,camera,view,world,send:duelRoom.send,emit:hudEvent});
      match=onlineMatch;
      setMode('paused');
      setSound();
      match.apply(packet);match.input('fov',prefs.fov);
      showDialog('duelEnter','MULTIPLAYER','好友对局已开始',
        '<div class="actions"><button id="duelEnter" class="primary">进入对局</button></div>');
      $('duelEnter').onclick=resume;
      return;
    }
    if(!onlineMatch)return;
    if(packet.type==='state'||packet.type==='ended'){
      match.apply(packet);
      if(packet.type==='ended'){match.update(0);hudEvent('end',match.state);}
    }else if(packet.type==='event'||packet.type==='fx'||packet.type==='view')match.visual(packet);
  }
});
function resume(){
  if(!match||mode!=='paused')return;
  closePanel();setMode('playing');match.clearKeys?.();match.resume();
  fireGraceUntil=Math.max(fireGraceUntil,performance.now()+140);
  canvas.focus({preventScroll:true});lock();
}
function toMenu(){dismissFirstHint();resetFeedback();duelRoom.leave();stopOnlineMatch();localMatch?.clearScene();closePanel();release();setMode('menu');switchMap(currentMap().id);drawMap($('chart'),null,true);summary();}
function renderFpsAdviceBanner(){
  const prompt=fpsAdvisor.consumePrompt(prefs.quality);
  if(!prompt)return '';
  return '<div class="fpsAdvice" id="fpsAdvice" data-target-quality="'+prompt.targetQuality+'"><span>'+prompt.message+'</span><div class="fpsAdviceBtns"><button id="acceptLowerQuality" type="button" class="secondary">切换为'+prompt.targetLabel+'画质</button><button id="dismissLowerQuality" type="button" class="secondary">暂不调整</button></div></div>';
}
function bindFpsAdviceBanner(){
  const box=$('fpsAdvice');
  if(!box)return;
  const target=box.dataset.targetQuality||'low';
  const accept=$('acceptLowerQuality');
  const dismissBtn=$('dismissLowerQuality');
  if(accept)accept.onclick=()=>{
    prefs.quality=target;
    applyPref('quality');
    box.remove();
    notify('已切换为'+(target==='low'?'流畅':'均衡')+'画质');
  };
  if(dismissBtn)dismissBtn.onclick=()=>{box.remove();};
}
function pauseUI(){
  if(mode!=='playing'&&mode!=='paused')return;
  match.pause();setMode('paused');release();
  const m=match.state.mode;
  const swapLabel=(m==='knife'||m==='sniper'||m==='pistol'||m==='gunGame')?'更换近战武器':'更换主武器/近战';
  const botSwap=m==='duel'&&!onlineMatch;
  const swapButton='<button id="inLoadout" class="secondary">'+swapLabel+'</button>';
  const fpsBanner=renderFpsAdviceBanner();
  showDialog('pause','MATCH MENU',onlineMatch?'好友对局进行中':'对局已暂停',fpsBanner+'<div class="actions"><button id="resume" class="primary">继续对局</button>'+swapButton+(botSwap?'<button id="inBotWeapon" class="secondary">电脑武器</button>':'')+'<button id="inValTrain" class="secondary">无畏同步</button><button id="inCrosshair" class="secondary">自定义准星</button><button id="inBoard" class="secondary">查看战绩</button><button id="inSettings" class="secondary">设置与操作</button><button id="leave" class="secondary">返回甲板首页</button></div>');
  bindFpsAdviceBanner();
  if(swapButton)$('inLoadout').onclick=()=>armory(true);
  if(botSwap)$('inBotWeapon').onclick=botWeapon;$('inValTrain').onclick=()=>openValTrainer(true);$('inCrosshair').onclick=crosshairStudio;$('inBoard').onclick=()=>{showDialog('board','SCOREBOARD',match.state.solo?'个人排行':'团队战绩',board(match.state)+'<div class="actions dialogResumeActions"><button id="boardResume" type="button" class="primary">返回对局</button><button id="boardToPause" type="button" class="secondary">返回暂停菜单</button></div>');$('boardResume').onclick=resume;$('boardToPause').onclick=pauseUI;};$('resume').onclick=resume;$('inSettings').onclick=settings;$('leave').onclick=toMenu;
}
function dismiss(fromCancel=false){
  if(dialogKind==='duelRoom'){duelRoom.leave();closePanel();return;}
  if(dialogKind==='end'){if(onlineMatch)duelRoom.lobby();else toMenu();return;}
  if(dialogKind==='duelEnter'||dialogKind==='loadout'||dialogKind==='pause'){
    if(fromCancel&&navigator.userActivation&&!navigator.userActivation.isActive){
      if(dialogKind==='loadout'){pauseUI();return;}
      $(dialogKind==='duelEnter'?'duelEnter':'resume')?.focus();
      notify('点击按钮恢复视角锁定');
      return;
    }
    resume();return;
  }
  closePanel();if(mode==='paused')pauseUI();
}
$('closePanel').onclick=()=>dismiss(false);panel.oncancel=e=>{e.preventDefault();dismiss(true);};
$('deploy').onclick=chooseOpponent;$('pauseHud').onclick=pauseUI;
let calloutAnimation,hitAnimation,damageAnimation,bearingAnimation,breachBannerAnim;
let activeHitPriority=0,activeHitUntil=0,wasPlayerAlive=true;
function clearCombatOverlays(){
  hitAnimation?.cancel();hitAnimation=null;
  damageAnimation?.cancel();damageAnimation=null;
  bearingAnimation?.cancel();bearingAnimation=null;
  activeHitPriority=0;activeHitUntil=0;lastBearing=null;
  const hitEl=$('hit');if(hitEl){hitEl.classList.remove('head','kill');hitEl.style.opacity='0';}
  const dmgEl=$('damage');if(dmgEl){dmgEl.style.opacity='0';}
  const bearEl=$('bearing');if(bearEl){bearEl.hidden=true;}
}
function clearAnnouncement(){
  calloutAnimation?.cancel();calloutAnimation=null;
  $('callout').hidden=true;
  breachBannerAnim?.cancel();breachBannerAnim=null;
  $('breachBanner').hidden=true;
}
function showBreachBanner(sub,title,note='',tone='',ms=2400){
  const el=$('breachBanner');
  if(!el)return;
  put('breachBannerSub',sub);
  put('breachBannerTitle',title);
  put('breachBannerNote',note);
  el.className=tone;
  el.hidden=false;
  breachBannerAnim?.cancel();
  breachBannerAnim=el.animate([
    {opacity:0,transform:'translate(-50%,-10px) scale(.94)'},
    {opacity:1,transform:'translate(-50%,0) scale(1)',offset:.14},
    {opacity:1,transform:'translate(-50%,0) scale(1)',offset:.80},
    {opacity:0,transform:'translate(-50%,-6px) scale(.98)'}
  ],{duration:ms,fill:'forwards'});
}
let cfVoice=null;
function pickCfVoice(){
  if(cfVoice||!window.speechSynthesis?.getVoices)return cfVoice;
  const voices=speechSynthesis.getVoices();
  cfVoice=voices.find(v=>/^en[-_]US/i.test(v.lang))||voices.find(v=>/^en/i.test(v.lang))||null;
  return cfVoice;
}
window.speechSynthesis?.addEventListener?.('voiceschanged',()=>{cfVoice=null;pickCfVoice();});
function cfBadgeSvg(data){
  const meleeHit=isMelee(data.weapon);
  if(data.multi>1){
    // Classic CF multi-kill red/gold star crest (2 to 6+ stars + flame wings for 4+).
    const n=Math.min(6,data.multi);
    const wings=n>=4?'<path d="M12 38L2 24l18 4-10-12 20 8M84 38l10-14-18 4 10-12-20 8" fill="none" stroke="#ff5c38" stroke-width="2.5" stroke-linejoin="round"/>':'';
    let stars='';
    for(let i=0;i<n;i++){
      const x=48+(i-(n-1)/2)*(n>=5?14:17),y=30-Math.abs(i-(n-1)/2)*(n>=4?2.5:3.5);
      stars+=`<polygon points="${x},${y-9} ${x+2.6},${y-2.5} ${x+9.2},${y-2.5} ${x+3.8},${y+1.8} ${x+5.8},${y+8.4} ${x},${y+4.4} ${x-5.8},${y+8.4} ${x-3.8},${y+1.8} ${x-9.2},${y-2.5} ${x-2.6},${y-2.5}" fill="${data.head?'#ffe066':'#ff5236'}" stroke="#2a0905" stroke-width="1.2"/>`;
    }
    const crown=data.head?'<circle cx="48" cy="12" r="4" fill="#ffe066" stroke="#3a1c00" stroke-width="1.2"/>':'';
    return `<svg viewBox="0 0 96 66">${wings}<path d="M22 46h52l-6 12H28z" fill="#2a1110" stroke="#ff6240" stroke-width="1.6"/><text x="48" y="55" text-anchor="middle" fill="#ffd966" font-size="9" font-weight="900" font-family="Arial Black,sans-serif">${data.multi} KILL</text>${stars}${crown}</svg>`;
  }
  if(data.head){
    // Iconic CF Golden Headshot Skull + starburst + forehead bullet hole.
    return `<svg viewBox="0 0 96 66">
      <defs><linearGradient id="cfG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff099"/><stop offset="55%" stop-color="#f7b731"/><stop offset="100%" stop-color="#a86408"/></linearGradient></defs>
      <path d="M48 3l5 12 13-6-5 13 15 2-12 9 10 11-15-1-3 14-8-10-8 10-3-14-15 1 10-11-12-9 15-2-5-13 13 6z" fill="#ffbe33" fill-opacity=".28" stroke="#ffd859" stroke-width="1"/>
      <path d="M31 28c0-11 7.6-18 17-18s17 7 17 18c0 6.5-3.2 10.5-6 13v7c0 2-1.5 3.5-3.5 3.5h-15c-2 0-3.5-1.5-3.5-3.5v-7c-2.8-2.5-6-6.5-6-13z" fill="url(#cfG)" stroke="#3d2100" stroke-width="2"/>
      <ellipse cx="41.5" cy="30" rx="4.2" ry="4.6" fill="#221000"/><ellipse cx="54.5" cy="30" rx="4.2" ry="4.6" fill="#221000"/>
      <path d="M48 34l-2.6 5h5.2z" fill="#221000"/>
      <path d="M40 44v6m4-6v6m4-6v6m4-6v6m4-6v6" stroke="#3d2100" stroke-width="1.8"/>
      <circle cx="52" cy="18" r="2.8" fill="#ff3b24" stroke="#fff3b0" stroke-width="1.2"/>
    </svg>`;
  }
  if(data.first){
    // First Kill blue-gold shield + lightning crest.
    return `<svg viewBox="0 0 96 66"><path d="M48 7l21 8v18c0 13-9 22-21 27-12-5-21-14-21-27V15z" fill="#133347" stroke="#66e0ff" stroke-width="2.2"/><path d="M51 16L38 35h9l-3 15 14-20h-9z" fill="#ffe066" stroke="#182a34" stroke-width="1.2"/></svg>`;
  }
  if(meleeHit){
    // Crossed cold-steel blades emblem (Kukri / Kris / Knife).
    return `<svg viewBox="0 0 96 66"><circle cx="48" cy="33" r="22" fill="#10292d" stroke="#78ffd6" stroke-width="1.8"/><path d="M27 49L65 15l4 4-36 34zm42 0L31 15l-4 4 36 34z" fill="#dffcf4" stroke="#0c262a" stroke-width="1.4"/></svg>`;
  }
  if(data.weapon==='he'){
    // Explosive grenade starburst emblem.
    return `<svg viewBox="0 0 96 66"><polygon points="48,5 56,19 72,14 66,29 80,38 64,44 68,58 53,51 48,62 43,51 28,58 32,44 16,38 30,29 24,14 40,19" fill="#ff6236" fill-opacity=".35" stroke="#ff944d" stroke-width="1.4"/><circle cx="48" cy="36" r="13" fill="#4f5f42" stroke="#ffd466" stroke-width="1.8"/><rect x="44" y="18" width="8" height="6" fill="#ffd466"/></svg>`;
  }
  if(data.wall){
    // Wallbang bullet piercing wooden crate emblem.
    return `<svg viewBox="0 0 96 66"><rect x="33" y="14" width="30" height="38" fill="#5e4730" stroke="#e2c282" stroke-width="1.8"/><path d="M16 33h64" stroke="#ffe066" stroke-width="3" stroke-dasharray="6 4"/><polygon points="82,33 70,27 70,39" fill="#ffe066"/></svg>`;
  }
  // Classic CF standard kill metallic star badge.
  return `<svg viewBox="0 0 96 66"><polygon points="48,8 55,24 72,25 59,36 63,53 48,44 33,53 37,36 24,25 41,24" fill="#d9e4e8" stroke="#2c3e47" stroke-width="2"/><polygon points="48,16 52,27 63,28 55,35 57,46 48,40 39,46 41,35 33,28 44,27" fill="#ffc44d"/></svg>`;
}
function announceHit(data){
  if(!data.kill||match?.state?.phase!=='playing')return;
  const banner=$('callout');
  const meleeHit=isMelee(data.weapon);
  const cfMultiEn=['','','DOUBLE KILL','MULTI KILL','ULTRA KILL','UNBREAKABLE','UNBELIEVABLE','YOU WANNA PIECE OF ME?','COME GET SOME!'];
  const cfMultiZh=['','','双杀','三连杀','四连杀','五连杀','六连杀','七连杀','超神连杀'];
  const cfVoiceEn=['','','Double Kill','Multi Kill','Ultra Kill','Unbreakable','Unbelievable','You wanna piece of me','Come get some'];
  let title='KILL', voiceLine='';
  const tags=[];
  if(data.multi>1){
    const idx=Math.min(data.multi,cfMultiEn.length-1);
    title=cfMultiEn[idx];
    voiceLine=cfVoiceEn[idx];
    tags.push(data.multi>=cfMultiZh.length?data.multi+' 连杀':cfMultiZh[idx]);
    if(data.first)tags.push('首杀');
    if(data.head)tags.push('黄金爆头');
    if(data.wall)tags.push('穿箱');
    if(meleeHit)tags.push(names[data.weapon]||'近战');
    else if(data.weapon==='he')tags.push('手雷');
  }else if(data.first){
    title='FIRST KILL';voiceLine='First Kill';
    tags.push('首杀');
    if(data.head)tags.push('黄金爆头');
    if(meleeHit)tags.push(names[data.weapon]||'近战');
    else if(data.weapon==='he')tags.push('手雷');
  }else if(data.head){
    title='HEADSHOT';voiceLine='Headshot';
    tags.push(data.wall?'穿箱爆头':'黄金爆头');
  }else if(meleeHit){
    title='KNIFE KILL';voiceLine='Knife Kill';
    tags.push((names[data.weapon]||'军刀')+'击杀');
  }else if(data.weapon==='he'){
    title='GRENADE KILL';voiceLine='Grenade Kill';
    tags.push('手雷击杀');
  }else if(data.wall){
    title='WALL SHOT';voiceLine='Wall Shot';
    tags.push('穿箱击杀');
  }else{
    title='KILL';
    tags.push('击杀');
  }
  if(data.revenge)tags.push('复仇成功');
  if(data.victim)tags.push(data.victim);
  const finish=data.weapon==='m4a1'&&(prefs.m4Finish===M4_GHOST_FINISH||prefs.m4Finish===M4_CHAMPIONS_FINISH||prefs.m4Finish===M4_RECON_FINISH||prefs.m4Finish===M4_PRIMORDIUM_FINISH)?prefs.m4Finish:
    data.weapon==='ak47'&&(prefs.akFinish===AK_PRISM_FINISH||prefs.akFinish===AK_EXO_FINISH||prefs.akFinish===AK_CHAMPIONS_2021_FINISH)?prefs.akFinish:'';
  if(finish){
    const crest=document.createElement('canvas');
    crest.width=192;crest.height=132;
    drawRifleBadge(crest,finish,data.head,data.multi);
    $('killBadge').replaceChildren(crest);
    banner.dataset.finish=finish;
  }else{
    $('killBadge').innerHTML=cfBadgeSvg(data);
    delete banner.dataset.finish;
  }
  put('killTitle',title);
  put('killDetail',tags.join(' · '));
  banner.classList.toggle('head',!!data.head);
  banner.classList.toggle('multi',data.multi>1);
  banner.classList.toggle('first',!!data.first&&data.multi<=1);
  banner.classList.toggle('knife',meleeHit&&data.multi<=1&&!data.head);
  banner.hidden=false;
  calloutAnimation?.cancel();
  calloutAnimation=banner.animate([
    {opacity:0,transform:'translate(-50%,12px) scale(.82)'},
    {opacity:1,transform:'translate(-50%,-3px) scale(1.08)',offset:.10},
    {opacity:1,transform:'translate(-50%,0) scale(1)',offset:.22},
    {opacity:1,transform:'translate(-50%,0) scale(1)',offset:.76},
    {opacity:0,transform:'translate(-50%,-6px) scale(.97)'}
  ],{duration:data.multi>1||data.first?2200:1850,fill:'forwards'});
  deckAudio.cue(data.head?'headshot':'kill',{multi:data.multi,head:data.head,weapon:data.weapon,first:data.first});
  if(finish)globalThis.speechSynthesis?.cancel();
  if(!finish&&sound&&prefs.vol>0&&voiceLine&&window.speechSynthesis&&typeof SpeechSynthesisUtterance==='function'){
    const line=new SpeechSynthesisUtterance(voiceLine);
    const v=pickCfVoice();if(v)line.voice=v;
    line.lang=v?.lang||'en-US';line.volume=prefs.vol*.72;line.rate=data.multi>=4?1.08:1.02;line.pitch=.88;
    speechSynthesis.cancel();speechSynthesis.speak(line);
  }
}
let rackKey='',boardKey='',lastBearing=null,lastHpPct=-1;
const labelPosition=new T.Vector3();
function friendTags(state){
  const group=$('friendTags'),w=innerWidth,h=innerHeight;
  if(state.solo){
    for(let i=0;i<group.children.length;i++)if(!group.children[i].hidden)group.children[i].hidden=true;
    return;
  }
  let idx=0;
  for(const a of state.actors){
    if(!a.alive||a.team!==state.team||a.name===state.spectating&&state.breach)continue;
    while(group.children.length<=idx)group.append(document.createElement('small'));
    const tag=group.children[idx++];
    labelPosition.set(a.x,a.y+1.98,a.z);
    const obscured=state.breach&&match.obscured(labelPosition);
    labelPosition.project(camera);
    const hide=obscured||labelPosition.z<0||labelPosition.z>1||Math.abs(labelPosition.x)>1||Math.abs(labelPosition.y)>1;
    if(tag.hidden!==hide)tag.hidden=hide;
    if(!hide){
      if(tag.textContent!==a.name)tag.textContent=a.name;
      const px=((.5+.5*labelPosition.x)*w).toFixed(1),py=((.5-.5*labelPosition.y)*h).toFixed(1);
      tag.style.transform='translate3d('+px+'px,'+py+'px,0) translate(-50%,-100%)';
    }
  }
  for(let i=idx;i<group.children.length;i++)if(!group.children[i].hidden)group.children[i].hidden=true;
}
function soloGapText(data){
  if(data.soloGap===0)return data.scoreboard.filter(r=>r.rank===1).length>1&&data.rank===1?'并列第一':'与榜首同分';
  return (data.rank===1?'领先第 2 名 ':'距榜首差 ')+data.soloGap+' 分';
}
function syncCombatHud(mode,weapon){
  const touch=$('touch');
  const meleeOnly=mode==='knife'||isMelee(weapon);
  $('ammo').parentElement.hidden=meleeOnly;
  const ruleKey=mode+':'+meleeOnly;
  if(touch.dataset.rules===ruleKey)return;
  touch.dataset.rules=ruleKey;
  const singleSlot=mode==='knife'||(mode==='gunGame'&&isMelee(weapon));
  touch.querySelector('[data-touch=cycle]').hidden=singleSlot;
  touch.querySelector('[data-touch=interact]').hidden=mode!=='breach';
  touch.querySelector('[data-touch=reload]').textContent=meleeOnly?'检视':'换弹';
  touch.querySelector('[data-touch=aim]').textContent=meleeOnly?'重击':'瞄准';
  for(const button of touch.querySelectorAll('[data-touch=fire]')){
    button.textContent=meleeOnly?'轻击':'开火';
    if(button.classList.contains('leftTrigger'))button.setAttribute('aria-label',meleeOnly?'左侧轻击':'左侧开火');
  }
}
const breachResults={
  'timeout':'时间耗尽',
  'attackers-eliminated':'进攻方全灭',
  'defenders-eliminated':'防守方全灭',
  'detonated':'装置引爆',
  'defused':'装置拆除'
};
let lastAliveKey='';
function breachHud(data){
  const round=data.breach;
  $('breachHud').hidden=!round;
  $('smokeOverlay').hidden=!data.smokeInside;
  const sb=$('scoreBoard');
  sb.classList.toggle('planted',!!(round&&round.bomb.status==='planted'&&round.phase==='live'));
  $('breachHud').classList.toggle('planted',!!(round&&round.bomb.status==='planted'&&round.phase==='live'));
  for(const [team,label] of [...sb.querySelectorAll('label')].entries()){
    if(!round)label.textContent=teams[team];
    else label.textContent=(team===0?'蓝队':'红队')+' · '+sideName[round.sideOf(team)];
  }
  const actBox=$('breachAction');
  if(!round){actBox.hidden=true;return;}
  // Alive count dots (3v3 or 5v5)
  const aKey=round.size+':'+round.alive[0]+'/'+round.alive[1];
  if(aKey!==lastAliveKey){
    lastAliveKey=aKey;
    const mkDots=n=>Array.from({length:round.size},(_,i)=>'<i class="'+(i<n?'on':'')+'"></i>').join('');
    $('breachAliveBlue').innerHTML=mkDots(round.alive[0]);
    $('breachAliveRed').innerHTML=mkDots(round.alive[1]);
  }
  const {bomb,action,result}=round,attack=data.team===round.attack;
  const interact=round.available(data.player),button=bindLabel(binds.interact);
  const hold=coarse?'长按交互':'按住 '+button;
  let status;
  if(result)status=(result.winner===data.team?'我方赢得回合':'对方赢得回合')+' · '+breachResults[result.reason];
  else if(round.phase==='prep')status=(round.changedSides?'攻防互换 · ':'')+'准备阶段 · '+(attack?(bomb.carrier===data.player?'你携带装置，准备进攻 A 点':'准备进攻 A 点'):'准备防守 A 点');
  else if(interact==='plant')status=hold+' 安放装置（2.5s）';
  else if(interact==='defuse')status=hold+' 拆除装置（4.2s）';
  else if(bomb.status==='planted')status=attack?'A 点已安放 · 守住装置':'A 点已安放 · 回防拆包';
  else if(bomb.status==='dropped')status=attack?'装置已掉落 · 踩上自动拾取':'守住 A 点 · 封锁掉落装置';
  else if(attack)status=bomb.carrier===data.player?'你携带装置 · 前往 A 点安放':'护送 '+bomb.carrier.name+' 前往 A 点';
  else status='守住 A 点 · 阻止安放';
  const smokeTip=data.alive&&data.inventory[3].ammo?'　·　4 烟雾弹':'';
  put('breachStatus',status+(!result&&round.phase!=='prep'?smokeTip:''));
  // Centered high-visibility tactical action bar below crosshair
  const showAct=!!action&&(action.actor===data.player||action.actor?.team===data.team);
  actBox.hidden=!showAct;
  if(showAct){
    const isDefuse=action.kind==='defuse';
    actBox.classList.toggle('defuse',isDefuse);
    const total=breachRules[action.kind];
    const left=Math.max(0,total-action.time).toFixed(1)+'s';
    const who=action.actor===data.player?'':action.actor.name+' ';
    put('breachActionTitle',who+(isDefuse?'正在拆除装置':'正在安放装置'));
    put('breachActionTime',left);
    $('breachActionFill').style.width=(round.progress*100).toFixed(1)+'%';
  }
  $('touch').querySelector('[data-touch=interact]').textContent=data.alive?'交互':'观战';
}
function hudEvent(type,data){
  if(type==='sfx'){deckAudio.sfx(data);return;}
  if(type==='gunGameFinal'){
    notify((data.isPlayer?'你':data.name)+' 已进入最后一阶：制式军刀！');
    return;
  }
  if(type==='breachEvent'){
    if(data.type==='prep'){
      const sub=data.changedSides?'HALF TIME · 攻防互换':'ROUND '+data.number+' · 准备阶段';
      const title=data.isAttack?'进攻方 · 突破 A 点':'防守方 · 守卫 A 点';
      const note=data.isAttack?(data.carrier?'本回合携带装置：'+data.carrier:'携带装置前往 A 点安放'):'封锁通道，阻止进攻方安放装置';
      showBreachBanner(sub,title,note,data.changedSides?'alert':'',data.changedSides?3100:2300);
    }else if(data.type==='planted'){
      showBreachBanner('SITE A · 28s','装置已安放','A 点倒计时开始 · '+(match?.state?.team===match?.state?.breach?.attack?'守住包点直至引爆':'立即回防拆除装置'),'alert',2300);
    }else if(data.type==='pickup'&&data.isPlayer){
      notify('已拾取爆破装置 · 前往 A 点安放');
    }else if(data.type==='settled'){
      showBreachBanner('ROUND OVER',data.isWin?'我方赢得回合':'对方赢得回合',breachResults[data.reason]||'',data.isWin?'win':'loss',2900);
    }
    return;
  }

  if(type==='hud'){
    syncCombatHud(data.mode,data.weapon);
    const solo=!!data.solo;
    $('scoreBoard').hidden=solo;
    if($('soloBoard'))$('soloBoard').hidden=!solo;
    if(solo){
      if(data.mode==='gunGame'){
        const myScore=data.tierTotal||0;
        put('soloRank','第 '+data.tier+'/6 阶');
        put('soloStatus',names[data.weapon]+' '+data.tierKills+'/'+data.tierTarget+'　'+(data.nextWeapon?'下一阶 '+data.nextWeapon:'最后一阶，完成即获胜')+'　榜首 '+data.leaderScore+'/10');
        put('soloSub','第 '+data.rank+'/'+data.participants+' 名　'+clockText(Math.ceil(data.remaining)));
      }else{
        const myRow=(data.scoreboard||[]).find(r=>r.isPlayer);
        const myScore=myRow?.score??0;
        const gapText=soloGapText(data);
        put('soloRank','第 '+data.rank+'/'+data.participants+' 名');
        put('soloStatus','我 '+myScore+'　榜首 '+data.leaderScore+'　'+gapText+(data.tieNote&&data.tieNote!=='完全并列'?'（'+data.tieNote+'）':''));
        put('soloSub','目标 '+data.target+' · '+clockText(Math.ceil(data.remaining)));
      }
    }else{
      put('blue',String(data.score[0]).padStart(2,'0'));put('red',String(data.score[1]).padStart(2,'0'));
      const round=data.breach;
      const goal=round?'第 '+round.number+' 回合 · 先到 '+data.target+(round.bomb.status==='planted'&&round.phase==='live'?' · 引爆':'')
        :(data.mode==='knife'?'3v3 刀战 · ':data.mode==='duel'?'单挑 1v1 · ':data.mode==='sniper'?'狙击对决 · ':data.mode==='headshot'?'爆头模式 · ':data.mode==='pistol'?'手枪战 · ':'')+'目标 '+data.target;
      put('goalText',goal);
      put('clock',clockText(Math.ceil(data.remaining)));
    }
    const round=data.breach,smoke=round&&data.weapon==='he';
    put('hp',data.hp);put('ammo',isMelee(data.weapon)?'∞':data.ammo);put('reserve',data.reserve);
    put('weaponName',smoke?'烟雾弹':names[data.weapon]);put('armor',data.armor);
    breachHud(data);
    $('scopeOverlay').hidden=!data.zoom||!data.alive;
    $('adsOverlay').hidden=!data.aiming||!!data.zoom||!data.alive;
    put('aimName',data.aimName||'');$('aimName').style.color=(!solo&&data.aimTeam===data.team)?'var(--ice)':'var(--red)';
    put('protection',data.protect>0&&data.alive?'出生保护 '+data.protect.toFixed(1)+' s':'');
    $('hud').classList.toggle('lowhp',data.hp<30&&data.alive);$('viewport').classList.toggle('spectate',!data.alive);
    const key=data.inventory.map(w=>w.id).join('/')+data.slot;
    const rackState=key+(round?' '+data.inventory[3].ammo:'');
    if(rackState!==rackKey){
      rackKey=rackState;
      $('slotRack').innerHTML=data.inventory.map((w,i)=>'<button data-slot="'+i+'" class="'+(data.slot===i?'selected':'')+'" aria-label="'+(round&&i===3?'烟雾弹':names[w.id])+'"'+(round&&i===3&&!w.ammo?' disabled':'')+'><b>'+(i+1)+'</b>'+weaponIcon(w.id)+'</button>').join('');
    }
    if(!$('roster').hidden){const html=board(data);if(html!==boardKey){boardKey=html;$('roster').innerHTML=html;}}
    if(!wasPlayerAlive&&data.alive){
      clearCombatOverlays();
    }
    wasPlayerAlive=!!data.alive;
    if(lastBearing!==null&&!$('bearing').hidden)$('bearing').style.transform='translate(-50%,-50%) rotate('+(data.player.yaw-lastBearing)+'rad)';
    if(data.hp!==lastHpPct){lastHpPct=data.hp;hpBarFill.style.width=data.hp+'%';}
    const lowAmmo=data.alive&&data.maxAmmo>1&&data.ammo<=Math.max(1,Math.ceil(data.maxAmmo*.25));
    ammoBox?.classList.toggle('lowammo',lowAmmo);
    const refillMsg=data.mode==='pistol'&&!isMelee(data.weapon)&&data.ammo===0&&data.reserve===0&&data.ammoRefillIn>0?'弹药补给 '+data.ammoRefillIn.toFixed(1)+'s':'';
    put('gunstatus',refillMsg||(data.reloading?'正在换弹 '+Math.round((data.reloadProgress||0)*100)+'%':data.aiming?'瞄准':isMelee(data.weapon)?'右键重击':data.weapon==='he'?'投掷':!data.ammo?'弹匣已空':lowAmmo?'弹药不足':'就绪'));
    $('cross').hidden=data.aiming||!data.alive;$('respawn').hidden=data.alive||data.phase==='ended';
    $('slotRack').hidden=!data.alive||data.inventory.length===1;
    if(!data.alive){
      const spectating=data.spectating?'观战 '+data.spectating+' · '+(coarse?'点观战切换':'左键 / '+bindLabel(binds.interact)+' 切换'):'等待本回合结束';
      put('respawnLabel',round?'已阵亡 · '+spectating:'被 '+data.killedBy+' 击倒 · '+Math.ceil(data.respawnIn)+' 秒后复活');
    }
    const report=data.alive?null:data.deathReport;
    // Online snapshots re-create the object each tick; avoid re-announcing the same report.
    const reportKey=report?JSON.stringify(report):null;
    if(reportKey!==shownDeathReport){
      shownDeathReport=reportKey;
      renderDeathReport($('deathReport'),report);
    }
    drawMap($('radar'),data);
  }else if(type==='hit'||type==='hurt'){
    if(type==='hit'){
      announceHit(data);
      const now=performance.now();
      const prio=data.kill?3:data.head?2:1;
      // PRD v1.2 §4.1: Only one center hit feedback at a time; kill takes priority over hit.
      if(!(now<activeHitUntil&&prio<activeHitPriority)){
        const dur=data.kill?280:data.head?210:165;
        const e=$('hit');
        e.classList.toggle('head',!!data.head);e.classList.toggle('kill',!!data.kill);
        const pop=data.kill?1.52:data.head?1.32:1.18;
        hitAnimation?.cancel();
        activeHitPriority=prio;
        activeHitUntil=now+dur;
        const anim=e.animate([
          {opacity:1,transform:'translate(-50%,-50%) rotate(45deg) scale('+pop+')'},
          {opacity:1,transform:'translate(-50%,-50%) rotate(45deg) scale(1)',offset:.35},
          {opacity:0,transform:'translate(-50%,-50%) rotate(45deg) scale(.92)'}
        ],{duration:dur,fill:'forwards'});
        hitAnimation=anim;
        anim.onfinish=()=>{
          if(hitAnimation!==anim)return;
          hitAnimation=null;activeHitPriority=0;activeHitUntil=0;
          e.classList.remove('head','kill');e.style.opacity='0';
        };
      }
    }else{
      // PRD v1.2 §4.1: Refresh directional indicator to latest valid bearing; cap intensity; no stacked flashes.
      if(Number.isFinite(data.bearing)){
        lastBearing=data.bearing;
        const bearEl=$('bearing');
        bearEl.hidden=false;
        bearingAnimation?.cancel();
        const bAnim=bearEl.animate([{opacity:1},{opacity:0}],{duration:850,fill:'forwards'});
        bearingAnimation=bAnim;
        bAnim.onfinish=()=>{
          if(bearingAnimation!==bAnim)return;
          bearingAnimation=null;lastBearing=null;bearEl.hidden=true;
        };
      }
      const dmgEl=$('damage');
      const peak=Math.min(1,0.45+(Number(data.damage)||20)/90);
      damageAnimation?.cancel();
      const dAnim=dmgEl.animate([{opacity:peak},{opacity:0}],{duration:300,fill:'forwards'});
      damageAnimation=dAnim;
      dAnim.onfinish=()=>{
        if(damageAnimation!==dAnim)return;
        damageAnimation=null;dmgEl.style.opacity='0';
      };
    }
  }else if(type==='feed'){
    const line=document.createElement('div');const who=document.createElement('b');
    who.style.color=data.team===null?(data.isPlayerKiller?'var(--gold)':'var(--red)'):(data.team?'var(--red)':'var(--ice)');
    who.textContent=data.killer;
    line.append(who,'　'+(names[data.weapon]||'')+(data.head?' · 爆头':'')+(data.wall?' · 穿箱':'')+'　'+data.victim);$('feed').prepend(line);while($('feed').children.length>3)$('feed').lastChild.remove();setTimeout(()=>line.remove(),4000);
  }else if(type==='end'){
    dismissFirstHint();
    setMode('ended');release();
    rematchLocked=false;
    const res=data.finalResult;
    const solo=!!data.solo;
    const [b,r]=data.score;
    const win=res?res.outcome==='win':(data.score[data.team]>data.score[1-data.team]);
    const draw=res?res.outcome==='draw':(b===r);
    const receipt=(!onlineMatch&&res)?careerStore.settleMatch(res):null;
    if(!onlineMatch&&res?.participated)sessionCompletedMatches+=1;
    const isFirstMatchOfSession=!onlineMatch&&Boolean(res?.participated)&&sessionCompletedMatches===1;
    const knife=data.mode==='knife';
    const accuracy=knife?'挥刀命中 '+data.hits+' / '+data.attempts+'（'+data.accuracy+'%）':data.headshots+' 爆头 · 命中率 '+data.accuracy+'%';
    const rounds=data.breach?'<ol class="breachHistory">'+data.breach.history.map(({number,attack,winner,reason})=>'<li class="'+(winner===0?'bWin':'rWin')+'"><b>R'+number+'</b><span>'+(winner===0?'蓝队':'红队')+'（'+sideName[+(attack===winner)]+'）</span><span>'+breachResults[reason]+'</span></li>').join('')+'</ol>':'';
    const currentTitle=receipt?.counted?careerStore.getProfile().equippedTitleName:'';
    const justUnlocked=!onlineMatch&&receipt?.counted&&win&&prefs.diff==='hell'&&unlockPro();
    const frustrationOffer=getFrustrationOffer({
      isFirstMatchOfSession,
      online:!!onlineMatch,
      participated:Boolean(res?.participated),
      mode:data.mode,
      diff:data.diff||prefs.diff,
      outcome:res?.outcome||(win?'win':draw?'draw':'loss'),
      maxZeroKillDeathStreak:res?.maxZeroKillDeathStreak||0
    });
    const modeTitle=data.breach?(data.breach.size+'v'+data.breach.size+' 单点爆破'):knife?'刀战':data.mode==='duel'?'单挑 1v1':data.mode==='sniper'?'狙击对决':data.mode==='headshot'?'爆头模式':data.mode==='pistol'?'手枪战':data.mode==='ffa'?'个人竞技':data.mode==='gunGame'?'武器进阶':'团队竞技';
    const mapTitle=mapNames[data.map]||data.map;
    const diffTitle=diffNames[data.diff]||data.diff;
    const partLabel=solo?(data.participants+' 人'):data.mode==='duel'?'1v1':((data.participants/2)+'v'+(data.participants/2));
    const subLabel=mapTitle+' · '+modeTitle+' · '+diffTitle+' · '+partLabel+(currentTitle?' · '+currentTitle:'');

    let headline='', resultLeft='', resultRight='';
    if(solo){
      const myScore=(data.scoreboard||[]).find(x=>x.isPlayer)?.score??0;
      if(data.mode==='gunGame'){
        if(res?.endReason==='timeout'&&!res?.someoneCleared&&win)headline='时间到 · 进度领先获胜';
        else headline=win?'进阶通关胜利':draw?'并列第 1 名':'第 '+data.rank+' 名 / '+data.participants+' 人';
        resultLeft='第 '+(data.tier||1)+'/6 阶 · 第 '+data.rank+' 名';
        resultRight=res?.cleared?('通关 '+res.clearSec+'s'):('进度 '+(data.tierTotal||0)+'/10');
      }else{
        headline=win?'独占第 1 名 · 胜利':draw?'并列第 1 名':'第 '+data.rank+' 名 / '+data.participants+' 人';
        resultLeft='第 '+data.rank+' 名 / '+data.participants+' 人';
        resultRight='本局 '+myScore+' 分';
      }
    }else{
      headline=draw?'双方平局':win?'我方胜利':'对方胜利';
      resultLeft=(data.score[data.team]??b)+' 比 '+(data.score[1-data.team]??r);
      resultRight=res?.isMvp?'本场 MVP':(res?.mvpName?('MVP '+res.mvpName):'');
    }

    const dailyState=!onlineMatch?careerStore.getDailyState(res?.startDate||localDateKey()):null;
    const goalLine=selectGoalLine({res,data,receipt,dailyState});
    const perfLine=data.kills+' 击杀 · '+data.deaths+' 阵亡 · 最高 '+(data.bestStreak||0)+' 连杀';

    let summaryStrip='';
    if(receipt){
      if(!receipt.counted){
        summaryStrip='<div class="settleStrip warn">'+(res.debug?'调试对局':'本局未参与')+'，不计入生涯</div>';
      }else{
        const bits=['<strong>经验 +'+receipt.xp.total+'</strong>'];
        if(receipt.newBadges.length)bits.push('<span>新勋章 '+receipt.newBadges[0].name+'</span>');
        else if(dailyState?.tasks?.length){
          const doneN=dailyState.tasks.filter(t=>t.done).length;
          bits.push('<span>今日挑战 '+doneN+'/'+dailyState.tasks.length+'</span>');
        }
        if(receipt.rankUp)bits.push('<span>晋升 '+receipt.rankAfter.rank+'</span>');
        else if(receipt.levelUp)bits.push('<span>升至 Lv.'+receipt.rankAfter.level+'</span>');
        summaryStrip='<div class="settleStrip">'+bits.join('<i class="dot">·</i>')+'</div>';
      }
    }
    const storageWarnHtml=receipt?.storageWarning?'<div class="settleWarn" role="alert">'+receipt.storageWarning+'</div>':'';
    const unlockBanner=justUnlocked?'<div class="proUnlock"><strong>隐藏难度已解锁：魔王（职业哥）</strong><span>可在下方直接挑战魔王 AI</span></div>':'';
    const fpsBanner=renderFpsAdviceBanner();

    const firstScreenHtml=
      '<div class="settleHero">'+
        '<div class="settleScoreRow"><strong>'+resultLeft+'</strong>'+(resultRight?'<b>'+resultRight+'</b>':'')+'</div>'+
        '<div class="settlePerfRow">'+perfLine+'</div>'+
        (goalLine?'<div class="settleGoalRow">'+goalLine+'</div>':'')+
      '</div>'+
      summaryStrip+
      storageWarnHtml+
      unlockBanner+
      fpsBanner;

    // Build detailed drawer content (everything secondary lives inside "查看完整战绩")
    const detailCards=[];
    if(receipt?.counted){
      const xp=receipt.xp, rk=receipt.rankAfter;
      const pct=rk.maxLevel?100:Math.round(rk.current/rk.needed*100);
      detailCards.push(
        '<div class="settleCard">'+
          '<strong>经验 +'+xp.total+'</strong> <span class="subNote">完赛 '+xp.completion+' + 胜利 '+xp.win+' + 击杀 '+xp.kills+(xp.bonus?(' + MVP/第一 '+xp.bonus):'')+(xp.dailyTotal?(' + 每日 '+xp.dailyTotal):'')+'</span>'+
          '<div class="xpBar"><i style="width:'+pct+'%"></i></div>'+
          '<span class="subNote">'+rk.rank+' Lv.'+rk.level+'　'+rk.progressText+'</span>'+
        '</div>'
      );
      if(res?.topRival){
        detailCards.push('<div class="settleCard">宿敌交手：你与 '+res.topRival.name+' '+res.topRival.playerKills+' 比 '+res.topRival.botKills+(res.revenges>0?'（本局复仇 '+res.revenges+' 次）':'')+'</div>');
      }
      if(data.mode==='gunGame'&&res?.tierDurations?.length){
        let maxSec=-1,slowestIdx=-1;
        res.tierDurations.forEach((td,i)=>{if(td.sec!=null&&td.sec>maxSec){maxSec=td.sec;slowestIdx=i;}});
        detailCards.push('<div class="settleCard"><strong>各阶用时</strong><div class="tierTimes">'+res.tierDurations.map((td,i)=>'<span class="'+(i===slowestIdx?'slowest':'')+'">'+td.tier+'阶 '+td.label+' '+(td.sec!=null?(td.sec+'s'):'未完成')+(i===slowestIdx?' · 最慢':'')+'</span>').join('')+'</div></div>');
      }
      if(receipt.newRecords.length){
        detailCards.push('<div class="settleCard">个人新纪录：'+receipt.newRecords.map(rec=>rec.label+' '+rec.value+(rec.prev!=null?'（上次 '+rec.prev+'）':'')).join(' · ')+'</div>');
      }
      if(receipt.newBadges.length){
        detailCards.push('<div class="settleCard badge">新增勋章：'+receipt.newBadges.map(bg=>bg.name).join('、')+'（已解锁同名称号）</div>');
      }
      if(receipt.dailyCompleted.length){
        detailCards.push('<div class="settleCard">今日挑战完成：'+receipt.dailyCompleted.map(d=>d.title+' +'+d.xp).join(' · ')+'</div>');
      }
    }
    const detailsHtml=
      '<details class="fullStatsDrawer"><summary>查看完整战绩 ▾</summary>'+
      (detailCards.length?'<div class="settleBox">'+detailCards.join('')+'</div>':'')+
      rounds+
      '<p class="panelNote">个人明细　'+data.kills+' 击杀 · '+data.deaths+' 阵亡 · '+accuracy+'</p>'+
      board(data)+
      '<div id="finalDeathReport"></div>'+
      '</details>';

    const rivalRematch=!onlineMatch&&isRivalMode(data.mode);
    const mapChoices=mapOrder.filter(m=>m!==(res?.map||prefs.map));
    const secondaryAct=selectSecondaryAction({
      online:!!onlineMatch,
      mode:data.mode,
      justUnlockedPro:justUnlocked,
      frustrationOffer,
      canSwapMap:mapChoices.length>0
    });
    const actionButtons=
      '<div class="actions settleActions">'+
        '<button id="again" class="primary">'+(onlineMatch?'返回好友房':rivalRematch?'再来一局 · 原班再战':'再来一局')+'</button>'+
        (secondaryAct?'<button id="'+secondaryAct.id+'" class="'+secondaryAct.className+'">'+secondaryAct.label+'</button>':'')+
        '<button id="home" class="secondary">返回大厅</button>'+
      '</div>';

    showDialog('end',subLabel,headline,firstScreenHtml+detailsHtml+actionButtons);
    bindFpsAdviceBanner();
    const finalReport=$('finalDeathReport');
    if(finalReport&&!data.alive)renderDeathReport(finalReport,data.deathReport);

    const runActionLocked=fn=>{
      if(rematchLocked)return;
      rematchLocked=true;
      const btns=[...panel.querySelectorAll('.settleActions button')];
      for(const btn of btns)btn.disabled=true;
      try{
        fn();
      }catch(err){
        console.error(err);
        rematchLocked=false;
        for(const btn of btns)btn.disabled=false;
        notify('启动对局失败，已保留当前结算，请重试');
      }
    };

    if(secondaryAct&&$(secondaryAct.id)){
      if(secondaryAct.kind==='pro'){
        $(secondaryAct.id).onclick=()=>runActionLocked(()=>{prefs.diff=hiddenDiff[0];save();summary();start(rivalRematch?{roster:res?.roster}:undefined);});
      }else if(secondaryAct.kind==='stepDown'){
        $(secondaryAct.id).onclick=()=>runActionLocked(()=>{prefs.diff=secondaryAct.targetDiff;save();summary();start(rivalRematch?{roster:res?.roster}:undefined);});
      }else if(secondaryAct.kind==='swapMap'){
        $(secondaryAct.id).onclick=()=>runActionLocked(()=>{
          const next=mapChoices[Math.floor(Math.random()*mapChoices.length)];
          prefs.map=next;applyPref('map');start();
        });
      }
    }
    if(onlineMatch){$('again').onclick=()=>runActionLocked(()=>duelRoom.lobby());}
    else $('again').onclick=()=>runActionLocked(()=>start(rivalRematch?{roster:res?.roster}:undefined));
    $('home').onclick=()=>runActionLocked(()=>toMenu());
    summary();
  }
}
let binds=loadBinds(),codeMap=buildCodeMap(binds),rebindAction=null;
const fallbackCodes={ArrowUp:{action:'forward',kind:'hold'},ArrowDown:{action:'back',kind:'hold'},ArrowLeft:{action:'left',kind:'hold'},ArrowRight:{action:'right',kind:'hold'},ShiftRight:{action:'walk',kind:'hold'},KeyY:{action:'inspect',kind:'tap'}};
function stopRebind(){
  if(!rebindAction)return;
  rebindAction=null;
  for(const b of panel.querySelectorAll('.kbBtn')){
    b.classList.remove('listening');
    b.textContent=bindLabel(binds[b.dataset.bindAction]);
  }
}
function commitRebind(code){
  const act=rebindAction;
  assignBind(binds,act,code);
  codeMap=buildCodeMap(binds);
  stopRebind();
  notify('已更新按键：'+bindLabel(code));
}
function dispatchBind(code,down,repeat=false){
  const def=codeMap[code]||fallbackCodes[code];
  if(!def)return false;
  if(def.kind==='roster'){
    $('roster').hidden=!down;
    if(down)$('roster').innerHTML=board(match.state);
    return true;
  }
  if(def.kind==='hold'){
    if(def.action==='interact'&&(match.state.mode!=='breach'||down&&repeat))return match.state.mode==='breach';
    if(down){
      if(perfMetrics.firstInputAt===null)perfMetrics.firstInputAt=performance.now();
      if(['forward','back','left','right','jump'].includes(def.action))dismissFirstHint();
    }
    match.input(def.action,down);
    return true;
  }
  if(def.kind==='tap'&&down&&!repeat){
    if(def.action==='last')match.input('last',true);
    else if(def.action==='inspect'&&match.state.alive)view.inspect();
    else if(def.action==='loadout')armory(true);
  }
  return true;
}
for(const kind of ['keydown','keyup'])addEventListener(kind,e=>{
  const down=kind==='keydown';
  if(rebindAction){
    e.preventDefault();e.stopPropagation();
    if(down&&!e.repeat){
      if(e.code==='Escape')stopRebind();
      else commitRebind(e.code);
    }
    return;
  }
  if(e.code===binds.loadout&&down&&!e.repeat&&dialogKind==='loadout'){e.preventDefault();resume();return;}
  if(e.key==='Escape'&&down&&mode==='playing'){e.preventDefault();pauseUI();return;}
  if(down&&e.key==='?'&&mode==='menu'&&!panel.open)settings();
  if(mode!=='playing'||!match)return;
  if(down&&!e.repeat){
    // If initial pointer lock hit a transient browser cooldown (e.g. right after Esc), seamlessly capture on the first movement/action key.
    if(!coarse&&!panel.open&&!pointerLockFailed&&canvas.requestPointerLock&&document.pointerLockElement!==canvas&&!lockPending&&
      e.code!==binds.loadout&&e.code!==binds.roster&&e.key!=='Tab'&&e.code!=='F8'&&e.code!=='F9'){
      lock(false);
    }
    if(/^Digit[1-4]$/.test(e.code)&&!codeMap[e.code])match.input('slot',Number(e.code.at(-1))-1);
    // Keep debug toggles away from the gameplay inspect and fidget keys.
    if(e.code==='F8'&&view?.isKarambitActive?.()){
      e.preventDefault();
      view.karambitConfig.showGizmos=!view.karambitConfig.showGizmos;
      notify('爪刀 Debug 面板与 Gizmos：'+(view.karambitConfig.showGizmos?'开启（F8 切换）':'关闭'));
    }
    if(e.code==='F9'&&view?.isKarambitActive?.()){
      e.preventDefault();
      view.karambitConfig.slowMo=!view.karambitConfig.slowMo;
      notify('爪刀检视倍率：'+(view.karambitConfig.slowMo?'0.2x 慢动作（F9 切换）':'1.0x 正常速度'));
    }
    if(e.code==='BracketLeft'&&view?.isKarambitActive?.()&&view.karambitConfig.showGizmos){
      e.preventDefault();view.stepKarambit(-1/60);
    }
    if(e.code==='BracketRight'&&view?.isKarambitActive?.()&&view.karambitConfig.showGizmos){
      e.preventDefault();view.stepKarambit(1/60);
    }
    if(e.code==='KeyP'&&view?.isKarambitActive?.()&&view.karambitConfig.showGizmos){
      e.preventDefault();view.karambitConfig.paused=!view.karambitConfig.paused;
    }
  }
  if(dispatchBind(e.code,down,e.repeat))e.preventDefault();
});
$('slotRack').addEventListener('pointerdown',e=>{const btn=e.target.closest('[data-slot]');if(btn&&mode==='playing')match.input('slot',+btn.dataset.slot);});
let lastWheelAt=0;
canvas.addEventListener('wheel',e=>{
  if(mode!=='playing')return;
  e.preventDefault();
  if(!match.state.alive){
    $('respawn').scrollTop+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?$('respawn').clientHeight:1);
    return;
  }
  const now=performance.now();
  if(now-lastWheelAt<65)return;
  lastWheelAt=now;
  const dir=Math.sign(e.deltaY);
  if(!dir)return;
  if(prefs.wheel==='val')match.input('wheelQuick',dir);
  else match.input('cycle',dir);
},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
// Mouse events report each button transition, including side buttons (Mouse3/Mouse4).
window.addEventListener('auxclick',e=>{
  if(rebindAction||mode==='playing')e.preventDefault();
});
window.addEventListener('mousedown',e=>{
  if(rebindAction){
    if(e.target.closest?.('.kbBtn')&&e.button===0)return;
    e.preventDefault();e.stopPropagation();
    commitRebind(mouseCode(e.button));
    return;
  }
  if(mode!=='playing'||panel.open||e.sourceCapabilities?.firesTouchEvents)return;
  if(e.target!==canvas&&document.pointerLockElement!==canvas)return;
  if(e.button>=1)e.preventDefault();
  if(!coarse&&canvas.requestPointerLock&&document.pointerLockElement!==canvas&&!(match.state.breach&&pointerLockFailed)){
    if((e.button===0||e.button===2)&&!lockPending)lock();
    e.preventDefault();
    return;
  }
  if(performance.now()<fireGraceUntil){
    e.preventDefault();
    return;
  }
  draggingMouse=!!(e.buttons&3);
  dispatchBind(mouseCode(e.button),true,false);
},true);
window.addEventListener('mouseup',e=>{
  if(rebindAction){
    if(e.button>=1)e.preventDefault();
    return;
  }
  if(mode!=='playing'||e.sourceCapabilities?.firesTouchEvents)return;
  if(e.button>=1)e.preventDefault();
  draggingMouse=!!(e.buttons&3);
  dispatchBind(mouseCode(e.button),false,false);
});
let lockGraceUntil=0,fireGraceUntil=0,skipMoves=0,recentMoveMag=0,lastMoveTs=0;
document.addEventListener('mousemove',e=>{
  const locked=document.pointerLockElement===canvas;
  if(mode!=='playing'||(!locked&&!draggingMouse))return;
  const now=performance.now();
  if(locked&&(skipMoves>0||now<lockGraceUntil)){if(skipMoves>0)skipMoves--;lastMoveTs=now;return;}
  const mx=e.movementX,my=e.movementY;
  if(!Number.isFinite(mx)||!Number.isFinite(my)||(mx===0&&my===0))return;
  const dtMove=now-lastMoveTs;lastMoveTs=now;
  if(dtMove>120)recentMoveMag=0;
  const mag=Math.hypot(mx,my);
  // Drop extreme Chromium/Windows pointer-lock cursor-recenter warp spikes without clipping fast 360 flicks.
  if(Math.abs(mx)>480||Math.abs(my)>480||(mag>320&&recentMoveMag<20)){recentMoveMag*=.5;return;}
  const clampedX=T.MathUtils.clamp(mx,-320,320),clampedY=T.MathUtils.clamp(my,-320,320);
  recentMoveMag=recentMoveMag*.7+Math.min(mag,240)*.3;
  match.look(clampedX*sensitivity,clampedY*sensitivity);
  if(perfMetrics.firstInputAt===null)perfMetrics.firstInputAt=performance.now();
});
canvas.addEventListener('pointerdown',e=>{
  if(mode!=='playing'||e.pointerType!=='touch'||touchLook!==null)return;
  touchLook={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(mode!=='playing'||touchLook?.id!==e.pointerId)return;
  match.look((e.clientX-touchLook.x)*2*sensitivity,(e.clientY-touchLook.y)*2*sensitivity);
  touchLook.x=e.clientX;touchLook.y=e.clientY;
});
canvas.addEventListener('lostpointercapture',e=>{if(touchLook?.id===e.pointerId)touchLook=null;});
let hadLock=false;
document.addEventListener('pointerlockchange',()=>{
  const active=document.pointerLockElement===canvas;
  if(active){
    expectedRelease=false;
    if(mode!=='playing'||panel.open){
      hadLock=true;
      release();
      return;
    }
    lockGraceUntil=performance.now()+85;fireGraceUntil=Math.max(fireGraceUntil,lockGraceUntil);skipMoves=2;recentMoveMag=0;lastMoveTs=0;
    pointerLockFailed=false;
    if($('notice').textContent==='点击画面锁定鼠标视角')$('notice').hidden=true;
    hadLock=true;lockPending=false;clearTimeout(locker);cancelAnimationFrame(lockRetryRaf);lockRetryRaf=0;
    return;
  }
  const wasExpected=expectedRelease;
  expectedRelease=false;
  if(hadLock&&mode==='playing'&&!wasExpected&&!lockPending)pauseUI();
  hadLock=false;
  if(!wasExpected){lockPending=false;clearTimeout(locker);}
});
document.addEventListener('pointerlockerror',()=>{
  if(mode!=='playing'||panel.open){lockPending=false;clearTimeout(locker);return;}
  if(lockPending&&lockFromUnadjusted&&!lockUsedPromise){
    unadjustedSupported=false;
    lock();
    return;
  }
  lockPending=false;clearTimeout(locker);
});
addEventListener('blur',()=>{fpsAdvisor.resetWindow();if(mode==='playing')pauseUI();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){fpsAdvisor.resetWindow();if(mode==='playing')pauseUI();}});
const stick=$('stick');let stickId=null;
function stickMove(e){const r=stick.getBoundingClientRect(),dx=(e.clientX-r.left)/r.width*2-1,dy=(e.clientY-r.top)/r.height*2-1;
  dismissFirstHint();
  if(perfMetrics.firstInputAt===null)perfMetrics.firstInputAt=performance.now();
  for(const [k,v] of [['left',dx<-.22],['right',dx>.22],['forward',dy<-.22],['back',dy>.22]])match.input(k,v);
  stick.firstElementChild.style.transform='translate('+Math.max(-25,Math.min(25,dx*25))+'px,'+Math.max(-25,Math.min(25,dy*25))+'px)';}
stick.onpointerdown=e=>{stickId=e.pointerId;stick.setPointerCapture(stickId);stickMove(e);};stick.onpointermove=e=>{if(stickId===e.pointerId)stickMove(e);};stick.onlostpointercapture=()=>{stickId=null;for(const k of ['left','right','forward','back'])match.input(k,false);stick.firstElementChild.style.transform='none';};
const fireFingers=new Set();let mobileCrouch=false;
for(const btn of document.querySelectorAll('[data-touch]')){
  const action=btn.dataset.touch;
  btn.onpointerdown=e=>{
    btn.setPointerCapture(e.pointerId);
    if(action==='reload'&&isMelee(match.state.weapon)){
      if(match.state.alive)view.inspect();
      return;
    }
    if(action==='crouch'){mobileCrouch=!mobileCrouch;match.input('crouch',mobileCrouch);btn.setAttribute('aria-pressed',String(mobileCrouch));return;}
    if(action==='fire')fireFingers.add(e.pointerId);
    match.input(action,action==='cycle'?1:true);
  };
  btn.onlostpointercapture=e=>{
    if(action==='fire'){fireFingers.delete(e.pointerId);if(fireFingers.size)return;}
    if(action!=='cycle'&&action!=='crouch')match.input(action,false);
  };
}
function resize(){
  const w=innerWidth,h=innerHeight,aspect=w/h;
  renderer.setPixelRatio(Math.min(devicePixelRatio,prefs.quality==='low'?1:prefs.quality==='medium'?1.3:1.8));renderer.setSize(w,h,false);
  for(const c of [camera,fly]){c.aspect=aspect;c.updateProjectionMatrix();}view.resize(aspect);
  updateCrosshair();frameDirty=true;
}
let inspectBadge=null, inspectFpsFrames=0, inspectFpsLast=0, inspectShotActive=false, inspectShotSpec=null;
function render(time){
  const t=time*.001,delta=Math.max(0,t-elapsed),dt=Math.min(.08,delta);elapsed=t;
  if(inspectBadge){
    inspectFpsFrames++;
    if(!inspectFpsLast)inspectFpsLast=time;
    const span=time-inspectFpsLast;
    if(span>=500){
      const fps=(inspectFpsFrames*1000/span).toFixed(1);
      const total=match?.state?(1+(match.state.actors?.length||0)):0;
      const drawCalls=renderer?.info?.render?.calls??0;
      inspectBadge.textContent=`FPS: ${fps} | map: ${world?.id||'-'} | ${mode} | ${total}p | calls: ${drawCalls}`;
      inspectFpsFrames=0;inspectFpsLast=time;
    }
  }
  if((mode==='paused'||mode==='ended')&&!frameDirty&&time-lastIdleRender<66)return;
  if(mode==='paused'||mode==='ended'){lastIdleRender=time;frameDirty=false;}
  world.update(t,dt);
  if(mode==='menu'){
    const drift=Math.sin(t*.07)*.6;
    const mc=globalThis.__ARENA_CAM_OVERRIDE__||world.menuCamera||{pos:[19,11.3,28.8],lookAt:[-1.9,2.0,-6.3]};
    fly.position.set(mc.pos[0]+(globalThis.__ARENA_CAM_OVERRIDE__?0:drift),mc.pos[1],mc.pos[2]);fly.lookAt(...mc.lookAt);
    if(prefs.melee==='m9')view.warmM9(renderer);
    renderer.clear();renderer.render(scene,fly);
  }else{
    if(mode==='playing'){
      const dtMs=delta*1000;
      const nowMs=performance.now();
      if(perfMetrics.firstPlayableFrameAt===null)perfMetrics.firstPlayableFrameAt=nowMs;
      if(perfMetrics.firstInputAt!==null&&perfMetrics.firstInputPresentedAt===null)perfMetrics.firstInputPresentedAt=nowMs;
      if(delta>0){
        fpsAdvisor.recordFrame(dtMs,{playing:true,hidden:document.hidden,quality:prefs.quality});
        frameSampler.record(dtMs,{playing:true,hidden:document.hidden});
      }
      if(match.state.breach){
        // Keep the round timer responsive when a frame is slow while keeping
        // movement and grenade collisions on the engine's existing small steps.
        let left=Math.min(.24,delta);
        do{
          const step=Math.min(.04,left);
          match.update(step,t);left-=step;
        }while(left>1e-5&&mode==='playing');
      }else match.update(dt,t);
      if(inspectShotActive&&inspectShotSpec){
        const p=match.state.player;
        p.x=inspectShotSpec.x;p.y=inspectShotSpec.y;p.z=inspectShotSpec.z;p.yaw=inspectShotSpec.yaw;p.vx=0;p.vz=0;p.shield=99;
        camera.position.set(p.x,p.y+1.60,p.z);
        camera.rotation.set(inspectShotSpec.pitch||0,p.yaw,0,'YXZ');
        camera.updateMatrixWorld();
      }
      const s=match.state;
      const focalPixels=innerHeight/(2*Math.tan(camera.fov*Math.PI/360));
      $('cross').style.setProperty('--gap',Math.min(38,s.spread*focalPixels).toFixed(1)+'px');
      const scoped=s.alive&&s.zoom>0;
      const scopeEl=$('scopeOverlay');
      if(scopeEl.hidden===scoped)scopeEl.hidden=!scoped;
      if(scoped){
        scopeEl.classList.toggle('steady',s.spread<.012);
        put('scopeZoom',s.zoom===2?'5.0x':'2.5x');
      }
      const adsActive=s.alive&&s.aiming&&!s.zoom;
      const adsEl=$('adsOverlay');
      if(adsEl.hidden===adsActive)adsEl.hidden=!adsActive;
      if(adsActive){
        if(adsEl.dataset.weapon!==s.weapon)adsEl.dataset.weapon=s.weapon;
        const kick=Math.min(10,(s.player.burst?.pitch||0)*140);
        adsEl.style.setProperty('--kick',(-kick).toFixed(1)+'px');
      }
      friendTags(s);
      deckAudio.step(dt,{walking:s.player.walking,sprint:s.sprinting,grounded:s.grounded,alive:s.alive,hp:s.hp,quiet:s.crouching||s.player.quiet});
      updateKarambitDebugBadge();
    }
    renderer.clear();renderer.render(scene,camera);
    if(match.state.alive&&!match.state.zoom){renderer.clearDepth();renderer.render(view.scene,view.camera);}
  }
}
function prewarm(){
  // Deferred model loads can dispose placeholders before compileAsync finishes
  // polling their materials. Submit once and let the renderer finish on draw.
  renderer.compile(scene,camera);
  renderer.compile(view.scene,view.camera);
}
let karambitDebugEl=null,kdRefs=null;
function buildKarambitDebugPanel(){
  const el=document.createElement('div');
  el.id='karambitDebugBadge';
  el.style.cssText='position:fixed;left:14px;top:240px;z-index:30;width:336px;padding:9px 11px;border-radius:8px;background:rgba(10,16,22,.86);border:1px solid rgba(0,245,255,.45);color:#dff8ff;font:500 11.5px/1.45 ui-monospace,Consolas,monospace;backdrop-filter:blur(6px);user-select:none;';
  el.innerHTML=`
    <div id="kdTelemetry" style="white-space:pre;margin-bottom:6px;color:#9cf4ff;"></div>
    <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
      <input id="kdScrub" type="range" min="0" max="2.10" step="0.005" value="0" style="flex:1;accent-color:#00f5ff;">
      <span id="kdTimeTxt" style="min-width:46px;text-align:right;">0.00s</span>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:7px;">
      <button id="kdPlay" style="padding:3px 7px;background:#16303d;color:#dff8ff;border:1px solid #398fa8;border-radius:4px;cursor:pointer;">暂停(P)</button>
      <button id="kdPrev" style="padding:3px 6px;background:#16303d;color:#dff8ff;border:1px solid #398fa8;border-radius:4px;cursor:pointer;">-1f [</button>
      <button id="kdNext" style="padding:3px 6px;background:#16303d;color:#dff8ff;border:1px solid #398fa8;border-radius:4px;cursor:pointer;">+1f ]</button>
      <button id="kdSlow" style="padding:3px 7px;background:#16303d;color:#dff8ff;border:1px solid #398fa8;border-radius:4px;cursor:pointer;">0.2x(F9)</button>
      <button id="kdLoop" style="padding:3px 7px;background:#16303d;color:#dff8ff;border:1px solid #398fa8;border-radius:4px;cursor:pointer;">持续循环</button>
      <button id="kdTrail" style="padding:3px 7px;background:#16303d;color:#dff8ff;border:1px solid #398fa8;border-radius:4px;cursor:pointer;">刀光:开</button>
      <label style="display:flex;align-items:center;gap:3px;padding:3px 6px;background:#16303d;color:#dff8ff;border:1px solid #398fa8;border-radius:4px;">检视速率<input id="kdSpeed" type="number" min="0.5" max="1.25" step="0.01" value="${view.karambitConfig.inspectSpeed}" style="width:44px;background:#0d1a22;color:#ffd24c;border:1px solid #398fa8;border-radius:3px;padding:1px 3px;font:inherit;"></label>
    </div>
    <div style="border-top:1px solid rgba(0,245,255,.22);padding-top:6px;">
      <div style="display:flex;align-items:center;gap:5px;margin-bottom:5px;">
        <span>KF:</span>
        <select id="kdKfSel" style="flex:1;background:#0d1a22;color:#dff8ff;border:1px solid #398fa8;border-radius:4px;padding:2px 4px;font:inherit;"></select>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 8px;font-size:11px;">
        <label>Spin° <input id="kdSpin" type="number" step="5" style="width:68px;background:#0d1a22;color:#ffd24c;border:1px solid #398fa8;border-radius:3px;padding:1px 3px;"></label>
        <label>Finger <input id="kdFing" type="number" step="0.05" min="0" max="1" style="width:58px;background:#0d1a22;color:#dff8ff;border:1px solid #398fa8;border-radius:3px;padding:1px 3px;"></label>
        <label>ArmX <input id="kdAx" type="number" step="0.005" style="width:62px;background:#0d1a22;color:#dff8ff;border:1px solid #398fa8;border-radius:3px;padding:1px 3px;"></label>
        <label>ArmY <input id="kdAy" type="number" step="0.005" style="width:62px;background:#0d1a22;color:#dff8ff;border:1px solid #398fa8;border-radius:3px;padding:1px 3px;"></label>
        <label>ArmYaw <input id="kdRy" type="number" step="0.05" style="width:56px;background:#0d1a22;color:#dff8ff;border:1px solid #398fa8;border-radius:3px;padding:1px 3px;"></label>
        <label>ArmRoll <input id="kdRz" type="number" step="0.05" style="width:56px;background:#0d1a22;color:#dff8ff;border:1px solid #398fa8;border-radius:3px;padding:1px 3px;"></label>
        <label>WrsPitch <input id="kdWx" type="number" step="0.05" style="width:52px;background:#0d1a22;color:#dff8ff;border:1px solid #398fa8;border-radius:3px;padding:1px 3px;"></label>
        <label>WrsRoll <input id="kdWz" type="number" step="0.05" style="width:52px;background:#0d1a22;color:#dff8ff;border:1px solid #398fa8;border-radius:3px;padding:1px 3px;"></label>
      </div>
    </div>`;
  for(const ev of ['mousedown','pointerdown','click','wheel'])el.addEventListener(ev,e=>e.stopPropagation());
  document.body.append(el);
  const q=id=>el.querySelector('#'+id);
  const refs={el,telemetry:q('kdTelemetry'),scrub:q('kdScrub'),timeTxt:q('kdTimeTxt'),play:q('kdPlay'),prev:q('kdPrev'),next:q('kdNext'),slow:q('kdSlow'),loop:q('kdLoop'),trail:q('kdTrail'),speed:q('kdSpeed'),kfSel:q('kdKfSel'),spin:q('kdSpin'),fing:q('kdFing'),ax:q('kdAx'),ay:q('kdAy'),ry:q('kdRy'),rz:q('kdRz'),wx:q('kdWx'),wz:q('kdWz')};
  const kfs=view.karambitKeyframes;
  kfs.forEach((kf,idx)=>{
    const opt=document.createElement('option');
    opt.value=String(idx);opt.textContent=`${kf.time.toFixed(2)}s (${kf.phase})`;
    refs.kfSel.append(opt);
  });
  const syncKfInputs=()=>{
    const kf=kfs[Number(refs.kfSel.value)||0];
    refs.spin.value=kf.unwrappedSpinAngle;
    refs.fing.value=kf.fingers[1].toFixed(2);
    refs.ax.value=kf.armPos[0].toFixed(3);refs.ay.value=kf.armPos[1].toFixed(3);
    refs.ry.value=kf.armRot[1].toFixed(2);refs.rz.value=kf.armRot[2].toFixed(2);
    refs.wx.value=kf.wristRot[0].toFixed(2);refs.wz.value=kf.wristRot[2].toFixed(2);
  };
  syncKfInputs();
  refs.kfSel.onchange=()=>{syncKfInputs();const kf=kfs[Number(refs.kfSel.value)||0];view.scrubKarambit(kf.time,true);};
  const applyKf=()=>{
    const kf=kfs[Number(refs.kfSel.value)||0];
    kf.unwrappedSpinAngle=Number(refs.spin.value)||0;
    const fVal=T.MathUtils.clamp(Number(refs.fing.value)||0,0,1);
    kf.fingers[1]=kf.fingers[2]=kf.fingers[3]=kf.fingers[4]=fVal;
    kf.armPos[0]=Number(refs.ax.value)||0;kf.armPos[1]=Number(refs.ay.value)||0;
    kf.armRot[1]=Number(refs.ry.value)||0;kf.armRot[2]=Number(refs.rz.value)||0;
    kf.wristRot[0]=Number(refs.wx.value)||0;kf.wristRot[2]=Number(refs.wz.value)||0;
    view.scrubKarambit(kf.time,true);
  };
  for(const inp of [refs.spin,refs.fing,refs.ax,refs.ay,refs.ry,refs.rz,refs.wx,refs.wz])inp.oninput=applyKf;
  refs.scrub.oninput=()=>view.scrubKarambit(Number(refs.scrub.value),true);
  refs.play.onclick=()=>{view.karambitConfig.paused=!view.karambitConfig.paused;};
  refs.prev.onclick=()=>view.stepKarambit(-1/60);
  refs.next.onclick=()=>view.stepKarambit(1/60);
  refs.slow.onclick=()=>{view.karambitConfig.slowMo=!view.karambitConfig.slowMo;};
  refs.loop.onclick=()=>{view.karambitConfig.loopMode=view.karambitConfig.loopMode==='loop'?'single':'loop';};
  refs.trail.onclick=()=>{view.karambitConfig.showTrail=!view.karambitConfig.showTrail;};
  refs.speed.oninput=()=>{view.karambitConfig.inspectSpeed=T.MathUtils.clamp(Number(refs.speed.value)||1,.5,1.25);};
  return refs;
}
function updateKarambitDebugBadge(){
  if(!view?.karambitConfig)return;
  const cfg=view.karambitConfig;
  const show=view.isKarambitActive()&&(cfg.showGizmos||cfg.slowMo);
  if(!show){if(karambitDebugEl)karambitDebugEl.hidden=true;return;}
  if(!kdRefs){kdRefs=buildKarambitDebugPanel();karambitDebugEl=kdRefs.el;}
  const st=view.getKarambitDebugState();
  karambitDebugEl.hidden=false;
  kdRefs.telemetry.textContent=
    `State:${st.state} | ${st.phase}\n`+
    `t:${st.loopTime.toFixed(2)}s (Ref ${st.refTime.toFixed(2)}s) | Loop#${st.cycles} | ${st.timeScale}x | 检视 ${st.inspectSpeed}x\n`+
    `Spin:${st.unwrappedSpinDeg.toFixed(1)}° (${(st.unwrappedSpinDeg/360).toFixed(2)}圈) | ω:${st.spinVelDegS}°/s`;
  if(document.activeElement!==kdRefs.scrub){
    kdRefs.scrub.max=String(st.loopDuration);
    kdRefs.scrub.value=String(st.loopTime);
  }
  if(document.activeElement!==kdRefs.speed)kdRefs.speed.value=String(st.inspectSpeed);
  kdRefs.timeTxt.textContent=st.loopTime.toFixed(2)+'s';
  kdRefs.play.textContent=st.paused?'继续(P)':'暂停(P)';
  kdRefs.slow.textContent=cfg.slowMo?'0.2x:开':'0.2x:关';
  kdRefs.loop.textContent=cfg.loopMode==='loop'?'持续循环':'单次循环';
  kdRefs.trail.textContent=cfg.showTrail?'刀光:开':'刀光:关';
}
const bootController=createBootController({
  slowMs:8000,
  onChange(st){
    const slowBtn=$('slowRetryLow');
    if(st.stage==='map'||st.stage==='assets'||st.stage==='readying'){
      $('deploy').disabled=true;
      put('deployLabel',st.stageLabel);
      put('readyText',st.slow?'加载较慢，可用流畅画质重试':st.stageLabel);
      if(slowBtn)slowBtn.hidden=!st.slow;
    }else if(st.stage==='ready'){
      if(slowBtn)slowBtn.hidden=true;
      $('deploy').disabled=false;
      summary();
      put('readyText',currentMap().readyText);
    }else if(st.stage==='failed'){
      if(slowBtn)slowBtn.hidden=true;
      $('deploy').disabled=true;
      put('deployLabel','无法载入');
      put('readyText',st.unsupportedReason?'浏览器不支持 3D 渲染':(st.failedStageLabel+'失败'));
    }
  }
});
if($('slowRetryLow'))$('slowRetryLow').onclick=()=>{
  prefs.quality='low';save();summary();closePanel();init();
};
function hasWebGLSupport(){
  try{
    if(typeof WebGLRenderingContext==='undefined'&&typeof WebGL2RenderingContext==='undefined')return false;
    const probe=document.createElement('canvas');
    return Boolean(probe.getContext('webgl2')||probe.getContext('webgl')||probe.getContext('experimental-webgl'));
  }catch{return false;}
}
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
async function init(){
  const gen=bootController.beginAttempt();
  const t0=performance.now();
  try{
    if(!renderer){
      if(!hasWebGLSupport()){
        const err=new Error('WEBGL_UNSUPPORTED');
        err.unsupported=true;
        throw err;
      }
      renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});renderer.autoClear=false;
      renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1.06;
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
    }
    await nextPaint();
    if(!bootController.isCurrent(gen))return;
    localMatch?.dispose();
    world?.dispose?.();
    scene.clear();
    world=currentMap().build(scene);
    deckAudio.setSurface(world.id);
    const tMap=performance.now();
    perfMetrics.stageTimings.mapMs=Number((tMap-t0).toFixed(1));
    if(!bootController.setStage(gen,'assets'))return;
    await nextPaint();
    if(!bootController.isCurrent(gen))return;
    const initialLoad=[prefs.mode==='sniper'?'awm':prefs.mode==='pistol'?'deagle':prefs.mode==='gunGame'?'mp5':prefs.primary,'deagle'];
    if(['karambit','m9'].includes(prefs.melee))initialLoad.push(prefs.melee);
    view=createViewModel(deckAudio.sfx,initialLoad,deckAudio.stopBladeSounds);view.initEnv?.(renderer);
    const dbgParam=new URLSearchParams(location.search).get('debug');
    if(dbgParam==='karambit'||dbgParam==='karambit-notrail')view.karambitConfig.showGizmos=true;
    if(dbgParam==='karambit-notrail')view.karambitConfig.showTrail=false;
    globalThis.__KARAMBIT_DEBUG__={
      config:view.karambitConfig,
      get keyframes(){return view.karambitKeyframes;},
      getState:()=>view.getKarambitDebugState(),
      inspect:()=>view.inspect(),
      holster:()=>view.holster(),
      scrubTo:(t,pause=true)=>view.scrubKarambit(t,pause),
      step:(dt=1/60)=>view.stepKarambit(dt),
      toggleGizmos:()=>{view.karambitConfig.showGizmos=!view.karambitConfig.showGizmos;return view.karambitConfig.showGizmos;},
      toggleSlowMo:()=>{view.karambitConfig.slowMo=!view.karambitConfig.slowMo;return view.karambitConfig.slowMo;},
      toggleTrail:()=>{view.karambitConfig.showTrail=!view.karambitConfig.showTrail;return view.karambitConfig.showTrail;}
    };
    if(localMapInspect){
      const shotName=params.get('shot');
      const inspectSize=Number(params.get('size'));
      if([3,4,6,8].includes(inspectSize))prefs.size=inspectSize;
      if(!shotName&&!inspectBadge){
        inspectBadge=document.createElement('div');
        inspectBadge.id='inspectBadge';
        inspectBadge.style.cssText='position:fixed;left:12px;bottom:86px;z-index:9999;background:rgba(10,16,20,.82);color:#f3d27a;font:600 12px/1.4 Consolas,monospace;padding:5px 9px;border:1px solid #f3d27a55;border-radius:3px;pointer-events:none;';
        inspectBadge.textContent='FPS: --';
        document.body.append(inspectBadge);
      }
      globalThis.__ARENA_INSPECT__={
        getWorld:()=>world,
        getMatch:()=>match,
        getPrefs:()=>prefs,
        getCamera:()=>camera,
        getFlyCamera:()=>fly,
        getRenderer:()=>renderer,
        getScene:()=>scene,
        setMenuCam:(pos,lookAt)=>{globalThis.__ARENA_CAM_OVERRIDE__=pos?{pos,lookAt}:null;frameDirty=true;},
        setMode:m=>setMode(m),
        startMatch:()=>start()
      };
    }
    await view.readyFor(initialLoad);
    if(!bootController.isCurrent(gen))return;
    const tAssets=performance.now();
    perfMetrics.stageTimings.assetsMs=Number((tAssets-tMap).toFixed(1));
    if(!bootController.setStage(gen,'readying'))return;
    match=localMatch=createMatch({scene,camera,world,view,emit:hudEvent});for(const key of ['quality','tod','vol','fov','akFinish','m4Finish','awmFinish','mp5Finish','deagleFinish','butterflyStyle','butterflyFinish','m9Style','m9Finish','kunaiFinish','karambitStyle','karambitFinish'])applyPref(key);setSound();resize();
    prewarm();
    if(!bootController.isCurrent(gen))return;
    render(performance.now());drawMap($('chart'),null,true);renderer.setAnimationLoop(render);
    perfMetrics.stageTimings.readyingMs=Number((performance.now()-tAssets).toFixed(1));
    bootController.complete(gen);
    if(perfMetrics.readyAt===null)perfMetrics.readyAt=performance.now();
    if(!init.resizeBound){addEventListener('resize',resize);init.resizeBound=true;}
    if(localMapInspect){
      const shotName=params.get('shot');
      const fpShots={
        blue_exit:{x:-9.8,y:0,z:14.6,yaw:0.28,pitch:-0.02},
        red_exit:{x:9.8,y:0,z:-14.6,yaw:Math.PI+0.28,pitch:-0.02},
        bridge:{x:-2.4,y:2.52,z:0.8,yaw:-Math.PI/2+0.12,pitch:-0.06},
        underpass:{x:0.0,y:0,z:7.2,yaw:0.0,pitch:0.05},
        lane1_door:{x:-13.9,y:0,z:-2.6,yaw:0.0,pitch:0.02},
        lane1:{x:-13.6,y:0,z:10.4,yaw:0.05,pitch:-0.02},
        lane3:{x:13.2,y:0,z:10.6,yaw:-0.05,pitch:-0.02},
        white_room:{x:14.55,y:0,z:14.75,yaw:0.0,pitch:-0.02},
        villa_south_yard:{x:-2.2,y:0,z:12.8,yaw:0.25,pitch:0.04},
        villa_ramp:{x:1.4,y:0,z:7.2,yaw:-0.52,pitch:0.18},
        villa_span_roof:{x:0.0,y:3.04,z:0.0,yaw:0.0,pitch:-0.16},
        villa_underpass:{x:-5.2,y:0,z:4.8,yaw:-0.35,pitch:0.03},
        villa_west_stairs:{x:-17.1,y:0.54,z:2.8,yaw:0.0,pitch:0.22},
        villa_west_2f_win:{x:-9.2,y:2.88,z:0.0,yaw:-Math.PI/2,pitch:-0.02}
      };
      if(shotName==='topdown'||shotName==='overview'){
        for(const sel of ['#menu','#mast','#foot','.map-preview','.shade']){
          const el=document.querySelector(sel);if(el)el.style.display='none';
        }
        globalThis.__ARENA_CAM_OVERRIDE__=shotName==='topdown'
          ? {pos:[0,45.5,0.08],lookAt:[0,0,0]}
          : {pos:[-18.5,19.5,16.5],lookAt:[0,1.5,-1.0]};
        frameDirty=true;
      }else if(shotName&&fpShots[shotName]){
        inspectShotSpec=fpShots[shotName];
        inspectShotActive=true;
        prefs.size=6;
        start();
        $('notice').hidden=true;
      }
    }
    if(invited)duelRoom.open(true);
  }catch(e){
    if(!bootController.isCurrent(gen))return;
    console.error(e);
    const unsupported=Boolean(e?.unsupported)||!hasWebGLSupport()||/webgl/i.test(String(e?.message||e));
    bootController.fail(gen,{
      unsupported,
      reason:unsupported?'当前浏览器或显卡驱动未启用 WebGL，无法渲染 3D 场景。请开启硬件加速或更换支持 WebGL 的浏览器后再打开。':''
    });
    const st=bootController.getState();
    if(unsupported){
      showDialog('initError','RECOVERY','浏览器不支持 3D 渲染',
        '<p class="panelNote">'+st.unsupportedReason+'</p>'+
        '<p class="panelNote">你的本地设置与生涯记录已保留，不会丢失。</p>'+
        '<div class="actions"><button id="closeUnsupported" class="secondary">知道了</button></div>');
      if($('closeUnsupported'))$('closeUnsupported').onclick=closePanel;
    }else{
      showDialog('initError','RECOVERY','场景加载失败',
        '<p class="panelNote">失败阶段：<strong>'+st.failedStageLabel+'</strong>。已保留你的全部对局与装备配置，可直接重试或切换流畅画质重试。</p>'+
        '<div class="actions"><button id="retryInit" class="primary">重试</button><button id="retryLowInit" class="secondary">用流畅画质重试</button></div>');
      const rBtn=$('retryInit'), lBtn=$('retryLowInit');
      if(rBtn)rBtn.onclick=()=>{closePanel();init();};
      if(lBtn)lBtn.onclick=()=>{prefs.quality='low';save();summary();closePanel();init();};
    }
  }
}
init();
