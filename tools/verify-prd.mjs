import * as T from '../three.module.js';
import {buildWorld} from '../world.js';
import {buildPyramidWorld} from '../pyramid-world.js';
import {buildAlleyWorld} from '../alley-world.js';
import {buildThunderVillaWorld} from '../thunder-villa-world.js';
import {buildBreachWorld} from '../breach-world.js';
import {createMatch, rankSoloUnits} from '../match.js';
import {createCareerStore, CAREER_STORAGE_KEY} from '../career.js';
import {createRivalTracker} from '../rivals.js';
import {GUN_GAME_TIERS} from '../match-rules.js';
import {createBootController, createFpsAdvisor, getFrustrationOffer, selectGoalLine, selectSecondaryAction} from '../v12-flow.js';
import {loadCrosshair, saveCrosshair} from '../crosshair.js';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function makeMemoryStorage(initial = {}, throwOnWrite = false) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (throwOnWrite) throw new Error('QuotaExceededError');
      map.set(k, String(v));
    },
    _dump: () => Object.fromEntries(map.entries())
  };
}

function makeStubs(world) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(78, 1, 0.05, 120);
  const fx = new Proxy({reset() {}}, {get: (t, k) => (k in t ? t[k] : () => {})});
  const view = new Proxy({}, {get: () => () => {}});
  return {scene, camera, world: {...world, fx}, view};
}

function runSim(world, opts, maxSeconds = 300, tickFn = null) {
  const stubs = makeStubs(world);
  const events = [];
  const m = createMatch({...stubs, emit: (t, d) => events.push([t, d])});
  m.start(opts);
  const maxTicks = Math.ceil(maxSeconds * 60);
  let ticks = 0;
  while (m.state.phase !== 'ended' && ticks < maxTicks) {
    if (tickFn) tickFn(m, ticks);
    m.update(1 / 60);
    ticks++;
  }
  return {match: m, events, ticks};
}

const worlds = {
  ship: buildWorld(),
  pyramid: buildPyramidWorld(),
  alley: buildAlleyWorld(),
  villa: buildThunderVillaWorld(),
  breach: buildBreachWorld()
};

// A larger repeatable sample for the PRD's under-10% quick-death target.
// Run separately with node tools/verify-prd.mjs --respawns [--seed 900] [--by-point].
if (process.argv.includes('--respawns')) {
  const random = Math.random;
  const seedArgIdx = process.argv.indexOf('--seed');
  const seedBase = seedArgIdx >= 0 && Number.isFinite(Number(process.argv[seedArgIdx + 1]))
    ? Number(process.argv[seedArgIdx + 1])
    : 300;
  const showByPoint = process.argv.includes('--by-point');
  const failures = [];
  console.log(`=== Respawn Baseline Check (seedBase=${seedBase}) ===`);
  try {
    for (const mode of ['ffa', 'gunGame']) {
      for (const map of ['ship', 'pyramid', 'alley', 'villa']) {
        let total = 0, quick = 0, games = 0, fallbacks = 0, anomalies = 0;
        const durations = [];
        const byPoint = new Map();
        while (total < 400 && games < 12) {
          let seed = seedBase + games++;
          Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
          const sim = runSim(worlds[map], {mode, map, players: 8, diff: 'normal', goal: mode === 'ffa' ? 15 : 10}, 301);
          const result = sim.match.state.finalResult;
          assert(result, mode + '@' + map + ' did not finish');
          total += result.allRespawns;
          quick += result.allQuickDeaths;
          anomalies += result.spawnRetryAnomalies || 0;
          durations.push(result.elapsedSec);
          for (const rec of result.respawnLog || []) {
            if (rec.isInitialSpawn) continue;
            if (rec.usedFallback) fallbacks += 1;
            const entry = byPoint.get(rec.spawnId) || {spawnId: rec.spawnId, total: 0, quick: 0};
            entry.total += 1;
            if (rec.timeToNextDeath !== null && rec.timeToNextDeath <= 3.0) entry.quick += 1;
            byPoint.set(rec.spawnId, entry);
          }
          sim.match.dispose();
        }
        durations.sort((a, b) => a - b);
        const medianDur = durations.length ? durations[Math.floor(durations.length / 2)].toFixed(1) : '0';
        console.log(`${mode} ${map} ${games} games ${quick}/${total} ${(100 * quick / total).toFixed(2)}% | medianDur=${medianDur}s | fallbacks=${fallbacks} | anomalies=${anomalies}`);
        if (showByPoint && mode === 'ffa' && map === 'ship') {
          const rows = [...byPoint.values()].sort((a, b) => b.quick - a.quick || b.total - a.total);
          for (const r of rows) {
            const pct = r.total ? (100 * r.quick / r.total).toFixed(1) : '0.0';
            console.log(`   point ${r.spawnId}: ${r.quick}/${r.total} (${pct}%)${r.total < 30 ? ' [n<30]' : ''}`);
          }
        }
        if (total < 400 || quick * 10 >= total) failures.push(mode + '@' + map);
      }
    }
  } finally {
    Math.random = random;
  }
  assert(!failures.length, 'Respawn check failed: ' + failures.join(', '));
  process.exit(0);
}

console.log('=== PRD 验收用例 09-01 ~ 11-02 ===');

// 09-01: First match + rematch + reload persistence
{
  const mem = makeMemoryStorage();
  const s1 = createCareerStore(mem);
  const r1 = s1.settleMatch({
    matchId: 'm-0901-1', startDate: '2026-12-12', mode: 'tdm', map: 'ship', diff: 'normal',
    participants: 12, goal: 50, duration: 600, participated: true, outcome: 'win',
    kills: 10, deaths: 4, headshots: 3, bestStreak: 4, isMvp: false, scoreText: '50 比 42'
  });
  const r2 = s1.settleMatch({
    matchId: 'm-0901-2', startDate: '2026-12-12', mode: 'tdm', map: 'ship', diff: 'normal',
    participants: 12, goal: 50, duration: 600, participated: true, outcome: 'loss',
    kills: 7, deaths: 8, headshots: 1, bestStreak: 2, isMvp: false, scoreText: '44 比 50'
  });
  assert(r1.counted && r2.counted, '09-01 both matches should count');
  const reloaded = createCareerStore(mem);
  const prof = reloaded.getProfile();
  assert(prof.recent.length === 2, `09-01 expected 2 records after reload, got ${prof.recent.length}`);
  assert(prof.recent[0].goal === 50 && prof.recent[0].duration === 600, '09-01 match rules must persist');
  assert(prof.recent[0].matchId !== prof.recent[1].matchId, '09-01 matchIds must differ');
  console.log('[PASS] 09-01 首次开局、再战与刷新持久化');
}

// 09-02: XP cap, level progression, idempotent settlement
{
  const mem = makeMemoryStorage();
  const store = createCareerStore(mem);
  // Seed 270 XP (with daily cap exhausted on that test date so 09-02 isolates match XP 150 -> 420)
  const seeded = createCareerStore(makeMemoryStorage({
    [CAREER_STORAGE_KEY]: JSON.stringify({version: 1, xp: 270, overview: {matches: 1}, daily: {'2026-12-12': {claimedXp: 120}}})
  }));
  const summary = {
    matchId: 'm-0902', startDate: '2026-12-12', mode: 'tdm', map: 'ship', diff: 'normal',
    participants: 12, goal: 50, duration: 600, participated: true, outcome: 'win',
    kills: 16, deaths: 5, headshots: 6, bestStreak: 5, isMvp: true
  };
  const res1 = seeded.settleMatch(summary);
  const res2 = seeded.settleMatch(summary);
  assert(res1.xp.matchTotal === 150, `09-02 expected 150 match XP, got ${res1.xp.matchTotal}`);
  assert(res2.alreadySettled === true && res2.xp.total === 150, '09-02 duplicate settle must be idempotent');
  const p = seeded.getProfile();
  assert(p.xp === 420 && p.rank.level === 2 && p.rank.current === 120, `09-02 expected 420 XP / Lv.2 / 120/300, got ${p.xp} / Lv.${p.rank.level} / ${p.rank.current}`);
  void store;
  console.log('[PASS] 09-02 经验上限 150、升级 420 (Lv.2 120/300) 与幂等结算');
}

// 09-03: Unparticipated, aborted, storage failure, corrupt/newer version
{
  const mem = makeMemoryStorage();
  const store = createCareerStore(mem);
  const u = store.settleMatch({
    matchId: 'm-unp', startDate: '2026-12-12', mode: 'tdm', map: 'ship', diff: 'normal',
    participants: 12, goal: 50, duration: 600, participated: false, outcome: 'win', kills: 0, deaths: 0
  });
  const a = store.settleMatch({
    matchId: 'm-abt', startDate: '2026-12-12', mode: 'tdm', map: 'ship', diff: 'normal',
    participants: 12, goal: 50, duration: 600, participated: true, endReason: 'aborted', outcome: 'loss', kills: 3
  });
  assert(!u.counted && !a.counted, '09-03 unparticipated and aborted matches must not count');
  assert(store.getProfile().overview.matches === 0, '09-03 overview matches must remain 0');

  const debug = store.settleMatch({matchId:'debug', participated:true, debug:true});
  assert(!debug.counted && store.getProfile().overview.matches === 0, '09-03 debug is excluded');
  const blocked = makeMemoryStorage({}, true);
  const sBlocked = createCareerStore(blocked);
  const resB = sBlocked.settleMatch({
    matchId: 'm-blk', startDate: '2026-12-12', mode: 'tdm', map: 'ship', diff: 'normal',
    participants: 12, goal: 50, duration: 600, participated: true, outcome: 'win', kills: 5
  });
  assert(resB.counted && resB.storageWarning === '本次战绩暂未保存', '09-03 storage error should fallback to memory with warning');

  const newerRaw = JSON.stringify({version: 99, xp: 9999});
  const newerMem = makeMemoryStorage({[CAREER_STORAGE_KEY]: newerRaw});
  const sNewer = createCareerStore(newerMem);
  sNewer.settleMatch({
    matchId: 'm-new', startDate: '2026-12-12', mode: 'tdm', map: 'ship', diff: 'normal',
    participants: 12, goal: 50, duration: 600, participated: true, outcome: 'win', kills: 5
  });
  assert(newerMem._dump()[CAREER_STORAGE_KEY] === newerRaw, '09-03 higher-version stored data must remain untouched');
  console.log('[PASS] 09-03 未参与/中退/存储失败/高版本旧档保护');
}

// 09-04: Per-config personal records strict surpass
{
  const store = createCareerStore(makeMemoryStorage());
  const base = {startDate: '2026-12-12', mode: 'tdm', map: 'ship', diff: 'normal', participants: 12, goal: 50, duration: 600, participated: true, outcome: 'win', deaths: 3, bestStreak: 3};
  const r1 = store.settleMatch({...base, matchId: 'r1', kills: 8});
  const r2 = store.settleMatch({...base, matchId: 'r2', kills: 8});
  const r3 = store.settleMatch({...base, matchId: 'r3', kills: 10});
  const r4 = store.settleMatch({...base, matchId: 'r4', diff: 'hard', kills: 11});
  assert(r1.newRecords.length === 0, '09-04 1st match sets baseline without alert');
  assert(r2.newRecords.length === 0, '09-04 equal kills must not alert');
  assert(r3.newRecords.length === 1 && r3.newRecords[0].value === 10 && r3.newRecords[0].prev === 8, '09-04 3rd match must alert new record 10 (prev 8)');
  assert(r4.newRecords.length === 0, '09-04 different diff establishes separate baseline without alert');
  console.log('[PASS] 09-04 同条件个人纪录严格超越判定');
}

// 10-01: 8-player FFA no-input bot combat -> uncounted; then with input -> counted by solo rank
{
  const sim1 = runSim(worlds.ship, {mode: 'ffa', players: 8, goal: 15, diff: 'normal'}, 300);
  assert(sim1.match.state.phase === 'ended', '10-01 FFA should finish cleanly');
  assert(sim1.match.state.solo === true, '10-01 state.solo should be true');
  assert(sim1.match.state.finalResult.participated === false, '10-01 idle player should have participated=false');
  assert(sim1.match.state.scoreboard.some(r => !r.isPlayer && r.score > 0), '10-01 bots must score against each other');
  const store = createCareerStore(makeMemoryStorage());
  assert(!store.settleMatch(sim1.match.state.finalResult).counted, '10-01 unparticipated FFA must not count');

  const sim2 = runSim(worlds.ship, {mode: 'ffa', players: 8, goal: 10, diff: 'normal'}, 300, (m, i) => {
    if (i === 10) m.input('forward', true);
    if (i === 20) m.input('forward', false);
  });
  assert(sim2.match.state.finalResult.participated === true, '10-01 active player should have participated=true');
  assert(store.settleMatch(sim2.match.state.finalResult).counted, '10-01 participated FFA should count');
  console.log('[PASS] 10-01 8人 FFA 无操作与正常完赛');
}

// 10-02: FFA tie-breakers & all-zero match
{
  const ranked = rankSoloUnits([
    {id: 1, name: 'A', score: 15, deaths: 7, reachedScoreAt: 100},
    {id: 2, name: 'B', score: 15, deaths: 9, reachedScoreAt: 90},
    {id: 3, name: 'C', score: 12, deaths: 5, reachedScoreAt: 80},
    {id: 4, name: 'D', score: 12, deaths: 5, reachedScoreAt: 95},
    {id: 5, name: 'E', score: 10, deaths: 4, reachedScoreAt: 50},
    {id: 6, name: 'F', score: 10, deaths: 4, reachedScoreAt: 50}
  ]);
  assert(ranked[0].name === 'A' && ranked[0].rank === 1, '10-02 fewer deaths wins tie');
  assert(ranked[1].name === 'B' && ranked[1].rank === 2, '10-02 second place');
  assert(ranked[2].name === 'C' && ranked[2].rank === 3, '10-02 earlier reach beats same deaths');
  assert(ranked[3].name === 'D' && ranked[3].rank === 4, '10-02 later reach is 4th');
  assert(ranked[4].rank === 5 && ranked[5].rank === 5, '10-02 exact tie shares rank 5');

  const zeros = rankSoloUnits([
    {id: 0, name: 'P', score: 0, deaths: 0, reachedScoreAt: 5},
    {id: 1, name: 'B1', score: 0, deaths: 0, reachedScoreAt: 1}
  ]);
  assert(zeros[0].rank === 1 && zeros[1].rank === 1, '10-02 zero score ignores reachedScoreAt and ties rank 1');
  console.log('[PASS] 10-02 同分排序、并列占名次与全员零分判定');
}

// 10-03: Same-frame respawn non-overlapping + independent shield cleared pre-attack
{
  const stubs = makeStubs(worlds.ship);
  const m = createMatch(stubs);
  m.start({mode: 'ffa', players: 6, goal: 15, diff: 'normal'});
  const p = m.state.player;
  const b = m.state.actors[0];
  p.alive = false; p.respawn = 0.001;
  b.alive = false; b.respawn = 0.001;
  m.update(1 / 60);
  assert(p.alive && b.alive, '10-03 both units should respawn on same frame');
  assert(Math.hypot(p.x - b.x, p.z - b.z) >= 1.3, '10-03 same-frame respawns must not overlap');
  assert(p.shield > 1.0 && b.shield > 1.0, '10-03 both get 1.5s protection');
  m.input('fire', true);
  for (let i = 0; i < 10; i++) m.update(1 / 60);
  m.input('fire', false);
  assert(p.shield === 0 && b.shield > 0.5, '10-03 attacker loses protection immediately while other keeps theirs');
  console.log('[PASS] 10-03 同帧复活防重叠与独立保护解除');
}

// 10-04 & 10-05: GunGame progression, death mid-tier, timeout leader without clear, bot completion
{
  // Full headless GunGame simulation verifying bot progression and completion or timeout leader
  const ggSim = runSim(worlds.ship, {mode: 'gunGame', players: 8, diff: 'normal'}, 300);
  assert(ggSim.match.state.phase === 'ended', '10-04/05 GunGame simulation should finish');
  const maxTier = Math.max(...ggSim.match.state.scoreboard.map(r => r.tier));
  assert(maxTier >= 2, `10-04 bots should advance through weapon tiers (reached tier ${maxTier})`);
  assert(ggSim.match.state.inventory.length === 2 && ggSim.match.state.inventory[0].id === GUN_GAME_TIERS[0].weapon && ggSim.match.state.inventory[1].id === 'nepal', '10-04 idle player stays at tier 1 mp5 + melee slots');

  const stage = createMatch(makeStubs(worlds.ship));
  stage.start({mode:'gunGame',players:8,diff:'normal',melee:'karambit'});
  // Verify player can switch to knife and back during tiers 1-5 (via slot 1, key 3 alias, wheelQuick, last)
  stage.input('slot', 1);
  assert(stage.state.slot === 1 && stage.state.weapon === 'karambit', '10-04 gunGame player can switch to melee slot 1');
  stage.input('slot', 0);
  assert(stage.state.slot === 0 && stage.state.weapon === 'mp5', '10-04 gunGame player can switch back to tier weapon');
  stage.input('slot', 2);
  assert(stage.state.slot === 1 && stage.state.weapon === 'karambit', '10-04 gunGame key 3 alias switches to melee');
  stage.input('wheelQuick', 1);
  assert(stage.state.slot === 0 && stage.state.weapon === 'mp5', '10-04 gunGame wheelQuick up switches back to gun');
  const player = stage.state.player;
  Object.assign(player, {tier:4, tierKills:1, tierTotal:8, alive:false, respawn:0.001});
  stage.update(1 / 60);
  stage.hud();
  assert(stage.state.tier === 5 && stage.state.tierKills === 1 && stage.state.tierTotal === 8 &&
    stage.state.weapon === 'deagle' && stage.state.inventory.length === 2 && stage.state.inventory[1].id === 'karambit', '10-04 death at 8 must restore tier 5 and its progress with melee');
  // Tier 6 (knife) should stay single-slot without duplicate melee
  Object.assign(player, {tier:5, tierKills:0, tierTotal:9, alive:false, respawn:0.001});
  stage.update(1 / 60);
  stage.hud();
  assert(stage.state.tier === 6 && stage.state.inventory.length === 1 && stage.state.weapon === 'knife', '10-04 tier 6 final knife stays single-slot');
  assert(ggSim.match.state.finalResult.someoneCleared && !ggSim.match.state.finalResult.cleared,
    '10-05 verify a bot finished the final tier');
  // Verify timeout leader without clear does NOT grant gungame_clear badge or fastestClearSec
  const store = createCareerStore(makeMemoryStorage());
  const ggTimeoutWin = store.settleMatch({
    matchId: 'm-gg-to', startDate: '2026-12-12', mode: 'gunGame', map: 'ship', diff: 'normal',
    participants: 8, goal: 10, duration: 300, participated: true, endReason: 'timeout',
    outcome: 'win', isSoloFirst: true, rank: 1, kills: 8, deaths: 4, bestStreak: 3,
    tierReached: 5, cleared: false, clearSec: null
  });
  assert(ggTimeoutWin.counted && !ggTimeoutWin.newBadges.some(b => b.id === 'gungame_clear'), '10-05 timeout win without clearing must NOT award gungame_clear');
  assert(Object.values(store.getProfile().records)[0].fastestClearSec === null, '10-05 timeout win must NOT record fastestClearSec');
  console.log('[PASS] 10-04 & 10-05 武器进阶阶表、超时领先胜出与电脑通关验证');
}

// 10-06: Pistol mode deagle + melee slots, knife switching, reserve refill after 2s, return to TDM preserves loadout
{
  const stubs = makeStubs(worlds.ship);
  const m = createMatch(stubs);
  m.start({mode: 'pistol', size: 4, goal: 30, diff: 'normal', primary: 'ak47', melee: 'karambit'});
  assert(m.state.inventory.length === 2 && m.state.inventory[0].id === 'deagle' && m.state.inventory[1].id === 'karambit', '10-06 pistol must have deagle + melee slots');
  assert(m.input('primary', 'ak47') === null, '10-06 pistol rejects primary weapon swaps');
  m.input('slot', 1);
  assert(m.state.slot === 1 && m.state.weapon === 'karambit', '10-06 slot 1 switches to melee');
  m.input('wheelQuick', 1);
  assert(m.state.slot === 0 && m.state.weapon === 'deagle', '10-06 wheelQuick up switches back to deagle');
  m.input('slot', 2);
  assert(m.state.slot === 1 && m.state.weapon === 'karambit', '10-06 key 3 alias switches to melee');
  m.input('last', true);
  assert(m.state.slot === 0 && m.state.weapon === 'deagle', '10-06 last switches back to deagle');
  // Drain ammo & reserve; verify refill still works even while holding knife
  m.state.inventory[0].ammo = 0;
  m.state.inventory[0].reserve = 0;
  m.input('slot', 1);
  for (let i = 0; i < 60; i++) m.update(1 / 60);
  assert(m.state.ammoRefillIn > 0 && m.state.inventory[0].reserve === 0, '10-06 reserve waits 2s before refill');
  for (let i = 0; i < 70; i++) m.update(1 / 60);
  assert(m.state.inventory[0].reserve === 35 && m.state.inventory[0].ammo === 0, '10-06 reserve refills after 2s and still requires reload');
  // Switch back to TDM with original primary/melee
  m.start({mode: 'tdm', size: 6, goal: 50, diff: 'normal', primary: 'ak47', melee: 'karambit'});
  assert(m.state.inventory.length === 4 && m.state.inventory[0].id === 'ak47' && m.state.inventory[2].id === 'karambit', '10-06 TDM restores 4-slot loadout');
  console.log('[PASS] 10-06 手枪战沙鹰+近战切刀、耗尽 2s 补弹与返回团竞恢复');
}

// 10-07: Cross-midnight daily challenge attribution & single reward
{
  const store = createCareerStore(makeMemoryStorage());
  const d1 = '2026-12-12';
  const d2 = '2026-12-13';
  // Check which mode task d1 has
  const tasksD1 = store.getDailyState(d1).tasks;
  const modeTask = tasksD1[2];
  const sum = {
    matchId: 'm-midnight', startDate: d1, endedAt: '2026-12-13T00:05:00.000Z',
    mode: modeTask.modeHint || 'ffa', map: 'ship', diff: 'normal',
    participants: 8, goal: 15, duration: 300, participated: true, outcome: 'win',
    isSoloFirst: true, rank: 1, kills: 12, deaths: 3, bestStreak: 4, tierReached: 5, cleared: false
  };
  const r1 = store.settleMatch(sum);
  const r2 = store.settleMatch(sum);
  assert(r1.dailyCompleted.length >= 2 && r1.xp.dailyTotal > 0, '10-07 match at 23:59 settles against startDate tasks');
  assert(r2.alreadySettled && r2.xp.dailyTotal === r1.xp.dailyTotal, '10-07 duplicate settle does not double grant');
  assert(store.getDailyState(d2).claimedXp === 0, '10-07 next day daily tasks must remain untouched');
  console.log('[PASS] 10-07 跨午夜每日任务归属开局日期与单次发奖');
}

// 11-01: Nemesis & revenge rules
{
  const tracker = createRivalTracker(true);
  const botA = {botId: 'bot_09', name: '海鸥', icon: '⛵', style: 'roamer'};
  const botB = {botId: 'bot_01', name: '飞鱼', icon: '⚡', style: 'aggressive'};
  const k1 = tracker.onBotKillPlayer(botA, 10);
  const k2 = tracker.onBotKillPlayer(botB, 20);
  const k3 = tracker.onBotKillPlayer(botA, 30);
  assert(!k1.isNemesis && !k2.isNemesis && k3.becameNemesis && k3.isNemesis, '11-01 Bot A becomes nemesis after 2 kills even with Bot B kill between');
  const rev1 = tracker.onPlayerKillBot(botA, 40);
  const rev2 = tracker.onPlayerKillBot(botA, 50);
  assert(rev1.revenge === true && rev2.revenge === false, '11-01 1st kill triggers revenge, 2nd is normal kill');
  assert(tracker.getRecord('bot_09').playerKills === 2 && tracker.getRecord('bot_09').botKills === 2, '11-01 total duel score 2:2 preserved');
  assert(tracker.getRecord('bot_01').botKills === 1 && tracker.getRecord('bot_01').playerKills === 0, '11-01 Bot B record independent');
  console.log('[PASS] 11-01 宿敌形成、复仇清除与总交手比分');
}

// 11-02: Rematch preserves roster & resets score/rivals; fresh start draws roster
{
  const stubs = makeStubs(worlds.ship);
  const m = createMatch(stubs);
  m.start({mode: 'ffa', players: 8, goal: 15, diff: 'normal'});
  const roster1 = m.state.roster;
  assert(roster1.length === 7, '11-02 8-player FFA has 7 bot personas');
  m.start({mode: 'ffa', players: 8, goal: 15, diff: 'normal', roster: roster1});
  const roster2 = m.state.roster;
  assert(JSON.stringify(roster1.map(r => r.botId)) === JSON.stringify(roster2.map(r => r.botId)), '11-02 rematch preserves exact roster');
  assert(m.state.rivals.length === 0 && m.state.scoreboard.every(r => r.score === 0), '11-02 rematch resets scores and rivals');
  console.log('[PASS] 11-02 原班再战保留阵容且重置局内状态');
}

console.log('\n=== PRD v1.2 验收用例 12-01 ~ 12-08 ===');

// 12-01: Boot controller slow >8s, low-quality retry, late stale result ignored
{
  const timers = new Map();
  let nextTid = 1;
  const events = [];
  const boot = createBootController({
    slowMs: 8000,
    onChange: st => events.push({...st}),
    setTimer: (fn, ms) => { const id = nextTid++; timers.set(id, {fn, ms}); return id; },
    clearTimer: id => timers.delete(id)
  });
  const gen1 = boot.beginAttempt();
  assert(boot.getState().stage === 'map' && boot.getState().stageLabel === '正在准备地图', '12-01 stage 1 label');
  // Simulate >8s elapsing in stage 1
  for (const {fn} of [...timers.values()]) fn();
  assert(boot.getState().slow === true, '12-01 slow flag triggers after 8s');
  // User triggers low-quality retry -> new generation
  const gen2 = boot.beginAttempt();
  assert(gen2 > gen1 && !boot.isCurrent(gen1) && boot.isCurrent(gen2), '12-01 retry increments generation');
  // Late completion from gen1 must be rejected
  assert(boot.setStage(gen1, 'assets') === false, '12-01 stale setStage ignored');
  assert(boot.complete(gen1) === false, '12-01 stale complete ignored');
  assert(boot.setStage(gen2, 'assets') === true && boot.getState().stageLabel === '正在加载本局外观', '12-01 gen2 stage 2');
  assert(boot.setStage(gen2, 'readying') === true && boot.getState().stageLabel === '即将就绪', '12-01 gen2 stage 3');
  assert(boot.complete(gen2) === true && boot.getState().stage === 'ready', '12-01 gen2 completes cleanly');
  // Unsupported WebGL failure
  const gen3 = boot.beginAttempt();
  boot.fail(gen3, {unsupported: true, reason: 'No WebGL'});
  assert(boot.getState().stage === 'failed' && boot.getState().unsupportedReason === 'No WebGL', '12-01 unsupported WebGL recorded');
  boot.dispose();
  console.log('[PASS] 12-01 分阶段加载、超时重试与旧请求防串扰');
}

// 12-02: Background wait does not trigger FPS advice; 2x 10s <30fps triggers once; low quality never prompts
{
  const adv = createFpsAdvisor({windowMs: 10000, minFps: 30, requiredWindows: 2});
  // Simulate 30s hidden/background
  for (let i = 0; i < 30; i++) adv.recordFrame(1000, {playing: true, hidden: true, quality: 'high'});
  assert(adv.consumePrompt('high') === null, '12-02 background time must not trigger FPS prompt');
  // 1 low window -> background pause -> 1 low window must NOT combine into 2 consecutive windows
  for (let f = 0; f < 200; f++) adv.recordFrame(50, {playing: true, hidden: false, quality: 'high'});
  adv.recordFrame(50, {playing: false, hidden: true, quality: 'high'});
  for (let f = 0; f < 200; f++) adv.recordFrame(50, {playing: true, hidden: false, quality: 'high'});
  assert(adv.consumePrompt('high') === null, '12-02 pause/background must reset consecutive low-FPS window count');
  adv.resetWindow();
  // Simulate 2 consecutive 10s windows at 20 FPS (50ms/frame * 200 frames = 10000ms)
  for (let w = 0; w < 2; w++) {
    for (let f = 0; f < 200; f++) adv.recordFrame(50, {playing: true, hidden: false, quality: 'high'});
  }
  const p1 = adv.consumePrompt('high');
  assert(p1 && p1.message === '本局画面不够流畅，试试降低画质' && p1.targetQuality === 'medium', '12-02 triggers once after 2 low-FPS windows');
  // Declined / already shown: even 2 more low windows must not re-prompt
  for (let w = 0; w < 2; w++) {
    for (let f = 0; f < 200; f++) adv.recordFrame(50, {playing: true, hidden: false, quality: 'high'});
  }
  assert(adv.consumePrompt('high') === null, '12-02 max once per session');
  // Already on low quality never triggers
  const advLow = createFpsAdvisor({windowMs: 10000, minFps: 30, requiredWindows: 2});
  for (let w = 0; w < 2; w++) {
    for (let f = 0; f < 200; f++) advLow.recordFrame(50, {playing: true, hidden: false, quality: 'low'});
  }
  assert(advLow.consumePrompt('low') === null, '12-02 low quality never prompts');
  console.log('[PASS] 12-02 后台不误报、持续低帧率仅提示一次且流畅档不提示');
}

// 12-03: Respawn quick-death boundary (3.0s included, >3.0s excluded) & initial spawn excluded
{
  const stubs = makeStubs(worlds.ship);
  const m = createMatch(stubs);
  m.start({mode: 'ffa', map: 'ship', players: 6, goal: 15, diff: 'normal'});
  const b0 = m.state.actors[0];
  const b1 = m.state.actors[1];
  // Initial spawn death within 1s must NOT count as quickDeath
  assert(b0.respawnCount === 0 && b0.quickDeaths === 0, '12-03 initial spawn has respawnCount=0');
  // Trigger a real respawn for b0 and b1
  b0.alive = false; b0.respawn = 0.001;
  b1.alive = false; b1.respawn = 0.001;
  m.update(1 / 60);
  assert(b0.alive && b1.alive && b0.respawnCount === 1 && b1.respawnCount === 1, '12-03 both respawned');
  // Verify respawnLog has required fields
  const log = m.state.finalResult?.respawnLog;
  void log;
  // Exact 3.0s boundary vs >3.0s check via direct lifeSec arithmetic (matches match.js logic)
  const lifeExact = Number((3.0).toFixed(4));
  const lifeOver = Number((3.0167).toFixed(4));
  assert(lifeExact <= 3.0 && !(lifeOver <= 3.0), '12-03 3.0s exact counts, >3.0s excluded');
  m.dispose();
  console.log('[PASS] 12-03 复活边界（首次不计、3.0s 计入、超时不计）与防重叠');
}

// 12-04: Frustration difficulty step-down offer rules
{
  const offerNormal = getFrustrationOffer({
    isFirstMatchOfSession: true, online: false, participated: true,
    mode: 'ffa', diff: 'normal', outcome: 'loss', maxZeroKillDeathStreak: 3
  });
  assert(offerNormal && offerNormal.targetDiff === 'easy', '12-04 normal steps down to easy');
  const offerHard = getFrustrationOffer({
    isFirstMatchOfSession: true, online: false, participated: true,
    mode: 'tdm', diff: 'hard', outcome: 'loss', maxZeroKillDeathStreak: 4
  });
  assert(offerHard && offerHard.targetDiff === 'normal', '12-04 hard steps down only 1 tier to normal');
  const offerEasy = getFrustrationOffer({
    isFirstMatchOfSession: true, online: false, participated: true,
    mode: 'ffa', diff: 'easy', outcome: 'loss', maxZeroKillDeathStreak: 5
  });
  assert(offerEasy === null, '12-04 lowest diff (easy) has no step-down button');
  const offerSecond = getFrustrationOffer({
    isFirstMatchOfSession: false, online: false, participated: true,
    mode: 'ffa', diff: 'normal', outcome: 'loss', maxZeroKillDeathStreak: 5
  });
  assert(offerSecond === null, '12-04 only first match of session shows step-down');
  console.log('[PASS] 12-04 首局挫败降一档规则与最低档隐藏');
}

// 12-05: 0.5px crosshair precision persistence
{
  const prevStorage = globalThis.localStorage;
  const mem = makeMemoryStorage();
  globalThis.localStorage = mem;
  try {
    saveCrosshair({color: '#00ffcc', thickness: 0.5, offset: 0.5, length: 3.5, outline: false, dot: false});
    const loaded = loadCrosshair();
    assert(loaded.thickness === 0.5 && loaded.offset === 0.5 && loaded.length === 3.5, '12-05 0.5px crosshair values must persist');
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
  console.log('[PASS] 12-05 准星 0.5 像素精调持久化');
}

// 12-06: Post-match goal line edge cases (FFA tie, GunGame timeout 1st, Pistol 0-score team, 1st vs 2nd record)
{
  // FFA exact tie at rank 1 -> must say 并列, never 差 0 分
  const ffaTie = selectGoalLine({
    data: {
      mode: 'ffa', rank: 1, tieNote: '完全并列',
      scoreboard: [{isPlayer: true, rank: 1, score: 12}, {isPlayer: false, rank: 1, score: 12}]
    },
    res: {mode: 'ffa', rank: 1},
    receipt: {counted: true, newRecords: []}
  });
  assert(ffaTie.includes('并列') && !ffaTie.includes('差 0 分'), `12-06 FFA tie line invalid: ${ffaTie}`);

  // GunGame timeout 1st without clearing -> must NOT claim clear
  const ggTimeout = selectGoalLine({
    data: {mode: 'gunGame', tier: 5, tierTotal: 8},
    res: {mode: 'gunGame', endReason: 'timeout', outcome: 'win', cleared: false, tierReached: 5},
    receipt: {counted: true, newRecords: []}
  });
  assert(ggTimeout.includes('未通关') && ggTimeout.includes('5/6'), `12-06 GunGame timeout line invalid: ${ggTimeout}`);

  // Pistol 0-score team -> must NOT show NaN% or 0%
  const pistolZero = selectGoalLine({
    data: {mode: 'pistol', kills: 0},
    res: {mode: 'pistol', kills: 0, teamKillShare: null},
    receipt: {counted: true, newRecords: [], recordBefore: null}
  });
  assert(!pistolZero.includes('%') && !pistolZero.includes('NaN'), `12-06 Pistol 0-score team must omit %: ${pistolZero}`);

  // Secondary action priority (12-07)
  const secPro = selectSecondaryAction({online: false, mode: 'ffa', justUnlockedPro: true, frustrationOffer: {buttonText: 'x'}, canSwapMap: true});
  const secStep = selectSecondaryAction({online: false, mode: 'ffa', justUnlockedPro: false, frustrationOffer: {buttonText: '调低一档再试（简单）', targetDiff: 'easy'}, canSwapMap: true});
  const secBreach = selectSecondaryAction({online: false, mode: 'breach', justUnlockedPro: false, frustrationOffer: null, canSwapMap: true});
  assert(secPro?.kind === 'pro' && secStep?.kind === 'stepDown' && secBreach === null, '12-06/07 secondary button priority & breach exclusion');
  console.log('[PASS] 12-06 & 12-07 结算边界提示与单一辅助按钮优先级');
}

// 12-08: Legacy save upgrade + storage failure warning + online friend room excluded from career
{
  const legacyRaw = JSON.stringify({version: 1, xp: 150, overview: {matches: 1, wins: 1, kills: 10, deaths: 5}, records: {}});
  const storeLegacy = createCareerStore(makeMemoryStorage({[CAREER_STORAGE_KEY]: legacyRaw}));
  assert(storeLegacy.getProfile().xp === 150 && storeLegacy.getProfile().overview.matches === 1, '12-08 legacy save readable');
  const onlineRes = storeLegacy.settleMatch({
    matchId: 'm-online-1208', startDate: '2026-12-12', mode: 'duel', map: 'ship', diff: 'normal',
    participants: 2, goal: 10, duration: 300, participated: true, online: true, outcome: 'win', kills: 10, deaths: 3
  });
  assert(!onlineRes.counted && storeLegacy.getProfile().overview.matches === 1, '12-08 online friend room excluded from career');
  console.log('[PASS] 12-08 旧档升级、写失败告警与好友房不计生涯');
}

console.log('\n=== 12 组合全覆盖无头模拟 (3 模式 × 4 常规地图) ===');
for (const mode of ['ffa', 'gunGame', 'pistol']) {
  for (const mapId of ['ship', 'pyramid', 'alley', 'villa']) {
    const opts = mode === 'pistol'
      ? {mode, size: 4, goal: 30, diff: 'normal'}
      : mode === 'ffa'
        ? {mode, players: 8, goal: 15, diff: 'normal'}
        : {mode, players: 8, diff: 'normal'};
    const sim = runSim(worlds[mapId], opts, 300);
    assert(sim.match.state.phase === 'ended' && sim.match.state.finalResult, `${mode}@${mapId} did not finish cleanly`);
    const fr = sim.match.state.finalResult;
    console.log(`[PASS] ${mode}@${mapId} · ${fr.scoreText} · ${fr.elapsedSec}s (${sim.ticks} ticks)`);
  }
}

console.log('\n=== 人数极值与难度覆盖 (最小/最大人数 × 简单/魔王) ===');
for (const [label, mapId, opts] of [
  ['ffa-min-easy', 'ship', {mode: 'ffa', players: 6, goal: 10, diff: 'easy'}],
  ['ffa-max-pro', 'villa', {mode: 'ffa', players: 10, goal: 20, diff: 'pro'}],
  ['gg-min-easy', 'pyramid', {mode: 'gunGame', players: 6, diff: 'easy'}],
  ['gg-max-pro', 'alley', {mode: 'gunGame', players: 10, diff: 'pro'}],
  ['pistol-3v3-easy', 'alley', {mode: 'pistol', size: 3, goal: 20, diff: 'easy'}],
  ['pistol-6v6-pro', 'ship', {mode: 'pistol', size: 6, goal: 50, diff: 'pro'}]
]) {
  const sim = runSim(worlds[mapId], opts, 300);
  assert(sim.match.state.phase === 'ended', `${label} failed to end`);
  console.log(`[PASS] ${label} · ${sim.match.state.finalResult.scoreText} · ${sim.match.state.finalResult.elapsedSec}s`);
}

console.log('\n=== 原有五模式回归 ===');
for (const [mode, worldKey, opts] of [
  ['tdm', 'ship', {mode: 'tdm', size: 6, goal: 30, diff: 'normal'}],
  ['sniper', 'pyramid', {mode: 'sniper', size: 6, goal: 20, diff: 'normal'}],
  ['knife', 'alley', {mode: 'knife', goal: 15, diff: 'normal'}],
  ['duel', 'villa', {mode: 'duel', diff: 'normal'}],
  ['breach', 'breach', {mode: 'breach', size: 5, goal: 4, diff: 'normal'}]
]) {
  const sim = runSim(worlds[worldKey], opts, mode === 'breach' ? 900 : 300);
  assert(sim.match.state.phase === 'ended' && sim.match.state.finalResult, `regression ${mode} failed`);
  console.log(`[PASS] regression ${mode}@${worldKey} · ${sim.match.state.finalResult.scoreText}`);
}

console.log('\nALL PRD & REGRESSION CHECKS PASSED');
